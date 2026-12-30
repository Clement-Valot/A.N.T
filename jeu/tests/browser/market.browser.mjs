import {test,expect} from '@playwright/test';
import {spawn} from 'node:child_process';
import {readFile,mkdir,access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';

const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw new Error('ISOLATED_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(script){
  await free(script==='isolated-server.mjs'?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,'scripts',script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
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

test('real React official Market, recovery and unique active tab',async({browser},info)=>{
  await free(3102);await free(5174);
  let server,client,context;const bots=[];let version=0;let current;
  const receipts=[],outgoing=[];let dropNextPurchase=false,dropped;
  const screenshots=join(root,'artifacts','step130',info.project.name);await mkdir(screenshots,{recursive:true});
  const observe=message=>{const view=message.type==='COMMAND_RESULT'?message.result.view:message.view;if(view&&view.gameVersion>=version){version=view.gameVersion;current=view;}if(message.type==='COMMAND_RESULT')receipts.push(message.result);};
  class Bot{
    constructor(credential){this.credential=credential;this.frames=[];this.socket=new WebSocket(`ws://127.0.0.1:3102/ws?token=${encodeURIComponent(credential.token)}`);this.socket.addEventListener('error',()=>{});this.socket.addEventListener('message',e=>{const m=JSON.parse(String(e.data));this.frames.push(m);const v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)this.view=v;observe(m);});}
    async ready(){await until(()=>!!this.view);}
    async send(command){const id=randomUUID(),start=receipts.length;this.socket.send(JSON.stringify({gameId:this.view.gameId,playerId:this.credential.playerId,commandId:id,expectedGameVersion:version,command}));await until(()=>receipts.slice(start).some(r=>r.commandId===id));const r=receipts.slice(start).find(r=>r.commandId===id);if(!r.ok)throw new Error(`ISOLATED_BOT_REFUSED_${r.code}_${r.message}`);return r;}
    async close(){if(this.socket.readyState===WebSocket.CLOSED)return;const closed=new Promise(r=>this.socket.addEventListener('close',r,{once:true}));this.socket.close();await closed;}
  }
  try{
    server=await start('isolated-server.mjs');client=await start('isolated-client.mjs');
    const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
    expect(sessions.gameId.startsWith('isolated-browser-')).toBe(true);
    for(const c of sessions.credentials){const b=new Bot(c);bots.push(b);await b.ready();}
    for(const b of bots){const offered=b.view.own.missionDraft.offered,personal=offered.filter(m=>m.scope!=='COLLECTIVE');const selected=personal.length>=2?personal.slice(0,2):[personal[0],offered.find(m=>m.id!==personal[0].id)];await b.send({type:'SELECT_MISSIONS',payload:{missionIds:selected.map(m=>m.id)}});}
    for(const b of bots)await b.send({type:'PASS_PREPARATION',payload:{}});
    let buyer=bots.find(b=>b.credential.playerId===current.market.activePlayerId);
    if(buyer.view.own.roleId==='MECHANIC'){await buyer.send({type:'PASS_MARKET',payload:{}});buyer=bots.find(b=>b.credential.playerId===current.market.activePlayerId);}
    expect(buyer.view.own.roleId).not.toBe('MECHANIC');
    let pair;
    const components=buyer.view.market.rows.find(r=>r.tier==='COMPONENT').slots;
    const weapons=buyer.view.market.rows.find(r=>r.tier==='WEAPON').slots;
    for(const weapon of weapons.filter(Boolean)){
      const requirement=weapon.recipe?.branches.find(b=>b.requirements.length===1&&b.requirements[0].kind==='ACTIVE_CARD'&&b.requirements[0].tier==='COMPONENT')?.requirements[0];
      if(!requirement)continue;
      const component=components.find(c=>c&&(!requirement.family||c.families.includes(requirement.family)||c.families.includes('UNIVERSAL'))&&c.cost<=buyer.view.own.resources.coins);
      if(component){pair={component,weapon};break;}
    }
    if(!pair)throw new Error('RANDOM_STOCK_HAS_NO_SIMPLE_CONSTRUCTION_PAIR');
    context=await browser.newContext({viewport:info.project.use.viewport});
    await context.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?route.continue():route.abort();});
    await context.routeWebSocket('**/*',route=>{
      const u=new URL(route.url());
      if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
      const upstream=route.connectToServer();
      if(u.port==='5174')return;
      route.onMessage(raw=>{const envelope=JSON.parse(String(raw));outgoing.push(envelope);upstream.send(raw);});
      upstream.onMessage(raw=>{
        const message=JSON.parse(String(raw));observe(message);
        if(dropNextPurchase&&message.type==='COMMAND_RESULT'&&outgoing.some(e=>e.commandId===message.result.commandId&&e.command.type==='PURCHASE_MARKET')){
          dropNextPurchase=false;dropped=message.result;route.close({code:1000,reason:'isolated-ack-loss'});return;
        }
        route.send(raw);
      });
    });
    const login=async credential=>{
      const p=await context.newPage();p.on('dialog',dialog=>dialog.accept());await p.goto('http://127.0.0.1:5174');
      await expect(p.getByText('Environnement isolé',{exact:false})).toBeVisible();
      await p.locator('#player-id').fill(credential.playerId);await p.getByPlaceholder('Jeton de session').fill(credential.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();
      await expect(p.getByRole('heading',{name:'Marché',exact:true})).toBeVisible();return p;
    };
    const snap=async(p,name)=>{
      if(name==='05-refus')await p.getByText('Ces constructions ne permettent pas d’acheter cette carte.',{exact:true}).scrollIntoViewIfNeeded();
      if(name==='07-reconnexion')await p.locator('.topbar').scrollIntoViewIfNeeded();
      await p.screenshot({path:join(screenshots,name+'.png'),fullPage:true});
      if(['01-marche-initial','05-refus','06-ingredients','07-reconnexion'].includes(name))await p.screenshot({path:join(screenshots,name+'-viewport.png')});
    };
    const fits=async p=>expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    const uiCommand=async(p,button,type)=>{
      await expect(p.getByText(`Version de partie : ${version}`,{exact:true})).toBeVisible();
      const count=outgoing.length;await p.getByRole('button',{name:button,exact:true}).click();
      await until(()=>outgoing.slice(count).some(e=>e.command.type===type));
      const command=outgoing.slice(count).find(e=>e.command.type===type);
      await until(()=>receipts.some(r=>r.commandId===command.commandId));
      const result=receipts.find(r=>r.commandId===command.commandId);
      if(!result.ok)throw new Error(`ISOLATED_REACT_REFUSED_${result.code}_${result.message}`);
    };
    const page=await login(buyer.credential);await fits(page);await snap(page,'01-marche-initial');
    const market=page.locator('.market-panel');await expect(market.getByText('Pièces disponibles',{exact:true})).toBeVisible();await expect(market.getByText('Énergie disponible',{exact:true})).toBeVisible();
    // Multiple physical copies can legitimately share the official name. The
    // scenario chooses the first visible matching copy and verifies its ID on ACK.
    const card=(p,name)=>p.locator('.market-card').filter({has:p.getByRole('heading',{name,exact:true})}).first();
    await card(page,pair.weapon.name).locator('summary').click();await snap(page,'02-recette');
    await card(page,pair.component.name).getByRole('button',{name:'Préparer cette carte'}).click();
    await expect(page.locator('.market-preparation')).toContainText(pair.component.name);await snap(page,'03-achat-prepare');
    const coinsBefore=buyer.view.own.resources.coins;
    await page.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();
    await expect(page.getByText('Achat accepté par le serveur.',{exact:true})).toBeVisible();
    await expect(page.getByText('Carte obtenue :',{exact:false})).toContainText(pair.component.name);await snap(page,'04-achat-reussi');
    const componentResult=receipts.find(r=>r.ok&&r.view?.ownStacks?.some(s=>s.activeCard.instanceId===pair.component.instanceId));
    expect(componentResult.view.own.resources.coins).toBe(coinsBefore-pair.component.cost);
    await expect(page.locator('.market-resources dl div').filter({has:page.locator('dt',{hasText:'Pièces disponibles'})}).locator('dd')).toHaveText(String(componentResult.view.own.resources.coins));
    const ingredient=componentResult.view.ownStacks[0];
    const otherBots=bots.filter(b=>b!==buyer);
    while(current.phase==='MARKET')await bots.find(b=>b.credential.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
    await expect(page.getByRole('heading',{name:'Programmation militaire'})).toBeVisible();
    for(const b of otherBots)await b.send({type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}});
    await page.locator('#military-action').selectOption('EXERCISE');await page.getByRole('button',{name:'Vérifier mon action',exact:true}).click();await uiCommand(page,'Confirmer et verrouiller','PROGRAM_MILITARY');
    await expect(page.getByRole('button',{name:'Passer mon accusation',exact:true})).toBeVisible();
    for(const b of otherBots)await b.send({type:'PASS_ACCUSATION',payload:{}});
    await page.getByRole('button',{name:'Passer mon accusation',exact:true}).click();await uiCommand(page,'Confirmer et verrouiller','PASS_ACCUSATION');
    if(current.phase==='ACCUSATION_WINDOW'){
      const strategist=bots.find(b=>b.view.own.roleId==='STRATEGIST');
      if(strategist===buyer){await page.getByRole('button',{name:'Passer mon intervention',exact:true}).click();await uiCommand(page,'Confirmer et verrouiller','STRATEGIST_PASS');}
      else await strategist.send({type:'STRATEGIST_PASS',payload:{}});
    }
    await expect(page.getByRole('button',{name:'Terminer ma préparation',exact:true})).toBeVisible();
    for(const b of otherBots)await b.send({type:'PASS_PREPARATION',payload:{}});
    await uiCommand(page,'Terminer ma préparation','PASS_PREPARATION');
    await expect(page.getByRole('heading',{name:'Marché',exact:true})).toBeVisible();
    while(current.market.activePlayerId!==buyer.credential.playerId)await bots.find(b=>b.credential.playerId===current.market.activePlayerId).send({type:'PASS_MARKET',payload:{}});
    await card(page,pair.weapon.name).getByRole('button',{name:'Préparer cette carte'}).click();
    const replacement=await login(buyer.credential); // A remains open and is now revoked.
    const oldCount=receipts.length;
    await page.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();
    await until(()=>receipts.slice(oldCount).some(r=>r.message==='CONNECTION_REPLACED'));
    expect(receipts.slice(oldCount).find(r=>r.message==='CONNECTION_REPLACED').view).toBeUndefined();
    await page.close();
    await card(replacement,pair.weapon.name).getByRole('button',{name:'Préparer cette carte'}).click();
    await replacement.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();
    await expect(replacement.getByText('Ces constructions ne permettent pas d’acheter cette carte.',{exact:true})).toBeVisible();await snap(replacement,'05-refus');
    const refused=receipts.findLast(r=>!r.ok&&r.message==='INVALID_RECIPE');expect(refused.view.ownStacks[0].activeCard.instanceId).toBe(pair.component.instanceId);
    await replacement.locator('.market-preparation input[type=checkbox]').check();await snap(replacement,'06-ingredients');await fits(replacement);
    const purchaseCount=outgoing.filter(e=>e.command.type==='PURCHASE_MARKET').length;
    dropNextPurchase=true;
    await replacement.getByRole('button',{name:'Confirmer l’achat et la construction',exact:true}).click();
    await expect(replacement.getByText('Résultat incertain',{exact:false}).first()).toBeVisible();
    await snap(replacement,'07-reconnexion');
    await replacement.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();
    await expect(replacement.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true})).toBeEnabled();
    const original=outgoing.filter(e=>e.command.type==='PURCHASE_MARKET')[purchaseCount];
    expect(dropped.ok).toBe(true);
    await replacement.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();
    await expect(replacement.getByText('Achat accepté par le serveur.',{exact:true})).toBeVisible();
    const purchases=outgoing.filter(e=>e.command.type==='PURCHASE_MARKET');expect(purchases.at(-1)).toEqual(original);
    const recovered=receipts.findLast(r=>r.commandId===original.commandId&&r.duplicate);
    expect(recovered.view.own.resources).toEqual(dropped.view.own.resources);
    expect(recovered.view.ownStacks).toEqual(dropped.view.ownStacks);
    expect(recovered.view.ownStacks).toHaveLength(1);expect(recovered.view.ownStacks[0].consumedCardCount).toBe(1);
    expect(recovered.view.ownStacks[0].totalPM).toBe(ingredient.totalPM+pair.weapon.pm);
    expect(recovered.view.own.resources.coins).toBe(refused.view.own.resources.coins-pair.weapon.cost);
    await expect(replacement.locator('.market-resources dl div').filter({has:replacement.locator('dt',{hasText:'Pièces disponibles'})}).locator('dd')).toHaveText(String(recovered.view.own.resources.coins));
    await snap(replacement,'08-construction-recuperee');await fits(replacement);
    const next=bots.find(b=>b.credential.playerId===current.market.activePlayerId);
    const passPage=await login(next.credential);const passCount=outgoing.length;
    await passPage.getByRole('button',{name:'Passer mon tour',exact:true}).click();
    await until(()=>outgoing.slice(passCount).some(e=>e.command.type==='PASS_MARKET'));
    const pass=outgoing.slice(passCount).find(e=>e.command.type==='PASS_MARKET');await until(()=>receipts.some(r=>r.commandId===pass.commandId&&r.ok));
    await fits(passPage);await snap(passPage,'09-tour-passe');
    expect(outgoing.every(e=>e.gameId===sessions.gameId)).toBe(true);
  }finally{
    await context?.close();await Promise.all(bots.map(b=>b.close()));await client?.stop();await server?.stop();
    if(server?.ready.sessionsFile)await expect(access(server.ready.sessionsFile)).rejects.toThrow();
    if(client?.ready.cacheDirectory)await expect(access(client.ready.cacheDirectory)).rejects.toThrow();
    await free(3102);await free(5174);
  }
});
