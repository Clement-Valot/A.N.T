import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,access,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const value=await read();if(value)return value;if(Date.now()>end)throw Error('CAMPAIGN_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,20));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();const exited=new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));});return {child,exited};}
test('142A official Heavy alternative and Jugement Dernier, refused recipe and lost ACK',async({browser},info)=>{
 let directory,server,client,context,view,drop=false,success=false;const bots=[],receipts=[],sent=[],errors=[];let version=0;
 const folder=join(root,'artifacts/step142A',info.project.name,'recipes');await mkdir(folder,{recursive:true});
 const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)version=Math.max(version,v.gameVersion);if(m.type==='COMMAND_RESULT')receipts.push(m.result);return v;};
 class Bot{constructor(c){this.c=c;this.ws=new WebSocket('ws://127.0.0.1:3102/ws?token='+encodeURIComponent(c.token));this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const v=observe(JSON.parse(String(e.data)));if(v)this.view=v;});}async pass(){return this.send({type:'PASS_MARKET',payload:{}});}async send(command){const id=crypto.randomUUID();this.ws.send(JSON.stringify({gameId:this.view.gameId,playerId:this.c.playerId,commandId:id,expectedGameVersion:version,command}));const r=await until(()=>receipts.find(r=>r.commandId===id));expect(r.ok,r.message??r.code).toBe(true);await until(()=>view.gameVersion>=r.gameVersion);}async close(){if(this.ws.readyState===WebSocket.CLOSED)return;await new Promise(r=>{this.ws.addEventListener('close',r,{once:true});this.ws.close();});}}
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-recipe142-'));
  const env={...process.env,ANT_RECIPE142_HANDOFF:directory,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/recipe-server142.test.mjs','--maxWorkers','1'],env);
  const sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  const credentials=sessions.credentials.find(c=>c.playerId===sessions.buyer);
  for(const c of sessions.credentials.filter(c=>c!==credentials)){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});upstream.onMessage(raw=>{const m=JSON.parse(String(raw)),v=observe(m);if(v)view=v;if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok){drop=false;route.close({code:1000,reason:'isolated-recipe-ack-loss'});return;}route.send(raw);});});
  const page=await context.newPage();page.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await page.goto('http://127.0.0.1:5174');await page.locator('#player-id').fill(credentials.playerId);await page.getByPlaceholder('Jeton de session').fill(credentials.token);await button(page,'Se connecter').click();await expect(page.locator('.market-panel')).toBeVisible();
  const initial=view.ownStacks;expect(initial).toHaveLength(5);expect(view.own.score.cardsPM).toBe(6);
  const prepare=async(tier,indices)=>{await page.locator(`.market-row[data-tier="${tier}"] .market-card`).first().locator('.market-select').click();for(const i of indices)await page.locator('.market-preparation .market-stack input').nth(i).check();const details=page.locator('.market-preparation details.market-recipe');if(await details.getAttribute('open')===null)await details.locator('summary').click();if(tier==='HEAVY_WEAPON')await expect(details.getByText('OU',{exact:true})).toBeVisible();else await expect(details).toContainText('AIR');};
  const confirm=async()=>{const n=receipts.length;await button(page,'Confirmer l’achat et la construction').click();const r=await until(()=>receipts.slice(n).find(r=>sent.find(e=>e.commandId===r.commandId)?.command.type==='PURCHASE_MARKET'));await until(()=>view.gameVersion>=r.gameVersion);return r;};
  expect(view.market.rows.find(r=>r.tier==='HEAVY_WEAPON').slots[0].recipe.branches).toHaveLength(2);
  await prepare('HEAVY_WEAPON',[3,4]);await page.locator('.market-preparation').screenshot({path:join(folder,'01-heavy-alternative.png')});let r=await confirm();expect(r.ok).toBe(true);expect(r.view.own.resources.coins).toBe(5);expect(r.view.own.score.cardsPM).toBe(10);expect(r.view.ownStacks).toHaveLength(4);
  // One purchase per player per round. Actually finish round 5 before a new buy.
  while(view.phase==='MARKET')await bots.find(b=>b.c.playerId===view.market.activePlayerId).pass();
  await page.locator('#military-action').selectOption('EXERCISE');await button(page,'Vérifier mon action').click();await button(page.getByRole('region',{name:'Programmation militaire',exact:true}),'Confirmer et verrouiller').click();await until(()=>view.own.military.locked);
  for(const b of bots)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
  await button(page,'Passer mon intervention').click();await button(page.locator('.accusation-panel'),'Confirmer et verrouiller').click();await until(()=>view.own.strategistIntervention.respondedThisRound);
  await button(page,'Passer mon accusation').click();await button(page.locator('.accusation-panel'),'Confirmer et verrouiller').click();await until(()=>view.own.accusation.submitted);
  for(const b of bots)await b.send({type:'PASS_ACCUSATION',payload:{}});
  expect(view.phase).toBe('PREPARATION');expect(view.round).toBe(6);
  await button(page,'Vérifier la fin de préparation').click();await button(page,'Confirmer la fin de préparation').click();await until(()=>view.own.preparation.ready);
  for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
  while(view.market.activePlayerId!==sessions.buyer)await bots.find(b=>b.c.playerId===view.market.activePlayerId).pass();
  const before=view;await prepare('FORBIDDEN_ARSENAL',[0,1]);r=await confirm();expect(r).toMatchObject({ok:false});expect(r.message).toBe('INVALID_RECIPE');expect(r.view.own.resources).toEqual(before.own.resources);expect(r.view.ownStacks).toEqual(before.ownStacks);expect(r.view.gameVersion).toBe(before.gameVersion);await page.locator('.market-panel').screenshot({path:join(folder,'02-invalid-recipe.png')});
  // Reselecting the card clears the old draft; exactly three distinct stacks.
  await prepare('FORBIDDEN_ARSENAL',[0,1,2]);await page.locator('.market-preparation').screenshot({path:join(folder,'03-jugement.png')});drop=true;r=await confirm();expect(r.ok).toBe(true);expect(r.view.own.score.cardsPM).toBe(20);expect(r.view.own.resources.coins).toBe(6);expect(r.view.ownStacks).toHaveLength(2);
  const built=r.view.ownStacks.find(s=>s.activeCard.name.trim()==='Jugement Dernier');expect(built.totalPM).toBe(16);expect(built.consumedCardCount).toBe(6);
  await button(page,'Resynchroniser la connexion').click();const n=receipts.length;await button(page,'Récupérer le résultat de la demande originale').click();const duplicate=await until(()=>receipts.slice(n).find(r=>r.duplicate));expect(duplicate.ok).toBe(true);expect(duplicate.view.own.score.cardsPM).toBe(20);
  const attempts=sent.filter(e=>e.command.type==='PURCHASE_MARKET');expect(attempts).toHaveLength(4);expect(attempts[3]).toEqual(attempts[2]);
  for(const b of bots){expect(b.view.ownStacks).toEqual([]);expect(b.view.players.every(p=>!('armyId'in p)&&!('roleId'in p)&&!('resources'in p))).toBe(true);expect(JSON.stringify(b.view)).not.toContain('cardInstanceIds');}
  expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.locator('.market-panel').screenshot({path:join(folder,'04-restored.png')});
  await writeFile(join(folder,'journal.json'),JSON.stringify({result:'PASS',seed:sessions.seed,heavyRound:5,forbiddenRound:6,heavyAlternative:2,heavyCost:3,jugementCost:0,cardsPM:[6,10,20],stackPM:16,refusal:'INVALID_RECIPE',replayDuplicate:true,originalEnvelope:true,privateProjections:true,javascriptErrors:errors},null,2));success=true;
 }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);}if(server){await writeFile(join(directory,'stop'),'');const code=await server.exited;if(success)expect(code).toBe(0);if(success)await writeFile(join(folder,'authoritative-summary.json'),await readFile(join(directory,'summary.json')));}if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-recipe142-')){for(const f of await readdir(directory))await unlink(join(directory,f));await rmdir(directory);}await free(3102);await free(5174);}
});
