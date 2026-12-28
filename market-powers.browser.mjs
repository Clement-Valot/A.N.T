import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {readFile,mkdir,access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw new Error('MECHANIC_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(server){
  await free(server?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,server?'tests/browser/mechanic-server.mjs':'scripts/isolated-client.mjs')],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
  child.stdout.resume();child.stderr.resume();const exited=new Promise(r=>child.once('exit',r));
  const ready=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(new Error('ISOLATED_LAUNCH_TIMEOUT')),15000);child.once('error',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_FAILED'));});child.once('exit',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_EXITED'));});child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(m);}});}).catch(async e=>{child.kill();await exited;throw e;});
  return {ready,async stop(){if(child.connected)child.send({type:'ANT_ISOLATED_STOP'});let timer;try{const code=await Promise.race([exited,new Promise((_,no)=>{timer=setTimeout(()=>no(new Error('ISOLATED_STOP_TIMEOUT')),10000);})]);expect(code).toBe(0);}finally{clearTimeout(timer);}}};
}
test('136B real private powers, reconnect, recovery and results',async({browser},info)=>{
 let server,client,context,current,version=0,drop=false;const bots=[],receipts=[],outgoing=[];
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v&&v.gameVersion>=version){current=v;version=v.gameVersion;}if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const id=randomUUID();this.ws.send(JSON.stringify({gameId:this.view.gameId,playerId:this.c.playerId,commandId:id,expectedGameVersion:version,command}));await until(()=>receipts.some(r=>r.commandId===id));const r=receipts.find(r=>r.commandId===id);if(!r.ok)throw new Error('BOT_REFUSED_'+r.message);return r;}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;const done=new Promise(r=>this.ws.addEventListener('close',r,{once:true}));this.ws.close();await done;}
 }
 try{
  await free(3102);await free(5174);server=await start(true);client=await start(false);
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offers=b.view.own.missionDraft.offered,personal=offers.filter(m=>m.scope!=='COLLECTIVE'),selected=personal.length>=2?personal.slice(0,2):[personal[0],offers.find(m=>m.id!==personal[0].id)];await b.send({type:'SELECT_MISSIONS',payload:{missionIds:selected.map(m=>m.id)}});}
  let strat=bots.find(b=>b.view.own.roleId==='STRATEGIST'),sab=bots.find(b=>b.view.own.roleId==='SABOTEUR');
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;
   route.onMessage(raw=>{outgoing.push(JSON.parse(String(raw)));upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-power-ack-loss'});return;}route.send(raw);});
  });
  const login=async b=>{const p=await context.newPage();await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(b.c.playerId);await p.getByPlaceholder('Jeton de session').fill(b.c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(p.locator('.market-powers')).toBeVisible();return p;};
  const folder=join(root,'artifacts/step136B',info.project.name);await mkdir(folder,{recursive:true});
  const snap=async(p,name)=>{expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await p.locator('.market-powers').screenshot({path:join(folder,name+'.png')});};
  const program=async(p,target,kind)=>{
   if(kind)await p.locator('#market-power-kind').selectOption(kind);
   await p.locator('#market-power-target').selectOption(target);
   await p.getByRole('button',{name:'Vérifier mon pouvoir',exact:true}).click();
   await expect(p.getByRole('group',{name:'Confirmation du pouvoir Marché'})).toBeVisible();
   await p.getByRole('button',{name:'Confirmer mon pouvoir',exact:true}).click();
  };
  const card=strat.view.market.rows.find(r=>r.tier==='COMPONENT').slots[0];
  let sp=await login(strat);await program(sp,card.instanceId);await expect(sp.locator('.market-powers')).toContainText('Programmation enregistrée');
  await expect(sp.locator('.market-powers')).toContainText('Charges de planification restantes : 2');await snap(sp,'01-stratege-programme');
  await sp.close();sp=await login(strat);await expect(sp.locator('.market-powers')).toContainText(card.name);await expect(sp.getByRole('button',{name:'Vérifier mon pouvoir',exact:true})).toBeDisabled();
  let bp=await login(sab);drop=true;await program(bp,card.instanceId,'SABOTEUR_MARKET_CARD');
  await expect(bp.getByText('Résultat incertain',{exact:false}).first()).toBeVisible();
  await bp.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
  await expect(bp.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toBeEnabled();
  await bp.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
  await expect(bp.locator('.market-powers')).toContainText('Programmation acceptée par le serveur.');
  const sent=outgoing.filter(e=>e.command.type==='SABOTEUR_MARKET_CARD');expect(sent).toHaveLength(2);expect(sent[0]).toEqual(sent[1]);expect(receipts.some(r=>r.commandId===sent[0].commandId&&r.duplicate)).toBe(true);
  await snap(bp,'02-saboteur-reconnexion');
  await sp.close();await bp.close(); const reconnect=async b=>{await b.close();const next=new Bot(b.c);bots[bots.indexOf(b)]=next;await until(()=>!!next.view);return next;}; strat=await reconnect(strat);sab=await reconnect(sab); for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(current.market.activePlayerId!==strat.c.playerId)await bots.find(b=>b.c.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
  await strat.send({type:'PURCHASE_MARKET',payload:{tier:'COMPONENT',slotIndex:0,prerequisiteStackIds:[]}});
  sp=await login(strat);bp=await login(sab); await expect(sp.locator('.market-powers')).toContainText('Planification appliquée');
  await expect(bp.locator('.market-powers')).toContainText('Sabotage déclenché');await snap(sp,'03-resultat-stratege');await snap(bp,'04-resultat-saboteur');
  await sp.close();await bp.close();strat=await reconnect(strat);sab=await reconnect(sab); while(current.phase==='MARKET')await bots.find(b=>b.c.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
  for(const b of bots)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
  for(const b of bots)await b.send({type:'PASS_ACCUSATION',payload:{}});
  if(current.phase==='ACCUSATION_WINDOW')await strat.send({type:'STRATEGIST_PASS',payload:{}});
  bp=await login(sab);await expect(bp.locator('#market-power-kind')).toBeEnabled();await program(bp,strat.c.playerId,'SABOTEUR_MARKET_PLAYER');
  await expect(bp.locator('.market-powers')).toContainText('Usages Marché consommés : 2 / 2');await snap(bp,'05-sabotage-joueur');
  await bp.close();bp=await login(sab);await expect(bp.locator('.market-powers')).toContainText('Sabotage personnel');
  expect(outgoing.every(e=>e.gameId===sessions.gameId)).toBe(true);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();if(server?.ready.sessionsFile)await expect(access(server.ready.sessionsFile)).rejects.toThrow();if(client?.ready.cacheDirectory)await expect(access(client.ready.cacheDirectory)).rejects.toThrow();await free(3102);await free(5174);}
});
