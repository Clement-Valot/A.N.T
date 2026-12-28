import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {readFile,mkdir,access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';

const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw new Error('ISOLATED_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(script){
  await free(script==='officer-server.mjs'?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,script==='officer-server.mjs'?'tests/browser':'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
  // Never forward raw launcher output or session material to the test report.
  child.stdout.resume();child.stderr.resume();
  const exited=new Promise(resolve=>child.once('exit',code=>resolve(code)));
  const ready=await new Promise((ok,no)=>{
    const timer=setTimeout(()=>no(new Error('ISOLATED_LAUNCH_TIMEOUT')),15000);
    child.once('error',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_FAILED'));});
    child.once('exit',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_EXITED'));});
    child.on('message',message=>{if(message?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(message);}});
  }).catch(async error=>{child.kill();await exited;throw error;});
  return {ready,async stop(){if(child.exitCode===null&&child.connected)child.send({type:'ANT_ISOLATED_STOP'});await Promise.race([exited,new Promise((_,reject)=>setTimeout(()=>reject(new Error('ISOLATED_STOP_TIMEOUT')),10000))]);}};
}

test('141R private mission replacement, refusal, lost ACK and restore',async({browser},info)=>{
 let server,client,context;const bots=[],receipts=[],sent=[],views=[],pageErrors=[];let version=0,drop=false,conflict=true;
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};this.ws.send(JSON.stringify(e));await until(()=>receipts.some(r=>r.commandId===e.commandId));const r=receipts.find(r=>r.commandId===e.commandId);expect(r.ok,r.message??'accepted').toBe(true);return r;}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 try{
  await free(3102);await free(5174);server=await start('officer-server.mjs');client=await start('isolated-client.mjs');
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offered=b.view.own.missionDraft.offered,p=offered.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offered.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  const owner=bots.find(b=>b.view.own.roleId==='INTEL_OFFICER'),target=bots.find(b=>b!==owner),observer=bots.find(b=>b!==owner&&b!==target),driver=bots.find(b=>![owner,target,observer].includes(b));expect(owner).toBeTruthy();const resources=owner.view.own.resources;
  await owner.close();await target.close();await observer.close();
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;const recipient=u.searchParams.get('token')===owner.c.token?'owner':u.searchParams.get('token')===target.c.token?'target':'observer';
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);if(conflict&&e.command.type==='INTEL_OFFICER_REPLACE_MISSION'){conflict=false;await driver.send({type:'PASS_PREPARATION',payload:{}});}upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.push({recipient,view:v});if(recipient==='owner'&&drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-officer-ack-loss'});return;}route.send(raw);});
  });
  const login=async(p,c)=>{await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();};
  const page=await context.newPage(),targetPage=await context.newPage(),observerPage=await context.newPage();for(const p of [page,targetPage,observerPage])p.on('pageerror',e=>pageErrors.push(e.message));
  await login(targetPage,target.c);await expect(targetPage.getByRole('heading',{name:'Centre d’opérations',exact:true})).toBeVisible();await login(observerPage,observer.c);await expect(observerPage.getByRole('heading',{name:'Centre d’opérations',exact:true})).toBeVisible();await login(page,owner.c);const panel=page.locator('.replacement-panel');await expect(panel).toContainText('Non utilisée');
  await expect(targetPage.locator('.replacement-panel')).toHaveCount(0);await expect(observerPage.locator('.replacement-panel')).toHaveCount(0);const beforeTarget=views.filter(v=>v.recipient==='target').at(-1).view.own,beforeObserver=views.filter(v=>v.recipient==='observer').at(-1).view.own;
  const folder=join(root,'artifacts/step141R',info.project.name);await mkdir(folder,{recursive:true});const ownBefore=views.filter(v=>v.recipient==='owner').at(-1).view.own,option=ownBefore.missionReplacement.options[0],next=option.replacements.find(m=>!ownBefore.missionDraft.offered.some(o=>o.id===m.id))??option.replacements[0];await expect(page.locator('#replacement-current option')).toHaveCount(ownBefore.missionReplacement.options.length+1);await page.locator('#replacement-current').selectOption(option.currentMissionId);await page.locator('#replacement-next').selectOption(next.id);await panel.getByRole('button',{name:'Vérifier le remplacement',exact:true}).click();await panel.screenshot({path:join(folder,'01-confirmation.png')});
  await panel.getByRole('button',{name:'Confirmer le remplacement',exact:true}).click();await expect(panel).toContainText('La partie a évolué');await expect(panel).toContainText('Non utilisée');await panel.screenshot({path:join(folder,'02-refused.png')});
  await panel.getByRole('button',{name:'Vérifier le remplacement',exact:true}).click();drop=true;await panel.getByRole('button',{name:'Confirmer le remplacement',exact:true}).evaluate(b=>{b.click();b.click();});await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(panel).toContainText('remplacement verrouillé');await expect(panel).toContainText(next.name);await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(panel).toContainText('Remplacement accepté par le serveur.');await panel.screenshot({path:join(folder,'03-reconnected.png')});
  const attempts=sent.filter(e=>e.command.type==='INTEL_OFFICER_REPLACE_MISSION');expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);expect(attempts[1].command.payload).toEqual({currentMissionId:option.currentMissionId,replacementMissionId:next.id});expect(receipts.some(r=>r.commandId===attempts[1].commandId&&r.duplicate)).toBe(true);
  const ownAfter=views.filter(v=>v.recipient==='owner').at(-1).view.own;expect(ownAfter.resources).toEqual(resources);expect(ownAfter.missionDraft.selected.some(m=>m.id===next.id)).toBe(true);expect(ownAfter.missionDraft.selected.some(m=>m.id===option.currentMissionId)).toBe(false);expect(ownAfter.missionDraft.replacementUsed).toBe(true);expect(ownAfter.missionReplacement).toEqual({canReplace:false,options:[]});expect(views.filter(v=>v.recipient==='target').at(-1).view.own).toEqual(beforeTarget);expect(views.filter(v=>v.recipient==='observer').at(-1).view.own).toEqual(beforeObserver);
  for(const entry of views)if(entry.recipient!=='owner'){expect(entry.view.own).not.toHaveProperty('missionReplacement');expect(entry.view.own.missionDraft).toEqual(entry.recipient==='target'?beforeTarget.missionDraft:beforeObserver.missionDraft);expect(entry.view.players.every(p=>!('roleId' in p)&&!('armyId' in p))).toBe(true);}
  await login(page,owner.c);await expect(panel).toContainText('remplacement verrouillé');await expect(panel).toContainText(next.name);await expect(page.locator('#replacement-current')).toHaveCount(0);
  await expect(targetPage.locator('.replacement-panel')).toHaveCount(0);await expect(observerPage.locator('.replacement-panel')).toHaveCount(0);
  for(const p of [page,targetPage,observerPage])expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(pageErrors).toEqual([]);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});
