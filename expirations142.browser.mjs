import {test,expect} from '@playwright/test';
import {spawnOwned as spawn,waitOwnedExit,certificationFolder,installCertification} from '../../scripts/certification143c/browser-support.mjs';
installCertification(test);
import {mkdtemp,readFile,writeFile,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
const root=resolve(import.meta.dirname,'../..');
const phases={MISSION_DRAFT:90000,PREPARATION:30000,MARKET:20000,MILITARY_PROGRAMMING:30000,ACCUSATION_WINDOW:25000,TRUTH_PHASE:90000};
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const v=await read();if(v)return v;if(Date.now()>end)throw Error('EXPIRATION_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,15));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();return {child,exited:new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));})};}
for(const scenario of [...Object.keys(phases),'wrong','mixed','accepted-prep','unreceived-prep','market-pass','accusation-locked'])test('142G authoritative expiration or Truth '+scenario,async({browser},info)=>{
 const recovery=scenario.endsWith('-prep'),phase=scenario==='market-pass'?'MARKET':scenario==='accusation-locked'?'ACCUSATION_WINDOW':recovery?'PREPARATION':phases[scenario]?scenario:'TRUTH_PHASE',mode=['wrong','mixed'].includes(scenario)?scenario:null;let directory,server,client,context,success=false;const bots=[],receipts=[],sent=[],views=new Map(),errors=[];let view,version=0,seq=0,drop=false,hold=false,heldReplay,replayUpstream;
 const folder=certificationFolder('step142G-R1',info.project.name,scenario);await mkdir(folder,{recursive:true});
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-expiration142-'));
  const env={...process.env,ANT_EXPIRATION142_HANDOFF:directory,ANT_EXPIRATION142_PHASE:phase,ANT_EXPIRATION142_SCENARIO:scenario,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174',...(mode?{ANT_EXPIRATION142_MODE:mode}:{})};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/expirations142.test.mjs','--maxWorkers','1'],env);
  const s=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  const control=async(op,ms)=>{const n=seq++;await writeFile(join(directory,'request-'+n+'.json'),JSON.stringify({op,ms}),{flag:'wx',mode:0o600});return until(async()=>{try{return JSON.parse(await readFile(join(directory,'response-'+n+'.json'),'utf8'));}catch{return null;}});};
  const observe=(id,m)=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v){version=Math.max(version,v.gameVersion);if(!views.has(id)||v.gameVersion>=views.get(id).gameVersion)views.set(id,v);if(id===s.owner&&(!view||v.gameVersion>=view.gameVersion))view=v;}if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
  class Bot{
   constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>observe(c.playerId,JSON.parse(String(e.data))));bots.push(this);}
   async send(command){const e={gameId:s.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:crypto.randomUUID(),command},n=receipts.length;this.ws.send(JSON.stringify(e));const r=await until(()=>receipts.slice(n).find(r=>r.commandId===e.commandId));expect(r.ok,r.message).toBe(true);if(view)await until(()=>view.gameVersion>=r.gameVersion);return r;}
   async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
  }
  for(const c of s.credentials.filter(c=>c.playerId!==s.owner)){new Bot(c);await until(()=>views.has(c.playerId));}
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;route.onMessage(raw=>{const e=JSON.parse(String(raw));sent.push(e);if(hold){hold=false;route.close({code:1000,reason:'isolated-never-received'});return;}if(mode&&e.command.type==='SUBMIT_TRUTH'&&sent.filter(x=>x.command.type==='SUBMIT_TRUTH').length===2){heldReplay=raw;replayUpstream=upstream;upstream.send(JSON.stringify(s.previousEnvelope));return;}upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(s.owner,m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-truth-ack-loss'});return;}route.send(raw);});});
  const credentials=s.credentials.find(c=>c.playerId===s.owner),login=async()=>{const p=await context.newPage();p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(credentials.playerId);await p.getByPlaceholder('Jeton de session').fill(credentials.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(p.getByRole('heading',{name:'Centre d’opérations',exact:true}).or(p.locator('.final-results'))).toBeVisible();return p;};
  let page=await login();expect(view.phase).toBe(phase);const before=await control('inspect');expect(before.window.expiresAt-before.window.startedAt).toBe(phases[phase]);
  if(['MISSION_DRAFT','PREPARATION'].includes(phase)){expect(view.decisionDeadline.expiresAt).toBe(new Date(before.window.expiresAt).toISOString());await expect(page.locator('.stage-decision')).toContainText(/Temps restant indicatif|Échéance atteinte/);}else expect(view.decisionDeadline).toBeUndefined();
  await page.screenshot({path:join(folder,'01-before.png')});await page.close();page=await login();const reconnected=await control('inspect');expect(reconnected.window).toEqual(before.window);
  if(recovery){await page.getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();drop=scenario==='accepted-prep';hold=!drop;await page.getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).click();await until(()=>!drop&&!hold);}
  if(scenario==='accusation-locked'){const n=receipts.length,panel=page.locator('.accusation-panel');await panel.getByRole('button',{name:'Passer mon accusation',exact:true}).click();await panel.getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();await until(()=>receipts.length>n);expect(view.own.accusation.submitted).toBe(true);expect(view.own.strategistIntervention.respondedThisRound).toBe(false);expect((await control('inspect')).window).toEqual(before.window);await panel.screenshot({path:join(folder,'02-independent.png')});}
  if(phase==='TRUTH_PHASE'){
   for(const b of bots)await b.send({type:'SUBMIT_TRUTH',payload:{guesses:s.guesses[b.c.playerId]}});
   expect(view.phase).toBe('TRUTH_PHASE');expect(view.ranking).toBeUndefined();expect(view.debrief).toBeUndefined();await expect(page.locator('.final-results')).toHaveCount(0);expect((await control('inspect')).window).toEqual(before.window);
  }
  if(mode){
   const guesses=s.guesses[s.owner].map((g,i)=>mode==='mixed'&&i<6?g:{...g,armyId:g.armyId==='AIR'?'NAVAL':'AIR',roleId:g.roleId==='SOLDIER'?'SPY':'SOLDIER'});
   const panel=page.locator('.truth-panel');for(const g of guesses){await page.locator('#truth-army-'+g.targetPlayerId).selectOption(g.armyId);await page.locator('#truth-role-'+g.targetPlayerId).selectOption(g.roleId);}
   await panel.getByRole('button',{name:'Vérifier mes huit réponses',exact:true}).click();await panel.screenshot({path:join(folder,'02-confirmation.png')});drop=true;await panel.getByRole('button',{name:'Confirmer et verrouiller mes réponses',exact:true}).evaluate(b=>{b.click();b.click();});await until(()=>!drop);
   await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
   // An actual duplicate ACK from an earlier accepted command is delivered
   // while the current replay is held in transit. No ACK is fabricated.
   await until(()=>heldReplay&&receipts.some(r=>r.commandId===s.previousEnvelope.commandId&&r.duplicate));
   await expect(page.getByText('Demande originale retransmise explicitement. Attente de la confirmation du serveur.',{exact:true})).toBeVisible();
   await expect(page.getByText('Réponse du serveur attendue · Action en cours.',{exact:true})).toBeVisible();
   await writeFile(join(folder,'foreign-ack-observation.json'),JSON.stringify({foreignDuplicateReceived:true,currentRequestStillWaiting:true,replayHeldBeforeDelivery:true},null,2));
   replayUpstream.send(heldReplay);const currentId=sent.find(e=>e.command.type==='SUBMIT_TRUTH').commandId;
   const duplicate=await until(()=>receipts.find(r=>r.commandId===currentId&&r.duplicate));const attempts=sent.filter(e=>e.commandId===duplicate.commandId);expect(attempts).toHaveLength(2);expect(attempts[0]).toEqual(attempts[1]);expect(view.own.score.truthPM).toBe(mode==='mixed'?2:0);
   // A settled recovery must not still claim that the server confirmation is
   // outstanding. Keep this assertion red if the actual UI contradicts the ACK.
   await expect(page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toHaveCount(0);
   const stale=page.getByText('Demande originale retransmise explicitement. Attente de la confirmation du serveur.',{exact:true});
   await page.screenshot({path:join(folder,'02-ack-settled.png')});
   await writeFile(join(folder,'recovery-observation.json'),JSON.stringify({scenario,duplicateAcknowledged:duplicate.ok&&duplicate.duplicate,originalEnvelopesEqual:JSON.stringify(attempts[0])===JSON.stringify(attempts[1]),phase:view.phase,truthPM:view.own.score.truthPM,recoveryButtonAbsent:true,waitingMessageVisible:await stale.isVisible()},null,2));
   await expect(stale).toHaveCount(0);
  }else{
   const near=await control('advance',phases[phase]-1);expect(near.phase).toBe(phase);expect(near.window).toEqual(before.window);expect(view.phase).toBe(phase);
   const expired=await control('advance',1);if(recovery){await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();const id=sent[0].commandId;const r=await until(()=>receipts.filter(r=>r.commandId===id).at(-1));if(scenario==='accepted-prep'){await until(()=>receipts.some(r=>r.commandId===id&&r.duplicate));}else expect(r).toMatchObject({ok:false,code:'VERSION_CONFLICT'});const attempts=sent.filter(e=>e.commandId===id);expect(attempts).toHaveLength(2);expect(attempts[0]).toEqual(attempts[1]);}await until(()=>view.gameVersion>=expired.version);expect(view.phase).toBe(expired.phase);await control('advance',0);
   if(recovery){await expect(page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toHaveCount(0);await expect(page.getByText('Demande originale retransmise explicitement. Attente de la confirmation du serveur.',{exact:true})).toHaveCount(0);await writeFile(join(folder,'recovery-observation.json'),JSON.stringify({scenario,originalEnvelopePreserved:true,waitingMessageVisible:false,settledBy:scenario==='accepted-prep'?'DUPLICATE_ACK':'VERSION_CONFLICT'},null,2));}
   const region=expired.phase==='PREPARATION'?'.stage-decision':expired.phase==='MARKET'?'.market-panel':expired.phase==='ACCUSATION_WINDOW'?'.accusation-panel':'.final-results';await expect(page.locator(region).first()).toBeVisible();
  }
  await page.screenshot({path:join(folder,'03-after.png')});const own=JSON.parse(JSON.stringify(view.own)),stacks=JSON.parse(JSON.stringify(view.ownStacks));await page.close();page=await login();expect(view.own).toEqual(own);expect(view.ownStacks).toEqual(stacks);await page.screenshot({path:join(folder,'04-reconnected.png')});
  if(view.phase==='GAME_ENDED'){await expect(page.locator('.final-results')).toBeVisible();expect(view.round).toBe(9);expect(view.ranking).toHaveLength(9);const row=page.locator('.final-player-self');await expect(row.locator('dl > div').filter({has:page.getByText('PM Instant de Vérité',{exact:true})}).locator('dd')).toHaveText(String(mode==='mixed'?2:0));}else for(const v of views.values()){expect(v.players.every(p=>!('armyId'in p)&&!('roleId'in p)&&!('resources'in p))).toBe(true);expect(v).not.toHaveProperty('deadlines');}
  expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',scenario,phase,durationMs:phases[phase],deadlineRestoredFromSnapshot:true,deadlineUnchangedOnReconnect:true,boundaryChecked:!mode,finalPhase:view.phase,round:view.round,truthPM:view.own.score.truthPM,rawTruthExpected:mode==='mixed'?8:mode==='wrong'?-16:null,exactOwnAfterReconnect:true,originalEnvelopeReplay:!!mode||recovery,javascriptErrors:errors},null,2));success=true;
 }finally{
  await context?.close();await Promise.all(bots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await waitOwnedExit(client.child)).toBe(0);}if(server){await writeFile(join(directory,'stop'),'');const code=await waitOwnedExit(server.child);if(success){expect(code).toBe(0);await writeFile(join(folder,'authoritative.json'),await readFile(join(directory,'summary.json')));}}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-expiration142-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);
 }
});
