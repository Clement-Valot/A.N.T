// C6 pure validation tests: qualified source-text reads only; all tested I/O, handles and timers are doubles.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {ROOT,runPath,validateApproval,childEnvironment,inside,PROTECTED} from './policy.mjs';
const id='c143-test0001',directory=runPath(id),context={id,directory,step:'K04'};
const approval={schema:1,runId:id,reference:'test-only',expiresAt:'2099-01-01T00:00:00Z',commands:['K01','K03','K04'],destination:'artifacts/step143C/'+id,retention:'retain-private-until-reviewed',privateDestinationApproved:true,retentionApproved:true,cleanupApproved:true,installedToolsApproved:true,loopback3102And5174Approved:true,ephemeralLoopbackApproved:true,chromeBackgroundTrafficLimitationAccepted:true};
test('missing, expired or wrong scope approval refuses',()=>{assert.throws(()=>validateApproval({},id,'K04',0));assert.throws(()=>validateApproval({...approval,expiresAt:'1970-01-01'},id,'K04',1));assert.throws(()=>validateApproval(approval,id,'K07',0));});
test('browser and ephemeral network require separate approval',()=>{assert.throws(()=>validateApproval({...approval,ephemeralLoopbackApproved:false},id,'K03',0));assert.throws(()=>validateApproval({...approval,chromeBackgroundTrafficLimitationAccepted:false},id,'K04',0));});
test('traversal, historical directories and absolute run paths refuse',()=>{for(const x of ['../step142J','C:/ANT','c143-../bad','c143-ABCDEF12'])assert.throws(()=>runPath(x));assert.equal(inside(directory,resolve(ROOT,'artifacts/step142J')),false);});
test('secret, proxy and loader environment values do not propagate',()=>{const e=childEnvironment({PATH:'trusted-path',PGPASSWORD:'do-not-copy',DATABASE_URL:'do-not-copy',NODE_OPTIONS:'do-not-copy',NODE_PATH:'do-not-copy',HTTPS_PROXY:'do-not-copy',ANT_PORT:'3000',AWS_SECRET_ACCESS_KEY:'do-not-copy'},context);assert.equal(e.PATH,'trusted-path');assert.equal(JSON.stringify(e).includes('do-not-copy'),false);assert.equal(e.ANT_ISOLATED_STORAGE,'memory');});
test('protected and arbitrary ports and persistent storage refuse',()=>{for(const p of [...PROTECTED,9999])assert.throws(()=>childEnvironment({},context,{ANT_ISOLATED_SERVER_PORT:String(p)}));assert.throws(()=>childEnvironment({},context,{ANT_ISOLATED_STORAGE:'postgres'}));});
test('handoff outside the owned temporary directory refuses',()=>{assert.throws(()=>childEnvironment({},context,{ANT_141Z_HANDOFF:resolve(ROOT,'artifacts/step141Z')}));assert.throws(()=>childEnvironment({},context,{DATABASE_URL:'anything'}));});


// C6: actual validation code, isolated in VM modules with an in-memory filesystem,
// fake child handles and a manually advanced timer queue. Never import run.mjs.
import {readFile} from 'node:fs/promises';
import * as paths from 'node:path';
import {createHash} from 'node:crypto';
import {EventEmitter} from 'node:events';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';
const inspectedNames=['policy.mjs','files.mjs','manifest.mjs','browser-support.mjs'];
const moduleTexts=Object.fromEntries(await Promise.all(inspectedNames.map(async name=>[name,await readFile(new URL(name,import.meta.url),'utf8')])));
const inventory=JSON.parse(await readFile(new URL('sources.json',import.meta.url),'utf8'));
function fixture(){
 const root=resolve('C:/C6-VIRTUAL-ONLY'),nodes=new Map(),calls=[],timers=new Map(),children=[];
 let serial=0,timerId=0;
 const error=code=>Object.assign(Error(code),{code});
 function dir(path){path=resolve(path);if(nodes.has(path))return;const parent=paths.dirname(path);if(parent!==path)dir(parent);nodes.set(path,{kind:'dir'});}
 function file(path,text='test-source'){path=resolve(path);dir(paths.dirname(path));nodes.set(path,{kind:'file',text,mtimeMs:1});}
 function get(path){path=resolve(path);const n=nodes.get(path);if(!n)throw error('ENOENT');return n;}
 const stat=path=>{const n=get(path);return {isSymbolicLink:()=>n.kind==='link',isFile:()=>n.kind==='file',isDirectory:()=>n.kind==='dir',size:Buffer.byteLength(n.text??''),mtimeMs:n.mtimeMs??1};};
 const realpath=path=>{path=resolve(path);const n=get(path);return n.kind==='link'?n.target:path;};
 const read=(path,encoding)=>{calls.push(['read',resolve(path)]);const n=get(path);if(n.kind!=='file')throw error('EISDIR');return encoding?n.text:Buffer.from(n.text);};
 const write=(path,text,options={})=>{path=resolve(path);calls.push(['write',path]);if(options.flag==='wx'&&nodes.has(path))throw error('EEXIST');get(paths.dirname(path));file(path,String(text));};
 const mkdir=path=>{path=resolve(path);calls.push(['mkdir',path]);if(nodes.has(path))throw error('EEXIST');get(paths.dirname(path));nodes.set(path,{kind:'dir'});};
 const readdir=path=>{path=resolve(path);calls.push(['readdir',path]);get(path);return [...nodes].filter(([p])=>p!==path&&paths.dirname(p)===path).map(([p,n])=>({name:paths.basename(p),isDirectory:()=>n.kind==='dir',isSymbolicLink:()=>n.kind==='link'}));};
 dir(root);for(const d of ['apps/client/src','apps/server/src','packages/game-core/src','packages/game-data/src','packages/protocol/src','scripts/certification143c'])dir(resolve(root,d));
 const asyncFs={lstat:async p=>stat(p),realpath:async p=>realpath(p),readFile:async(p,e)=>read(p,e),writeFile:async(...args)=>write(...args),mkdir:async p=>mkdir(p),stat:async p=>stat(p),readdir:async p=>readdir(p)};
 const syncFs={mkdirSync:mkdir,lstatSync:stat,realpathSync:realpath,readFileSync:read,writeFileSync:write,existsSync:p=>nodes.has(resolve(p))};
 const fakeProcess={env:{},execPath:'FAKE-NODE-NO-EXECUTION'};
 function child(){
  const c=new EventEmitter();Object.assign(c,{pid:'FAKE-HANDLE-'+children.length,connected:true,mode:'graceful',kills:0,stops:0,stdout:{resume(){}},stderr:{resume(){}}});
  c.send=(_message,callback)=>{c.stops++;callback?.();if(c.mode==='graceful')c.emit('exit',0);};
  c.kill=()=>{c.kills++;if(c.mode==='forced')c.emit('exit',1);return true;};children.push(c);return c;
 }
 const context=createContext({process:fakeProcess,setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)});
 const modules=new Map();
 const builtins={'node:path':paths,'node:crypto':{createHash,randomUUID:()=> 'fake-'+(++serial)},'node:fs/promises':asyncFs,'node:fs':syncFs,'node:child_process':{spawn:child}};
 async function load(name){
  if(modules.has(name))return modules.get(name);
  let m;
  if(Object.hasOwn(builtins,name)){const values=builtins[name];m=new SyntheticModule(Object.keys(values),function(){for(const [k,v]of Object.entries(values))this.setExport(k,v);},{context});}
  else {assert.ok(inspectedNames.includes(name),'Unqualified module import refused: '+name);m=new SourceTextModule(moduleTexts[name],{context,identifier:resolve(root,'scripts/certification143c',name),initializeImportMeta:meta=>{meta.dirname=resolve(root,'scripts/certification143c');}});}
  modules.set(name,m);await m.link(specifier=>{assert.ok(Object.hasOwn(builtins,specifier)||/^\.\/[a-z-]+\.mjs$/.test(specifier),'Unqualified dependency refused');return load(specifier.startsWith('./')?specifier.slice(2):specifier);});return m;
 }
 async function use(name){const m=await load(name);if(m.status!=='evaluated')await m.evaluate();return m.namespace;}
 function sourceList(names){file(resolve(root,'scripts/certification143c/sources.json'),JSON.stringify(names));}
 async function flush(){for(let i=0;i<30;i++)await Promise.resolve();}
 async function tick(ms){await flush();for(const [id,t]of [...timers])if(t.ms===ms){timers.delete(id);t.fn();}await flush();}
 return {root,nodes,calls,dir,file,use,sourceList,asyncFs,fakeProcess,children,timers,flush,tick};
}

test('C6 P1-P4: independent authorization and run identifier refusals',()=>{
 assert.throws(()=>validateApproval(undefined,id,'K01',0),/CERT_APPROVAL_REQUIRED/);
 assert.throws(()=>validateApproval({...approval,expiresAt:'1970-01-01'},id,'K01',1),/CERT_APPROVAL_EXPIRED/);
 assert.throws(()=>validateApproval(approval,id,'K09',0),/CERT_APPROVAL_REQUIRED/);
 for(const candidate of ['',undefined,'../outside','c143-1234567'])assert.throws(()=>runPath(candidate),/CERT_RUN_ID_INVALID/);
});
test('C6 P4: a non-string RUN_ID must refuse before coercion',()=>{assert.throws(()=>runPath([id]),/CERT_RUN_ID_INVALID/);});
test('C6 P5: collision refuses without overwriting an owned proof',async()=>{
 const f=fixture(),api=await f.use('files.mjs'),target=resolve(f.root,'run');f.dir(target);f.file(resolve(target,'proof.json'),'original');
 await assert.rejects(api.makeDirectory(f.root,target),/EEXIST/);
 await assert.rejects(api.exclusiveJSON(f.root,resolve(target,'proof.json'),{overwrite:true}),/EEXIST/);
 assert.equal(f.nodes.get(resolve(target,'proof.json')).text,'original');
});
test('C6 P6: outside path refuses before any filesystem access',async()=>{
 const f=fixture(),api=await f.use('files.mjs');await assert.rejects(api.makeDirectory(f.root,resolve(f.root,'../OUTSIDE-FAKE')),/CERT_DIRECTORY_OUTSIDE_ROOT/);assert.equal(f.calls.length,0);
});
test('C6 P7: symbolic link and redirected canonical path refuse',async()=>{
 const f=fixture(),api=await f.use('files.mjs'),link=resolve(f.root,'redirect');f.nodes.set(link,{kind:'link',target:resolve(f.root,'../OUTSIDE-FAKE')});
 await assert.rejects(api.checkedPath(f.root,link),/CERT_LINK_REFUSED/);
 // Test canonical root redirection independently in a fresh VM.
 const g=fixture();g.nodes.set(g.root,{kind:'link',target:resolve(g.root,'../OTHER-FAKE')});await assert.rejects((await g.use('files.mjs')).checkedPath(g.root,g.root),/CERT_ROOT_REDIRECTED/);
});
test('C6 P8: missing expected source is identified, never silently omitted',async()=>{
 const f=fixture();f.sourceList(['apps/client/src/missing.ts']);const api=await f.use('manifest.mjs');
 await assert.rejects(api.sourceManifest(),e=>e.certificationCode==='CERT_EXPECTED_SOURCE_MISSING'&&e.source==='apps/client/src/missing.ts');
});
test('C6 P9: unlisted source refuses without reading its contents',async()=>{
 const f=fixture();f.sourceList(['apps/client/src/expected.ts']);f.file(resolve(f.root,'apps/client/src/expected.ts'));f.file(resolve(f.root,'apps/client/src/unlisted.ts'),'MUST-NOT-BE-READ');
 await assert.rejects((await f.use('manifest.mjs')).sourceManifest(),/CERT_UNLISTED_SOURCE/);assert.ok(!f.calls.some(([op,p])=>op==='read'&&p.endsWith('unlisted.ts')));
});
test('C6 manifest: source change alters the digest; change during read refuses',async()=>{
 const f=fixture(),name='apps/client/src/expected.ts',path=resolve(f.root,name);f.sourceList([name]);f.file(path,'one');const api=await f.use('manifest.mjs');
 const a=await api.sourceManifest();f.file(path,'two');const b=await api.sourceManifest();assert.equal(api.sameManifest(a,b),false);
 const g=fixture();g.sourceList([name]);g.file(resolve(g.root,name),'one');let reads=0;const original=g.asyncFs.stat;g.asyncFs.stat=async p=>({...await original(p),mtimeMs:++reads});
 await assert.rejects((await g.use('manifest.mjs')).sourceManifest(),/CERT_SOURCE_CHANGED_DURING_READ/);
});
test('C6 manifest: sensitive files and links are rejected before content reads',async()=>{
 for(const name of ['scripts/.env','scripts/secrets/test.json','scripts/certification143c/authorization.local.json']){
  const f=fixture();f.sourceList([name]);await assert.rejects((await f.use('manifest.mjs')).sourceManifest(),/CERT_PRIVATE_SOURCE_REFUSED/);assert.equal(f.calls.filter(([op])=>op==='read').length,1);
 }
 const f=fixture();f.sourceList(['scripts/fake.mjs']);f.nodes.set(resolve(f.root,'scripts/fake.mjs'),{kind:'link',target:resolve(f.root,'outside')});await assert.rejects((await f.use('manifest.mjs')).sourceManifest(),/CERT_LINK_REFUSED/);
});
test('C6 P10: fixed memory, ports and private temp; forbidden overrides refuse',()=>{
 const inherited={DATABASE_URL:'dummy',PGHOST:'dummy',pgpassword:'dummy',HTTP_PROXY:'dummy',HTTPS_PROXY:'dummy',ALL_PROXY:'dummy',NODE_OPTIONS:'dummy',NODE_PATH:'dummy'};
 const env=childEnvironment(inherited,context);assert.equal(env.ANT_ISOLATED_STORAGE,'memory');assert.equal(env.ANT_ISOLATED_SERVER_PORT,'3102');assert.equal(env.ANT_ISOLATED_CLIENT_PORT,'5174');assert.equal(env.TMP,resolve(directory,'K04/tmp'));
 for(const key of Object.keys(inherited)){assert.equal(env[key],undefined);assert.throws(()=>childEnvironment({},context,{[key]:'dummy'}),/CERT_ENV_OVERRIDE_REFUSED/);}
});
test('C6 essential context: missing fields produce a policy refusal',()=>{
 for(const bad of [undefined,null,{}, {id,directory}, {id,step:'K04'}])assert.throws(()=>childEnvironment({},bad),/CERT_CONTEXT_INVALID/);
});
test('C6 P11: historical destination cannot be approved',()=>{
 assert.throws(()=>validateApproval({...approval,destination:'artifacts/step142J'},id,'K04',0),/CERT_DESTINATION_NOT_APPROVED/);
});
async function browserFixture(){
 const f=fixture(),policy=await f.use('policy.mjs'),run=policy.runPath(id),ctx={id,directory:run,step:'K04'};
 f.dir(run);f.file(resolve(run,'owner.json'),JSON.stringify({schema:1,runId:id}));for(const d of ['tmp','proofs','processes'])f.dir(resolve(run,'K04',d));
 f.fakeProcess.env=policy.childEnvironment({},ctx);const api=await f.use('browser-support.mjs');let after;
 api.installCertification({beforeEach(){},afterEach(fn){after=fn;}});
 const spawn=()=>api.spawnOwned(f.fakeProcess.execPath,['--import','tsx',resolve(f.root,'scripts/isolated-server.mjs')],{cwd:f.root,env:f.fakeProcess.env});
 return {...f,api,spawn,cleanup:()=>after({}, {setTimeout(){}})};
}
test('C6 P12: an exterior handle is refused without send, kill or timer',async()=>{
 const f=await browserFixture();let touched=0;await assert.rejects(f.api.waitOwnedExit({send(){touched++;},kill(){touched++;}}),/CERT_UNOWNED_CHILD/);assert.equal(touched,0);assert.equal(f.timers.size,0);
});
test('C6 cleanup: graceful stop only touches registered fake handles',async()=>{
 const f=await browserFixture(),a=f.spawn(),b=f.spawn();await f.cleanup();assert.equal(a.stops,1);assert.equal(b.stops,1);assert.equal(a.kills+b.kills,0);assert.equal(f.timers.size,0);
 assert.ok(f.calls.every(([op])=>!['unlink','rm'].includes(op)));
});
test('C6 cleanup: timeout forces only own handle, records incomplete and retains proofs',async()=>{
 const f=await browserFixture(),a=f.spawn();a.mode='forced';const before=f.nodes.size;
 const result=assert.rejects(f.cleanup(),/CERT_CLEANUP_INCOMPLETE/);await f.tick(10000);await result;
 assert.equal(a.kills,1);assert.ok(f.nodes.size>=before);assert.ok([...f.nodes].some(([p,n])=>p.endsWith('.cleanup.json')&&JSON.parse(n.text).incomplete===true));assert.equal(f.timers.size,0);
});
test('C6 cleanup: failed stop is bounded and does not prevent other own children stopping',async()=>{
 const f=await browserFixture(),stuck=f.spawn(),healthy=f.spawn();stuck.mode='stuck';
 const result=assert.rejects(f.cleanup(),/CERT_CLEANUP_INCOMPLETE/);await f.tick(10000);await f.tick(5000);await result;
 assert.equal(stuck.kills,1);assert.equal(healthy.stops,1);assert.equal(healthy.kills,0);assert.equal(f.timers.size,0);
});
test('C6 cleanup: process error does not substitute for an actual exit',async()=>{
 const f=await browserFixture(),a=f.spawn();a.mode='stuck';a.emit('error',Error('FAKE_ERROR'));
 const result=assert.rejects(f.cleanup(),/CERT_CLEANUP_INCOMPLETE/);await f.tick(10000);await f.tick(5000);await result;assert.equal(a.kills,1);
});
test('C6 static inventory: 207 unique explicit files, no dependency-tree freeze claimed',()=>{
 assert.equal(inventory.length,207);assert.equal(new Set(inventory).size,207);
 assert.ok(inventory.every(p=>!/(?:^|\/)(?:node_modules|artifacts|\.env|secrets|credentials)(?:\/|$)/.test(p)&&!p.includes('authorization.local')));
 for(const name of inspectedNames)assert.ok(inventory.includes('scripts/certification143c/'+name));
});
