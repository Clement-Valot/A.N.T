import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
import {scenes} from './missions-closure142.fixture.mjs';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+15000;while(true){const v=await read();if(v)return v;if(Date.now()>end)throw Error('MISSION_CLOSURE_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,15));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();return {child,exited:new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));})};}
const groups=[scenes.slice(0,3),scenes.slice(3,6),scenes.slice(6,9),scenes.slice(9,13),scenes.slice(13)];
for(const [group,selected] of groups.entries())test('142F missions and accusation resolution group '+group,async({browser},info)=>{
 let directory,server,client,context,success=false;const allBots=[],base=join(root,'artifacts/step142F',info.project.name);await mkdir(base,{recursive:true});
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-mission142f-'));
  const env={...process.env,ANT_MISSION142F_HANDOFF:directory,ANT_MISSION142F_CASES:selected.map(c=>c.id).join(','),ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/missions-closure142.test.mjs','--maxWorkers','1'],env);
  const sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  for(const s of sessions){
   const c=scenes.find(c=>c.id===s.caseId),folder=join(base,c.id);await mkdir(folder,{recursive:true});const receipts=[],sent=[],errors=[],bots=[],views=new Map();let version=0,view,drop=false;
   const observe=(id,m)=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v){version=Math.max(version,v.gameVersion);if(!views.has(id)||v.gameVersion>=views.get(id).gameVersion)views.set(id,v);if(id===c.owner&&(!view||v.gameVersion>=view.gameVersion))view=v;}if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
   class Bot{
    constructor(credentials){this.c=credentials;this.ready=false;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(credentials.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{observe(credentials.playerId,JSON.parse(String(e.data)));this.ready=true;});allBots.push(this);}
    async send(command){const e={gameId:s.gameId,playerId:this.c.playerId,commandId:crypto.randomUUID(),expectedGameVersion:version,command},n=receipts.length;this.ws.send(JSON.stringify(e));const r=await until(()=>receipts.slice(n).find(r=>r.commandId===e.commandId));expect(r.ok,r.message??command.type).toBe(true);if(view)await until(()=>view.gameVersion>=r.gameVersion);return r;}
    async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
   }
   for(const credentials of s.credentials.filter(x=>x.playerId!==c.owner)){const b=new Bot(credentials);bots.push(b);await until(()=>b.ready);}
   const credentials=s.credentials.find(x=>x.playerId===c.owner);
   context=await browser.newContext({viewport:info.project.use.viewport});
   await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(c.owner,m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-mission-ack-loss'});return;}route.send(raw);});});
   const login=async()=>{const p=await context.newPage();p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(credentials.playerId);await p.getByPlaceholder('Jeton de session').fill(credentials.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(p.getByRole('heading',{name:'Mes missions',exact:true})).toBeVisible();return p;};
   let page=await login();expect(view.own.score.missionsPM).toBe(0);expect(view.own.missionDraft.selected.map(m=>m.id)).toEqual(s.missions);
   for(const m of view.own.missionDraft.selected)await expect(page.getByText(m.name+' · En cours',{exact:true})).toBeVisible();
   await page.screenshot({path:join(folder,'01-before.png')});
   const sendUI=async(propose,panel,confirm='Confirmer et verrouiller',recover=false,accepted=true)=>{
    const n=receipts.length;await propose();if(recover)drop=true;await panel.getByRole('button',{name:confirm,exact:true}).evaluate(b=>{b.click();b.click();});const r=await until(()=>receipts.slice(n).find(r=>sent.some(e=>e.commandId===r.commandId)));expect(r.ok,r.message).toBe(accepted);
    if(recover){await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();const duplicate=await until(()=>receipts.find(x=>x.commandId===r.commandId&&x.duplicate));expect(duplicate.view.own).toEqual(r.view.own);const attempts=sent.filter(e=>e.commandId===r.commandId);expect(attempts).toHaveLength(2);expect(attempts[0]).toEqual(attempts[1]);}
    return r;
   };
   const passAccusation=async()=>{const panel=page.locator('.accusation-panel');await sendUI(()=>panel.getByRole('button',{name:'Passer mon accusation',exact:true}).click(),panel);};
   const nextRound=async()=>{
    // Stage controls use the shared recovery path; no phase is advanced locally.
    await page.getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();await page.getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).click();await until(()=>view.own.preparation.ready);
    for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
    while(view.phase==='MARKET'){if(view.market.activePlayerId===c.owner){const n=receipts.length;await page.getByRole('button',{name:'Passer mon tour',exact:true}).click();await until(()=>receipts.length>n);}else await bots.find(b=>b.c.playerId===view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});}
   };
   if(c.market){
    await page.locator(`.market-row[data-tier="${c.id==='collective-heavy'?'HEAVY_WEAPON':'FORBIDDEN_ARSENAL'}"] .market-card`).first().locator('.market-select').click();const inputs=page.locator('.market-preparation .market-stack input');for(let i=0;i<await inputs.count();i++)await inputs.nth(i).setChecked(i<(c.id==='collective-heavy'?1:3));
    const n=receipts.length;await page.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();await until(()=>receipts.length>n);expect(receipts.at(-1).ok).toBe(true);
    while(view.phase==='MARKET')await bots.find(b=>b.c.playerId===view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
   }
   const initialCoins=view.own.resources.coins;
   for(let round=0;round<(c.rounds??1);round++){
    if(view.phase==='MILITARY_PROGRAMMING'){
     const quiet=c.id==='collective-combat'&&round===2;
     await page.locator('#military-action').selectOption(quiet?'EXERCISE':c.action??'EXERCISE');if(c.target&&!quiet)await page.locator('#military-target').selectOption(c.target);
     const panel=page.getByRole('region',{name:'Programmation militaire',exact:true});await sendUI(()=>panel.getByRole('button',{name:'Vérifier mon action',exact:true}).click(),panel,'Confirmer et verrouiller',round===0);
     for(const b of bots){const t=c.id==='collective-combat'&&!quiet&&['player-8','player-9'].includes(b.c.playerId)?{actionType:'ATTACK',targetPlayerId:b.c.playerId==='player-8'?'player-3':'player-4'}:{actionType:'EXERCISE'};await b.send({type:'PROGRAM_MILITARY',payload:t});}
    }
    expect(view.phase).toBe('ACCUSATION_WINDOW');
    if(c.type){
     await page.locator('#accusation-target').selectOption('player-2');await page.locator('#accusation-type').selectOption(c.type);
     if(c.type!=='ROLE')await page.locator('#accusation-army').selectOption(c.correct?'AIR':'NAVAL');
     if(c.type!=='ARMY')await page.locator('#accusation-role').selectOption(c.correct?'SPY':'SOLDIER');
     const before=new Map([...views].map(([id,v])=>[id,JSON.parse(JSON.stringify(v.own))]));
     const panel=page.locator('.accusation-panel'),initialView=JSON.parse(JSON.stringify(view));const result=await sendUI(()=>panel.getByRole('button',{name:'Vérifier mon accusation',exact:true}).click(),panel,'Confirmer et verrouiller',!c.refusal,!c.refusal);
     if(c.refusal){expect(result.message).toBe(c.refusal);expect(result.view).toEqual(initialView);await expect(panel.getByRole('alert')).toContainText(c.id==='insolvent'?'Pièces insuffisantes':'Cette accusation a déjà été utilisée');await panel.screenshot({path:join(folder,'04-refused.png')});}
     for(const [id,v] of views)if(id!==c.owner)expect(v.own).toEqual(before.get(id));
     if(c.refusal)await passAccusation();
    }else await passAccusation();
    for(const b of bots)await b.send({type:'PASS_ACCUSATION',payload:{}});
    if(view.own.roleId==='STRATEGIST'){
     const panel=page.locator('.accusation-panel');await sendUI(()=>panel.getByRole('button',{name:'Passer mon intervention',exact:true}).click(),panel);
    }else await bots.find(b=>views.get(b.c.playerId).own.roleId==='STRATEGIST').send({type:'STRATEGIST_PASS',payload:{}});
    await until(()=>view.phase==='PREPARATION');
    if(round+1<(c.rounds??1)){expect(view.own.score.missionsPM).toBe(c.id==='collective-combat'&&round===1?3:0);await nextRound();}
   }
   expect(view.own.score.missionsPM).toBe(c.reward);const own=JSON.parse(JSON.stringify(view.own));
   for(const m of own.missionDraft.selected)await expect(page.getByText(m.name+' · '+(m.completed?'Accomplie':'En cours'),{exact:true})).toBeVisible();
   if(c.type)expect(own.resources.coins).toBe(Math.min(8,initialCoins+(c.refusal?0:(c.type==='BOTH'?2:1)*(c.correct?1:-1))+1));
   await page.screenshot({path:join(folder,'02-result.png')});await page.close();page=await login();expect(view.own).toEqual(own);await page.screenshot({path:join(folder,'03-reconnected.png')});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(errors).toEqual([]);
   for(const [id,v] of views){expect(v.players.every(p=>!('armyId'in p)&&!('roleId'in p)&&!('resources'in p))).toBe(true);if(id!==c.owner){expect(v.own.missionDraft.selected).toEqual([]);expect(v).not.toHaveProperty('missionProgress');}}
   await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',caseId:c.id,missionIds:s.missions,missionsPM:own.score.missionsPM,coins:own.resources.coins,round:view.round,originalEnvelopeReplay:!c.refusal,refusal:c.refusal??null,exactOwnAfterReconnect:true,javascriptErrors:errors},null,2));
   await context.close();context=undefined;await Promise.all(bots.map(b=>b.close()));
  }success=true;
 }finally{
  await context?.close();await Promise.all(allBots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);}if(server){await writeFile(join(directory,'stop'),'');const code=await server.exited;if(success){expect(code).toBe(0);await writeFile(join(base,'authoritative-group-'+group+'.json'),await readFile(join(directory,'summary.json')));}}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-mission142f-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);
 }
});
