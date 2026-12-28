import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const v=await read();if(v)return v;if(Date.now()>end)throw Error('PASSIVE_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,15));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();return {child,exited:new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));})};}
test('142C seven independent passive-score scenes, real final submission and restore',async({browser},info)=>{
 let directory,server,client,context,success=false;const bots=[];
 const base=join(root,'artifacts/step142C',info.project.name);await mkdir(base,{recursive:true});
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-passive142-'));
  const env={...process.env,ANT_PASSIVE142_HANDOFF:directory,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/passive-score142.test.mjs','--maxWorkers','1'],env);
  const sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  for(const session of sessions){
   const folder=join(base,session.caseId);await mkdir(folder,{recursive:true});const receipts=[],sent=[],errors=[],frames=[];let version=0,ownerView,drop=session.caseId==='zero';
   const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);return v;};
   class Bot{
    constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data)),v=observe(m);if(v)this.view=v;});}
    async send(command){const e={gameId:this.view.gameId,playerId:this.c.playerId,commandId:crypto.randomUUID(),expectedGameVersion:version,command};this.ws.send(JSON.stringify(e));const r=await until(()=>receipts.find(r=>r.commandId===e.commandId));expect(r.ok,r.message??'accepted').toBe(true);return {e,r};}
    async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
   }
   const cohort=[];for(const c of session.credentials){const b=new Bot(c);bots.push(b);cohort.push(b);await until(()=>!!b.view);}
   const owner=cohort.find(b=>b.c.playerId==='player-9');await owner.close();
   context=await browser.newContext({viewport:info.project.use.viewport});
   await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;
    route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw)),v=observe(m);frames.push(m.type);if(v)ownerView=v;if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-final-ack-loss'});return;}route.send(raw);});});
   const login=async()=>{const p=await context.newPage();p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(owner.c.playerId);await p.getByPlaceholder('Jeton de session').fill(owner.c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await until(()=>ownerView?.own?.playerId===owner.c.playerId||ownerView?.phase==='TRUTH_PHASE'||ownerView?.phase==='GAME_ENDED');return p;};
   const page=await login();await expect(page.locator('.truth-panel')).toBeVisible();
   for(const b of cohort.filter(b=>b!==owner)){
    await b.send({type:'SUBMIT_TRUTH',payload:{guesses:session.guesses[b.c.playerId]}});
    await until(()=>ownerView?.gameVersion===version);
    expect(ownerView.phase).toBe('TRUTH_PHASE');expect(ownerView.debrief).toBeUndefined();expect(ownerView.ranking).toBeUndefined();
    for(const other of cohort.filter(b=>b!==owner)){expect(other.view.debrief).toBeUndefined();expect(other.view.own.score.rolePM).toBe(0);expect(other.view.players.every(p=>!('armyId' in p)&&!('roleId' in p)&&!('resources' in p))).toBe(true);}
   }
   await expect(page.locator('.final-results')).toHaveCount(0);
   for(const guess of session.guesses[owner.c.playerId]){await page.locator('#truth-army-'+guess.targetPlayerId).selectOption(guess.armyId);await page.locator('#truth-role-'+guess.targetPlayerId).selectOption(guess.roleId);}
   await page.getByRole('button',{name:'Vérifier mes huit réponses',exact:true}).click();await page.locator('.truth-panel').screenshot({path:join(folder,'01-before-final.png')});
   await page.getByRole('button',{name:'Confirmer et verrouiller mes réponses',exact:true}).click();
   if(session.caseId==='zero'){
    await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
    await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
    await until(()=>receipts.some(r=>r.duplicate));const attempts=sent.filter(e=>e.command.type==='SUBMIT_TRUTH');expect(attempts).toHaveLength(2);expect(attempts[1]).toEqual(attempts[0]);
   }
   await expect(page.locator('.final-results')).toBeVisible();await until(()=>ownerView?.phase==='GAME_ENDED');
   const scores=Object.fromEntries(ownerView.debrief.map(p=>[p.playerId,p.score.rolePM]));for(const [id,pm] of Object.entries(session.expected)){
    expect(scores[id],id).toBe(pm);const row=page.locator('.final-player').filter({has:page.getByRole('heading',{name:new RegExp('— Fiction '+id.split('-')[1]+'$')})});
    await expect(row.locator('.final-details > div').filter({has:page.getByText('PM rôle',{exact:true})}).locator('dd')).toHaveText(String(pm));
   }
   await page.locator('.final-results').screenshot({path:join(folder,'02-final.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   const final=JSON.parse(JSON.stringify(ownerView.debrief));await page.close();const restored=await login();await expect(restored.locator('.final-results')).toBeVisible();expect(ownerView.debrief).toEqual(final);expect(errors).toEqual([]);
   await restored.locator('.final-results').screenshot({path:join(folder,'03-restored.png')});
   await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',caseId:session.caseId,fixture:'declared round9 historical counters; real combat preparation for sabotage cases; real final SUBMIT_TRUTH in React',expected:session.expected,observed:scores,phase:ownerView.phase,round:ownerView.round,ackLostRecovered:session.caseId==='zero',javascriptErrors:errors,frameTypes:frames},null,2));
   await context.close();context=undefined;await Promise.all(cohort.map(b=>b.close()));
  }
  success=true;
 }finally{
  await context?.close();await Promise.all(bots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);}
  if(server){await writeFile(join(directory,'stop'),'');const code=await server.exited;if(success){expect(code).toBe(0);await writeFile(join(base,'authoritative-summary.json'),await readFile(join(directory,'summary.json')));}}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-passive142-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);
 }
});
