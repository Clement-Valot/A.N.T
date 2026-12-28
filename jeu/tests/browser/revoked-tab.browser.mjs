import {test,expect} from '@playwright/test';
import {spawnOwned as spawn,waitOwnedExit,certificationFolder,installCertification} from '../../scripts/certification143c/browser-support.mjs';
installCertification(test);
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
 const ready=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('ISOLATED_LAUNCH_TIMEOUT')),15000);child.once('error',()=>{clearTimeout(timer);no(Error('ISOLATED_LAUNCH_FAILED'));});child.once('exit',()=>{clearTimeout(timer);no(Error('ISOLATED_LAUNCH_EXITED'));});child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(m);}});}).catch(async e=>{child.kill();await waitOwnedExit(child);throw e;});
 return {ready,async stop(){if(child.exitCode===null&&child.connected)child.send({type:'ANT_ISOLATED_STOP'});await Promise.race([exited,new Promise((_,no)=>setTimeout(()=>no(Error('ISOLATED_STOP_TIMEOUT')),10000))]);}};
}

for(const scenario of ['three-tabs','lost-ack'])test(`141Y ${scenario}: authority and explicit takeover`,async({browser},info)=>{
 let server,client,context,failedContext,version=0,drop=false;const bots=[],receipts=[],sent=[],links=[],errors=[];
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
  const owner=bots[0],third=bots[1];expect(owner.view.phase).toBe('PREPARATION');await owner.close();
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;
   const link={route,upstream,frames:[],closed:false};links.push(link);
   route.onMessage(raw=>{const e=JSON.parse(String(raw));sent.push(e);upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);link.frames.push(m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;link.closed=true;route.close({code:1000,reason:'isolated-ack-loss'});return;}route.send(raw);});
  });
  const login=async p=>{p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(owner.c.playerId);await p.getByPlaceholder('Jeton de session').fill(owner.c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(p.locator('.stage-decision')).toBeVisible();};
  const finish=async p=>{await p.getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();await p.getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).click();};
  const a=await context.newPage();await login(a);const first=links.at(-1),folder=certificationFolder('step141Y',info.project.name,scenario);await mkdir(folder,{recursive:true});
  if(scenario==='three-tabs'){
   const b=await context.newPage();await login(b);
   // No spontaneous signal exists. The next real command proves revocation.
   await finish(a);await until(()=>receipts.some(r=>r.message==='CONNECTION_REPLACED'));
   await expect(a.locator('.topbar')).toContainText('Connexion remplacée');
   await expect(a.getByRole('button',{name:'Vérifier la fin de préparation',exact:true})).toBeDisabled();
   await a.locator('.topbar').screenshot({path:join(folder,'01-replaced.png')});
   const c=await context.newPage();await login(c);await finish(b);await expect(b.locator('.topbar')).toContainText('Connexion remplacée');
   const frozen=first.frames.filter(m=>m.type!=='COMMAND_RESULT').length,count=links.length;
   await third.send({type:'PASS_PREPARATION',payload:{}});
   // Real round-trip on C is a barrier, without adding a game effect.
   const original=sent.find(e=>e.playerId===owner.c.playerId);links.at(-1).upstream.send(JSON.stringify({...original,commandId:'observer-barrier',playerId:third.c.playerId}));await until(()=>receipts.some(r=>r.commandId==='observer-barrier'));
   expect(first.frames.filter(m=>m.type!=='COMMAND_RESULT')).toHaveLength(frozen);expect(links).toHaveLength(count);
   await a.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(a.locator('.topbar')).toContainText('● Connecté');
   await a.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
   // The rejected original may now be stale because the third player acted.
   await expect(a.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toHaveCount(0);
   const attempts=sent.filter(e=>e.command.type==='PASS_PREPARATION');expect(attempts[2]).toEqual(attempts[0]);
   await finish(a);await expect(a.locator('.stage-decision')).toContainText('Préparation terminée');await a.locator('.stage-decision').screenshot({path:join(folder,'02-taken-over.png')});
   await b.close();await c.close();await expect(a.locator('.topbar')).toContainText('● Connecté');
  }else{
   drop=true;await finish(a);await until(()=>!drop);await expect(a.locator('.topbar')).toContainText('○ Déconnecté');await expect(a.locator('.topbar')).not.toContainText('Connexion remplacée');
   await a.locator('.topbar').screenshot({path:join(folder,'01-network-loss.png')});
   const b=await context.newPage();await login(b);await expect(b.locator('.stage-decision')).toContainText('Préparation terminée');
   await a.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(a.locator('.stage-decision')).toContainText('Préparation terminée');
   await a.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await until(()=>receipts.some(r=>r.duplicate));
   const attempts=sent.filter(e=>e.command.type==='PASS_PREPARATION');expect(attempts).toHaveLength(2);expect(attempts[1]).toEqual(attempts[0]);
   await a.locator('.stage-decision').screenshot({path:join(folder,'02-recovered.png')});
   // B learns revocation through the existing sanitized result, even for an
   // accepted original intention. This frame goes through the real server.
   const previous=links.at(-2);previous.upstream.send(JSON.stringify(attempts[0]));await expect(b.locator('.topbar')).toContainText('Connexion remplacée');
   expect(receipts.filter(r=>r.commandId===attempts[0].commandId&&r.ok&&!r.duplicate)).toHaveLength(1);
   await b.close();await expect(a.locator('.topbar')).toContainText('● Connecté');
   // Actual TCP connection failure, without a routed/fabricated response.
   // Only our memory server is stopped; Vite remains alive for this check.
   await server.stop();server=null;
   failedContext=await browser.newContext({viewport:info.project.use.viewport});
   await failedContext.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   const unavailable=await failedContext.newPage();unavailable.on('pageerror',e=>errors.push(e.message));
   await unavailable.goto('http://127.0.0.1:5174');await unavailable.locator('#player-id').fill(owner.c.playerId);await unavailable.getByPlaceholder('Jeton de session').fill(owner.c.token);await unavailable.getByRole('button',{name:'Se connecter',exact:true}).click();
   await expect(unavailable.getByText('Impossible de communiquer avec le serveur.',{exact:true})).toBeVisible();await expect(unavailable.locator('.topbar')).toContainText('○ Déconnecté');await expect(unavailable.locator('.topbar')).not.toContainText('Connexion remplacée');
   await unavailable.locator('.topbar').screenshot({path:join(folder,'03-network-error.png')});
  }
  expect(errors).toEqual([]);expect(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }finally{await failedContext?.close();await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();await free(3102);await free(5174);}
});
