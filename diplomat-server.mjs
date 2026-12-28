// Test-only deterministic entropy. Same isolated memory server, real engine,
// catalogue and protocol. No fabricated identities, resources, cards or results.
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
const seed=133;
let h,directory,file,stopping=false;
async function stop(){
  if(stopping)return;stopping=true;
  try{await h?.close();}finally{
    if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-isolated-diplomat141-')){
      if(file===join(directory,'sessions.json'))await unlink(file).catch(()=>{});
      await rmdir(directory).catch(()=>{});
    }
  }
}
try{
  h=await createIsolatedServer(process.env,{token:()=>randomBytes(24).toString('hex'),seed:()=>seed,random:()=>0.999999});
  if(h.config.catalogue!=='official'||!h.config.createGame||!process.send)throw new Error('TEST_FIXTURE_OPT_IN_REQUIRED');
  await h.listen();const sessions=await h.createGame(`isolated-browser-diplomat141-${randomUUID()}`);
  directory=await mkdtemp(join(tmpdir(),'ant-isolated-diplomat141-'));file=join(directory,'sessions.json');
  await writeFile(file,JSON.stringify(sessions),{flag:'wx',mode:0o600});
  process.on('message',message=>{if(message?.type==='ANT_ISOLATED_STOP')void stop().finally(()=>{if(process.connected)process.disconnect();});});
  process.once('SIGINT',()=>void stop());process.once('SIGTERM',()=>void stop());
  process.send({type:'ANT_ISOLATED_READY',sessionsFile:file});
}catch{await stop();process.exitCode=1;if(process.connected)process.disconnect();}
