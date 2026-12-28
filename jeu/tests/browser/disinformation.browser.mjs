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

for(const intelType of ['ARMY','ROLE'])test(`141J ${intelType} adverse programming, refusal, lost ACK and reconnect`,async({browser},info)=>{
 let server,client,context;const bots=[],receipts=[],sent=[],views=[],pageErrors=[];let version=0,drop=false,conflict=true;
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};this.ws.send(JSON.stringify(e));await until(()=>receipts.some(r=>r.commandId===e.commandId));const r=receipts.find(r=>r.commandId===e.commandId);expect(r.ok,r.message??'accepted').toBe(true);return r;}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 try{
  await free(3102);await free(5174);server=await start('mechanic-server.mjs');client=await start('isolated-client.mjs');
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offered=b.view.own.missionDraft.offered,p=offered.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offered.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  const owner=bots.find(b=>b.view.own.roleId==='DOUBLE_AGENT'),other=bots.find(b=>b!==owner);expect(owner).toBeTruthy();
  expect(owner.view.own.preparation.doubleAgentDisinformation.policy).toBe('SERVER_GENERATED');await owner.close();
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);if(conflict&&e.command.type==='DOUBLE_AGENT_DISINFORMATION'){conflict=false;await other.send({type:'PASS_PREPARATION',payload:{}});}upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.push(v);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-adverse-ack-loss'});return;}route.send(raw);});
  });
  const page=await context.newPage();page.on('pageerror',e=>pageErrors.push(e.message));await page.goto('http://127.0.0.1:5174');
  await page.locator('#player-id').fill(owner.c.playerId);await page.getByPlaceholder('Jeton de session').fill(owner.c.token);await page.getByRole('button',{name:'Se connecter',exact:true}).click();
  const panel=page.locator('.disinformation-panel'),folder=join(root,'artifacts/step141J',info.project.name,intelType);await mkdir(folder,{recursive:true});
  await expect(panel).toContainText('Charges restantes : 1');await expect(panel.getByRole('button',{name:'Vérifier la désinformation',exact:true})).toBeDisabled();
  await expect(page.locator('#disinformation-target option')).toHaveCount(9);await expect(page.locator(`#disinformation-target option[value="${owner.c.playerId}"]`)).toHaveCount(0);await expect(page.locator('#disinformation-value')).toHaveCount(0);
  await page.locator('#disinformation-target').selectOption(other.c.playerId);await page.locator('#disinformation-type').selectOption(intelType);await panel.getByRole('button',{name:'Vérifier la désinformation',exact:true}).click();
  await expect(panel).toContainText('Cette décision est irréversible');await panel.screenshot({path:join(folder,'01-confirmation.png')});
  await panel.getByRole('button',{name:'Confirmer la désinformation',exact:true}).click();await expect(panel).toContainText('La partie a évolué');await expect(panel).toContainText('Charges restantes : 1');await panel.screenshot({path:join(folder,'02-refused.png')});
  await panel.getByRole('button',{name:'Vérifier la désinformation',exact:true}).click();drop=true;await panel.getByRole('button',{name:'Confirmer la désinformation',exact:true}).evaluate(button=>{button.click();button.click();});
  await expect(page.getByRole('button',{name:'Resynchroniser la connexion',exact:true})).toBeVisible();await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
  await expect(panel).toContainText('Désinformation programmée');await expect(panel).toContainText('Charges restantes : 0');await expect(panel).toContainText('Fausse identité : secrète');await expect(panel).toContainText(intelType==='ARMY'?'Armée':'Rôle');
  await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(panel).toContainText('Désinformation acceptée par le serveur.');
  const attempts=sent.filter(e=>e.command.type==='DOUBLE_AGENT_DISINFORMATION');expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);expect(attempts[1].command.payload).toEqual({targetPlayerId:other.c.playerId,intelType});
  expect(receipts.some(r=>r.commandId===attempts[1].commandId&&r.duplicate)).toBe(true);
  for(const v of views){expect(v.own.preparation.doubleAgentDisinformation).not.toHaveProperty('value');expect(v.own.preparation.doubleAgentDisinformation).not.toHaveProperty('consumed');expect(JSON.stringify(v)).not.toContain('"disinformationValue"');}
  expect(other.view.own.preparation.doubleAgentDisinformation).toBeUndefined();expect(other.view.players.every(p=>!('private' in p)&&!('armyId' in p)&&!('roleId' in p))).toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await panel.screenshot({path:join(folder,'03-reconnected.png')});expect(pageErrors).toEqual([]);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});

