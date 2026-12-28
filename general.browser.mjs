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
  await free(script==='mechanic-server.mjs'?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,script==='mechanic-server.mjs'?'tests/browser':'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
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

test('141L anonymous order, private earned point, refusal and lost ACK recovery',async({browser},info)=>{
 let server,client,context;const bots=[],receipts=[],sent=[],views=[],pageErrors=[];let version=0,drop=false,conflict=true;
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};this.ws.send(JSON.stringify(e));await until(()=>receipts.some(r=>r.commandId===e.commandId));const r=receipts.find(r=>r.commandId===e.commandId);expect(r.ok,r.message??'accepted').toBe(true);return r;}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 try{
  await free(3102);await free(5174);server=await start('mechanic-server.mjs');client=await start('isolated-client.mjs');
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offered=b.view.own.missionDraft.offered,p=offered.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offered.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  const owner=bots.find(b=>b.view.own.roleId==='GENERAL'),other=bots.find(b=>b!==owner),initialResources=owner.view.own.resources;expect(owner).toBeTruthy();await owner.close();
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;const recipient=u.searchParams.get('token')===owner.c.token?'owner':'observer';
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);if(conflict&&e.command.type==='GENERAL_ORDER'){conflict=false;await other.send({type:'PASS_PREPARATION',payload:{}});}upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.push({recipient,view:v});if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-general-ack-loss'});return;}route.send(raw);});
  });
  const login=async(p,c)=>{await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();};
  const page=await context.newPage();page.on('pageerror',e=>pageErrors.push(e.message));await login(page,owner.c);
  const panel=page.locator('.general-order-panel'),folder=join(root,'artifacts/step141L',info.project.name);await mkdir(folder,{recursive:true});
  await expect(panel).toContainText('Vos Commandements : 0');await expect(page.locator('#general-order option')).toHaveCount(4);await page.locator('#general-order').selectOption('EXERCISE');await panel.getByRole('button',{name:'Vérifier l’ordre',exact:true}).click();await panel.screenshot({path:join(folder,'01-confirmation.png')});
  await panel.getByRole('button',{name:'Confirmer l’ordre',exact:true}).click();await expect(panel).toContainText('La partie a évolué');await expect(panel).toContainText('Aucun ordre public actif');await panel.screenshot({path:join(folder,'02-refused.png')});
  await panel.getByRole('button',{name:'Vérifier l’ordre',exact:true}).click();drop=true;await panel.getByRole('button',{name:'Confirmer l’ordre',exact:true}).evaluate(button=>{button.click();button.click();});
  await expect(page.getByRole('button',{name:'Resynchroniser la connexion',exact:true})).toBeVisible();await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(panel).toContainText('Ordre actif');await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(panel).toContainText('Ordre accepté et publié par le serveur.');
  const attempts=sent.filter(e=>e.command.type==='GENERAL_ORDER');expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);expect(attempts[1].command.payload).toEqual({order:'EXERCISE'});expect(receipts.some(r=>r.commandId===attempts[1].commandId&&r.duplicate)).toBe(true);
  expect(views.filter(v=>v.recipient==='owner').at(-1).view.own.resources).toEqual(initialResources);await panel.screenshot({path:join(folder,'03-reconnected.png')});
  await other.close();const observer=await context.newPage();observer.on('pageerror',e=>pageErrors.push(e.message));await login(observer,other.c);const publicPanel=observer.locator('.general-order-panel');await expect(publicPanel).toContainText('Ordre actif');await expect(publicPanel).toContainText('Exercice');await expect(publicPanel).toContainText('Vos Commandements : 0');await expect(observer.locator('#general-order')).toHaveCount(0);
  const authorName=owner.view.players.find(p=>p.id===owner.c.playerId).displayName;await expect(publicPanel).not.toContainText(authorName);await publicPanel.screenshot({path:join(folder,'04-observer-published.png')});
  // Real WS actors finish this round; the UI action and all results stay authoritative.
  // These temporary replacements also exercise the one-active-connection policy.
  const ownerDriver=new Bot(owner.c),otherDriver=new Bot(other.c);bots.push(ownerDriver,otherDriver);await until(()=>!!ownerDriver.view&&!!otherDriver.view);const actors=[...bots.filter(b=>b!==owner&&b!==other&&b!==ownerDriver&&b!==otherDriver),ownerDriver,otherDriver];
  for(const b of actors)if(!b.view.own.preparation.ready)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(actors[0].view.phase==='MARKET'){const b=actors.find(b=>b.c.playerId===actors[0].view.market.activePlayerId);await b.send({type:'PASS_MARKET',payload:{}});}
  for(const b of actors)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
  for(const b of actors)await b.send({type:'PASS_ACCUSATION',payload:{}});
  if(actors[0].view.phase==='ACCUSATION_WINDOW')await actors.find(b=>b.view.own.roleId==='STRATEGIST').send({type:'STRATEGIST_PASS',payload:{}});
  await until(()=>ownerDriver.view.round===2);expect(ownerDriver.view.phase).toBe('PREPARATION');expect(ownerDriver.view.own.commandPoints).toBe(1);expect(otherDriver.view.own.commandPoints).toBe(0);expect(otherDriver.view.generalOrder).toBeNull();
  await ownerDriver.close();await otherDriver.close();await login(page,owner.c);await login(observer,other.c);
  await expect(panel).toContainText('Vos Commandements : 1');await expect(panel).toContainText('Aucun ordre public actif');await expect(publicPanel).toContainText('Vos Commandements : 0');await expect(publicPanel).not.toContainText('Vos Commandements : 1');
  for(const entry of views){const v=entry.view;if(v.generalOrder)expect(Object.keys(v.generalOrder)).toEqual(['round','order']);expect(v.players.every(p=>!('commandPoints' in p)&&!('roleId' in p)&&!('armyId' in p))).toBe(true);expect(JSON.stringify(v)).not.toContain('generalCommandAwardedThisRound');}
  for(const p of [page,observer])expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await panel.screenshot({path:join(folder,'05-earned-private.png')});await publicPanel.screenshot({path:join(folder,'06-observer-private.png')});expect(pageErrors).toEqual([]);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});

