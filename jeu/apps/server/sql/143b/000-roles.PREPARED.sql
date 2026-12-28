-- PREPARED ONLY. NO AUTO RUNNER. Requires separate authorization and privileged identity.
-- No passwords. Fresh dedicated database only; roles must not already exist.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'ant_143b_dev' OR current_setting('port') <> '5543'
 OR current_setting('listen_addresses') <> '127.0.0.1' THEN RAISE EXCEPTION 'DEDICATED_TARGET_REQUIRED'; END IF;
END $$;
CREATE ROLE ant_143b_storage_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE ant_143b_runtime LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE ant_143b_migrator LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT ant_143b_storage_owner TO ant_143b_migrator WITH INHERIT FALSE, SET TRUE;
ALTER DATABASE ant_143b_dev OWNER TO ant_143b_storage_owner;
REVOKE ALL ON DATABASE ant_143b_dev FROM PUBLIC, ant_143b_app;
GRANT CONNECT ON DATABASE ant_143b_dev TO ant_143b_runtime, ant_143b_migrator;
REVOKE ALL ON SCHEMA public FROM PUBLIC, ant_143b_app;
-- SCRAM credentials and pg_hba authorization for new logins need separate provisioning.
-- R1 HBA only allows its original roles. Never weaken it to trust.
COMMIT;
