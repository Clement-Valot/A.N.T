import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {readFile,mkdir,access,writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';

const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw new Error('ISOLATED_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(script){
  const isServer=script.endsWith('-server.mjs');await free(isServer?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,isServer?'tests/browser':'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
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

// Actual creation, commands, resolution and projection; no synthetic GameView.
// Auxiliary players use WS. The evaluated power and the resulting notebook use React.
for(const scenario of ['counter','cover-ARMY','cover-ROLE','disinformation-ARMY','disinformation-ROLE','clandestine','counter-cover','jammer-cover','diplomat','general','clandestine-FORCE','clandestine-ROLE'])
test(`142A delivered effect ${scenario}`,async({browser},info)=>{
 let server,client,context,ownerView;const bots=[],receipts=[],sent=[],errors=[],ownerMessages=[];let version=0;
 const folder=join(root,'artifacts/step142A',info.project.name,scenario);await mkdir(folder,{recursive:true});
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);return v;};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const v=observe(JSON.parse(String(e.data)));if(v)this.view=v;});}
  async send(command,envelope){const e=envelope??{gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};const before=receipts.length;this.ws.send(JSON.stringify(e));await until(()=>receipts.slice(before).some(r=>r.commandId===e.commandId));const r=receipts.slice(before).find(r=>r.commandId===e.commandId);expect(r.ok,r.message??command.type).toBe(true);return {r,e};}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 try{
  await free(3102);await free(5174);server=await start(scenario==='diplomat'?'diplomat-server.mjs':'mechanic-server.mjs');client=await start('isolated-client.mjs');
  const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offers=b.view.own.missionDraft.offered,p=offers.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offers.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  const priority=scenario==='counter-cover'||scenario==='jammer-cover',nonIntel=['diplomat','general'].includes(scenario);
  const isSpy=scenario==='counter'||scenario.startsWith('clandestine')||priority,owner=bots.find(b=>b.view.own.roleId===(isSpy?'SPY':scenario==='diplomat'?'DIPLOMAT':scenario==='general'?'GENERAL':'DOUBLE_AGENT'));
  expect(owner).toBeTruthy();const target=scenario.startsWith('cover')?owner:priority?bots.find(b=>b.view.own.roleId==='DOUBLE_AGENT'):bots.find(b=>b!==owner),type=scenario.endsWith('ROLE')?'ROLE':scenario.endsWith('FORCE')?'FORCE':'ARMY';
  const truth=type==='FORCE'?0:type==='ROLE'?target.view.own.roleId:target.view.own.armyId;
  const requesters=bots.filter(b=>b!==owner&&b!==target).slice(0,2),witness=bots.find(b=>b!==owner&&b!==target&&!requesters.includes(b));
  await owner.close();context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw)),v=observe(m);if(v)ownerView=v;ownerMessages.push(m);route.send(raw);});});
  const login=async(c)=>{const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await button(p,'Se connecter').click();await expect(p.getByRole('heading',{name:'Centre d’opérations',exact:true})).toBeVisible();return p;};
  const page=await login(owner.c);
  const power=nonIntel?(scenario==='diplomat'?'DIPLOMAT_PROTECT':'GENERAL_ORDER'):isSpy?(scenario.startsWith('clandestine')?'SPY_CLANDESTINE_INTEL':'SPY_COUNTER_INTEL'):scenario.startsWith('cover')?'DOUBLE_AGENT_COVER':'DOUBLE_AGENT_DISINFORMATION';
  const prefix=nonIntel?scenario:scenario==='counter'||priority?'counter-intel':scenario.startsWith('clandestine')?'clandestine':scenario.startsWith('cover')?'cover':'disinformation';
  const panel=page.locator('.'+(prefix==='general'?'general-order':prefix)+'-panel');
  if(prefix==='general')await page.locator('#general-order').selectOption('EXERCISE');
  else if(prefix!=='cover')await page.locator('#'+prefix+'-target').selectOption(target.c.playerId);
  if(!nonIntel&&prefix!=='counter-intel')await page.locator('#'+prefix+'-type').selectOption(type);
  const verb=prefix==='general'?'l’ordre':prefix==='counter-intel'||prefix==='diplomat'?'la protection':prefix==='clandestine'?'le renseignement':prefix==='cover'?'la couverture':'la désinformation';
  await button(panel,'Vérifier '+verb).click();await panel.screenshot({path:join(folder,'01-confirmation.png')});
  const n=receipts.length;await button(panel,'Confirmer '+verb).click();await until(()=>receipts.slice(n).some(r=>r.ok&&sent.find(e=>e.commandId===r.commandId)?.command.type===power));
  const original=sent.find(e=>e.command.type===power),accepted=receipts.slice(n).find(r=>r.commandId===original.commandId);expect(accepted.ok).toBe(true);
  const beforeReplay=ownerView; // Same exact intention, through the real WS after switching to an auxiliary socket.
  await panel.screenshot({path:join(folder,'02-programmed.png')});await page.close();
  const ownerBot=new Bot(owner.c);bots[bots.indexOf(owner)]=ownerBot;await until(()=>!!ownerBot.view);
  const reconnectVersion=ownerBot.view.gameVersion;expect(ownerBot.view.own).toEqual(beforeReplay.own);
  const replay=await ownerBot.send(original.command,original);expect(replay.r.duplicate).toBe(true);expect(replay.r.view.gameVersion).toBe(reconnectVersion);expect(replay.r.view.own).toEqual(beforeReplay.own);
  if(priority)await target.send({type:'DOUBLE_AGENT_COVER',payload:{intelType:'ARMY'}});
  for(const b of bots){expect(b.view.players.every(p=>!('roleId'in p)&&!('armyId'in p)&&!('resources'in p))).toBe(true);if(b!==ownerBot&&b.view.own.roleId!=='DOUBLE_AGENT')expect(b.view.own.preparation?.doubleAgentCover).toBeUndefined();}
  // Entire evaluated round follows real authoritative commands, never direct state mutation.
  for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(ownerBot.view.phase==='MARKET')await bots.find(b=>b.c.playerId===ownerBot.view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
  const attacker=bots.find(b=>b.view.own.roleId==='SOLDIER'),beforeCoins=new Map(bots.map(b=>[b.c.playerId,b.view.own.resources.coins]));
  for(const b of bots){const attack=scenario==='diplomat'&&b===attacker,intel=!nonIntel&&!scenario.startsWith('clandestine')&&requesters.includes(b);await b.send({type:'PROGRAM_MILITARY',payload:{actionType:attack?'ATTACK':scenario==='jammer-cover'&&b===target?'JAMMER':intel?'INTEL_'+type:'EXERCISE',...(attack||intel?{targetPlayerId:target.c.playerId}:{})}});}
  expect(ownerBot.view.phase).toBe('ACCUSATION_WINDOW');
  for(const b of bots)expect(b.view.own.intelNotebook).toEqual([]);
  const strat=bots.find(b=>b.view.own.roleId==='STRATEGIST');if(strat?.view.own.strategistIntervention?.respondedThisRound===false)await strat.send({type:'STRATEGIST_PASS',payload:{}});
  for(const b of bots)await b.send({type:'PASS_ACCUSATION',payload:{}});
  expect(ownerBot.view.phase).toBe('PREPARATION');expect(ownerBot.view.round).toBe(2);
  const recipients=nonIntel?[ownerBot,target]:scenario.startsWith('clandestine')?[ownerBot]:requesters;
  const entries=recipients.flatMap(b=>b.view.own.intelNotebook);
  expect(entries).toHaveLength(nonIntel||scenario==='jammer-cover'?0:scenario==='counter'||scenario.startsWith('clandestine')||scenario==='counter-cover'?1:2);
  for(const e of entries){expect(Object.keys(e).sort()).toEqual(['attemptId','displayedValue','round','targetPlayerId','type']);expect(e).toMatchObject({round:1,targetPlayerId:target.c.playerId,type});}
  if(scenario==='counter'||scenario.startsWith('clandestine'))expect(entries[0].displayedValue).toBe(truth);
  else if(scenario==='counter-cover')expect(entries[0].displayedValue).not.toBe(truth);
  else if(!nonIntel&&scenario!=='jammer-cover'){expect(entries.filter(e=>e.displayedValue===truth)).toHaveLength(1);expect(entries.filter(e=>e.displayedValue!==truth)).toHaveLength(1);}
  if(scenario==='diplomat'){expect(target.view.own.resources.coins).toBe(beforeCoins.get(target.c.playerId)+2);expect(attacker.view.own.resources.coins).toBe(beforeCoins.get(attacker.c.playerId));expect(ownerBot.view.own.diplomatProtection.chargesRemaining).toBe(0);}
  if(scenario==='general'){expect(ownerBot.view.own.commandPoints).toBe(1);for(const b of bots.filter(b=>b!==ownerBot))expect(b.view.own.commandPoints).toBe(0);}
  if(priority){expect(ownerBot.view.own.spyCounterIntel.chargesRemaining).toBe(0);expect(target.view.own.preparation.doubleAgentCover.chargesRemaining).toBe(1);}
  expect(witness.view.own.intelNotebook).toEqual([]);
  for(const b of bots){expect(JSON.stringify(b.view)).not.toMatch(/resolutionSource|coverValue|disinformationValue|spyProtectionConsumed/);}
  // Recipient rendering and fresh authentication are part of the proof, not fabricated view injection.
  for(const b of recipients){await b.close();const p=await login(b.c),notebook=p.locator('.intel-notebook');const expected=b.view.own.intelNotebook;await expect(notebook.locator('li')).toHaveCount(expected.length);for(const e of expected)await expect(notebook).toContainText(String(e.displayedValue));await expect(notebook).not.toContainText(/falsifi|couverture|désinformation/i);await notebook.screenshot({path:join(folder,'03-notebook-'+b.c.playerId+'.png')});if(scenario==='general'&&b===ownerBot){await expect(p.locator('.own-command-points')).toContainText('Vos Commandements : 1');await p.locator('.general-order-panel').screenshot({path:join(folder,'04-commandment.png')});}expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await p.close();const again=await login(b.c);await expect(again.locator('.intel-notebook li')).toHaveCount(expected.length);if(scenario==='general'&&b===ownerBot)await expect(again.locator('.own-command-points')).toContainText('Vos Commandements : 1');await again.close();}
  expect(errors).toEqual([]);await writeFile(join(folder,'journal.json'),JSON.stringify({scenario,result:'PASS',power,activation:'React',resolution:'authoritative WS round',roundAfter:2,duplicate:true,delivered:entries.map(e=>({type:e.type,round:e.round,target:e.targetPlayerId,value:e.displayedValue})),privacy:'recipient keys only; no provenance; witness empty',javascriptErrors:errors},null,2));
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});

