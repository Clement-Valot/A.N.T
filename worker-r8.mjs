// PREPARED ONLY: authorized IPC requests, no app server or scheduler.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {OwnedGamePersistence} from '../../apps/server/src/ownership143b.ts';
import {ownedSystemActions} from '../../apps/server/src/system-mutations143b.ts';
import {ownedGameService} from '../../apps/server/src/owned-game-service143b.ts';
import {ConnectionHub} from '../../apps/server/src/index.ts';
import {RealtimeGateway} from '../../apps/server/src/transport.ts';
import {resumeConfirmation} from '../../apps/server/src/round-end-admin.ts';
import {marketFixture,buyFixtureWeapon} from './fixtures-r8.mjs';
import * as core from '../../packages/game-core/src/index.ts';
import {withDeadlineTracking,reconcileDeadlines,defaultDeadlineRuntime} from '../../apps/server/src/deadlines.ts';
if(!process.send||process.env.ANT_143B_PG_TEST_AUTHORIZATION!=='SEPARATELY_APPROVED')throw Error('PG_TEST_NOT_AUTHORIZED');
const requireServer=createRequire(new URL('../../apps/server/package.json',import.meta.url));
let owned,client,rawClient,inspector,fault='',pendingResume;
const connections=new Set();
const reply=(id,result)=>process.send?.({id,result});
const clock={...defaultDeadlineRuntime,now:()=>1000000,random:()=>0.42,windowId:()=>globalThis.crypto.randomUUID()};
async function connect(role='runtime'){
 const file=role==='runtime'?process.env.ANT_143B_TEST_CREDENTIAL_FILE:process.env.ANT_143B_INSPECTOR_CREDENTIAL_FILE;
 const c=JSON.parse(readFileSync(file,'utf8'));
 if(c.host!=='127.0.0.1'||c.port!==5543||c.database!=='ant_143b_dev'||typeof c.password!=='string'||!c.password||c.user!==(role==='runtime'?'ant_143b_runtime':'ant_143b_migrator'))throw Error('TARGET_FORBIDDEN');
 // Closed allowlist: a connectionString/service option in a credential file must
 // never override the verified target or fall back to historical environment credentials.
 const {Client}=requireServer('pg');const pg=new Client({host:c.host,port:c.port,database:c.database,user:c.user,password:c.password,options:'',ssl:false,connectionTimeoutMillis:3000});connections.add(pg);pg.on('error',()=>{});
 try{await pg.connect();const r=(await pg.query("select current_database() as db,current_setting('port') as port,session_user as role")).rows[0];
 if(r.db!==c.database||r.port!=='5543'||r.role!==c.user)throw Error('TARGET_FORBIDDEN');
 if(role==='inspector')await pg.query('SET ROLE ant_143b_storage_owner');return pg;
 }catch(e){await pg.end().catch(()=>{});throw e;}
}
async function barrier(){process.send?.({barrier:'after-function'});await new Promise(resolve=>{pendingResume=resolve;});}
const attacks={
 snapshot:'UPDATE ant_private.ant_game_snapshot SET version=version+1',
 insert:"INSERT INTO ant_private.ant_game_snapshot VALUES('forbidden',0,'{}',now())",
 upsert:"INSERT INTO ant_private.ant_game_snapshot VALUES('forbidden',0,'{}',now()) ON CONFLICT(game_id) DO UPDATE SET version=1",
 fencing:'UPDATE ant_private.ant_game_ownership SET generation=generation+1',
 ledger:"UPDATE ant_private.ant_game_snapshot SET state_json=jsonb_set(state_json,'{processedCommands}','[]')",
 audit:'DELETE FROM ant_private.ant_game_event',truncate:'TRUNCATE ant_private.ant_game_snapshot',
 cte:'WITH x AS (DELETE FROM ant_private.ant_game_snapshot RETURNING *) SELECT count(*) FROM x',
 copy:'COPY ant_private.ant_game_snapshot FROM STDIN',
 nextval:"SELECT nextval('ant_private.ant_game_event_id_seq')",setval:"SELECT setval('ant_private.ant_game_ownership_lock_id_seq',1)",
 migration:'CREATE TABLE ant_private.forbidden_runtime_ddl(id integer)',
 escalation:'SET ROLE ant_143b_storage_owner',migrator:'SET ROLE ant_143b_migrator',
 alter:'ALTER TABLE ant_private.ant_game_snapshot ADD COLUMN forbidden integer',drop:'DROP TABLE ant_private.ant_game_snapshot',
 grant:'GRANT UPDATE ON ant_private.ant_game_snapshot TO ant_143b_runtime',trigger:'ALTER TABLE ant_private.ant_game_snapshot DISABLE TRIGGER ALL',
 replace:"CREATE OR REPLACE FUNCTION ant_api.verify_game(text,uuid,bigint) RETURNS void LANGUAGE SQL AS 'SELECT NULL::void'",
 temp:'CREATE TEMP TABLE ant_game_ownership(game_id text)',
};
function fixture(g,kind){
 if(kind==='market')return marketFixture(g);
 let s=core.createGame(g);if(kind==='timeout'||kind==='trackedRoundEnd')s=withDeadlineTracking(s);
 for(let i=1;i<=9;i++)s=core.addPlayer(s,{id:`p${i}`,displayName:`Fixture ${i}`});
 if(kind==='timeout'){
  const before=s;s=core.startGame(s,()=>0.42);s=core.beginRound({...s,phase:'ROUND_START',round:0});
  return reconcileDeadlines(before,s,{...clock,now:()=>0});
 }
 if(kind==='private'){
  s=core.startGame(s,()=>0.42);s.players.p2.resources.coins=987654321;s.players.p2.resources.energy=876543210;
 }
 if(kind==='roundEnd'||kind==='trackedRoundEnd')return {...s,round:1,phase:'ROUND_END'};
 return s;
}
process.on('message',async m=>{
 if(m.op==='resumeBarrier'){pendingResume?.();return reply(m.id,{status:'RESUMED'});}
 try{
  if(m.op==='acquire'){
   owned=await OwnedGamePersistence.acquireOwnership(async()=>{
    client=await connect();return {
     async query(sql,p){const r=await client.query(sql,[...p]);
      if(sql.includes('ant_api.commit_game')||sql.includes('ant_api.commit_system')){
       if(fault==='pause')await barrier();
       if(fault==='rollback'){fault='';throw Error('INJECTED_ROLLBACK');}
      }
      if(sql==='COMMIT'&&fault==='lostAck'){fault='';throw Error('INJECTED_COMMIT_ACK_LOSS');}
      return {rows:r.rows,rowCount:r.rowCount??0};
     },end:()=>client.end(),onFailure:f=>{client.on('error',f);client.on('end',f);}
    };
   },m.gameId);reply(m.id,{status:'ACTIVE',pid:process.pid,backend:(await client.query('select pg_backend_pid() as pid')).rows[0].pid});
  }else if(m.op==='create'){await owned.create(m.state??fixture(m.gameId,m.kind));reply(m.id,{status:'CREATED'});}
  else if(m.op==='mutate'){
   fault=m.fault??'';
   reply(m.id,await owned.executeAuthoritativeMutation({commandId:m.commandId,expectedVersion:m.version,apply:m.kind==='purchase'?buyFixtureWeapon:g=>({...g,version:g.version+1})}));
  }else if(m.op==='verify'){await owned.verifyOwnership();reply(m.id,{status:'ACTIVE'});}
  else if(m.op==='summary'){reply(m.id,await owned.read());}
  else if(m.op==='release'){await owned.releaseOwnership();reply(m.id,{status:'CLOSED'});}
  else if(m.op==='lose'){await client.end();reply(m.id,{status:'SESSION_CLOSED'});}
  else if(m.op==='expire'){
   const s=await owned.read(),w=s.deadlines.window;
   reply(m.id,await ownedSystemActions(owned,clock).expireDeadline(m.windowId??w.id,m.decisionId??w.decisions[0].id));
  }else if(m.op==='manualPass'){
   const s=await owned.read();reply(m.id,await owned.executeAuthoritativeMutation({commandId:m.commandId,expectedVersion:s.version,apply:g=>core.passPreparation(g,'p1')}));
  }else if(m.op==='presence'){await ownedSystemActions(owned,clock).setConnected('p1',!!m.connected,m.operationId);reply(m.id,{status:'APPLIED'});}
  else if(m.op==='resolve'){await ownedSystemActions(owned,clock).resolve(m.operationId);reply(m.id,{status:'RESOLVED'});}
  else if(m.op==='adminResume'){
   const g=await owned.read();reply(m.id,await ownedSystemActions(owned,clock).resume({gameId:g.id,expectedVersion:g.version,confirmation:resumeConfirmation(g.id,g.version)},m.operationId));
  }
  else if(m.op==='recover'){reply(m.id,await ownedSystemActions(owned,clock).recover());}
  else if(m.op==='project'){reply(m.id,core.projectGameView(await owned.read(),m.playerId));}
  else if(m.op==='transportTrace'){
   const hub=new ConnectionHub(),gateway=new RealtimeGateway(ownedGameService(owned,hub,clock),hub),frames={p1:[],p2:[],p3:[],replacement:[]};
   const principal=pid=>({gameId:owned.gameId,playerId:pid});
   const socket=key=>({send:raw=>frames[key].push(JSON.parse(raw))});
   const a=await gateway.connect(principal('p1'),socket('p1'));
   await gateway.connect(principal('p2'),socket('p2'));await gateway.connect(principal('p3'),socket('p3'));
   const state=await owned.read(),envelope={gameId:owned.gameId,playerId:'p1',commandId:'private-refusal',expectedGameVersion:state.version,command:{type:'PASS_PREPARATION',payload:{}}};
   const refused=await gateway.receive(principal('p1'),JSON.stringify(envelope),a);gateway.sendResult(principal('p1'),a,refused);
   await gateway.connect(principal('p1'),socket('replacement'));const oldIndex=frames.p1.length;
   const revoked=await gateway.receive(principal('p1'),JSON.stringify(envelope),a);gateway.sendResult(principal('p1'),a,revoked);
   await gateway.disconnect(principal('p1'),a);
   reply(m.id,{frames,oldIndex,refused:{ok:refused.ok,code:refused.code},revoked:{ok:revoked.ok,code:revoked.code}});
  }
  else if(m.op==='facts'){reply(m.id,{pid:process.pid});}
  else if(m.op==='raw'){
   let c,close=false;
   if(m.use==='inspector'){inspector??=await connect('inspector');c=inspector;}
   else if(m.use==='owned')c=client;
   else if(m.use==='new'){c=await connect();close=true;}
   else {rawClient??=await connect();c=rawClient;}
   try{const r=await c.query(m.sql,m.params??[]);reply(m.id,{status:'OK',rows:r.rows,rowCount:r.rowCount});}
   finally{if(close)await c.end();}
  }else if(m.op==='attack'){
   const sql=attacks[m.kind];if(!sql)throw Error('UNKNOWN_ATTACK');
   try{await client.query('BEGIN');await client.query(sql);await client.query('ROLLBACK');reply(m.id,{status:'BYPASS_ALLOWED'});}
   catch(e){await client.query('ROLLBACK').catch(()=>{});reply(m.id,{status:e.code==='42501'?'DENIED':'NOT_PROVED',code:e.code});}
  }else throw Error('UNKNOWN_OPERATION');
 }catch(e){reply(m.id,{status:'ERROR',code:/^[A-Z0-9_]+$/.test(e?.code??'')?e.code:'HARNESS_FAILURE'});}
});
async function close(){await Promise.allSettled([...connections].map(c=>c.end()));process.exit();}
process.on('disconnect',()=>{void close();});
