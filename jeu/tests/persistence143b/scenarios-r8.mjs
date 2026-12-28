// Pure scenario definitions: importing this file opens no DB and forks no process.
import {strict as assert} from 'node:assert';
import {randomUUID} from 'node:crypto';
const ok=r=>{assert.equal(r.status,'OK');return r.rows;};
const accepted=r=>assert.equal(r.status,'ACCEPTED');
const denied=r=>assert.equal(r.status,'DENIED');
const literal=s=>`'${s.replaceAll("'","''")}'`;
const call='select * from ant_api.commit_game($1,$2,$3,$4,$5,$6)';
const token=v=>[v.ownership.game_id,v.ownership.owner_id,v.ownership.generation];
const mutationCount=v=>v.events.filter(e=>e.operation==='MUTATE').length;
export const scenarioIds=Object.freeze(Array.from({length:14},(_,i)=>`S${String(i+1).padStart(2,'0')}`));
export const scenarios=[
 {id:'S01',title:'acquisition concurrente',async run(k){
  const id=k.id(),a=k.actor(),b=k.actor();assert.notEqual(a.pid,b.pid);
  const r=await Promise.all([a.ask('acquire',{gameId:id}),b.ask('acquire',{gameId:id})]);
  assert.equal(r.filter(x=>x.status==='ACTIVE').length,1);assert.equal(r.find(x=>x.status!=='ACTIVE').code,'OWNERSHIP_CONFLICT');
  const active=r[0].status==='ACTIVE'?a:b,v=await k.inspect(id);
  assert.equal(v.events.length,1);assert.equal(v.events[0].operation,'ACQUIRE');assert.equal(v.ownership.generation,'1');
  assert.equal(Number(v.ownership.backend_pid),r.find(x=>x.status==='ACTIVE').backend);await active.ask('release');
 }},
 {id:'S02',title:'ancien token et révocation',async run(k){
  const {a,id}=await k.fixture();const before=await k.inspect(id);await a.ask('lose');
  const b=k.actor();await k.acquire(b,id);const after=await k.inspect(id);
  assert(BigInt(after.ownership.generation)>BigInt(before.ownership.generation));
  const candidate={...after.state,version:after.state.version+1,processedCommands:['stale']};
  assert.equal((await b.ask('raw',{use:'new',sql:call,params:[...token(before),after.state.version,'stale',candidate]})).code,'AO001');
  assert.equal((await a.ask('verify')).code,'OWNERSHIP_LOST');
  assert.equal((await b.ask('raw',{use:'new',sql:'select ant_api.release_game($1,$2,$3)',params:token(before)})).code,'AO001');
  assert.deepEqual(await k.inspect(id),after);await b.ask('release');
 }},
 {id:'S03',title:'DML direct et séquences',async run(k){
  const {a,id}=await k.fixture();const before=await k.inspect(id);
  for(const kind of ['snapshot','insert','upsert','fencing','ledger','audit','truncate','cte','copy','nextval','setval'])denied(await a.ask('attack',{kind}));
  // Creating a view must not implicitly expose it to the runtime.
  const view=`probe_view_${randomUUID().replaceAll('-','')}`;
  await k.sql(`CREATE VIEW ant_api.${view} AS SELECT * FROM ant_private.ant_game_snapshot`);
  try{assert.equal((await a.ask('raw',{use:'new',sql:`UPDATE ant_api.${view} SET version=version+1`})).code,'42501');}
  finally{await k.sql(`DROP VIEW ant_api.${view}`);}
  assert.deepEqual(await k.inspect(id),before);accepted(await a.ask('mutate',{commandId:'normal',version:before.state.version}));await a.ask('release');
 }},
 {id:'S04',title:'rollback, crash avant commit et ACK perdu',async run(k){
  const {a,id}=await k.fixture();const before=await k.inspect(id);
  assert.equal((await a.ask('mutate',{commandId:'rollback',version:before.state.version,fault:'rollback'})).status,'ERROR');assert.deepEqual(await k.inspect(id),before);
  const barrier=a.barrier();const engaged=a.ask('mutate',{commandId:'crash',version:before.state.version,fault:'pause'}).catch(()=>({status:'EXIT'}));
  await barrier;assert.deepEqual(await k.inspect(id),before);await a.kill();await engaged;
  const b=k.actor();await k.acquire(b,id);assert.deepEqual((await k.inspect(id)).state,before.state);
  assert.equal((await b.ask('mutate',{commandId:'lost',version:before.state.version,fault:'lostAck'})).code,'COMMIT_OUTCOME_UNKNOWN');
  const c=k.actor();await k.acquire(c,id);assert.equal((await c.ask('mutate',{commandId:'lost',version:before.state.version})).status,'DUPLICATE');
  const after=await k.inspect(id);assert.equal(after.state.version,before.state.version+1);assert.equal(mutationCount(after),1);assert.deepEqual(after.state.processedCommands,['lost']);await c.ask('release');
 }},
 {id:'S05',title:'reprise et backend vivant',async run(k){
  const {a,id}=await k.fixture('timeout');const before=await k.inspect(id),b=k.actor();
  assert.equal((await b.ask('acquire',{gameId:id})).code,'OWNERSHIP_CONFLICT'); // paused app, live PG session
  await a.kill();await k.acquire(b,id);const after=await k.inspect(id);
  assert(BigInt(after.ownership.generation)>BigInt(before.ownership.generation));assert.deepEqual(after.state,before.state);
  assert.deepEqual(await b.ask('recover'),before.state);await b.ask('release');
 }},
 {id:'S06',title:'commandId, concurrence et reprise',async run(k){
  const {a,id}=await k.fixture('market'),v=(await k.inspect(id)).state.version;
  const r=await Promise.all([a.ask('mutate',{commandId:'once',version:v,kind:'purchase'}),a.ask('mutate',{commandId:'once',version:v,kind:'purchase'})]);
  assert.deepEqual(r.map(x=>x.status).sort(),['ACCEPTED','DUPLICATE']);await a.ask('release');
  const b=k.actor();await k.acquire(b,id);assert.equal((await b.ask('mutate',{commandId:'once',version:v,kind:'purchase'})).status,'DUPLICATE');
  const purchased=await k.inspect(id);assert.equal(purchased.state.players.p1.resources.coins,3);
  assert.deepEqual(purchased.state.players.p1.stacks[0].cardInstanceIds,['c#1','w#1']);assert.equal(purchased.state.players.p1.private.score.cardsPM,3);
  const race=await Promise.all(['a','b'].map(commandId=>b.ask('mutate',{commandId,version:purchased.state.version})));
  assert.equal(race.filter(x=>x.status==='ACCEPTED').length,1);assert.equal(race.find(x=>x.status!=='ACCEPTED').code,'VERSION_CONFLICT');
  const after=await k.inspect(id);assert.equal(mutationCount(after),2);assert.equal(after.state.processedCommands.length,2);assert.equal(after.state.players.p1.resources.coins,3);await b.ask('release');
 }},
 {id:'S07',title:'résolutions et course manuel/timeout',async run(k){
  const {a,id}=await k.fixture('timeout'),before=await k.inspect(id),w=before.state.deadlines.window;
  const r=await Promise.all([a.ask('expire'),a.ask('expire')]);
  assert.equal(r.filter(x=>x.status==='APPLIED').length,1);assert(r.some(x=>['NOT_PENDING','STALE'].includes(x.status)));
  const after=await k.inspect(id);assert.equal(after.state.players.p1.private.preparation.ready,true);
  assert.equal(after.events.filter(e=>e.operation==='TIMEOUT').length,1);assert.deepEqual(after.state.processedCommands,before.state.processedCommands);
  assert.deepEqual(after.state.deadlines.window,w);assert.deepEqual(after.state.players.p1.resources,before.state.players.p1.resources);
  for(const pid of Object.keys(before.state.players))assert.deepEqual(after.state.players[pid].private.score,before.state.players[pid].private.score);
  // A second process using A's token is still not an owner.
  const b=k.actor();assert.equal((await b.ask('raw',{use:'new',sql:'select ant_api.verify_game($1,$2,$3)',params:token(after)})).code,'AO001');await a.ask('release');
  const q=await k.fixture('timeout'),original=await k.inspect(q.id);
  const race=await Promise.all([q.a.ask('manualPass',{commandId:'manual'}),q.a.ask('expire')]);
  assert.equal(race.filter(x=>x.status==='ACCEPTED'||x.status==='APPLIED').length,1);
  const saved=await k.inspect(q.id);assert.equal(saved.state.players.p1.private.preparation.ready,true);
  assert.deepEqual(saved.state.deadlines.window,original.state.deadlines.window);await q.a.ask('release');
  const first=await k.fixture('timeout');assert.equal((await first.a.ask('expire')).status,'APPLIED');
  assert.equal((await first.a.ask('manualPass',{commandId:'too-late'})).code,'MUTATION_REJECTED');
  assert.equal((await k.inspect(first.id)).events.filter(e=>e.operation==='TIMEOUT').length,1);await first.a.ask('release');
 }},
 {id:'S08',title:'séparation runtime/migration',async run(k){
  const {a,id}=await k.fixture(),before=await k.inspect(id);
  for(const kind of ['migration','escalation','migrator','alter','drop','grant','trigger','replace','temp'])denied(await a.ask('attack',{kind}));
  assert.deepEqual(await k.inspect(id),before);
  const rows=await k.sql("SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,pg_has_role('ant_143b_runtime','ant_143b_storage_owner','MEMBER') AS member FROM pg_roles WHERE rolname='ant_143b_runtime'");
  assert(Object.values(rows[0]).every(v=>v===false));await a.ask('release');
  assert.equal((await k.sql("SELECT pg_has_role('ant_143b_runtime','pg_database_owner','MEMBER') AS inherited_owner"))[0].inherited_owner,false);
 }},
 {id:'S09',title:'paramètres hostiles et helper privé',async run(k){
  const {a,id}=await k.fixture(),before=await k.inspect(id),t=token(before);
  for(const p of [[id,null,t[2]],[id,t[1],null],[id,t[1],'0'],[id,'00000000-0000-4000-8000-000000000000',t[2]]]){
   assert.equal((await a.ask('raw',{use:'owned',sql:'select ant_api.verify_game($1,$2,$3)',params:p})).code,'AO001');
  }
  assert.equal((await a.ask('raw',{use:'owned',sql:'select ant_private.assert_owner($1,$2,$3)',params:t})).code,'42501');
  assert.equal((await a.ask('raw',{use:'owned',sql:'select ant_api.verify_game($1,$2,$3)',params:[`${id}-other`,t[1],t[2]]})).code,'AO001');
  assert.equal((await a.ask('raw',{use:'owned',sql:'select ant_api.verify_game($1,$2,$3)',params:[id,'not-a-uuid',t[2]]})).code,'22P02');
  ok(await a.ask('raw',{use:'owned',sql:"SET search_path=public,pg_temp,ant_api"}));await a.ask('verify');
  assert.equal((await a.ask('raw',{use:'new',sql:"CREATE FUNCTION ant_api.verify_game(text) RETURNS void LANGUAGE SQL AS 'SELECT NULL::void'"})).code,'42501');
  assert.equal((await a.ask('raw',{use:'new',sql:"CREATE CAST (text AS uuid) WITHOUT FUNCTION"})).code,'42501');
  assert.deepEqual(await k.inspect(id),before);await a.ask('release');
 }},
 {id:'S10',title:'réentrance, rollback acquisition et unlock',async run(k){
  const {a,id}=await k.fixture(),before=await k.inspect(id);
  assert.equal((await a.ask('raw',{use:'owned',sql:'select * from ant_api.acquire_game($1)',params:[id]})).code,'AO002');
  ok(await a.ask('raw',{use:'owned',sql:'select pg_advisory_unlock_all()'}));
  assert.equal((await a.ask('raw',{use:'owned',sql:'select ant_api.verify_game($1,$2,$3)',params:token(before)})).code,'AO001');
  const b=k.actor();await k.acquire(b,id);const after=await k.inspect(id);
  assert.equal((await a.ask('raw',{use:'new',sql:'select ant_api.verify_game($1,$2,$3)',params:token(before)})).code,'AO001');await b.ask('release');
  const fresh=k.id(),raw=k.actor();ok(await raw.ask('raw',{sql:'BEGIN'}));
  const r=ok(await raw.ask('raw',{sql:'select * from ant_api.acquire_game($1)',params:[fresh]}))[0];
  ok(await raw.ask('raw',{sql:'ROLLBACK'}));
  assert.equal((await raw.ask('raw',{sql:'select ant_api.verify_game($1,$2,$3)',params:[fresh,r.owner_id,r.generation]})).code,'AO001');
  ok(await raw.ask('raw',{sql:'select pg_advisory_unlock_all()'}));assert.equal((await k.inspect(fresh)).ownership,null);
  assert(BigInt(after.ownership.generation)>BigInt(before.ownership.generation));
 }},
 {id:'S11',title:'audit atomique et unicité par partie',async run(k){
  const h=await k.fixture(),q=await k.fixture(),v=(await k.inspect(h.id)).state.version;
  accepted(await h.a.ask('mutate',{commandId:'cross-game',version:v}));accepted(await q.a.ask('mutate',{commandId:'cross-game',version:v}));
  const before=await k.inspect(h.id),name=`fail_audit_${randomUUID().replaceAll('-','')}`;
  await k.sql(`CREATE FUNCTION ant_private.${name}() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.game_id=TG_ARGV[0] THEN RAISE EXCEPTION 'INJECTED_AUDIT_FAILURE'; END IF; RETURN NEW; END $$`);
  await k.sql(`CREATE TRIGGER ${name} BEFORE INSERT ON ant_private.ant_game_event FOR EACH ROW EXECUTE FUNCTION ant_private.${name}(${literal(h.id)})`);
  try{assert.equal((await h.a.ask('mutate',{commandId:'audit-failed',version:before.state.version})).code,'MUTATION_REJECTED');assert.deepEqual(await k.inspect(h.id),before);}
  finally{await k.sql(`DROP TRIGGER ${name} ON ant_private.ant_game_event`);await k.sql(`DROP FUNCTION ant_private.${name}()`);}
  await h.a.ask('release');await q.a.ask('release');k.assertJournal(await k.inspect(h.id));k.assertJournal(await k.inspect(q.id));
 }},
 {id:'S12',title:'système, restauration historique et JSON invalide',async run(k){
  const {a,id}=await k.fixture('roundEnd'),before=await k.inspect(id);
  await a.ask('presence',{connected:true,operationId:'presence-1'});await a.ask('resolve',{operationId:'round-end-1'});
  const after=await k.inspect(id);assert.equal(after.state.phase,'PREPARATION');assert.equal(after.state.round,2);
  assert.equal(after.state.players.p1.resources.coins,before.state.players.p1.resources.coins+1);
  assert.equal(after.state.deadlines,undefined);assert.deepEqual(after.state.processedCommands,before.state.processedCommands);
  assert.deepEqual(after.events.filter(e=>['PRESENCE','RESOLUTION'].includes(e.operation)).map(e=>e.operation),['PRESENCE','RESOLUTION']);
  assert.equal((await a.ask('create',{gameId:id})).code,'MUTATION_REJECTED');await a.ask('release');
  const b=k.actor();await k.acquire(b,id);assert.deepEqual(await b.ask('recover'),after.state);
  const x=await k.inspect(id);const bad={...x.state,version:x.state.version+1,rulesetVersion:'forged'};
  assert.equal((await b.ask('raw',{use:'owned',sql:call,params:[...token(x),x.state.version,'bad',bad]})).code,'AO004');assert.deepEqual((await k.inspect(id)).state,x.state);await b.ask('release');
  const admin=await k.fixture('roundEnd');assert.equal((await admin.a.ask('adminResume',{operationId:'admin-resume'})).ok,true);
  assert.equal((await k.inspect(admin.id)).events.filter(e=>e.operation==='ADMIN_RESUME').length,1);await admin.a.ask('release');
  const tracked=await k.fixture('trackedRoundEnd');assert.equal((await tracked.a.ask('adminResume',{operationId:'tracked-admin-resume'})).ok,true);
  const resumed=await k.inspect(tracked.id);assert.equal(resumed.state.deadlines.window.expiresAt,1030000);assert.equal(resumed.state.deadlines.window.phase,'PREPARATION');await tracked.a.ask('release');
  // Explicit privileged FIXTURE SEED on a NEW unowned game only, never a production writer.
  const huge=k.id();await k.sql('INSERT INTO ant_private.ant_game_ownership(game_id,generation) VALUES($1,$2)',[huge,'9007199254740992']);
  const large=k.actor();await k.acquire(large,huge);assert.equal((await k.inspect(huge)).ownership.generation,'9007199254740993');
  assert.equal((await large.ask('verify')).status,'ACTIVE');await large.ask('release');
 }},
 {id:'S13',title:'projections, refus et reconnexion sans secrets',async run(k){
  const {a,id}=await k.fixture('private'),before=await k.inspect(id),view=await a.ask('project',{playerId:'p1'});
  assert(!JSON.stringify(view).includes('987654321'));assert(!JSON.stringify(view).includes('876543210'));
  assert.equal(view.gameVersion,before.state.version);assert(!JSON.stringify(view).includes(before.ownership.owner_id));
  const rejected=await a.ask('raw',{use:'new',sql:'select ant_api.verify_game($1,$2,$3)',params:[id,null,null]});
  assert.deepEqual(rejected,{status:'ERROR',code:'AO001'});
  const trace=await a.ask('transportTrace');assert.equal(trace.refused.ok,false);assert.deepEqual(trace.revoked,{ok:false,code:'UNAUTHORIZED'});
  for(const recipient of ['p1','p3','replacement']){
   const text=JSON.stringify(trace.frames[recipient]);assert(!text.includes('987654321'));assert(!text.includes('876543210'));assert(!text.includes(before.ownership.owner_id));
  }
  assert(JSON.stringify(trace.frames.p2).includes('987654321'));
  assert.deepEqual(trace.frames.p1.slice(trace.oldIndex).map(m=>m.type),['COMMAND_RESULT']);
  assert.equal(trace.frames.p1.at(-1).result.view,undefined);
  const stable=await a.ask('project',{playerId:'p1'});await a.ask('release');
  const b=k.actor();await k.acquire(b,id);assert.deepEqual(await b.ask('project',{playerId:'p1'}),stable);
  const logs=k.logs();assert(!logs.includes('987654321'));assert(!logs.includes('876543210'));assert(!logs.includes(before.ownership.owner_id));
  const after=await k.inspect(id);for(const e of after.events){assert(!('state_json' in e));assert(!JSON.stringify(e).includes('987654321'));}await b.ask('release');
 }},
 {id:'S14',title:'default ACL et DDL annulée',async run(k){
  const name=`acl_probe_${randomUUID().replaceAll('-','')}`;
  await k.sql('BEGIN');
  try{
   await k.sql(`CREATE FUNCTION ant_api.${name}() RETURNS integer LANGUAGE SQL AS 'SELECT 1'`);
   const r=await k.sql("SELECT p.proowner=(SELECT oid FROM pg_roles WHERE rolname='ant_143b_storage_owner') AS correct_owner,NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS private FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='ant_api' AND p.proname=$1",[name]);
   assert.deepEqual(r,[{correct_owner:true,private:true}]);
   const b=k.actor();const invisible=await b.ask('raw',{use:'new',sql:`select ant_api.${name}()`});assert.equal(invisible.code,'42883');
  }finally{await k.sql('ROLLBACK');}
  assert.equal((await k.sql("select to_regprocedure($1) is null as absent",[`ant_api.${name}()`]))[0].absent,true);
 }},
];
