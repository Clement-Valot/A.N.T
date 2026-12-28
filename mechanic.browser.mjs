import {test,expect} from '@playwright/test';
import {spawnOwned as spawn,waitOwnedExit,certificationFolder,installCertification} from '../../scripts/certification143c/browser-support.mjs';
installCertification(test);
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
  const ready=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(new Error('ISOLATED_LAUNCH_TIMEOUT')),15000);child.once('error',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_FAILED'));});child.once('exit',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_EXITED'));});child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(m);}});}).catch(async e=>{child.kill();await waitOwnedExit(child);throw e;});
  return {ready,async stop(){if(child.connected)child.send({type:'ANT_ISOLATED_STOP'});let timer;try{const code=await Promise.race([exited,new Promise((_,no)=>{timer=setTimeout(()=>no(new Error('ISOLATED_STOP_TIMEOUT')),10000);})]);expect(code).toBe(0);}finally{clearTimeout(timer);}}};
}
test('Mechanic normal purchase, refused and valid bypass, lost ACK and reconnect',async({browser},info)=>{
  let server,client,context,version=0,current,drop=false,dropped;const bots=[],outgoing=[],receipts=[];
  const folder=certificationFolder('step131',info.project.name);await mkdir(folder,{recursive:true});
  const observe=m=>{const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v&&v.gameVersion>=version){current=v;version=v.gameVersion;}if(m.type==='COMMAND_RESULT')receipts.push(m.result);};
  class Bot{
    constructor(c){this.c=c;this.ws=new WebSocket(`ws://127.0.0.1:3102/ws?token=${encodeURIComponent(c.token)}`);this.ws.addEventListener('error',()=>{});this.ws.addEventListener('message',e=>{const m=JSON.parse(String(e.data));const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
    async send(command){const id=randomUUID();this.ws.send(JSON.stringify({gameId:this.view.gameId,playerId:this.c.playerId,commandId:id,expectedGameVersion:version,command}));await until(()=>receipts.some(r=>r.commandId===id));const r=receipts.find(r=>r.commandId===id);if(!r.ok)throw new Error(`FIXTURE_COMMAND_REFUSED_${r.code}_${r.message}`);return r;}
    async close(){if(this.ws.readyState===WebSocket.CLOSED)return;const p=new Promise(r=>this.ws.addEventListener('close',r,{once:true}));this.ws.close();await p;}
  }
  try{
    await free(3102);await free(5174);server=await start(true);client=await start(false);
    const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
    for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await until(()=>!!b.view);}
    const mechanic=bots.find(b=>b.view.own.roleId==='MECHANIC');expect(!!mechanic).toBe(true);
    for(const b of bots){const offers=b.view.own.missionDraft.offered,personal=offers.filter(m=>m.scope!=='COLLECTIVE'),selected=personal.length>=2?personal.slice(0,2):[personal[0],offers.find(m=>m.id!==personal[0].id)];await b.send({type:'SELECT_MISSIONS',payload:{missionIds:selected.map(m=>m.id)}});}
    const openMarket=async()=>{for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});};
    const passOthers=async()=>{while(current.phase==='MARKET'){const b=bots.find(b=>b.c.playerId===current.market.activePlayerId);await b.send({type:'PASS_MARKET',payload:{}});}};
    const finishRound=async()=>{for(const b of bots)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});for(const b of bots)await b.send({type:'PASS_ACCUSATION',payload:{}});if(current.phase==='ACCUSATION_WINDOW')await bots.find(b=>b.view.own.roleId==='STRATEGIST').send({type:'STRATEGIST_PASS',payload:{}});};
    await openMarket();while(current.market.activePlayerId!==mechanic.c.playerId)await bots.find(b=>b.c.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
    const row=mechanic.view.market.rows.find(r=>r.tier==='COMPONENT');const slot=row.slots.findIndex(c=>c?.families.includes('UNIVERSAL'));
    await mechanic.send({type:'PURCHASE_MARKET',payload:{tier:'COMPONENT',slotIndex:slot,prerequisiteStackIds:[]}});await passOthers();await finishRound();
    await openMarket();await passOthers();await finishRound();await openMarket();
    while(current.market.activePlayerId!==mechanic.c.playerId)await bots.find(b=>b.c.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
    expect(current.round).toBe(3);expect(mechanic.view.own.mechanic).toEqual({bypassCharges:1,componentDiscountsRemaining:1});
    context=await browser.newContext({viewport:info.project.use.viewport});
    await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
    await context.routeWebSocket('**/*',route=>{
      const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
      const upstream=route.connectToServer();if(u.port==='5174')return;
      route.onMessage(raw=>{outgoing.push(JSON.parse(String(raw)));upstream.send(raw);});
      upstream.onMessage(raw=>{const m=JSON.parse(String(raw));observe(m);if(drop&&m.type==='COMMAND_RESULT'&&m.result.ok&&outgoing.some(e=>e.commandId===m.result.commandId&&e.command.payload.mechanicBypassRequirementIndex!==undefined)){drop=false;dropped=m.result;route.close({code:1000,reason:'isolated-mechanic-ack-loss'});return;}route.send(raw);});
    });
    const p=await context.newPage();await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(mechanic.c.playerId);await p.getByPlaceholder('Jeton de session').fill(mechanic.c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();
    const status=p.getByRole('region',{name:'Pouvoir Marché du Mécanicien'});
    await expect(status).toContainText('Charges de contournement restantes : 1');
    const snap=async name=>{
      await p.screenshot({path:join(folder,name+'.png'),fullPage:true});
      if(name==='02-mode-mecanicien'||name==='04-ingredient'){
        await p.locator('.market-mechanic').scrollIntoViewIfNeeded();await p.screenshot({path:join(folder,name+'-viewport.png')});
      }
    };
    const ui=async(name,type)=>{await expect(p.getByText(`Version de partie : ${version}`,{exact:true})).toBeVisible();const count=outgoing.length;await p.getByRole('button',{name,exact:true}).click();await until(()=>outgoing.slice(count).some(e=>e.command.type===type));const e=outgoing.slice(count).find(e=>e.command.type===type);await until(()=>receipts.some(r=>r.commandId===e.commandId));return receipts.find(r=>r.commandId===e.commandId);};
    const component=mechanic.view.market.rows.find(r=>r.tier==='COMPONENT').slots.find(c=>c?.families.includes('UNIVERSAL'));
    const card=name=>p.locator('.market-card').filter({has:p.getByRole('heading',{name:name.trim(),exact:true})}).first();
    await card(component.name).getByRole('button',{name:'Préparer cette carte'}).click();await expect(p.getByRole('radio',{name:'Achat normal',exact:true})).toBeChecked();await expect(p.getByRole('radio',{name:'Contournement Mécanicien',exact:true})).toBeDisabled();
    await snap('01-achat-normal');const normal=await ui('Confirmer l’achat et la construction','PURCHASE_MARKET');expect(normal.ok).toBe(true);expect(normal.view.own.mechanic).toEqual({bypassCharges:1,componentDiscountsRemaining:0});
    expect(outgoing.at(-1).command.payload.mechanicBypassRequirementIndex).toBeUndefined();
    const others=bots.filter(b=>b!==mechanic);await passOthers();
    for(const b of others)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
    await p.locator('#military-action').selectOption('EXERCISE');await p.getByRole('button',{name:'Vérifier mon action',exact:true}).click();expect((await ui('Confirmer et verrouiller','PROGRAM_MILITARY')).ok).toBe(true);
    for(const b of others)await b.send({type:'PASS_ACCUSATION',payload:{}});
    await p.getByRole('button',{name:'Passer mon accusation',exact:true}).click();expect((await ui('Confirmer et verrouiller','PASS_ACCUSATION')).ok).toBe(true);
    if(current.phase==='ACCUSATION_WINDOW')await bots.find(b=>b.view.own.roleId==='STRATEGIST').send({type:'STRATEGIST_PASS',payload:{}});
    for(const b of others)await b.send({type:'PASS_PREPARATION',payload:{}});
    await p.getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();
    expect((await ui('Confirmer la fin de préparation','PASS_PREPARATION')).ok).toBe(true);
    while(current.market.activePlayerId!==mechanic.c.playerId)await bots.find(b=>b.c.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
    expect(current.round).toBe(4);
    const heavy=current.market.rows.find(r=>r.tier==='HEAVY_WEAPON').slots.find(c=>c?.recipe?.branches.some(b=>b.requirements.length===2&&b.requirements.every(r=>r.kind==='ACTIVE_CARD'&&r.tier==='COMPONENT'&&!r.family)));
    expect(!!heavy).toBe(true);await card(heavy.name).getByRole('button',{name:'Préparer cette carte'}).click();await p.getByRole('radio',{name:'Contournement Mécanicien',exact:true}).check();
    await p.getByLabel('Exigence à ignorer',{exact:true}).selectOption('0');await snap('02-mode-mecanicien');
    const refused=await ui('Confirmer l’achat et la construction','PURCHASE_MARKET');expect(refused).toMatchObject({ok:false,message:'INVALID_RECIPE_WITH_BYPASS'});expect(refused.view.own.mechanic.bypassCharges).toBe(1);await snap('03-refus');
    await p.locator('.market-preparation input[type=checkbox]').first().check();await snap('04-ingredient');
    const before=refused.view.own.resources,previousPM=refused.view.ownStacks.reduce((n,s)=>n+s.totalPM,0),commandCount=outgoing.length;
    drop=true;await p.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();await expect(p.getByText('Résultat incertain',{exact:false}).first()).toBeVisible();
    await p.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(p.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toBeEnabled();await expect(status).toContainText('Charges de contournement restantes : 0');
    await snap('05-reconnexion');await p.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(p.getByText('Achat accepté par le serveur.',{exact:true})).toBeVisible();
    const sent=outgoing.slice(commandCount);expect(sent).toHaveLength(2);expect(sent[1]).toEqual(sent[0]);
    const duplicate=receipts.findLast(r=>r.commandId===sent[0].commandId&&r.duplicate);expect(duplicate.ok).toBe(true);expect(duplicate.view.own.mechanic.bypassCharges).toBe(0);expect(duplicate.view.ownStacks).toEqual(dropped.view.ownStacks);expect(duplicate.view.own.resources).toEqual(dropped.view.own.resources);
    expect(duplicate.view.own.resources).toEqual({coins:before.coins-heavy.cost,energy:before.energy});expect(duplicate.view.ownStacks.reduce((n,s)=>n+s.totalPM,0)).toBe(previousPM+heavy.pm);
    expect(duplicate.view.ownStacks).toHaveLength(2);expect(duplicate.view.ownStacks.find(s=>s.activeCard.instanceId===heavy.instanceId).consumedCardCount).toBe(1);
    const another=current.market.rows.find(r=>r.tier==='HEAVY_WEAPON').slots.find(c=>c?.recipe?.branches.some(b=>b.requirements.length>1));await card(another.name).getByRole('button',{name:'Préparer cette carte'}).click();await expect(p.getByRole('radio',{name:'Contournement Mécanicien',exact:true})).toBeDisabled();await snap('06-charge-epuisee');
    expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  }finally{await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();if(server?.ready.sessionsFile)await expect(access(server.ready.sessionsFile)).rejects.toThrow();if(client?.ready.cacheDirectory)await expect(access(client.ready.cacheDirectory)).rejects.toThrow();await free(3102);await free(5174);}
});
