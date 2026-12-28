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
  await free(script==='diplomat-server.mjs'?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,script==='diplomat-server.mjs'?'tests/browser':'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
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

for(const decision of ['INTERVENE','PASS'])test(`141W ${decision}: real intervention, lost ACK, replacement and privacy`,async({browser},info)=>{
 let server,client,context;const bots=[],receipts=[],sent=[],views=[],errors=[],ownerLinks=[];let version=0,drop=false,conflict=true;
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};this.ws.send(JSON.stringify(e));await until(()=>receipts.some(r=>r.commandId===e.commandId));const r=receipts.find(r=>r.commandId===e.commandId);expect(r.ok,r.message??'accepted').toBe(true);return r;}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 try{
  await free(3102);await free(5174);server=await start('diplomat-server.mjs');client=await start('isolated-client.mjs');
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offered=b.view.own.missionDraft.offered,p=offered.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offered.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  const owner=bots.find(b=>b.view.own.roleId==='STRATEGIST'),attacker=bots.find(b=>b!==owner),target=bots.find(b=>![owner,attacker].includes(b)),observer=bots.find(b=>![owner,attacker,target].includes(b)),driver=bots.find(b=>![owner,attacker,target,observer].includes(b));expect(owner).toBeTruthy();
  for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(bots[0].view.phase==='MARKET')await bots.find(b=>b.c.playerId===bots[0].view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
  for(const b of bots)await b.send({type:'PROGRAM_MILITARY',payload:b===attacker?{actionType:'ATTACK',targetPlayerId:target.c.playerId}:{actionType:'EXERCISE'}});
  expect(owner.view.phase).toBe('ACCUSATION_WINDOW');const resources=owner.view.own.resources;for(const b of [owner,attacker,target,observer])await b.close();
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;const recipient=u.searchParams.get('token')===owner.c.token?'owner':u.searchParams.get('token')===attacker.c.token?'attacker':u.searchParams.get('token')===target.c.token?'target':'observer';if(recipient==='owner')ownerLinks.push(upstream);
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);if(conflict&&['STRATEGIST_INTERVENE','STRATEGIST_PASS'].includes(e.command.type)){conflict=false;await driver.send({type:'PASS_ACCUSATION',payload:{}});}upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.push({recipient,view:v});if(recipient==='owner'&&drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-strategist-ack-loss'});return;}route.send(raw);});
  });
  const login=async(p,c)=>{await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();};
  const page=await context.newPage(),attackerPage=await context.newPage(),targetPage=await context.newPage(),observerPage=await context.newPage();for(const p of [page,attackerPage,targetPage,observerPage])p.on('pageerror',e=>errors.push(e.message));
  for(const [p,c] of [[attackerPage,attacker.c],[targetPage,target.c],[observerPage,observer.c]]){await login(p,c);await expect(p.locator('.accusation-panel')).toBeVisible();await expect(p.locator('.strategist-panel')).toHaveCount(0);}await login(page,owner.c);const panel=page.locator('.accusation-panel'),strategy=page.locator('.strategist-panel');await expect(strategy).toContainText('Charges restantes : 1');
  const latest=who=>views.filter(x=>x.recipient===who).at(-1).view,beforeAttacker=latest('attacker').own,beforeTarget=latest('target').own,beforeObserver=latest('observer').own;
  expect(latest('owner').own.strategistIntervention.eligibleAttacks).toEqual([{attackerId:attacker.c.playerId,targetPlayerId:target.c.playerId}]);
  const folder=certificationFolder('step141W',info.project.name,decision.toLowerCase());await mkdir(folder,{recursive:true});
  if(decision==='INTERVENE')await page.locator('#strategist-attack').selectOption(attacker.c.playerId);
  const propose=()=>strategy.getByRole('button',{name:decision==='INTERVENE'?'Vérifier mon intervention':'Passer mon intervention',exact:true}).click();
  await propose();await expect(panel.getByRole('group',{name:'Confirmation de décision'})).toBeVisible();expect(sent.filter(e=>['STRATEGIST_INTERVENE','STRATEGIST_PASS'].includes(e.command.type))).toHaveLength(0);await panel.screenshot({path:join(folder,'01-confirmation.png')});
  await panel.getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();await expect(panel).toContainText('La partie a évolué');await expect(strategy).toContainText('Charges restantes : 1');await panel.screenshot({path:join(folder,'02-refused.png')});
  await propose();drop=true;await panel.getByRole('button',{name:'Confirmer et verrouiller',exact:true}).evaluate(b=>{b.click();b.click();});await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
  await expect(strategy).toContainText(decision==='INTERVENE'?'Réponse verrouillée : intervention':'Réponse verrouillée : passage');await expect(strategy).toContainText(`Charges restantes : ${decision==='INTERVENE'?0:1}`);await expect(page.locator('#strategist-attack')).toHaveCount(0);
  await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(panel).toContainText('Décision d’intervention enregistrée par le serveur.');await panel.screenshot({path:join(folder,'03-reconnected.png')});
  const attempts=sent.filter(e=>['STRATEGIST_INTERVENE','STRATEGIST_PASS'].includes(e.command.type));expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);expect(attempts[1].command.payload).toEqual(decision==='INTERVENE'?{attackerId:attacker.c.playerId}:{});expect(receipts.some(r=>r.commandId===attempts[1].commandId&&r.duplicate)).toBe(true);
  expect(latest('owner').own.resources).toEqual(resources);expect(latest('owner').own.accusation.submitted).toBe(false);expect(latest('owner').own.score.rolePM).toBe(0);
  expect(latest('target').own).toEqual(beforeTarget);expect(latest('observer').own).toEqual(beforeObserver);const expectedAttacker=structuredClone(beforeAttacker);if(decision==='INTERVENE')expectedAttacker.military.action.status='CANCELLED';expect(latest('attacker').own).toEqual(expectedAttacker);
  for(const x of views){expect(JSON.stringify(x.view)).not.toMatch(/strategistChangedWin|breakdown|attackerSnapshot/);if(x.recipient!=='owner')expect(x.view.own).not.toHaveProperty('strategistIntervention');expect(x.view.players.every(p=>!('roleId' in p)&&!('armyId' in p))).toBe(true);}
  const oldLink=ownerLinks.at(-1),replacement=await context.newPage();replacement.on('pageerror',e=>errors.push(e.message));await login(replacement,owner.c);await expect(replacement.locator('.strategist-panel')).toContainText('Réponse verrouillée');
  const n=receipts.length;oldLink.send(JSON.stringify(attempts[1]));await until(()=>receipts.slice(n).some(r=>r.code==='UNAUTHORIZED'));expect(receipts.slice(n).find(r=>r.commandId===attempts[1].commandId)).toEqual({ok:false,commandId:attempts[1].commandId,code:'UNAUTHORIZED',message:'CONNECTION_REPLACED'});expect(sent.filter(e=>['STRATEGIST_INTERVENE','STRATEGIST_PASS'].includes(e.command.type))).toHaveLength(3);
  for(const p of [replacement,attackerPage,targetPage,observerPage])expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(errors).toEqual([]);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});

