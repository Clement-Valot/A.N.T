import {test,expect} from '@playwright/test';
import {spawnOwned as spawn,waitOwnedExit,certificationFolder,installCertification} from '../../scripts/certification143c/browser-support.mjs';
installCertification(test);
import {readFile,mkdir,access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';

const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw new Error('ISOLATED_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(script){
  await free(script==='isolated-server.mjs'?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
  // Never forward raw launcher output or session material to the test report.
  child.stdout.resume();child.stderr.resume();
  const exited=new Promise(resolve=>child.once('exit',code=>resolve(code)));
  const ready=await new Promise((ok,no)=>{
    const timer=setTimeout(()=>no(new Error('ISOLATED_LAUNCH_TIMEOUT')),15000);
    child.once('error',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_FAILED'));});
    child.once('exit',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_EXITED'));});
    child.on('message',message=>{if(message?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(message);}});
  }).catch(async error=>{child.kill();await waitOwnedExit(child);throw error;});
  return {ready,async stop(){if(child.exitCode===null&&child.connected)child.send({type:'ANT_ISOLATED_STOP'});await Promise.race([exited,new Promise((_,reject)=>setTimeout(()=>reject(new Error('ISOLATED_STOP_TIMEOUT')),10000))]);}};
}

test('141B seven real military choices, refusal, lost ACK and reconnect',async({browser},info)=>{
 let server,client,context;const bots=[],receipts=[],sent=[],errors=[];let version=0,drop=false,conflict=true;
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};this.ws.send(JSON.stringify(e));await until(()=>receipts.some(r=>r.commandId===e.commandId));const r=receipts.find(r=>r.commandId===e.commandId);expect(r.ok).toBe(true);}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 try{
  await free(3102);await free(5174);server=await start('isolated-server.mjs');client=await start('isolated-client.mjs');
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offered=b.view.own.missionDraft.offered,p=offered.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offered.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(bots[0].view.phase==='MARKET')await bots.find(b=>b.c.playerId===bots[0].view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);
    // A real competing command commits after this envelope was formed.
    if(conflict&&e.command.type==='PROGRAM_MILITARY'){conflict=false;await bots[7].send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});}
    upstream.send(raw);
   });
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-military-ack-loss'});return;}route.send(raw);});
  });
  const folder=certificationFolder('step141B',info.project.name);await mkdir(folder,{recursive:true});
  const actions=['ATTACK','DEFENSE','JAMMER','INTEL_FORCE','INTEL_ROLE','INTEL_ARMY','EXERCISE'];
  for(let i=0;i<actions.length;i++){
   const b=bots[i],action=actions[i];await b.close();const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(b.c.playerId);await p.getByPlaceholder('Jeton de session').fill(b.c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();
   const panel=p.locator('.military-panel').filter({has:p.locator('#military-action')});await expect(p.locator('#military-action')).toBeVisible();
   await p.locator('#military-action').selectOption(action);const targeted=action==='ATTACK'||action.startsWith('INTEL_');
   if(targeted){await expect(p.getByRole('button',{name:'Vérifier mon action',exact:true})).toBeDisabled();await p.locator('#military-target').selectOption(bots[8].c.playerId);}
   else await expect(p.locator('#military-target')).toHaveCount(0);
   await p.getByRole('button',{name:'Vérifier mon action',exact:true}).click();await expect(p.getByRole('button',{name:'Confirmer et verrouiller',exact:true})).toBeVisible();
   await panel.screenshot({path:join(folder,action+'-confirmation.png')});
   await p.getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();
   if(i===0){
    await expect(p.locator('.military-error')).toContainText('La partie a évolué');
    expect(receipts.some(r=>r.commandId===sent.find(e=>e.command.type==='PROGRAM_MILITARY').commandId&&!r.ok&&r.code==='VERSION_CONFLICT')).toBe(true);
    await p.locator('.military-panel').filter({has:p.locator('#military-action')}).screenshot({path:join(folder,'ATTACK-refused.png')});
    await p.getByRole('button',{name:'Vérifier mon action',exact:true}).click();drop=true;
    await p.getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();
    await expect(p.getByRole('button',{name:'Resynchroniser la connexion',exact:true})).toBeVisible();await p.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
    await expect(p.getByText('Action verrouillée',{exact:true})).toBeVisible();
    await p.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
    await expect(p.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toHaveCount(0);
    const attempts=sent.filter(e=>e.command.type==='PROGRAM_MILITARY'&&e.playerId===b.c.playerId);expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);
    await expect.poll(()=>receipts.some(r=>r.commandId===attempts[1].commandId&&r.duplicate)).toBe(true);
   }
   await expect(p.getByText('Action verrouillée',{exact:true})).toBeVisible();
   const envelope=sent.find(e=>e.command.type==='PROGRAM_MILITARY'&&e.playerId===b.c.playerId);expect(envelope.command.payload).toEqual({actionType:action,...(targeted?{targetPlayerId:bots[8].c.playerId}:{})});
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await p.locator('.military-summary').screenshot({path:join(folder,action+'-locked.png')});await p.close();
  }
  // Finish the real programming phase; no React response injection.
  await bots[8].send({type:'PROGRAM_MILITARY',payload:{actionType:'DEFENSE'}});
  expect(bots[8].view.phase).toBe('ACCUSATION_WINDOW');
  expect(errors).toEqual([]);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});

