import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';
const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw Error('ISOLATED_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(script){
 await free(script==='diplomat-server.mjs'?3102:5174);
 const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
 for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
 const child=spawn(process.execPath,['--import','tsx',join(root,script==='diplomat-server.mjs'?'tests/browser':'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();
 const exited=new Promise(r=>child.once('exit',r));
 const ready=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('ISOLATED_LAUNCH_TIMEOUT')),15000);child.once('error',()=>{clearTimeout(timer);no(Error('ISOLATED_LAUNCH_FAILED'));});child.once('exit',()=>{clearTimeout(timer);no(Error('ISOLATED_LAUNCH_EXITED'));});child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(m);}});}).catch(async e=>{child.kill();await exited;throw e;});
 return {ready,async stop(){if(child.exitCode===null&&child.connected)child.send({type:'ANT_ISOLATED_STOP'});await Promise.race([exited,new Promise((_,no)=>setTimeout(()=>no(Error('ISOLATED_STOP_TIMEOUT')),10000))]);}};
}

// Nine rounds below are network-bot setup, NOT a nine-round React E2E campaign.
for(const position of ['early','last'])test(`141X ${position}: real Truth, refused stale version, lost ACK, reconnect and finalization`,async({browser},info)=>{
 let server,client,context,version=0,drop=false,conflict=true;const bots=[],receipts=[],sent=[],views=[],errors=[],ownerLinks=[];
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
 class Bot{
  constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
  async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,expectedGameVersion:version,commandId:randomUUID(),command};this.ws.send(JSON.stringify(e));await until(()=>receipts.some(r=>r.commandId===e.commandId));const r=receipts.find(r=>r.commandId===e.commandId);expect(r.ok,r.message??'accepted').toBe(true);return r;}
  async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
 }
 try{
  await free(3102);await free(5174);server=await start('diplomat-server.mjs');client=await start('isolated-client.mjs');const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  for(const b of bots){const offered=b.view.own.missionDraft.offered,p=offered.filter(m=>m.scope!=='COLLECTIVE');await b.send({type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offered.find(m=>m.id!==p[0].id)]).map(m=>m.id)}});}
  for(let round=1;round<=9;round++){
   expect(bots[0].view.phase).toBe('PREPARATION');expect(bots[0].view.round).toBe(round);
   for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
   while(bots[0].view.phase==='MARKET')await bots.find(b=>b.c.playerId===bots[0].view.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
   for(const b of bots)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
   for(const b of bots)await b.send({type:'PASS_ACCUSATION',payload:{}});
   if(bots[0].view.phase==='ACCUSATION_WINDOW')await bots.find(b=>b.view.own.roleId==='STRATEGIST').send({type:'STRATEGIST_PASS',payload:{}});
  }
  expect(bots[0].view.phase).toBe('TRUTH_PHASE');
  const identities=bots.map(b=>({id:b.c.playerId,armyId:b.view.own.armyId,roleId:b.view.own.roleId}));
  const guesses=id=>identities.filter(p=>p.id!==id).map(({id:targetPlayerId,armyId,roleId})=>({targetPlayerId,armyId,roleId}));
  const owner=bots[0],target=bots[1],third=bots[2],driver=bots[3];
  if(position==='last')for(const b of bots.filter(b=>![owner,driver].includes(b)))await b.send({type:'SUBMIT_TRUTH',payload:{guesses:guesses(b.c.playerId)}});
  for(const b of [owner,target,third])await b.close();
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;
   const recipient=u.searchParams.get('token')===owner.c.token?'owner':u.searchParams.get('token')===target.c.token?'target':'third';if(recipient==='owner')ownerLinks.push(upstream);
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);if(conflict&&e.command.type==='SUBMIT_TRUTH'){conflict=false;await driver.send({type:'SUBMIT_TRUTH',payload:{guesses:guesses(driver.c.playerId)}});}upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.push({recipient,view:v});if(recipient==='owner'&&drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-truth-ack-loss'});return;}route.send(raw);});
  });
  const login=async(p,c)=>{await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();};
  const page=await context.newPage(),targetPage=await context.newPage(),thirdPage=await context.newPage();for(const p of [page,targetPage,thirdPage])p.on('pageerror',e=>errors.push(e.message));
  for(const [p,c] of [[targetPage,target.c],[thirdPage,third.c],[page,owner.c]]){await login(p,c);await expect(p.locator('.truth-panel')).toBeVisible();}
  const panel=page.locator('.truth-panel'),folder=join(root,'artifacts/step141X',info.project.name,position);await mkdir(folder,{recursive:true});
  await expect(panel.getByRole('button',{name:'Vérifier mes huit réponses',exact:true})).toBeDisabled();
  for(const p of guesses(owner.c.playerId)){await page.locator('#truth-army-'+p.targetPlayerId).selectOption(p.armyId);await page.locator('#truth-role-'+p.targetPlayerId).selectOption(p.roleId);}
  await panel.getByRole('button',{name:'Vérifier mes huit réponses',exact:true}).click();expect(sent.filter(e=>e.command.type==='SUBMIT_TRUTH')).toHaveLength(0);await panel.screenshot({path:join(folder,'01-confirmation.png')});
  await panel.getByRole('button',{name:'Confirmer et verrouiller mes réponses',exact:true}).click();await expect(panel).toContainText('La partie a évolué');await panel.screenshot({path:join(folder,'02-refused.png')});
  await panel.getByRole('button',{name:'Vérifier mes huit réponses',exact:true}).click();drop=true;await panel.getByRole('button',{name:'Confirmer et verrouiller mes réponses',exact:true}).evaluate(b=>{b.click();b.click();});
  await until(()=>!drop);await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
  if(position==='early'){await expect(panel).toContainText('Réponse verrouillée');await expect(panel.locator('select')).toHaveCount(0);}else await expect(page.locator('.final-results')).toBeVisible();
  await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
  await until(()=>receipts.some(r=>r.duplicate&&r.commandId===sent.filter(e=>e.command.type==='SUBMIT_TRUTH')[1]?.commandId));
  await expect(page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toHaveCount(0);
  const attempts=sent.filter(e=>e.command.type==='SUBMIT_TRUTH');expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);expect(attempts[1].command.payload.guesses).toEqual(guesses(owner.c.playerId));
  await (position==='early'?panel:page.locator('.final-results')).screenshot({path:join(folder,'03-reconnected.png')});
  const beforeEnd=views.filter(x=>x.view.phase!=='GAME_ENDED');for(const {view:v} of beforeEnd){expect(v).not.toHaveProperty('debrief');expect(v).not.toHaveProperty('ranking');expect(JSON.stringify(v)).not.toMatch(/guesses|rawScore|evaluations/);expect(v.players.every(p=>!('armyId' in p)&&!('roleId' in p))).toBe(true);}
  if(position==='early'){
   for(const b of bots.filter(b=>![owner,driver].includes(b))){if(b.ws.readyState===WebSocket.CLOSED){const fresh=new Bot(b.c);bots.push(fresh);await until(()=>!!fresh.view);await fresh.send({type:'SUBMIT_TRUTH',payload:{guesses:guesses(fresh.c.playerId)}});}else await b.send({type:'SUBMIT_TRUTH',payload:{guesses:guesses(b.c.playerId)}});}
   await expect(page.locator('.final-results')).toBeVisible();
  }
  const final=views.filter(x=>x.recipient==='owner').at(-1).view;expect(final.phase).toBe('GAME_ENDED');expect(final.own.score.truthPM).toBe(5);await page.locator('.final-results').screenshot({path:join(folder,'04-final.png')});
  const oldLink=ownerLinks.at(-1),replacement=await context.newPage();replacement.on('pageerror',e=>errors.push(e.message));await login(replacement,owner.c);await expect(replacement.locator('.final-results')).toBeVisible();
  const n=receipts.length;oldLink.send(JSON.stringify(attempts[1]));await until(()=>receipts.slice(n).some(r=>r.code==='UNAUTHORIZED'));expect(receipts.slice(n).find(r=>r.commandId===attempts[1].commandId)).toEqual({ok:false,commandId:attempts[1].commandId,code:'UNAUTHORIZED',message:'CONNECTION_REPLACED'});
  expect(sent.filter(e=>e.command.type==='SUBMIT_TRUTH')).toHaveLength(3);for(const p of [page,replacement])expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(errors).toEqual([]);
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});
