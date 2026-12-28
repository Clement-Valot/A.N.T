import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
import {intelTypeLabel,intelValueLabel} from '../../apps/client/src/labels.ts';
import {powers,action} from './intel-closure142.fixture.mjs';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const v=await read();if(v)return v;if(Date.now()>end)throw Error('INTEL_CLOSURE_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,15));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();return {child,exited:new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));})};}
test('142D Intel chain, first delivery economy, exact notebook recovery',async({browser},info)=>{
 let directory,server,client,context,success=false;const allBots=[];const base=join(root,'artifacts/step142D',info.project.name);await mkdir(base,{recursive:true});
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-intel142d-'));
  const env={...process.env,ANT_INTEL142D_HANDOFF:directory,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/intel-closure142.test.mjs','--maxWorkers','1'],env);
  const sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  for(const session of sessions){
   const scene=session.scene,folder=join(base,scene);await mkdir(folder,{recursive:true});const bots=new Map(),views=new Map(),receipts=[],sent=[],errors=[],stages=[],replays=[];let version=0,dropId,dropNext=false;
   const observe=(id,m)=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v){version=Math.max(version,v.gameVersion);views.set(id,v);}if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
   class Bot{
    constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ready=false;this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{observe(c.playerId,JSON.parse(String(e.data)));this.ready=true;});allBots.push(this);}
    async send(command,envelope){const e=envelope??{gameId:session.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:crypto.randomUUID(),command},n=receipts.length;this.ws.send(JSON.stringify(e));const r=await until(()=>receipts.slice(n).find(r=>r.commandId===e.commandId));expect(r.ok,r.message??'accepted').toBe(true);return {e,r};}
    async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
   }
   const connect=async c=>{const b=new Bot(c);await until(()=>b.ready);bots.set(c.playerId,b);return b;};
   for(const c of session.credentials)await connect(c);
   context=await browser.newContext({viewport:info.project.use.viewport});
   await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;const id=session.credentials.find(c=>c.token===u.searchParams.get('token'))?.playerId;if(!id)throw Error('UNEXPECTED_SESSION');
    route.onMessage(raw=>{const e=JSON.parse(String(raw));sent.push(e);if(dropNext){dropNext=false;dropId=e.commandId;}upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(id,m);if(m.type==='COMMAND_RESULT'&&m.result.commandId===dropId&&!m.result.duplicate&&m.result.ok){route.close({code:1000,reason:'isolated-intel-ack-loss'});return;}route.send(raw);});});
   const login=async id=>{const c=session.credentials.find(c=>c.playerId===id),p=await context.newPage();p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(id);await p.getByPlaceholder('Jeton de session').fill(c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(p.locator('.phase-header')).toBeVisible();return p;};
   const recover=async(id,original)=>{const b=await connect(session.credentials.find(c=>c.playerId===id)),before=JSON.parse(JSON.stringify(views.get(id))),v=version,{r}=await b.send(original.command,original);expect(r.duplicate).toBe(true);expect(r.gameVersion).toBe(v);expect(r.view.own).toEqual(before.own);expect(r.view.ownStacks).toEqual(before.ownStacks);replays.push({command:original.command.type,duplicate:true,unchanged:true});};
   const ui=async(id,command,label,lose=false)=>{
    await bots.get(id).close();const page=await login(id);let panel,verify,confirm;
    if(command.type==='PROGRAM_MILITARY'){panel=page.getByRole('region',{name:'Programmation militaire',exact:true});await page.locator('#military-action').selectOption(command.payload.actionType);if(command.payload.targetPlayerId)await page.locator('#military-target').selectOption(command.payload.targetPlayerId);verify='Vérifier mon action';confirm='Confirmer et verrouiller';}
    else{const prefix=command.type==='DOUBLE_AGENT_DISINFORMATION'?'disinformation':command.type==='SPY_COUNTER_INTEL'?'counter-intel':'diplomat';panel=page.locator('.'+prefix+'-panel');await page.locator('#'+prefix+'-target').selectOption(command.payload.targetPlayerId);if(prefix==='disinformation')await page.locator('#disinformation-type').selectOption(command.payload.intelType);const verb=prefix==='disinformation'?'la désinformation':'la protection';verify='Vérifier '+verb;confirm='Confirmer '+verb;}
    await panel.getByRole('button',{name:verify,exact:true}).click();await panel.screenshot({path:join(folder,label+'-confirmation.png')});const n=sent.length;dropNext=lose;await panel.getByRole('button',{name:confirm,exact:true}).click();
    const original=await until(()=>sent.slice(n).find(e=>e.command.type===command.type));await until(()=>receipts.some(r=>r.commandId===original.commandId&&r.ok));
    if(lose){await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await until(()=>receipts.some(r=>r.commandId===original.commandId&&r.duplicate));expect(sent.filter(e=>e.commandId===original.commandId)).toEqual([original,original]);}
    await page.close();await recover(id,original);return original;
   };
   const originals=[];for(const [id,command] of powers(scene))originals.push([id,await ui(id,command,'power-'+id)]);
   while(views.get('player-1').phase==='PREPARATION'){
    const round=views.get('player-1').round,previous=new Map([...views].map(([id,v])=>[id,JSON.parse(JSON.stringify(v.own.intelNotebook))]));
    for(const b of bots.values())await b.send({type:'PASS_PREPARATION',payload:{}});
    while(views.get('player-1').phase==='MARKET')await bots.get(views.get('player-1').market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
    for(const id of bots.keys()){
     const payload=action(scene,round,id),command={type:'PROGRAM_MILITARY',payload};
     if(payload.actionType.startsWith('INTEL_')||(scene==='diplomat-multiple'&&payload.actionType==='ATTACK')||(scene==='jammer-disinformation'&&payload.actionType==='JAMMER'))originals.push([id,await ui(id,command,'round-'+round+'-'+id,scene==='diplomat-deliveries'&&round===8)]);
     else await bots.get(id).send(command);
    }
    for(const [id,v] of views){expect(v.own.intelNotebook).toEqual(previous.get(id));expect(v.debrief).toBeUndefined();}
    await bots.get('player-5').send({type:'STRATEGIST_PASS',payload:{}});
    for(const b of bots.values())await b.send({type:'PASS_ACCUSATION',payload:{}});
    await until(()=>views.get('player-1').phase!=='ACCUSATION_WINDOW');
    const v=views.get('player-1');stages.push({round,phase:v.phase,coins:v.own.resources.coins,notebook:v.own.intelNotebook});
    if(scene==='diplomat-deliveries')expect(v.own.resources.coins).toBe(round===7?4:6);
   }
   expect(views.get('player-1').phase).toBe('TRUTH_PHASE');
   const recipients=scene.startsWith('diplomat')?['player-1','player-7','player-2']:['player-7','player-8','player-9','player-3','player-1','player-4'];
   for(const id of recipients){
    await bots.get(id).close();const expected=JSON.parse(JSON.stringify(views.get(id).own)),stacks=JSON.parse(JSON.stringify(views.get(id).ownStacks));
    for(let pass=0;pass<2;pass++){
     const page=await login(id);expect(views.get(id).own).toEqual(expected);expect(views.get(id).ownStacks).toEqual(stacks);const notebook=page.locator('.intel-notebook'),entries=expected.intelNotebook;await expect(notebook.locator('li')).toHaveCount(entries.length);
     for(const [i,e] of entries.entries()){const li=notebook.locator('li').nth(i);await expect(li.locator('h3')).toHaveText('Fiction '+e.targetPlayerId.split('-')[1]);for(const [key,value] of [['Type',intelTypeLabel(e.type)],['Valeur reçue',intelValueLabel(e.displayedValue)],['Manche',e.round]])await expect(li.locator('dl > div').filter({has:page.getByText(key,{exact:true})}).locator('dd')).toHaveText(String(value));expect(Object.keys(e).sort()).toEqual(['attemptId','displayedValue','round','targetPlayerId','type']);}
     await expect(notebook).not.toContainText(/falsifi|désinformation|couverture/i);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await notebook.screenshot({path:join(folder,'notebook-'+id+'-'+pass+'.png')});await page.close();
    }
    await connect(session.credentials.find(c=>c.playerId===id));
   }
   for(const [id,original] of originals)await recover(id,original);
   for(const [id,v] of views){expect(v.players.every(p=>!('armyId' in p)&&!('roleId' in p)&&!('resources' in p))).toBe(true);expect(JSON.stringify(v)).not.toMatch(/resolutionSource|disinformationValue|spyProtectionConsumed/);if(!['player-7','player-8','player-9'].includes(id)&&!scene.startsWith('diplomat'))expect(v.own.intelNotebook).toEqual([]);}
   if(scene==='diplomat-deliveries'||scene==='diplomat-cap'){const v=views.get('player-1');expect(v.own.intelNotebook.map(e=>({type:e.type,round:e.round,value:e.displayedValue,target:e.targetPlayerId}))).toEqual((scene==='diplomat-cap'?[9]:[8,9]).map(round=>({type:'FORCE',round,value:5,target:'player-7'})));expect(v.own.resources.coins).toBe(scene==='diplomat-cap'?8:6);}
   if(scene.startsWith('spy-')){expect(views.get('player-7').own.intelNotebook).toEqual([]);expect(views.get('player-8').own.intelNotebook[0].displayedValue).toBe(scene.endsWith('ROLE')?'SPY':'NAVAL');expect(views.get('player-9').own.intelNotebook[0].displayedValue).toBe(scene.endsWith('ROLE')?'GENERAL':'AIR');}
   if(scene==='jammer-disinformation')for(const id of ['player-7','player-8','player-9'])expect(views.get(id).own.intelNotebook).toEqual([]);
   expect(errors).toEqual([]);await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',scene,stages,replays,notebooks:Object.fromEntries(recipients.map(id=>[id,views.get(id).own.intelNotebook])),resources:Object.fromEntries(recipients.map(id=>[id,views.get(id).own.resources])),exactReconnects:true,javascriptErrors:errors},null,2));
   await context.close();context=undefined;await Promise.all([...bots.values()].map(b=>b.close()));
  }
  success=true;
 }finally{
  await context?.close();await Promise.all(allBots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);}if(server){await writeFile(join(directory,'stop'),'');const code=await server.exited;if(success){expect(code).toBe(0);await writeFile(join(base,'authoritative-summary.json'),await readFile(join(directory,'summary.json')));}}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-intel142d-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);
 }
});
