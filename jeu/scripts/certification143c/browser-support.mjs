// Certification-only adapter. Legacy browser commands now refuse before binding a port.
import {spawn as nativeSpawn} from 'node:child_process';
import {mkdirSync,lstatSync,realpathSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,relative,sep,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {ROOT,runPath,inside,requireValue,childEnvironment} from './policy.mjs';
const owned=new Map();
function checked(target){
 requireValue(inside(ROOT,target),'CERT_PATH_OUTSIDE_ROOT');let at=ROOT;
 for(const part of relative(ROOT,target).split(sep)){at=resolve(at,part);requireValue(!lstatSync(at).isSymbolicLink()&&realpathSync(at).toLowerCase()===at.toLowerCase(),'CERT_PATH_REDIRECTED');}
 return target;
}
export function context(){
 const id=process.env.ANT_CERT_RUN_ID,step=process.env.ANT_CERT_STEP,directory=runPath(id);
 requireValue(directory===process.env.ANT_CERT_RUN_DIR&&/^K0[4-7]$/.test(step),'CERT_BROWSER_CONTEXT_REQUIRED');
 checked(directory);const marker=JSON.parse(readFileSync(checked(resolve(directory,'owner.json')),'utf8'));
 requireValue(marker.runId===id&&marker.schema===1,'CERT_OWNER_REQUIRED');
 const stepDir=checked(resolve(directory,step));checked(resolve(stepDir,'tmp'));
 for(const [key,value]of Object.entries({ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'}))requireValue(process.env[key]===value,'CERT_TARGET_REFUSED');
 requireValue(resolve(process.env.TMP??'')===resolve(stepDir,'tmp')&&resolve(process.env.TEMP??'')===resolve(stepDir,'tmp'),'CERT_TEMP_REFUSED');
 return {id,step,directory,stepDir};
}
export function certificationFolder(...parts){
 const c=context();requireValue(parts.length>0&&parts.every(p=>typeof p==='string'&&/^[a-zA-Z0-9_-]+$/.test(p)),'CERT_PROOF_NAME_INVALID');
 let folder=checked(resolve(c.stepDir,'proofs'));
 for(let i=0;i<parts.length;i++){
  folder=resolve(folder,parts[i]);
  if(i===parts.length-1){mkdirSync(folder);checked(folder);} // EEXIST is a collision, never reuse a prior proof folder.
  else {if(!existsSync(folder))mkdirSync(folder);checked(folder);}
 }
 return folder;
}
function record(c,id,event,data){writeFileSync(resolve(checked(resolve(c.stepDir,'processes')),id+'.'+event+'.json'),JSON.stringify(data),{flag:'wx',mode:0o600});}
const allowedScripts=['scripts/isolated-client.mjs','scripts/isolated-server.mjs','tests/browser/mechanic-server.mjs','tests/browser/diplomat-server.mjs'];
const allowedHosts=['tests/browser/campaign-server141.test.mjs','tests/browser/expirations142.test.mjs'];
export function spawnOwned(executable,args,options){
 const c=context();requireValue(executable===process.execPath&&resolve(options.cwd)===ROOT&&options.shell!==true,'CERT_CHILD_REFUSED');
 let actual=[...args];
 if(actual[0]==='--import')requireValue(actual.length===3&&actual[1]==='tsx'&&allowedScripts.some(p=>resolve(ROOT,p)===resolve(actual[2])),'CERT_SCRIPT_REFUSED');
 else {
  requireValue(resolve(actual[0])===resolve(ROOT,'node_modules/vitest/vitest.mjs')&&actual[1]==='run'&&allowedHosts.includes(actual[2])&&actual.length===5&&actual[3]==='--maxWorkers'&&actual[4]==='1','CERT_HOST_REFUSED');
  actual.push('--config',resolve(ROOT,'scripts/certification143c/vitest.config.mjs'),'--no-file-parallelism');
 }
 const extras={};for(const [key,value]of Object.entries(options.env??{}))if(key.startsWith('ANT_')&&!key.startsWith('ANT_CERT_'))extras[key]=value;
 const env=childEnvironment(process.env,c,extras);
 const child=nativeSpawn(process.execPath,actual,{cwd:ROOT,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
 const id=randomUUID();const entry={child,c,id,done:false,code:null,forced:false,handoff:env.ANT_141Z_HANDOFF??env.ANT_EXPIRATION142_HANDOFF};owned.set(child,entry);
 const originalKill=child.kill.bind(child);child.kill=(...args)=>{entry.forced=true;return originalKill(...args);};
 entry.exited=new Promise(done=>{
  const finish=code=>{if(entry.done)return;entry.done=true;entry.code=code;try{record(c,id,'exit',{pid:child.pid??null,code});}catch{entry.recordFailed=true;}done(code);};
  child.once('exit',finish);child.on('error',()=>{entry.processError=true;if(child.pid===undefined)finish(-1);});
 });
 record(c,id,'start',{pid:child.pid??null,kind:actual[0]==='--import'?'dedicated-node':'vitest-host'});
 child.stdout?.resume();child.stderr?.resume();return child;
}
async function bounded(p,ms){let timer;try{return await Promise.race([p.then(value=>({done:true,value})),new Promise(r=>{timer=setTimeout(()=>r({done:false}),ms);})]);}finally{clearTimeout(timer);}}
async function stop(entry){
 if(entry.done)return;
 // Request only our exact child's own stop endpoint; never discover/kill by port or PID.
 try{if(entry.handoff){const path=resolve(checked(entry.handoff),'stop');if(!existsSync(path))writeFileSync(path,'',{flag:'wx',mode:0o600});}}catch{entry.graceFailed=true;}
 if(entry.child.connected){try{entry.child.send({type:'ANT_ISOLATED_STOP'},()=>{});}catch{}}
 if((await bounded(entry.exited,10000)).done)return;
 entry.forced=true;try{entry.child.kill();}catch{}
 if(!(await bounded(entry.exited,5000)).done)throw Error('CERT_CHILD_STOP_INCOMPLETE');
}
export async function waitOwnedExit(child){
 const entry=owned.get(child);requireValue(entry,'CERT_UNOWNED_CHILD');
 const result=await bounded(entry.exited,10000);if(result.done)return result.value;
 await stop(entry);throw Error('CERT_CHILD_STOP_TIMEOUT');
}
export function installCertification(test){
 context(); // Refuse during test discovery, before browser fixtures or port checks.
 test.beforeEach(()=>{context();});
 test.afterEach(async({},info)=>{
  info.setTimeout(60000);const c=context();
  const results=await Promise.allSettled([...owned.values()].map(stop));
  const incomplete=results.some(r=>r.status==='rejected')||[...owned.values()].some(e=>!e.done||e.forced||e.recordFailed||e.graceFailed||e.processError);
  const name=randomUUID();record(c,name,'cleanup',{incomplete,children:owned.size});owned.clear();
  requireValue(!incomplete,'CERT_CLEANUP_INCOMPLETE');
 });
}
