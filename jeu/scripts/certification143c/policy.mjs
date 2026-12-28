// Pure policy. Importing this file does not start a process or inspect the environment.
import {resolve, relative, isAbsolute} from 'node:path';
export const ROOT=resolve(import.meta.dirname,'../..');
export const ORDER=['K08','K01','K02','K03','K04','K05','K06','K07','K09'];
export const PORTS=Object.freeze({server:3102,client:5174});
export const PROTECTED=Object.freeze([3000,3001,5173,5432,5543]);
export function requireValue(value,code){if(!value)throw Error(code);}
export function inside(parent,target){const r=relative(resolve(parent),resolve(target));return r!==''&&!r.startsWith('..')&&!isAbsolute(r);}
export function runPath(id){requireValue(typeof id==='string'&&/^c143-[a-z0-9]{8,40}$/.test(id),'CERT_RUN_ID_INVALID');return resolve(ROOT,'artifacts/step143C',id);}
export function validateApproval(a,id,step,now=Date.now()){
 requireValue(a?.schema===1&&a.runId===id&&ORDER.includes(step)&&Array.isArray(a.commands)&&a.commands.every(k=>ORDER.includes(k))&&a.commands.includes(step),'CERT_APPROVAL_REQUIRED');
 requireValue(typeof a.reference==='string'&&/^[A-Za-z0-9_-]{4,80}$/.test(a.reference),'CERT_APPROVAL_REFERENCE_REQUIRED');
 requireValue(Number.isFinite(Date.parse(a.expiresAt))&&Date.parse(a.expiresAt)>now,'CERT_APPROVAL_EXPIRED');
 for(const k of ['privateDestinationApproved','retentionApproved','cleanupApproved','installedToolsApproved'])requireValue(a[k]===true,'CERT_APPROVAL_INCOMPLETE');
 requireValue(a.retention==='retain-private-until-reviewed'&&a.destination==='artifacts/step143C/'+id,'CERT_DESTINATION_NOT_APPROVED');
 if(['K03','K04','K05','K06','K07'].includes(step)){
  requireValue(a.loopback3102And5174Approved===true,'CERT_NETWORK_NOT_APPROVED');
  if(step==='K03')requireValue(a.ephemeralLoopbackApproved===true,'CERT_EPHEMERAL_NOT_APPROVED');
  if(step!=='K03')requireValue(a.chromeBackgroundTrafficLimitationAccepted===true,'CERT_CHROME_SCOPE_UNRESOLVED');
 }
 return true;
}
const osKeys=['SystemRoot','WINDIR','COMSPEC','PATH','PATHEXT','USERPROFILE','LOCALAPPDATA','PROGRAMFILES','PROGRAMFILES(X86)','PROGRAMW6432'];
const extraKeys=new Set(['ANT_141Z_HANDOFF','ANT_141Z_CAMPAIGN','ANT_EXPIRATION142_HANDOFF','ANT_EXPIRATION142_PHASE','ANT_EXPIRATION142_SCENARIO','ANT_EXPIRATION142_MODE','ANT_ISOLATED_CREATE_GAME','ANT_ISOLATED_SCHEDULER']);
export function childEnvironment(parent,context,extra={}){
 requireValue(context!==null&&typeof context==='object'&&typeof context.id==='string'&&typeof context.directory==='string'&&typeof context.step==='string','CERT_CONTEXT_INVALID');
 const env={};
 // No spread of the inherited environment, no NODE_OPTIONS/NODE_PATH, proxy, PG or credential variables.
 for(const name of osKeys){const key=Object.keys(parent).find(k=>k.toUpperCase()===name.toUpperCase());if(key&&typeof parent[key]==='string')env[name]=parent[key];}
 requireValue(context?.directory===runPath(context.id)&&/^K0[1-7]$/.test(context.step),'CERT_CONTEXT_INVALID');
 const stepDir=resolve(context.directory,context.step);
 Object.assign(env,{ANT_CERT_RUN_ID:context.id,ANT_CERT_STEP:context.step,ANT_CERT_RUN_DIR:context.directory,
  ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174',
  TMP:resolve(stepDir,'tmp'),TEMP:resolve(stepDir,'tmp'),TMPDIR:resolve(stepDir,'tmp'),CI:'1',NO_COLOR:'1',PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1',TSX_DISABLE_CACHE:'1'});
 for(const [key,value]of Object.entries(extra)){
  if(['ANT_ISOLATED','ANT_ISOLATED_STORAGE','ANT_ISOLATED_CATALOGUE','ANT_ISOLATED_SERVER_PORT','ANT_ISOLATED_CLIENT_PORT'].includes(key)){requireValue(value===env[key],'CERT_TARGET_REFUSED');continue;}
  requireValue(extraKeys.has(key)&&typeof value==='string','CERT_ENV_OVERRIDE_REFUSED');
  if(key.endsWith('_HANDOFF'))requireValue(inside(env.TMP,value),'CERT_HANDOFF_OUTSIDE_RUN');
  if(['ANT_ISOLATED_CREATE_GAME','ANT_ISOLATED_SCHEDULER'].includes(key))requireValue(['0','1'].includes(value),'CERT_FLAG_INVALID');
  env[key]=value;
 }
 return env;
}

// Legacy full campaigns keep their order; a local approval/state cannot enter that protocol.
export function fullCampaignAllowed(approval,owner){
 requireValue(approval?.campaignType===undefined||approval.campaignType==='complete','CERT_CAMPAIGN_TYPE_MISMATCH');
 if(owner)requireValue(owner.campaignType===undefined||owner.campaignType==='complete','CERT_CAMPAIGN_TYPE_MISMATCH');
 return ORDER;
}
