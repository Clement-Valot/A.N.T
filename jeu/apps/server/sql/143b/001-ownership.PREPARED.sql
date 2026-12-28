-- PREPARED, NOT EXECUTED. Fresh dedicated schema; no historic migration or fallback.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'ant_143b_dev' OR current_setting('port') <> '5543'
 OR current_setting('listen_addresses') <> '127.0.0.1'
 OR to_regclass('public.ant_game_snapshot') IS NOT NULL THEN RAISE EXCEPTION 'FRESH_DEDICATED_TARGET_REQUIRED'; END IF;
END $$;
SET LOCAL ROLE ant_143b_storage_owner;
SET LOCAL search_path=pg_catalog,pg_temp;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
CREATE SCHEMA ant_private AUTHORIZATION ant_143b_storage_owner;
CREATE SCHEMA ant_api AUTHORIZATION ant_143b_storage_owner;
REVOKE ALL ON SCHEMA ant_private, ant_api FROM PUBLIC, ant_143b_runtime;
GRANT USAGE ON SCHEMA ant_api TO ant_143b_runtime;

CREATE TABLE ant_private.ant_game_ownership (
 game_id text PRIMARY KEY,
 lock_id bigint GENERATED ALWAYS AS IDENTITY UNIQUE CHECK(lock_id>0),
 generation bigint NOT NULL DEFAULT 0 CHECK(generation>=0),
 event_sequence bigint NOT NULL DEFAULT 0 CHECK(event_sequence>=0),
 owner_id uuid, backend_pid integer CHECK(backend_pid>0), acquired_at timestamptz,
 CHECK ((owner_id IS NULL AND backend_pid IS NULL AND acquired_at IS NULL)
 OR (owner_id IS NOT NULL AND backend_pid IS NOT NULL AND acquired_at IS NOT NULL))
);
-- Same logical snapshot/ledger as existing persistence, private fresh target only.
CREATE TABLE ant_private.ant_game_snapshot (
 game_id text PRIMARY KEY, version integer NOT NULL CHECK(version>=0),
 state_json jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (jsonb_typeof(state_json)='object')
);
-- Extends the existing logical audit, not a second command receipt ledger.
CREATE TABLE ant_private.ant_game_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 game_id text NOT NULL, game_sequence bigint NOT NULL CHECK(game_sequence>0),
 operation text NOT NULL CHECK(operation IN ('ACQUIRE','RELEASE','CREATE','MUTATE','PRESENCE','TIMEOUT','RESOLUTION','ADMIN_RESUME')),
 operation_id text,
 command_id text, generation bigint NOT NULL CHECK(generation>0), owner_id uuid NOT NULL,
 version_before integer, version_after integer,
 transaction_id xid8 NOT NULL DEFAULT pg_current_xact_id(),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 outcome text NOT NULL DEFAULT 'APPLIED' CHECK(outcome='APPLIED'),
 CHECK ((operation='MUTATE' AND command_id IS NOT NULL) OR (operation<>'MUTATE' AND command_id IS NULL)),
 CHECK ((operation IN ('PRESENCE','TIMEOUT','RESOLUTION','ADMIN_RESUME') AND operation_id IS NOT NULL AND operation_id ~ '^[0-9a-f]{64}$')
 OR (operation IN ('ACQUIRE','RELEASE','CREATE','MUTATE') AND operation_id IS NULL))
);
CREATE UNIQUE INDEX ant_event_command_uq ON ant_private.ant_game_event(game_id,command_id) WHERE command_id IS NOT NULL;
CREATE INDEX ant_event_game_idx ON ant_private.ant_game_event(game_id,id);
CREATE UNIQUE INDEX ant_event_game_sequence_uq ON ant_private.ant_game_event(game_id,game_sequence);
CREATE UNIQUE INDEX ant_event_system_uq ON ant_private.ant_game_event(game_id,operation,operation_id) WHERE operation_id IS NOT NULL;
-- R8: recorded_at is NOT commit time. Neither xid8 nor time nor global id orders commits.
-- game_sequence orders only this game's journal, under the same ownership row lock.

CREATE FUNCTION ant_private.append_event(g text,op text,e bigint,o uuid,b integer,a integer,c text DEFAULT NULL,k text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE n bigint;
BEGIN
 -- Helper is private and invoked only while caller holds the ownership row lock.
 UPDATE ant_private.ant_game_ownership t SET event_sequence=t.event_sequence+1
 WHERE t.game_id=g AND t.owner_id=o AND t.generation=e AND t.backend_pid=pg_backend_pid()
 RETURNING t.event_sequence INTO n;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='AO001',MESSAGE='OWNERSHIP_LOST'; END IF;
 INSERT INTO ant_private.ant_game_event(game_id,game_sequence,operation,operation_id,command_id,generation,owner_id,version_before,version_after)
 VALUES(g,n,op,k,c,e,o,b,a);
END $$;

CREATE FUNCTION ant_private.assert_owner(g text, o uuid, e bigint) RETURNS void
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE r ant_private.ant_game_ownership%ROWTYPE;
BEGIN
 IF session_user <> 'ant_143b_runtime' OR g IS NULL OR g='' OR o IS NULL OR e IS NULL OR e<1 THEN
   RAISE EXCEPTION USING ERRCODE='AO001', MESSAGE='OWNERSHIP_LOST'; END IF;
 SELECT * INTO r FROM ant_private.ant_game_ownership WHERE game_id=g FOR UPDATE;
 IF NOT FOUND OR r.owner_id IS DISTINCT FROM o OR r.generation IS DISTINCT FROM e
 OR r.backend_pid IS DISTINCT FROM pg_backend_pid() OR NOT EXISTS (
 SELECT 1 FROM pg_catalog.pg_locks l WHERE l.locktype='advisory' AND l.pid=pg_backend_pid()
 AND l.database=(SELECT oid FROM pg_catalog.pg_database WHERE datname=current_database())
 AND l.classid=(r.lock_id >> 32)::oid AND l.objid=(r.lock_id & 4294967295)::oid
 AND l.objsubid=1 AND l.mode='ExclusiveLock' AND l.granted) THEN
 RAISE EXCEPTION USING ERRCODE='AO001',MESSAGE='OWNERSHIP_LOST'; END IF;
END $$;

CREATE FUNCTION ant_api.acquire_game(g text) RETURNS TABLE(owner_id uuid,generation bigint)
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE r ant_private.ant_game_ownership%ROWTYPE; acquired boolean:=false; v integer;
BEGIN
 IF session_user<>'ant_143b_runtime' OR g IS NULL OR length(g) NOT BETWEEN 1 AND 200 THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_CONTEXT'; END IF;
 INSERT INTO ant_private.ant_game_ownership(game_id) VALUES(g) ON CONFLICT(game_id) DO NOTHING;
 SELECT * INTO r FROM ant_private.ant_game_ownership WHERE game_id=g;
 -- No recursive acquisition, no multiplexing of games on one backend.
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND granted)
 THEN RAISE EXCEPTION USING ERRCODE='AO002',MESSAGE='OWNERSHIP_CONFLICT'; END IF;
 IF NOT pg_catalog.pg_try_advisory_lock(r.lock_id) THEN
 RAISE EXCEPTION USING ERRCODE='AO002',MESSAGE='OWNERSHIP_CONFLICT'; END IF;
 acquired:=true;
 SELECT * INTO r FROM ant_private.ant_game_ownership WHERE game_id=g FOR UPDATE;
 UPDATE ant_private.ant_game_ownership t SET generation=t.generation+1,
 owner_id=pg_catalog.gen_random_uuid(),backend_pid=pg_backend_pid(),acquired_at=clock_timestamp()
 WHERE t.game_id=g RETURNING t.* INTO r;
 SELECT version INTO v FROM ant_private.ant_game_snapshot WHERE game_id=g;
 PERFORM ant_private.append_event(g,'ACQUIRE',r.generation,r.owner_id,v,v);
 RETURN QUERY SELECT r.owner_id,r.generation;
EXCEPTION WHEN OTHERS THEN
 IF acquired THEN PERFORM pg_catalog.pg_advisory_unlock(r.lock_id); END IF;
 RAISE EXCEPTION USING ERRCODE=CASE WHEN SQLSTATE IN ('AO002','AO004') THEN SQLSTATE ELSE 'AO005' END,
 MESSAGE='ACQUISITION_FAILED';
END $$;

CREATE FUNCTION ant_api.verify_game(g text,o uuid,e bigint) RETURNS void
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$ BEGIN PERFORM ant_private.assert_owner(g,o,e); END $$;

CREATE FUNCTION ant_api.read_game(g text,o uuid,e bigint) RETURNS jsonb
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE r ant_private.ant_game_snapshot%ROWTYPE;
BEGIN
 PERFORM ant_private.assert_owner(g,o,e);
 SELECT * INTO r FROM ant_private.ant_game_snapshot WHERE game_id=g;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF r.state_json->>'id' IS DISTINCT FROM g OR r.state_json->'version' IS DISTINCT FROM to_jsonb(r.version)
 OR jsonb_typeof(r.state_json->'processedCommands') IS DISTINCT FROM 'array' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INCOMPATIBLE_STATE'; END IF;
 RETURN r.state_json;
END $$;

CREATE FUNCTION ant_api.create_game(g text,o uuid,e bigint,s jsonb) RETURNS void
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE v integer;
BEGIN
 PERFORM ant_private.assert_owner(g,o,e);
 IF s IS NULL OR jsonb_typeof(s) IS DISTINCT FROM 'object' OR s->>'id' IS DISTINCT FROM g
 OR jsonb_typeof(s->'version') IS DISTINCT FROM 'number'
 OR jsonb_typeof(s->'processedCommands') IS DISTINCT FROM 'array' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_INITIAL_STATE'; END IF;
 v:=(s->>'version')::integer;
 IF v<0 OR to_jsonb(v) IS DISTINCT FROM s->'version' THEN RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_INITIAL_STATE'; END IF;
 INSERT INTO ant_private.ant_game_snapshot(game_id,version,state_json) VALUES(g,v,s);
 PERFORM ant_private.append_event(g,'CREATE',e,o,NULL,v);
EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION USING ERRCODE=CASE WHEN SQLSTATE='AO001' THEN 'AO001' ELSE 'AO004' END,MESSAGE='CREATE_REJECTED';
END $$;

CREATE FUNCTION ant_api.commit_game(g text,o uuid,e bigint,expected integer,c text,s jsonb)
RETURNS TABLE(status text,version integer)
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE old_state jsonb; old_v integer; new_v integer;
BEGIN
 PERFORM ant_private.assert_owner(g,o,e);
 IF c IS NULL OR length(c) NOT BETWEEN 1 AND 200 OR expected IS NULL OR expected<0 THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_CONTEXT'; END IF;
 SELECT t.state_json,t.version INTO old_state,old_v FROM ant_private.ant_game_snapshot t WHERE t.game_id=g FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='GAME_NOT_FOUND'; END IF;
 IF old_state->>'id' IS DISTINCT FROM g OR old_state->'version' IS DISTINCT FROM to_jsonb(old_v)
 OR jsonb_typeof(old_state->'processedCommands') IS DISTINCT FROM 'array' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INCOMPATIBLE_STATE'; END IF;
 IF (old_state->'processedCommands') ? c THEN RETURN QUERY SELECT 'DUPLICATE'::text,old_v; RETURN; END IF;
 IF old_v<>expected THEN RAISE EXCEPTION USING ERRCODE='AO003',MESSAGE='VERSION_CONFLICT'; END IF;
 IF s IS NULL OR s->>'id' IS DISTINCT FROM g OR s->'rulesetVersion' IS DISTINCT FROM old_state->'rulesetVersion'
 OR jsonb_typeof(s->'version') IS DISTINCT FROM 'number'
 OR s->'processedCommands' IS DISTINCT FROM ((old_state->'processedCommands')||jsonb_build_array(c)) THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_CANDIDATE'; END IF;
 new_v:=(s->>'version')::integer;
 IF new_v<=old_v OR to_jsonb(new_v) IS DISTINCT FROM s->'version' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_VERSION'; END IF;
 UPDATE ant_private.ant_game_snapshot t SET state_json=s,version=new_v,updated_at=clock_timestamp()
 WHERE t.game_id=g AND t.version=expected;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='AO003',MESSAGE='VERSION_CONFLICT'; END IF;
 PERFORM ant_private.append_event(g,'MUTATE',e,o,old_v,new_v,c);
 RETURN QUERY SELECT 'ACCEPTED'::text,new_v;
EXCEPTION WHEN OTHERS THEN
 RAISE EXCEPTION USING ERRCODE=CASE WHEN SQLSTATE IN ('AO001','AO003') THEN SQLSTATE ELSE 'AO004' END,
 MESSAGE='MUTATION_REJECTED';
END $$;

CREATE FUNCTION ant_api.commit_system(g text,o uuid,e bigint,expected integer,kind text,k text,s jsonb)
RETURNS TABLE(status text,version integer)
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE old_state jsonb; old_v integer; new_v integer; digest text;
BEGIN
 PERFORM ant_private.assert_owner(g,o,e);
 IF kind IS NULL OR kind NOT IN ('PRESENCE','TIMEOUT','RESOLUTION','ADMIN_RESUME')
 OR k IS NULL OR length(k) NOT BETWEEN 1 AND 4096 OR expected IS NULL OR expected<0 THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_CONTEXT'; END IF;
 -- Do not persist raw window/decision identifiers, targets or caller text in the journal.
 digest:=encode(pg_catalog.sha256(convert_to(k,'UTF8')),'hex');
 SELECT t.state_json,t.version INTO old_state,old_v FROM ant_private.ant_game_snapshot t WHERE t.game_id=g FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='GAME_NOT_FOUND'; END IF;
 IF old_state->>'id' IS DISTINCT FROM g OR old_state->'version' IS DISTINCT FROM to_jsonb(old_v)
 OR jsonb_typeof(old_state->'processedCommands') IS DISTINCT FROM 'array' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INCOMPATIBLE_STATE'; END IF;
 IF EXISTS(SELECT 1 FROM ant_private.ant_game_event t WHERE t.game_id=g AND t.operation=kind AND t.operation_id=digest)
 THEN RETURN QUERY SELECT 'DUPLICATE'::text,old_v; RETURN; END IF;
 IF old_v<>expected THEN RAISE EXCEPTION USING ERRCODE='AO003',MESSAGE='VERSION_CONFLICT'; END IF;
 IF s IS NULL OR s->>'id' IS DISTINCT FROM g OR s->'rulesetVersion' IS DISTINCT FROM old_state->'rulesetVersion'
 OR jsonb_typeof(s->'version') IS DISTINCT FROM 'number'
 OR s->'processedCommands' IS DISTINCT FROM old_state->'processedCommands' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_SYSTEM_CANDIDATE'; END IF;
 new_v:=(s->>'version')::integer;
 IF new_v<=old_v OR to_jsonb(new_v) IS DISTINCT FROM s->'version' THEN
 RAISE EXCEPTION USING ERRCODE='AO004',MESSAGE='INVALID_VERSION'; END IF;
 UPDATE ant_private.ant_game_snapshot t SET state_json=s,version=new_v,updated_at=clock_timestamp()
 WHERE t.game_id=g AND t.version=expected;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='AO003',MESSAGE='VERSION_CONFLICT'; END IF;
 PERFORM ant_private.append_event(g,kind,e,o,old_v,new_v,NULL,digest);
 RETURN QUERY SELECT 'ACCEPTED'::text,new_v;
EXCEPTION WHEN OTHERS THEN
 RAISE EXCEPTION USING ERRCODE=CASE WHEN SQLSTATE IN ('AO001','AO003') THEN SQLSTATE ELSE 'AO004' END,
 MESSAGE='SYSTEM_MUTATION_REJECTED';
END $$;

CREATE FUNCTION ant_api.release_game(g text,o uuid,e bigint) RETURNS void
LANGUAGE plpgsql VOLATILE PARALLEL UNSAFE SECURITY DEFINER
SET search_path=pg_catalog,ant_private,pg_temp AS $$
DECLARE v integer;
BEGIN
 PERFORM ant_private.assert_owner(g,o,e);
 SELECT version INTO v FROM ant_private.ant_game_snapshot WHERE game_id=g;
 PERFORM ant_private.append_event(g,'RELEASE',e,o,v,v);
 UPDATE ant_private.ant_game_ownership SET owner_id=NULL,backend_pid=NULL,acquired_at=NULL WHERE game_id=g;
 -- Session lock deliberately retained until dedicated client.end() AFTER COMMIT.
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA ant_private FROM PUBLIC,ant_143b_runtime;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA ant_private FROM PUBLIC,ant_143b_runtime;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA ant_private,ant_api FROM PUBLIC,ant_143b_runtime;
GRANT EXECUTE ON FUNCTION ant_api.acquire_game(text),ant_api.verify_game(text,uuid,bigint),ant_api.read_game(text,uuid,bigint),ant_api.create_game(text,uuid,bigint,jsonb),ant_api.commit_game(text,uuid,bigint,integer,text,jsonb),ant_api.release_game(text,uuid,bigint) TO ant_143b_runtime;
GRANT EXECUTE ON FUNCTION ant_api.commit_system(text,uuid,bigint,integer,text,text,jsonb) TO ant_143b_runtime;
COMMIT;
