// PREPARED ONLY. Launched exclusively by run.mjs AFTER separate PG authorization.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {OwnedGamePersistence} from '../../apps/server/src/ownership143b.ts';
import {createGame} from '../../packages/game-core/src/index.ts';
if(!process.send||process.env.ANT_143B_PG_TEST_AUTHORIZATION!=='SEPARATELY_APPROVED')throw Error('PG_TEST_NOT_AUTHORIZED');
const requireServer=createRequire(new URL('../../apps/server/package.json',import.meta.url));
let owned,client,session,rollbackNext=false;
const reply=(id,result)=>process.send?.({id,result});
const denySql={
 snapshot:"UPDATE ant_private.ant_game_snapshot SET version=version+1",
 fencing:"UPDATE ant_private.ant_game_ownership SET generation=generation+1",
 ledger:"UPDATE ant_private.ant_game_snapshot SET state_json=jsonb_set(state_json,'{processedCommands}','[]')",
 audit:"DELETE FROM ant_private.ant_game_event",
 truncate:"TRUNCATE ant_private.ant_game_snapshot",
 migration:"CREATE TABLE ant_private.forbidden_runtime_ddl(id integer)",
 escalation:"SET ROLE ant_143b_storage_owner",
};
process.on('message',async m=>{
 try{
  if(m.op==='acquire'){
   owned=await OwnedGamePersistence.acquireOwnership(async()=>{
    const config=JSON.parse(readFileSync(process.env.ANT_143B_TEST_CREDENTIAL_FILE,'utf8'));
    if(config.host!=='127.0.0.1'||config.port!==5543||config.database!=='ant_143b_dev'||config.user!=='ant_143b_runtime')throw Error('TARGET_FORBIDDEN');
    const {Client}=requireServer('pg');client=new Client({...config,connectionTimeoutMillis:3000});await client.connect();
    const identity=(await client.query("select current_database() as db,current_setting('port') as port,session_user as role")).rows[0];
    // data_directory is not exposed to a hardened runtime; do NOT grant access to it.
    // The operator must supply an independent privileged target identity proof.
    if(identity.db!=='ant_143b_dev'||identity.port!=='5543'||identity.role!=='ant_143b_runtime')throw Error('TARGET_FORBIDDEN');
    session={
     async query(sql,p){const r=await client.query(sql,[...p]);if(rollbackNext&&sql.includes('ant_api.commit_game')){rollbackNext=false;throw Error('TEST_ROLLBACK_AFTER_MUTATION');}return {rows:r.rows,rowCount:r.rowCount??0};},
     end:()=>client.end(),onFailure:f=>{client.on('error',f);client.on('end',f);}
    };return session;
   },m.gameId);reply(m.id,{status:'ACTIVE',pid:process.pid});
  }else if(m.op==='create'){await owned.create(createGame(m.gameId));reply(m.id,{status:'CREATED'});}
  else if(m.op==='mutate'){rollbackNext=!!m.rollback;reply(m.id,await owned.executeAuthoritativeMutation({commandId:m.commandId,expectedVersion:m.version,apply:g=>({...g,version:g.version+1})}));}
  else if(m.op==='verify'){await owned.verifyOwnership();reply(m.id,{status:'ACTIVE'});}
  else if(m.op==='summary'){const g=await owned.read();reply(m.id,{version:g?.version,processedCount:g?.processedCommands.length});}
  else if(m.op==='release'){await owned.releaseOwnership();reply(m.id,{status:'CLOSED'});}
  else if(m.op==='lose'){await client.end();reply(m.id,{status:'SESSION_CLOSED'});}
  else if(m.op==='attack'){
   const sql=denySql[m.kind];if(!sql)throw Error('UNKNOWN_ATTACK');
   try{await client.query('BEGIN');await client.query(sql);await client.query('ROLLBACK');reply(m.id,{status:'BYPASS_ALLOWED'});}
   catch(e){await client.query('ROLLBACK').catch(()=>{});reply(m.id,{status:e.code==='42501'?'DENIED':'NOT_PROVED',code:e.code});}
  }else throw Error('UNKNOWN_OPERATION');
 }catch(e){reply(m.id,{status:'ERROR',code:typeof e?.code==='string'?e.code:'HARNESS_FAILURE'});}
});
process.on('disconnect',()=>{void client?.end().catch(()=>{}).finally(()=>process.exit());});
