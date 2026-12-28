// Prepared future PG suite. No migration, PostgreSQL start or app server here.
import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {fileURLToPath} from 'node:url';
import {readFileSync,statSync,openSync,readSync,closeSync} from 'node:fs';
import {scenarios,scenarioIds} from './scenarios-r8.mjs';
if(!process.argv.includes('--authorized-pg-test')||process.env.ANT_143B_PG_TEST_AUTHORIZATION!=='SEPARATELY_APPROVED'
 ||!process.env.ANT_143B_TEST_CREDENTIAL_FILE||!process.env.ANT_143B_INSPECTOR_CREDENTIAL_FILE||!process.env.ANT_143B_TARGET_PROOF_FILE||!process.env.ANT_143B_TEST_LOG_FILE
 ||process.env.ANT_143B_TEST_DDL_AUTHORIZATION!=='SEPARATELY_APPROVED'){
 console.error('BLOCKED: separate authorization required for PG, inspector, scoped fault-injection DDL, and private credentials.');process.exit(2);
}
const logPath=process.env.ANT_143B_TEST_LOG_FILE;
assert.equal(logPath.replaceAll('\\','/').toLowerCase(),'c:/ant.local/postgres-143b-server.log');
const logOffset=statSync(logPath).size; // Only new records from the authorized dedicated cluster.
let sequence=0;
const children=new Set();
const output=[];const gameIds=new Set();
function actor(){
 const p=fork(fileURLToPath(new URL('./worker-r8.mjs',import.meta.url)),[],{execArgv:['--import','tsx'],stdio:['ignore','pipe','pipe','ipc']});children.add(p);
 p.stdout.on('data',b=>output.push(b.toString()));p.stderr.on('data',b=>output.push(b.toString()));
 const pending=new Map();let barrierResolve,earlyBarrier=false;
 p.on('message',m=>{
  if(m.barrier){if(barrierResolve){barrierResolve();barrierResolve=undefined;}else earlyBarrier=true;return;}
  const job=pending.get(m.id);if(job){clearTimeout(job.timer);pending.delete(m.id);job.resolve(m.result);}
 });
 const exited=new Promise(resolve=>p.once('exit',()=>{for(const job of pending.values()){clearTimeout(job.timer);job.reject(Error('CHILD_EXIT'));}pending.clear();resolve();}));
 return {pid:p.pid,
  ask(op,values={}){const id=++sequence;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('CHILD_TIMEOUT'));},10000);pending.set(id,{resolve,reject,timer});p.send({id,op,...values});});},
  barrier(){if(earlyBarrier){earlyBarrier=false;return Promise.resolve();}return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('BARRIER_TIMEOUT')),10000);barrierResolve=()=>{clearTimeout(timer);resolve();};});},
  async kill(){if(p.exitCode===null&&p.signalCode===null)p.kill();await exited;},
 };
}
const observer=actor(),proofs=[];
const sql=async(query,params=[])=>{const r=await observer.ask('raw',{use:'inspector',sql:query,params});assert.equal(r.status,'OK');return r.rows;};
function assertJournal(v){
 assert.equal(v.ownership?.event_sequence??'0',String(v.events.length));
 for(let i=0;i<v.events.length;i++){
  const e=v.events[i];assert.equal(e.game_sequence,String(i+1));assert.equal(e.game_id,v.ownership.game_id);
  assert.match(e.transaction_id,/^[0-9]+$/);assert(Number.isFinite(Date.parse(e.recorded_at)));assert.equal(e.outcome,'APPLIED');
  assert.equal(Object.hasOwn(e,'committed_at'),false);
  assert.equal(e.transaction_status,'committed');
 }
 // PL/pgSQL EXCEPTION blocks use subtransactions: row xmin need not equal top-level xid8.
 // Neither timestamp, xid8 nor global event id are used to sort/compare commits.
}
const kit={actor,id:()=>{const id=`ownership143b-r8-${randomUUID()}`;gameIds.add(id);return id;},sql,assertJournal,
 logs(){
  const length=statSync(logPath).size-logOffset;assert(length>=0&&length<64*1024*1024,'LOG_CONTINUITY_LOST');
  const fd=openSync(logPath,'r'),buffer=Buffer.alloc(length);let count;
  try{count=readSync(fd,buffer,0,length,logOffset);}finally{closeSync(fd);}
  return output.join('')+buffer.subarray(0,count).toString();
 },
 async inspect(id){
  await sql('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
   const ownership=(await sql('SELECT game_id,lock_id::text,generation::text,event_sequence::text,owner_id,backend_pid,acquired_at FROM ant_private.ant_game_ownership WHERE game_id=$1',[id]))[0]??null;
   const row=(await sql('SELECT state_json FROM ant_private.ant_game_snapshot WHERE game_id=$1',[id]))[0];
   const state=row?.state_json??null;
   const events=await sql('SELECT id::text,game_sequence::text,game_id,operation,operation_id,command_id,generation::text,owner_id,version_before,version_after,transaction_id::text,pg_xact_status(transaction_id) AS transaction_status,recorded_at,outcome FROM ant_private.ant_game_event WHERE game_id=$1 ORDER BY game_sequence',[id]);
   return {ownership,state,events};
  }finally{await sql('ROLLBACK');}
 },
 async acquire(a,id){
  for(let attempt=0;attempt<20;attempt++){
   const r=await a.ask('acquire',{gameId:id});if(r.status==='ACTIVE')return r;
   assert.equal(r.code,'OWNERSHIP_CONFLICT');
  }throw Error('OWNERSHIP_RELEASE_NOT_OBSERVED');
 },
 async fixture(kind){const id=this.id(),a=actor();await this.acquire(a,id);assert.equal((await a.ask('create',{gameId:id,kind})).status,'CREATED');return {a,id};},
};
try{
 assert.deepEqual(scenarios.map(s=>s.id),scenarioIds);
 // An explicit separate operator proof must authorize this already-prepared target.
 const proof=JSON.parse(readFileSync(process.env.ANT_143B_TARGET_PROOF_FILE,'utf8'));
 assert.equal(proof.directory,'C:/ANT.local/postgres-143b');assert.equal(proof.database,'ant_143b_dev');assert.equal(proof.port,5543);
 assert.equal(proof.authorizationId,process.env.ANT_143B_APPROVAL_REFERENCE);assert(proof.authorizationId);
 // Operator-generated proof from the separately authorized preflight, not a runtime privilege grant.
 const identity=await sql("SELECT current_database() AS db,current_setting('port') AS port,current_setting('listen_addresses') AS listen");
 assert.equal(identity[0].db,'ant_143b_dev');assert.equal(identity[0].port,'5543');assert.equal(identity[0].listen,'127.0.0.1');
 for(const scenario of scenarios){
  try{
   await scenario.run(kit);
   for(const id of gameIds)assertJournal(await kit.inspect(id));
   proofs.push({id:scenario.id,status:'PASS',processIds:[...children].map(p=>p.pid),gamesInspected:gameIds.size});
  }
  catch{proofs.push({id:scenario.id,status:'FAIL'});throw Error('SCENARIO_FAILED');}
 }
 console.log(JSON.stringify({status:'PASS',scope:'prepared PG S01-S14 suite only; not public/multiprocess deployment certification',proofs},null,2));
}catch{console.error(JSON.stringify({status:'FAIL',proofs}));process.exitCode=1;}
finally{
 // Only children forked by this suite. No port/process discovery or server termination.
 const exits=[...children].map(p=>new Promise(resolve=>{
  if(p.exitCode!==null||p.signalCode!==null)return resolve();
  p.once('exit',resolve);p.kill();
 }));await Promise.all(exits);
}
