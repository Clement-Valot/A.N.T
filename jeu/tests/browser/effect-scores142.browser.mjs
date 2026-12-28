import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,access,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const value=await read();if(value)return value;if(Date.now()>end)throw Error('CAMPAIGN_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,20));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();const exited=new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));});return {child,exited};}
test('142A second victory, second mission and General pair become final authoritative PM',async({browser},info)=>{
 let directory,server,client,context,ownerView;const bots=[],receipts=[],sent=[],errors=[];let version=0,success=false;
 const folder=join(root,'artifacts/step142A',info.project.name,'scores');await mkdir(folder,{recursive:true});
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);return v;};
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 class Bot{constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const v=observe(JSON.parse(String(e.data)));if(v)this.view=v;});}
 async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,commandId:crypto.randomUUID(),expectedGameVersion:version,command};this.ws.send(JSON.stringify(e));const r=await until(()=>receipts.find(r=>r.commandId===e.commandId));expect(r.ok,r.message??command.type).toBe(true);return r;}
 async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}}
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-effectscore142-'));
  const env={...process.env,ANT_142A_HANDOFF:directory,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/effect-score-server142.test.mjs','--maxWorkers','1'],env);
  const sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  const owner=bots.find(b=>b.c.playerId===sessions.actors.soldier),officer=bots.find(b=>b.c.playerId===sessions.actors.officer),general=bots.find(b=>b.c.playerId===sessions.actors.general);
  const identities=bots.map(b=>({playerId:b.c.playerId,armyId:b.view.own.armyId,roleId:b.view.own.roleId}));
  expect(owner.view.own.score.rolePM).toBe(0);await general.send({type:'GENERAL_ORDER',payload:{order:'EXERCISE'}});
  for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(owner.view.phase==='MARKET')await bots.find(b=>b.c.playerId===owner.view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
  await owner.close();context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});upstream.onMessage(raw=>{const v=observe(JSON.parse(String(raw)));if(v)ownerView=v;route.send(raw);});});
  const login=async c=>{const p=await context.newPage();p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await button(p,'Se connecter').click();return p;};
  const page=await login(owner.c);await page.locator('#military-action').selectOption('ATTACK');await page.locator('#military-target').selectOption(sessions.actors.target);await page.locator('#soldier-boost').check();await button(page,'Vérifier mon action').click();await page.getByRole('region',{name:'Programmation militaire',exact:true}).screenshot({path:join(folder,'01-second-victory.png')});await button(page.getByRole('region',{name:'Programmation militaire',exact:true}),'Confirmer et verrouiller').click();await until(()=>sent.some(e=>e.command.type==='SOLDIER_BOOSTED_ATTACK')&&ownerView.own.military.locked);
  for(const b of bots.filter(b=>b!==owner))await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
  const strat=bots.find(b=>b.view.own.roleId==='STRATEGIST');await strat.send({type:'STRATEGIST_PASS',payload:{}});
  for(const b of bots.filter(b=>b!==owner))await b.send({type:'PASS_ACCUSATION',payload:{}});
  await button(page,'Passer mon accusation').click();await button(page.locator('.accusation-panel'),'Confirmer et verrouiller').click();await until(()=>ownerView.phase==='TRUTH_PHASE');
  expect(officer.view.own.missionDraft.selected.every(m=>m.completed)).toBe(true);expect(officer.view.own.score.missionsPM).toBe(4);expect(general.view.own.commandPoints).toBe(2);
  for(const b of bots.filter(b=>b!==owner)){expect(b.view.debrief).toBeUndefined();expect(b.view.own.score.rolePM).toBe(0);await b.send({type:'SUBMIT_TRUTH',payload:{guesses:identities.filter(p=>p.playerId!==b.c.playerId).map(p=>({targetPlayerId:p.playerId,armyId:p.armyId,roleId:p.roleId}))}});}
  expect(ownerView.phase).toBe('TRUTH_PHASE');expect(ownerView.debrief).toBeUndefined();
  for(const p of identities.filter(p=>p.playerId!==owner.c.playerId)){await page.locator('#truth-army-'+p.playerId).selectOption(p.armyId);await page.locator('#truth-role-'+p.playerId).selectOption(p.roleId);}
  await button(page,'Vérifier mes huit réponses').click();await button(page,'Confirmer et verrouiller mes réponses').click();await expect(page.locator('.final-results')).toBeVisible();
  const scores=Object.fromEntries(ownerView.debrief.map(p=>[p.playerId,p.score]));expect(scores[owner.c.playerId].rolePM).toBe(3);expect(scores[officer.c.playerId].rolePM).toBe(3);expect(scores[officer.c.playerId].missionsPM).toBe(4);expect(scores[general.c.playerId].rolePM).toBe(1);expect(ownerView.round).toBe(9);
  await page.locator('.final-results').screenshot({path:join(folder,'02-final.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.close();const restored=await login(owner.c);await expect(restored.locator('.final-results')).toBeVisible();expect(ownerView.debrief.find(p=>p.playerId===owner.c.playerId).score.rolePM).toBe(3);expect(errors).toEqual([]);
  await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',fixture:'round9 focused threshold snapshot',soldierRolePM:3,officerRolePM:3,officerMissionPM:4,generalRolePM:1,truthPM:5,round:9,javascriptErrors:errors},null,2));success=true;
 }finally{
  await context?.close();await Promise.all(bots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);}if(server){await writeFile(join(directory,'stop'),'');const code=await server.exited;if(success)expect(code).toBe(0);if(success)await writeFile(join(folder,'authoritative-summary.json'),await readFile(join(directory,'summary.json')));}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-effectscore142-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);
 }
});
