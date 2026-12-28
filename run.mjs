// Never applies DDL, grants, configuration or migrations. NOT EXECUTED in 143.B-R7.
import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {fileURLToPath} from 'node:url';
if(!process.argv.includes('--authorized-pg-test')||process.env.ANT_143B_PG_TEST_AUTHORIZATION!=='SEPARATELY_APPROVED'||!process.env.ANT_143B_TEST_CREDENTIAL_FILE){
 console.error('BLOCKED: separate authorization, pre-applied reviewed schema/roles/HBA and private runtime credentials required.');process.exit(2);
}
let sequence=0;
const children=[];
function worker(){
 const p=fork(fileURLToPath(new URL('./worker.mjs',import.meta.url)),[],{execArgv:['--import','tsx'],stdio:['ignore','ignore','ignore','ipc']});children.push(p);
 const pending=new Map();
 p.on('message',m=>{const job=pending.get(m.id);if(job){clearTimeout(job.timer);pending.delete(m.id);job.resolve(m.result);}});
 p.on('exit',()=>{for(const job of pending.values()){clearTimeout(job.timer);job.reject(Error('CHILD_EXIT'));}pending.clear();});
 return {pid:p.pid,ask(op,values={}){const id=++sequence;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error('CHILD_TIMEOUT'));},10000);pending.set(id,{resolve,reject,timer});p.send({id,op,...values});});},kill(){p.kill();}};
}
const proofs=[];
try{
 const a=worker(),b=worker(),gameId=`ownership143b-${randomUUID()}`;
 assert.notEqual(a.pid,b.pid);
 const r=await Promise.all([a.ask('acquire',{gameId}),b.ask('acquire',{gameId})]);
 assert.equal(r.filter(x=>x.status==='ACTIVE').length,1);
 const winner=r[0].status==='ACTIVE'?a:b,loser=winner===a?b:a;
 assert.equal((r[0].status==='ACTIVE'?r[1]:r[0]).code,'OWNERSHIP_CONFLICT');
 proofs.push({scenario:'S01',status:'PASS',pids:[a.pid,b.pid]});
 assert.equal((await winner.ask('create',{gameId})).status,'CREATED');
 for(const kind of ['snapshot','fencing','ledger','audit','truncate','migration','escalation'])assert.equal((await winner.ask('attack',{kind})).status,'DENIED');
 proofs.push({scenario:'S03/S08',status:'PARTIAL_PASS',note:'Other SQL forms remain in PLAN.md'});
 const pair=await Promise.all([winner.ask('mutate',{commandId:'same',version:0}),winner.ask('mutate',{commandId:'same',version:0})]);
 assert.deepEqual(pair.map(x=>x.status).sort(),['ACCEPTED','DUPLICATE']);
 assert.deepEqual(await winner.ask('summary'),{version:1,processedCount:1});
 proofs.push({scenario:'S06',status:'PASS'});
 assert.equal((await winner.ask('mutate',{commandId:'rollback',version:1,rollback:true})).status,'ERROR');
 assert.deepEqual(await winner.ask('summary'),{version:1,processedCount:1});
 proofs.push({scenario:'S04',status:'PARTIAL_PASS',note:'Client fault after function before commit, not backend crash'});
 assert.equal((await winner.ask('lose')).status,'SESSION_CLOSED');
 assert.equal((await loser.ask('acquire',{gameId})).status,'ACTIVE');
 assert.equal((await winner.ask('verify')).code,'OWNERSHIP_LOST');
 assert.equal((await loser.ask('mutate',{commandId:'same',version:0})).status,'DUPLICATE');
 proofs.push({scenario:'S02/S05',status:'PARTIAL_PASS',note:'Session closure; abrupt OS crash still requires dedicated barrier test'});
 await loser.ask('release');
 console.log(JSON.stringify({status:'PARTIAL',proofs,note:'This smoke harness never certifies all S01-S14. Complete PLAN.md independently.'},null,2));
}catch{console.error(JSON.stringify({status:'FAIL',proofs}));process.exitCode=1;}
finally{for(const p of children){if(p.connected)p.disconnect();p.kill();}}
