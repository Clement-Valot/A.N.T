import {test,expect} from '@playwright/test';
import {spawnOwned as spawn,waitOwnedExit,certificationFolder,installCertification} from '../../scripts/certification143c/browser-support.mjs';
installCertification(test);
import {mkdtemp,readFile,writeFile,access,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createServer} from 'node:net';
const root=resolve(import.meta.dirname,'../..');
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(Error('ISOLATED_PORT_NOT_FREE_'+port)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function until(read){const end=Date.now()+20000;while(true){const value=await read();if(value)return value;if(Date.now()>end)throw Error('CAMPAIGN_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,20));}}
function launch(args,env){const child=spawn(process.execPath,args,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});child.stdout.resume();child.stderr.resume();const exited=new Promise(r=>{child.once('exit',r);child.once('error',()=>r(-1));});return {child,exited};}
for(const campaign of ['A','B'])test(`141Z campaign ${campaign}: nine React sessions and nine real rounds`,async({browser},info)=>{
 test.skip(info.project.name!=='desktop','Full campaigns desktop; mobile uses targeted existing scenarios.');test.setTimeout(1200000);
 let directory,server,client,sessions;const contexts=[],pages=[],views=new Map(),receipts=[],sent=[],journal=[],errors=[],roles=[],started=Date.now();let outcome='FAIL',dropPrep=false;const closes=new Map();
 const folder=certificationFolder('step141Z',campaign);await mkdir(folder,{recursive:true});
 const phase=()=>views.get('player-1')?.phase;
 async function act(i,type,click){const before=receipts.length;await pages[i].bringToFront();await click(pages[i]);const r=await until(()=>receipts.slice(before).find(r=>sent.some(e=>e.commandId===r.commandId&&e.playerId===`player-${i+1}`&&e.command.type===type)));
  journal.push({action:type,player:`player-${i+1}`,ok:r.ok,duplicate:r.duplicate??false,code:r.ok?undefined:r.code,reason:r.ok?undefined:r.message,version:r.gameVersion});expect(r.ok,r.message??type).toBe(true);
  await until(()=>[...views.values()].every(v=>v.gameVersion>=r.gameVersion));return r;
 }
 const button=(p,name)=>p.getByRole('button',{name,exact:true});
 const confirmPrep=async p=>{await button(p,'Vérifier la fin de préparation').click();await button(p,'Confirmer la fin de préparation').click();};
 try{
  await free(3102);await free(5174);directory=await mkdtemp(join(tmpdir(),'ant-campaign141z-'));
  const env={...process.env,ANT_141Z_HANDOFF:directory,ANT_141Z_CAMPAIGN:campaign,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const k of Object.keys(env))if(k.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT','VITEST','ANT_ISOLATED_SCHEDULER'].includes(k))delete env[k];
  server=launch([join(root,'node_modules/vitest/vitest.mjs'),'run','tests/browser/campaign-server141.test.mjs','--maxWorkers','1'],env);
  sessions=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'ready.json'),'utf8'));}catch{return null;}});
  client=launch(['--import','tsx',join(root,'scripts/isolated-client.mjs')],env);await new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('CLIENT_NOT_READY')),15000);client.child.on('message',m=>{if(m?.type==='ANT_ISOLATED_READY'){clearTimeout(t);ok();}});});
  for(const c of sessions.credentials){
   const context=await browser.newContext({viewport:{width:1440,height:900}});contexts.push(context);
   await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   await context.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;
    closes.set(c.playerId,()=>route.close({code:1000,reason:'isolated-campaign-reconnect'}));
    route.onMessage(raw=>{const e=JSON.parse(String(raw));sent.push(e);upstream.send(raw);});
    upstream.onMessage(raw=>{const m=JSON.parse(String(raw)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v){
     const old=views.get(c.playerId);if(!old||v.gameVersion>=old.gameVersion)views.set(c.playerId,v);
     if(!old||old.phase!==v.phase||old.round!==v.round)journal.push({phase:v.phase,round:v.round,version:v.gameVersion,player:c.playerId,elapsedMs:Date.now()-started});
     if(v.phase!=='GAME_ENDED'){if(!v.players.every(p=>!('armyId'in p)&&!('roleId'in p)&&!('resources'in p)&&!('private'in p)))errors.push('PUBLIC_IDENTITY_LEAK');if(v.debrief)errors.push('EARLY_DEBRIEF');}
    }if(m.type==='COMMAND_RESULT'){receipts.push(m.result);if(dropPrep&&c.playerId==='player-1'&&m.result.ok&&sent.find(e=>e.commandId===m.result.commandId)?.command.type==='PASS_PREPARATION'){dropPrep=false;route.close({code:1000,reason:'isolated-campaign-lost-ack'});return;}}route.send(raw);});
   });
   const p=await context.newPage();pages.push(p);p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await button(p,'Se connecter').click();await expect(p.locator('.stage-decision')).toBeVisible();
  }
  await until(()=>views.size===9&&[...views.values()].every(v=>v.players.every(p=>p.isConnected)));
  for(let i=0;i<9;i++){const own=views.get(`player-${i+1}`).own;roles.push({player:`player-${i+1}`,role:own.roleId,army:own.armyId});
   await act(i,'SELECT_MISSIONS',async p=>{const cards=p.locator('.stage-decision button.mission-card'),personal=cards.filter({hasText:'Personnelle'});if(await personal.count()>=2){await personal.nth(0).click();await personal.nth(1).click();}else{await personal.first().click();await cards.filter({hasText:'COLLECTIVE'}).first().click();}await button(p,'Vérifier mes missions').click();await button(p,'Confirmer mes missions').click();});
  }
  const find=role=>roles.findIndex(r=>r.role===role),spy=find('SPY'),agent=find('DOUBLE_AGENT'),general=find('GENERAL'),diplomat=find('DIPLOMAT'),strategist=find('STRATEGIST'),soldier=find('SOLDIER'),saboteur=find('SABOTEUR'),officer=find('INTEL_OFFICER');
  for(let round=1;round<=9;round++){
   expect(phase()).toBe('PREPARATION');expect(views.get('player-1').round).toBe(round);
   if(round===1){
    if(general>=0)await act(general,'GENERAL_ORDER',async p=>{await p.locator('#general-order').selectOption('EXERCISE');await button(p,'Vérifier l’ordre').click();await button(p,'Confirmer l’ordre').click();});
    if(diplomat>=0)await act(diplomat,'DIPLOMAT_PROTECT',async p=>{await p.locator('#diplomat-target').selectOption('player-1');await button(p,'Vérifier la protection').click();await button(p,'Confirmer la protection').click();});
    if(agent>=0)await act(agent,'DOUBLE_AGENT_COVER',async p=>{await button(p,'Vérifier la couverture').click();await button(p,'Confirmer la couverture').click();});
    if(spy>=0)await act(spy,'SPY_COUNTER_INTEL',async p=>{await p.locator('#counter-intel-target').selectOption(`player-${spy+1}`);await p.locator('.counter-intel-panel').getByRole('button',{name:'Vérifier la protection',exact:true}).click();await p.locator('.counter-intel-panel').getByRole('button',{name:'Confirmer la protection',exact:true}).click();});
    if(officer>=0){const menu=views.get(`player-${officer+1}`).own.missionReplacement,option=menu.options.find(x=>x.replacements.some(m=>m.id==='M_TEMPO_01'))??menu.options.find(x=>x.replacements.length);if(option)await act(officer,'INTEL_OFFICER_REPLACE_MISSION',async p=>{await p.locator('#replacement-current').selectOption(option.currentMissionId);await p.locator('#replacement-next').selectOption((option.replacements.find(m=>m.id==='M_TEMPO_01')??option.replacements[0]).id);await button(p,'Vérifier le remplacement').click();await button(p,'Confirmer le remplacement').click();});}
    if(strategist>=0)await act(strategist,'STRATEGIST_PLAN_MARKET',async p=>{await p.locator('#market-power-target').selectOption({index:1});await button(p,'Vérifier mon pouvoir').click();await button(p,'Confirmer mon pouvoir').click();});
    if(saboteur>=0)await act(saboteur,'SABOTEUR_MARKET_PLAYER',async p=>{await p.locator('#market-power-kind').selectOption('SABOTEUR_MARKET_PLAYER');await p.locator('#market-power-target').selectOption(saboteur===0?'player-2':'player-1');await button(p,'Vérifier mon pouvoir').click();await button(p,'Confirmer mon pouvoir').click();});
    if(campaign==='B'&&spy>=0)await act(spy,'SPY_CLANDESTINE_INTEL',async p=>{await p.locator('#clandestine-target').selectOption(spy===0?'player-2':'player-1');await p.locator('#clandestine-type').selectOption('ROLE');await button(p,'Vérifier le renseignement').click();await button(p,'Confirmer le renseignement').click();});
   }
   if(campaign==='B'&&round===2&&saboteur>=0){const target=saboteur===0?'player-2':'player-1',ti=Number(target.split('-')[1])-1;
    await act(saboteur,'SABOTEUR_MILITARY',async p=>{await p.locator('#military-sabotage-target').selectOption(target);await button(p,'Vérifier le sabotage').click();await button(p,'Confirmer le sabotage').click();});
    const stack=views.get(target).ownStacks.find(s=>s.sabotaged);if(stack)await act(ti,'REPAIR_SABOTAGE',async p=>{await p.locator('#repair-stack').selectOption(stack.id);await button(p,'Vérifier la réparation').click();await button(p,'Confirmer la réparation').click();});
   }
   for(let i=0;i<(campaign==='B'&&round===9?8:9);i++){
    if(campaign==='B'&&round===4&&i===0)dropPrep=true;
    await act(i,'PASS_PREPARATION',confirmPrep);
    if(campaign==='B'&&round===4&&i===0){const original=sent.at(-1);await button(pages[0],'Resynchroniser la connexion').click();await expect(pages[0].locator('.stage-decision')).toContainText('Préparation terminée');
     const before=receipts.length;await button(pages[0],'Récupérer le résultat de la demande originale').click();const replay=await until(()=>receipts.slice(before).find(r=>r.commandId===original.commandId));expect(replay).toMatchObject({ok:true,duplicate:true});expect(sent.at(-1)).toEqual(original);journal.push({network:'ACK_LOST_RECOVERED',round,commandId:original.commandId});
    }
   }
   if(campaign==='B'&&round===9){const expiry=views.get('player-9').decisionDeadline.expiresAt;await expect.poll(phase,{timeout:35000}).toBe('MARKET');expect(Date.now()).toBeGreaterThanOrEqual(Date.parse(expiry));journal.push({fallback:'PREPARATION',player:'player-9',round,expiresAt:expiry});}
   expect(phase()).toBe('MARKET');let turns=0;
   while(phase()==='MARKET'){
    if(++turns>20)throw Error('MARKET_TURN_LOOP');const id=views.get('player-1').market.activePlayerId,i=Number(id.split('-')[1])-1;
    const view=views.get(id);let tier='COMPONENT',index=-1,ingredient=-1;
    if(round===1)index=view.market.rows.find(r=>r.tier===tier).slots.findIndex(c=>c&&c.cost<=view.own.resources.coins);
    else {tier='WEAPON';const row=view.market.rows.find(r=>r.tier===tier);for(let j=0;j<row.slots.length;j++){const c=row.slots[j];if(!c||c.cost>view.own.resources.coins)continue;const branch=c.recipe?.branches.find(b=>b.requirements.length===1&&b.requirements[0].kind==='ACTIVE_CARD');if(!branch)continue;const req=branch.requirements[0],k=view.ownStacks.findIndex(s=>(!req.tier||s.activeCard.tier===req.tier)&&(!req.family||s.activeCard.families.includes(req.family)||s.activeCard.families.includes('UNIVERSAL')));if(k>=0){index=j;ingredient=k;break;}}}
    if(index>=0){const card=view.market.rows.find(r=>r.tier===tier).slots[index],beforeCoins=view.own.resources.coins,beforePM=view.own.score.cardsPM;
     const r=await act(i,'PURCHASE_MARKET',async p=>{await p.locator(`.market-row[data-tier="${tier}"] .market-card`).nth(index).getByRole('button',{name:'Préparer cette carte',exact:true}).click();if(ingredient>=0)await p.locator('.market-preparation .market-stack input').nth(ingredient).check();await button(p,'Confirmer l’achat et la construction').click();});
     expect(r.view.own.resources.coins).toBe(beforeCoins-card.cost);expect(r.view.own.score.cardsPM).toBe(beforePM+card.pm);
    }else await act(i,'PASS_MARKET',p=>p.locator('.market-panel').getByRole('button',{name:'Passer mon tour',exact:true}).click());
   }
   expect(phase()).toBe('MILITARY_PROGRAMMING');
   for(let i=0;i<9;i++){const normalAttack=campaign==='B'&&round===5,defender=soldier===1?2:1;
    const type=(round===2||normalAttack)&&i===soldier?'ATTACK':(round===2?i===1:normalAttack&&i===defender)?'DEFENSE':round===3&&i===0?'INTEL_ARMY':'EXERCISE',boost=type==='ATTACK'&&round===2;
    await act(i,boost?'SOLDIER_BOOSTED_ATTACK':'PROGRAM_MILITARY',async p=>{await p.locator('#military-action').selectOption(type);if(type==='ATTACK'||type==='INTEL_ARMY')await p.locator('#military-target').selectOption(i===1?'player-3':'player-2');if(boost)await p.locator('#soldier-boost').check();await button(p,'Vérifier mon action').click();await p.locator('.military-panel').getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();});}
   expect(phase()).toBe('ACCUSATION_WINDOW');
   if(round===2&&strategist>=0&&views.get(`player-${strategist+1}`).own.strategistIntervention?.eligibleAttacks?.length){await act(strategist,'STRATEGIST_INTERVENE',async p=>{const attack=views.get(`player-${strategist+1}`).own.strategistIntervention.eligibleAttacks[0];await p.locator('#strategist-attack').selectOption(attack.attackerId);await button(p,'Vérifier mon intervention').click();await p.locator('.accusation-panel').getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();});}
   else if(strategist>=0&&views.get(`player-${strategist+1}`).own.strategistIntervention?.respondedThisRound===false){await act(strategist,'STRATEGIST_PASS',async p=>{await button(p,'Passer mon intervention').click();await p.locator('.accusation-panel').getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();});}
   for(let i=0;i<9;i++){
    if(campaign==='B'&&round===4&&i===0)await act(i,'SUBMIT_ACCUSATION',async p=>{const target=roles[8];await p.locator('#accusation-target').selectOption(target.player);await p.locator('#accusation-type').selectOption('BOTH');await p.locator('#accusation-army').selectOption(target.army);await p.locator('#accusation-role').selectOption(target.role);await button(p,'Vérifier mon accusation').click();await p.locator('.accusation-panel').getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();});
    else await act(i,'PASS_ACCUSATION',async p=>{await button(p,'Passer mon accusation').click();await p.locator('.accusation-panel').getByRole('button',{name:'Confirmer et verrouiller',exact:true}).click();});
   }
   if(round===1||round===5||round===9)await pages[0].locator('.topbar').screenshot({path:join(folder,`round-${round}.png`)});
  }
  expect(phase()).toBe('TRUTH_PHASE');
  for(let i=0;i<9;i++)await act(i,'SUBMIT_TRUTH',async p=>{for(const r of roles.filter(r=>r.player!==`player-${i+1}`)){await p.locator('#truth-army-'+r.player).selectOption(r.army);await p.locator('#truth-role-'+r.player).selectOption(r.role);}await button(p,'Vérifier mes huit réponses').click();await button(p,'Confirmer et verrouiller mes réponses').click();});
  expect(phase()).toBe('GAME_ENDED');expect(errors).toEqual([]);for(const p of pages)await expect(p.locator('.final-results')).toBeVisible();
  if(campaign==='B')expect([...views.values()].some(v=>v.own.missionDraft.selected.some(m=>m.completed))).toBe(true);
  const v=views.get('player-1');expect(v.ranking).toHaveLength(9);expect(v.debrief.every(p=>p.score.truthPM===5)).toBe(true);await pages[0].locator('.final-results').screenshot({path:join(folder,'final.png')});
  if(campaign==='A'){
   await writeFile(join(directory,'restore'),'');const restored=await until(async()=>{try{return JSON.parse(await readFile(join(directory,'restored.json'),'utf8'));}catch{return null;}});
   const ctx=await browser.newContext({viewport:{width:1440,height:900}});contexts.push(ctx);let restoredView;
   await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
   await ctx.routeWebSocket('**/*',route=>{const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}const upstream=route.connectToServer();if(u.port==='5174')return;route.onMessage(raw=>upstream.send(raw));upstream.onMessage(raw=>{const m=JSON.parse(String(raw));restoredView=m.type==='COMMAND_RESULT'?m.result.view:m.view;route.send(raw);});});
   const p=await ctx.newPage(),c=restored.credentials.find(c=>c.playerId==='player-1');p.on('pageerror',()=>errors.push('JAVASCRIPT_ERROR'));
   await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await button(p,'Se connecter').click();await expect(p.locator('.final-results')).toBeVisible();
   expect(restoredView.phase).toBe('GAME_ENDED');expect(restoredView.ranking).toEqual(v.ranking);expect(restoredView.own.score).toEqual(v.own.score);await p.locator('.final-results').screenshot({path:join(folder,'final-restored.png')});journal.push({restoration:'PASS',phase:restoredView.phase,alias:'A-R'});
  }
  outcome='PASS';
 }finally{
  await writeFile(join(folder,'journal.json'),JSON.stringify({campaign,outcome,durationMs:Date.now()-started,roles,journal,errors,commands:sent.map(e=>({player:e.playerId,id:e.commandId,type:e.command.type})),results:receipts.map(r=>({id:r.commandId,ok:r.ok,code:r.ok?undefined:r.code,reason:r.ok?undefined:r.message,version:r.gameVersion})),final:[...views.values()].filter(v=>v.phase==='GAME_ENDED').map(v=>({player:v.own.roleId,ranking:v.ranking}))},null,2));
  await Promise.all(contexts.map(c=>c.close()));
  if(client?.child.connected)client.child.send({type:'ANT_ISOLATED_STOP'});if(client)await waitOwnedExit(client.child);
  if(directory&&server){await writeFile(join(directory,'stop'),'');const code=await waitOwnedExit(server.child);if(code!==0)throw Error('CAMPAIGN_HOST_FAILED');const summary=JSON.parse(await readFile(join(directory,'summary.json'),'utf8'));await writeFile(join(folder,'authoritative-summary.json'),JSON.stringify(summary,null,2));}
  if(directory&&resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-campaign141z-')){for(const name of await readdir(directory))await unlink(join(directory,name));await rmdir(directory);}
  await free(3102);await free(5174);
 }
});
