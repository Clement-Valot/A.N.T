import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
import {cases} from './market-closure142.fixture.mjs';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const v=await read();if(v)return v;if(Date.now()>end)throw Error('MARKET_CLOSURE_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,15));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();return {child,exited:new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));})};}
const groups=[cases.slice(0,4),cases.slice(4,8),cases.slice(8)];
for(const [group,selected] of groups.entries())test('142E official purchases and exact recovery group '+group,async({browser},info)=>{
 let directory,server,client,context,success=false;const allBots=[];const base=join(root,'artifacts/step142E',info.project.name);await mkdir(base,{recursive:true});
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-market142e-'));
  const env={...process.env,ANT_MARKET142E_HANDOFF:directory,ANT_MARKET142E_CASES:selected.map(c=>c.id).join(','),ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/market-closure142.test.mjs','--maxWorkers','1'],env);
  const sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  for(const s of sessions){
   const c=cases.find(c=>c.id===s.caseId),folder=join(base,c.id);await mkdir(folder,{recursive:true});const receipts=[],sent=[],errors=[],bots=[],views=new Map();let version=0,view,drop=false;
   const observe=(id,m)=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v){version=Math.max(version,v.gameVersion);views.set(id,v);if(id===s.buyer)view=v;}if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
   class Bot{
    constructor(credentials){this.c=credentials;this.ready=false;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(credentials.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{observe(credentials.playerId,JSON.parse(String(e.data)));this.ready=true;});allBots.push(this);}
    async send(command,ok=true){const e={gameId:s.gameId,playerId:this.c.playerId,commandId:crypto.randomUUID(),expectedGameVersion:version,command},n=receipts.length;this.ws.send(JSON.stringify(e));const r=await until(()=>receipts.slice(n).find(r=>r.commandId===e.commandId));expect(r.ok,r.message??command.type).toBe(ok);return r;}
    async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}
   }
   for(const credentials of s.credentials.filter(x=>x.playerId!==s.buyer)){const b=new Bot(credentials);bots.push(b);await until(()=>b.ready);}
   const credentials=s.credentials.find(x=>x.playerId===s.buyer);
   // Real malformed network command, distinct from the React selection proof.
   if(c.id==='heavy-first'){const probe=new Bot(credentials);await until(()=>probe.ready);const before=JSON.parse(JSON.stringify(view));const rejected=await probe.send({type:'PURCHASE_MARKET',payload:{tier:s.tier,slotIndex:0,prerequisiteStackIds:[s.stackIds[0],s.stackIds[0]]}},false);expect(rejected.message).toBe('DUPLICATE_STACK');expect(rejected.view).toEqual(before);await probe.close();}
   context=await browser.newContext({viewport:info.project.use.viewport});
   await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;const id=s.credentials.find(x=>x.token===u.searchParams.get('token'))?.playerId;if(!id)throw Error('UNEXPECTED_SESSION');route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(id,m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-market-ack-loss'});return;}route.send(raw);});});
   const login=async cred=>{const p=await context.newPage();p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(cred.playerId);await p.getByPlaceholder('Jeton de session').fill(cred.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(p.locator('.market-panel')).toBeVisible();return p;};
   const page=await login(credentials);expect(view.own.resources.coins).toBe(8);expect(view.own.score.cardsPM).toBe(c.initialPM);
   const select=async indices=>{await page.locator(`.market-row[data-tier="${s.tier}"] .market-card`).first().locator('.market-select').click();const inputs=page.locator('.market-preparation .market-stack input');for(let i=0;i<await inputs.count();i++){await inputs.nth(i).setChecked(indices.includes(i));await expect(inputs.nth(i)).toBeChecked({checked:indices.includes(i)});}const d=page.locator('.market-preparation details.market-recipe');if(await d.count()&&await d.getAttribute('open')===null)await d.locator('summary').click();};
   const confirm=async()=>{const n=receipts.length;await page.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();return until(()=>receipts.slice(n).find(r=>sent.find(e=>e.commandId===r.commandId)?.command.type==='PURCHASE_MARKET'));};
   if(c.invalid){const before=JSON.parse(JSON.stringify(view));await select(c.invalid);const r=await confirm();expect(r).toMatchObject({ok:false,message:'INVALID_RECIPE'});expect(r.view).toEqual(before);await page.locator('.market-panel').screenshot({path:join(folder,'01-refused.png')});}
   await select(c.valid);await expect(page.locator('.market-preparation')).toContainText('Prix transmis : '+c.cost+' pièces');await page.locator('.market-preparation').screenshot({path:join(folder,'02-selection.png')});
   const opponentStacks=new Map([...views].filter(([id])=>id!==s.buyer).map(([id,v])=>[id,JSON.parse(JSON.stringify(v.ownStacks))]));
   drop=true;const accepted=await confirm();expect(accepted.ok,accepted.message).toBe(true);expect(accepted.view.own.resources.coins).toBe(8-c.cost);expect(accepted.view.own.score.cardsPM).toBe(c.finalPM);const built=accepted.view.ownStacks.find(st=>st.activeCard.instanceId===s.iid);expect(built).toBeTruthy();expect(built.consumedCardCount).toBe(c.valid.length);
   const own=JSON.parse(JSON.stringify(accepted.view.own)),stacks=JSON.parse(JSON.stringify(accepted.view.ownStacks));
   await page.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await page.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();const duplicate=await until(()=>receipts.find(r=>r.commandId===accepted.commandId&&r.duplicate));expect(duplicate.view.own).toEqual(own);expect(duplicate.view.ownStacks).toEqual(stacks);const attempts=sent.filter(e=>e.commandId===accepted.commandId);expect(attempts).toHaveLength(2);expect(attempts[0]).toEqual(attempts[1]);
   await page.locator('.market-panel').screenshot({path:join(folder,'03-recovered.png')});await page.close();const again=await login(credentials);expect(view.own).toEqual(own);expect(view.ownStacks).toEqual(stacks);await expect(again.locator('.market-resources dl > div').filter({has:again.getByText('Pièces disponibles',{exact:true})}).locator('dd')).toHaveText(String(8-c.cost));
   if(c.id==='exhaustion'){expect(view.market.rows.find(r=>r.tier==='COMPONENT').slots.every(x=>x===null)).toBe(true);await expect(again.locator('.market-row[data-tier="COMPONENT"] .market-empty')).toHaveCount(7);}
   await again.locator('.market-panel').screenshot({path:join(folder,'04-reconnected.png')});expect(await again.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   if(c.planResult){const stratId='player-1';let p=again;if(s.buyer!==stratId){await bots.find(b=>b.c.playerId===stratId).close();p=await login(s.credentials.find(x=>x.playerId===stratId));}const powers=views.get(stratId).own.marketPowers;expect(powers.history.entries.find(e=>e.kind==='STRATEGIST_PLAN_MARKET').result.status).toBe(c.planResult);const history=p.locator('.market-powers details');if(await history.getAttribute('open')===null)await history.locator('summary').click();await p.locator('.market-powers').screenshot({path:join(folder,'05-private-history.png')});if(p!==again)await p.close();}
   for(const [id,v] of views){expect(v.players.every(p=>!('armyId'in p)&&!('roleId'in p)&&!('resources'in p))).toBe(true);expect(v.market.rows.every(r=>!('deck'in r))).toBe(true);expect(JSON.stringify(v)).not.toContain('cardInstanceIds');if(id!==s.buyer)expect(v.ownStacks).toEqual(opponentStacks.get(id));}
   expect(errors).toEqual([]);await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',caseId:c.id,cost:c.cost,coinsBefore:8,coinsAfter:own.resources.coins,initialPM:c.initialPM,finalPM:own.score.cardsPM,consumedCards:built.consumedCardCount,refusal:c.invalid?'INVALID_RECIPE':null,exactOwnAndStacksAfterReconnect:true,ackLostOriginalEnvelope:true,planResult:c.planResult??null,javascriptErrors:errors},null,2));
   await context.close();context=undefined;await Promise.all(bots.map(b=>b.close()));
  }
  success=true;
 }finally{
  await context?.close();await Promise.all(allBots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);}if(server){await writeFile(join(directory,'stop'),'');const code=await server.exited;if(success){expect(code).toBe(0);await writeFile(join(base,'authoritative-group-'+group+'.json'),await readFile(join(directory,'summary.json')));}}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-market142e-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);
 }
});
