// No command is authorized by the presence of this file. See authorization.example.json.
import {readFile,mkdir,open,unlink,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {ROOT,ORDER,runPath,requireValue,validateApproval,childEnvironment,fullCampaignAllowed} from './policy.mjs';
import {checkedPath,makeDirectory,exclusiveJSON,readJSON} from './files.mjs';
import {sourceManifest,sameManifest} from './manifest.mjs';
const [step,id,...rest]=process.argv.slice(2);
async function deadline(p,ms){let t;try{return await Promise.race([p.then(value=>({done:true,value})),new Promise(r=>{t=setTimeout(()=>r({done:false}),ms);})]);}finally{clearTimeout(t);}}
async function main(){
 requireValue(rest.length===0&&ORDER.includes(step),'CERT_USAGE_REFUSED');
 const directory=runPath(id);
 // No auto-approval or prompt, and no output directory is created before this check.
 const approval=await readJSON(ROOT,resolve(ROOT,'scripts/certification143c/authorization.local.json'));
 fullCampaignAllowed(approval);validateApproval(approval,id,step);
 const parent=resolve(ROOT,'artifacts/step143C');await checkedPath(ROOT,resolve(ROOT,'artifacts'));
 try{await mkdir(parent);}catch(e){if(e.code!=='EEXIST')throw e;}await checkedPath(ROOT,parent);
 // One campaign at a time. An abandoned lock remains a STOP; never reclaim by PID/port.
 const lockPath=resolve(parent,'active.lock');const lock=await open(lockPath,'wx',0o600);
 let finished=false,releaseSafe=true,ownedRunner,runnerEnded=false,runnerExit;
 try{
  await lock.writeFile(JSON.stringify({runId:id,step,pid:process.pid}));
  if(step==='K08'){
   await makeDirectory(ROOT,directory); // Collision refuses; no recursive mkdir of a run.
   await exclusiveJSON(ROOT,resolve(directory,'owner.json'),{schema:1,runId:id,approvalReference:approval.reference,retention:approval.retention});
   await exclusiveJSON(ROOT,resolve(directory,'manifest-before.json'),await sourceManifest());
   await exclusiveJSON(ROOT,resolve(directory,'K08.result.json'),{status:'PREPARED',executedTests:false});finished=true;return;
  }
  const owner=await readJSON(ROOT,resolve(directory,'owner.json'));requireValue(owner.runId===id&&owner.schema===1,'CERT_OWNER_REQUIRED');fullCampaignAllowed(approval,owner);
  const index=ORDER.indexOf(step);for(const previous of ORDER.slice(0,index)){
   const result=await readJSON(ROOT,resolve(directory,previous+'.result.json'));requireValue(['PREPARED','PASSED'].includes(result.status),'CERT_PRIOR_STEP_NOT_PASSED');
  }
  const before=await readJSON(ROOT,resolve(directory,'manifest-before.json'));
  const current=await sourceManifest();requireValue(sameManifest(before,current),'CERT_SOURCE_FREEZE_CHANGED');
  if(step==='K09'){
   await exclusiveJSON(ROOT,resolve(directory,'manifest-after.json'),current);
   await exclusiveJSON(ROOT,resolve(directory,'K09.result.json'),{status:'PASSED',meaning:'SOURCE_LIST_IDENTICAL_ONLY; NO_GO_GRANTED'});finished=true;return;
  }
  const stepDir=resolve(directory,step);await makeDirectory(ROOT,stepDir);
  for(const name of ['tmp','cache','proofs','processes'])await makeDirectory(ROOT,resolve(stepDir,name));
  const plan=await readJSON(ROOT,resolve(ROOT,'scripts/certification143c/commands.json'));const args=[...plan[step].args];
  // Installed CLI only; no shell, npx, installation, download or caller-supplied argument.
  const executableScript=resolve(ROOT,args[0]);await readFile(executableScript);args[0]=executableScript;
  if(step==='K01'||step==='K03')args.push('--config',resolve(ROOT,'scripts/certification143c/vitest.config.mjs'));
  if(['K04','K05','K06','K07'].includes(step))args.push('--config',resolve(ROOT,'scripts/certification143c/playwright.config.mjs'));
  const env=childEnvironment(process.env,{id,step,directory});
  const child=spawn(process.execPath,args,{cwd:ROOT,env,windowsHide:true,stdio:['ignore','pipe','pipe']});ownedRunner=child;
  let ended=false,code=null;
  const exited=new Promise(done=>{const finish=value=>{if(ended)return;ended=true;runnerEnded=true;code=value;done(value);};child.once('exit',finish);child.on('error',()=>{releaseSafe=false;if(child.pid===undefined)finish(-1);});});
  runnerExit=exited;
  child.stdout.resume();child.stderr.resume(); // Raw assertion/errors may include views: never forward or persist them.
  await exclusiveJSON(ROOT,resolve(stepDir,'runner.json'),{pid:child.pid??null,step});
  let interrupted=false;const interrupt=()=>{interrupted=true;};process.on('SIGINT',interrupt);process.on('SIGTERM',interrupt);
  let result;
  try{
   const maximum=step==='K04'?2700000:900000;const start=Date.now();
   while(!ended&&!interrupted&&Date.now()-start<maximum)await deadline(exited,250);
   if(!ended){releaseSafe=false;try{child.kill();}catch{}await deadline(exited,5000);}
   let clean=ended&&releaseSafe;
   if(step>='K04'&&step<='K07'){
    const entries=await readdir(await checkedPath(ROOT,resolve(stepDir,'processes')));
    for(const file of entries.filter(f=>f.endsWith('.cleanup.json'))){const v=await readJSON(ROOT,resolve(stepDir,'processes',file));if(v.incomplete)clean=false;}
    for(const file of entries.filter(f=>f.endsWith('.start.json')))if(!entries.includes(file.replace('.start.json','.exit.json')))clean=false;
    if(!entries.some(f=>f.endsWith('.cleanup.json')))clean=false;
    const native=await readJSON(ROOT,resolve(stepDir,'browser-result.json'));
    if(native.status!=='passed'||native.errors!==0||native.counts.skipped||native.counts.failed||native.counts.timedOut||native.counts.interrupted)code=-1;
   }
   releaseSafe=releaseSafe&&clean;
   result={status:code===0&&clean&&!interrupted?'PASSED':'FAILED',exitCode:code,cleanupComplete:clean,
    logs:'RAW_OUTPUT_DISCARDED',retention:'PRIVATE; temporary residue retained, never recursively removed',noGoGranted:true};
   await exclusiveJSON(ROOT,resolve(directory,step+'.result.json'),result);
  }finally{process.off('SIGINT',interrupt);process.off('SIGTERM',interrupt);}
  requireValue(result.status==='PASSED','CERT_STEP_FAILED');finished=true;
 }finally{
  if(ownedRunner&&!runnerEnded){releaseSafe=false;try{ownedRunner.kill();}catch{} if(runnerExit)await deadline(runnerExit,5000); }
  await lock.close();
  // A failure retains the lock and evidence. No stale PID kill or broad cleanup is provided.
  if(finished&&releaseSafe)await unlink(await checkedPath(ROOT,lockPath));
 }
}
const execution=step==='--local'?import('./local-runtime.mjs').then(m=>m.runLocal(id,rest)):main();
execution.catch(error=>{
 const safe=error?.certificationCode;
 console.error(typeof safe==='string'&&/^CERT_[A-Z_]+$/.test(safe)?safe:'CERTIFICATION_STOP: approval, precondition, execution or cleanup failed; inspect private run metadata.');
 if(safe==='CERT_EXPECTED_SOURCE_MISSING'&&typeof error.source==='string')console.error('Expected source missing: '+error.source);
 process.exitCode=1;
});
