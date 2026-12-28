import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,access,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const value=await read();if(value)return value;if(Date.now()>end)throw new Error('LEGACY_FIXTURE_READY_TIMEOUT');await new Promise(r=>setTimeout(r,50));}}
function launch(args,env){
 const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
 child.stdout.resume();child.stderr.resume();
 const exited=new Promise(resolve=>{child.once('exit',code=>resolve(code));child.once('error',()=>resolve(-1));});
 return {child,exited};
}
for(const partial of [false,true])test('136B1 real restored '+(partial?'partial':'unavailable')+' history and private reconnect',async({browser},info)=>{
 let directory,server,client,context;const errors=[];const sockets=[];
 const folder=join(root,'artifacts/step136B1',info.project.name,partial?'partial':'unavailable');await mkdir(folder,{recursive:true});
 try{
  await free(3102);await free(5174);
  directory=await mkdtemp(join(tmpdir(),'ant-legacy136b1-'));
  const env={...process.env,ANT_136B1_HANDOFF:directory,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(key))delete env[key];
  // This is a real Vitest process, not a forged test-runtime attestation.
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/legacy-power-server.test.mjs','--maxWorkers','1'],env);
  const restored=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  const fixture=restored.find(f=>f.partial===partial);
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);
  const clientReady=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(new Error('ISOLATED_CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(m);}});client.child.once('exit',()=>{clearTimeout(timer);no(new Error('ISOLATED_CLIENT_EXITED'));});});
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  const login=async(playerId)=>{
   const credential=fixture.sessions.credentials.find(c=>c.playerId===playerId);
   const p=await context.newPage();const views=[],sent=[];let close;
   p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));
   await p.routeWebSocket('**/*',route=>{
    const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
    const upstream=route.connectToServer();if(u.port==='5174')return;
    close=()=>route.close({code:1000,reason:'isolated-historical-reconnect'});sockets.push(route);
    route.onMessage(raw=>{sent.push(JSON.parse(String(raw)));upstream.send(raw);});
    upstream.onMessage(raw=>{const m=JSON.parse(String(raw)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.push(v);route.send(raw);});
   });
   await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(playerId);await p.getByPlaceholder('Jeton de session').fill(credential.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();
   await expect(p.getByRole('heading',{name:'Centre d’opérations',exact:true})).toBeVisible();await expect.poll(()=>views.length).toBeGreaterThan(0);
   const reconnect=async()=>{const before=views.length;close();await expect(p.getByRole('button',{name:'Resynchroniser la connexion',exact:true})).toBeVisible();await p.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect.poll(()=>views.length).toBeGreaterThan(before);return views.at(-1);};
   return {p,views,sent,reconnect};
  };
  const state=partial?'PARTIAL':'UNAVAILABLE';
  for(const [role,id] of [['strategist',fixture.owner],['saboteur',fixture.saboteur]]){
   const ui=await login(id),p=ui.p,panel=p.locator('.market-powers');
   await expect(panel).toBeVisible();await panel.getByText('Historique privé des pouvoirs',{exact:true}).click();
   await expect(panel).toContainText(partial?'Historique partiel':'Historique indisponible');
   const first=ui.views.at(-1),powers=first.own.marketPowers;
   expect(powers.history.availability).toBe(state);expect(powers.history.entries).toHaveLength(partial?1:0);
   if(role==='strategist'){
    await expect(panel).toContainText('Charges de planification restantes : '+(partial?1:2));
    expect(powers).not.toHaveProperty('saboteur');
    if(partial){expect(powers.history.entries[0].result).toMatchObject({status:'APPLIED',coinsSaved:1,round:3});await expect(panel).toContainText('Économie personnelle : 1 pièce(s)');await expect(panel).toContainText('Manche de résolution 3');}
    else{expect(powers.strategist.plannedCardInstanceId).toBe(fixture.card);await expect(panel).toContainText('Cible actuellement planifiée');await expect(panel).not.toContainText('Planification appliquée');}
   }else{
    expect(powers).not.toHaveProperty('strategist');expect(powers.saboteur.playerTargets[0]).toMatchObject({targetPlayerId:fixture.opponent,consumed:false});
    await expect(panel).toContainText('Sabotage personnel');await expect(panel).not.toContainText('Sabotage déclenché');
   }
   if(!partial){await expect(panel).toContainText('Aucun résultat documenté');expect(powers.programming).toEqual([]);}
   else{await expect(panel).toContainText('les résultats anciens manquants sont indisponibles');expect(powers.history.entries.every(e=>e.round===3)).toBe(true);}
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
   await panel.screenshot({path:join(folder,role+'-loaded.png')});
   const again=await ui.reconnect();expect(again.own.marketPowers).toEqual(powers);expect(again.own).toEqual(first.own);
   // Disconnect and connect each commit their public presence flag. They must
   // not change the phase, round, resources, journal or power decisions.
   expect(again.gameVersion).toBe(first.gameVersion+2);expect(again.phase).toBe(first.phase);expect(again.round).toBe(first.round);
   // Reconnection remounts the details element; open it again before inspecting.
   await p.locator('.market-powers summary').click();await expect(p.locator('.market-powers')).toContainText(partial?'Historique partiel':'Historique indisponible');
   await p.locator('.market-powers').screenshot({path:join(folder,role+'-reconnected.png')});expect(ui.sent).toEqual([]);await p.close();
  }
  const other=await login(fixture.opponent),v=other.views.at(-1);
  const noLeak=view=>{
   expect(view.own).not.toHaveProperty('marketPowers');expect(view).not.toHaveProperty('marketPowerHistory');
   expect(view.players.every(p=>!('private' in p)&&!('marketPowers' in p))).toBe(true);
   expect(JSON.stringify(view.own)).not.toContain(fixture.card);
   expect(JSON.stringify(view)).not.toContain('STRATEGIST_PLAN_MARKET');expect(JSON.stringify(view)).not.toContain('SABOTEUR_MARKET_PLAYER');
  };
  noLeak(v);await expect(other.p.locator('.market-powers')).toHaveCount(0);noLeak(await other.reconnect());await expect(other.p.locator('.market-powers')).toHaveCount(0);
  expect(other.sent).toEqual([]);expect(errors).toEqual([]);
  await writeFile(join(folder,'verification.json'),JSON.stringify({scenario:state,viewport:info.project.use.viewport,snapshotRead:true,realRestoration:true,ownerReconnectStable:true,opponentReconnectPrivate:true,javascriptErrors:errors.length,gameCommandsSent:0},null,2));
  await context.close();context=undefined;
  client.child.send({type:'ANT_ISOLATED_STOP'});expect(await client.exited).toBe(0);client=undefined;
  if(clientReady.cacheDirectory)await expect(access(clientReady.cacheDirectory)).rejects.toThrow();
 }finally{
  await context?.close();
  if(client){if(client.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});await client.exited;}
  if(server){await writeFile(join(directory,'stop'),'stop');expect(await server.exited).toBe(0);}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-legacy136b1-')){for(const name of await readdir(directory))await unlink(join(directory,name));await rmdir(directory);}
  await free(3102);await free(5174);
 }
});
