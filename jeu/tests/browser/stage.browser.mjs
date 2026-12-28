import {test,expect} from '@playwright/test';
import {spawnOwned as spawn,waitOwnedExit,certificationFolder,installCertification} from '../../scripts/certification143c/browser-support.mjs';
installCertification(test);
import {readFile,mkdir,access} from 'node:fs/promises';
import {createServer} from 'node:net';
import {resolve,join} from 'node:path';
import {randomUUID} from 'node:crypto';

test('141N nine real React players: missions and preparation, refusal, lost ACK and reconnect',async({browser},info)=>{
 let server,client,context;const pages=[],sent=[],receipts=[],errors=[],views=new Map();let conflict='SELECT_MISSIONS',drop=null;
 const panel=p=>p.locator('.stage-decision');
 async function choose(p){await p.bringToFront();const cards=panel(p).locator('button.mission-card');const personal=cards.filter({hasText:'Personnelle'});if(await personal.count()>=2){await personal.nth(0).click();await personal.nth(1).click();}else{await personal.nth(0).click();await cards.filter({hasText:'COLLECTIVE'}).nth(0).click();}await panel(p).getByRole('button',{name:'Vérifier mes missions',exact:true}).click();}
 async function finish(p){await p.bringToFront();await panel(p).getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();await panel(p).getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).click();await expect(panel(p)).toContainText('Préparation terminée');}
 try{
  server=await start('mechanic-server.mjs');client=await start('isolated-client.mjs');const sessions=JSON.parse(await readFile(server.ready.sessionsFile,'utf8'));
  context=await browser.newContext({viewport:info.project.use.viewport});
  await context.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'&&u.port==='5174'?r.continue():r.abort();});
  await context.routeWebSocket('**/*',route=>{
   const u=new URL(route.url());if(u.hostname!=='127.0.0.1'||!['3102','5174'].includes(u.port)){route.close();return;}
   const upstream=route.connectToServer();if(u.port==='5174')return;const id=sessions.credentials.find(c=>c.token===u.searchParams.get('token')).playerId;
   route.onMessage(async raw=>{const e=JSON.parse(String(raw));sent.push(e);if(e.playerId===sessions.credentials[0].playerId&&e.command.type===conflict){conflict=null;if(e.command.type==='SELECT_MISSIONS'){await choose(pages[1]);await panel(pages[1]).getByRole('button',{name:'Confirmer mes missions',exact:true}).click();await expect(panel(pages[1])).toContainText('Sélection verrouillée');}else await finish(pages[1]);await pages[0].bringToFront();}upstream.send(raw);});
   upstream.onMessage(raw=>{const m=JSON.parse(String(raw)),v=m.type==='COMMAND_RESULT'?m.result.view:m.view;if(v)views.set(id,v);if(m.type==='COMMAND_RESULT'){receipts.push(m.result);if(id===sessions.credentials[0].playerId&&m.result.ok&&sent.find(e=>e.commandId===m.result.commandId)?.command.type===drop){drop=null;route.close({code:1000,reason:'isolated-stage-ack-loss'});return;}}route.send(raw);});
  });
  for(const c of sessions.credentials){const p=await context.newPage();pages.push(p);p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:5174');await p.locator('#player-id').fill(c.playerId);await p.getByPlaceholder('Jeton de session').fill(c.token);await p.getByRole('button',{name:'Se connecter',exact:true}).click();await expect(panel(p)).toContainText('Choisir mes missions');}
  await until(()=>[...views.values()].every(v=>v.players.every(p=>p.isConnected)));expect(views.size).toBe(9);
  const owner=pages[0],ownerId=sessions.credentials[0].playerId,folder=certificationFolder('step141N',info.project.name);await mkdir(folder,{recursive:true});
  const draftDate=views.get(ownerId).decisionDeadline.expiresAt;expect([...views.values()].every(v=>v.decisionDeadline.expiresAt===draftDate)).toBe(true);
  await choose(owner);await panel(owner).screenshot({path:join(folder,'01-missions-confirmation.png')});await panel(owner).getByRole('button',{name:'Confirmer mes missions',exact:true}).click();await expect(panel(owner)).toContainText('La partie a évolué');await panel(owner).screenshot({path:join(folder,'02-refusal.png')});
  await panel(owner).getByRole('button',{name:'Vérifier mes missions',exact:true}).click();drop='SELECT_MISSIONS';await panel(owner).getByRole('button',{name:'Confirmer mes missions',exact:true}).evaluate(b=>{b.click();b.click();});
  await owner.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(panel(owner)).toContainText('Sélection verrouillée');expect(views.get(ownerId).decisionDeadline.expiresAt).toBe(draftDate);await owner.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(panel(owner)).toContainText('Décision acceptée');
  for(let i=2;i<9;i++){await choose(pages[i]);await panel(pages[i]).getByRole('button',{name:'Confirmer mes missions',exact:true}).click();if(i<8)await expect(panel(pages[i])).toContainText('Sélection verrouillée');}
  await expect(panel(owner)).toContainText('Terminer ma préparation');const prepDate=views.get(ownerId).decisionDeadline.expiresAt;expect(Date.parse(prepDate)).toBeGreaterThan(0);
  conflict='PASS_PREPARATION';await panel(owner).getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();await panel(owner).getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).click();await expect(panel(owner)).toContainText('La partie a évolué');
  await panel(owner).getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();drop='PASS_PREPARATION';await panel(owner).getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).evaluate(b=>{b.click();b.click();});
  await owner.getByRole('button',{name:'Resynchroniser la connexion',exact:true}).click();await expect(panel(owner)).toContainText('Préparation terminée');expect(views.get(ownerId).decisionDeadline.expiresAt).toBe(prepDate);await owner.getByRole('button',{name:'Récupérer le résultat de la demande originale',exact:true}).click();await expect(panel(owner)).toContainText('Décision acceptée');await panel(owner).screenshot({path:join(folder,'03-ready-reconnected.png')});
  for(let i=2;i<8;i++)await finish(pages[i]);await panel(pages[8]).getByRole('button',{name:'Vérifier la fin de préparation',exact:true}).click();await panel(pages[8]).getByRole('button',{name:'Confirmer la fin de préparation',exact:true}).click();await expect(owner.getByRole('heading',{name:'Marché',exact:true})).toBeVisible();
  await expect(pages[8].locator('.market-panel').getByRole('button',{name:'Passer mon tour',exact:true})).toBeVisible();
  for(const type of ['SELECT_MISSIONS','PASS_PREPARATION']){const attempts=sent.filter(e=>e.playerId===ownerId&&e.command.type===type);expect(attempts).toHaveLength(3);expect(attempts[2]).toEqual(attempts[1]);expect(receipts.some(r=>r.commandId===attempts[1].commandId&&r.duplicate)).toBe(true);}
  for(const [id,v] of views){expect(v.players.every(p=>!('roleId' in p)&&!('armyId' in p)&&!('missions' in p))).toBe(true);expect(v).not.toHaveProperty('deadlines');expect(v.gameId).toBe(sessions.gameId);}
  expect(errors).toEqual([]);for(const p of pages)expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }finally{await context?.close();await client?.stop();await server?.stop();await free(3102);await free(5174);}
});

const root=resolve(import.meta.dirname,'../..');
async function until(check){const end=Date.now()+10000;while(!check()){if(Date.now()>end)throw new Error('ISOLATED_BROWSER_WAIT_TIMEOUT');await new Promise(r=>setTimeout(r,10));}}
async function free(port){await new Promise((ok,no)=>{const s=createServer();s.once('error',()=>no(new Error(`ISOLATED_PORT_${port}_NOT_FREE`)));s.listen(port,'127.0.0.1',()=>s.close(ok));});}
async function start(script){
  await free(script==='mechanic-server.mjs'?3102:5174);
  const env={...process.env,ANT_ISOLATED:'1',ANT_ISOLATED_STORAGE:'memory',ANT_ISOLATED_SCHEDULER:'1',ANT_ISOLATED_CATALOGUE:'official',ANT_ISOLATED_CREATE_GAME:'1',ANT_ISOLATED_SERVER_PORT:'3102',ANT_ISOLATED_CLIENT_PORT:'5174'};
  for(const key of Object.keys(env))if(key.startsWith('PG')||['DATABASE_URL','ANT_GAME_ID','ANT_PORT'].includes(key))delete env[key];
  const child=spawn(process.execPath,['--import','tsx',join(root,'scripts',script==='mechanic-server.mjs'?'isolated-server.mjs':script)],{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});
  // Never forward raw launcher output or session material to the test report.
  child.stdout.resume();child.stderr.resume();
  const exited=new Promise(resolve=>child.once('exit',code=>resolve(code)));
  const ready=await new Promise((ok,no)=>{
    const timer=setTimeout(()=>no(new Error('ISOLATED_LAUNCH_TIMEOUT')),15000);
    child.once('error',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_FAILED'));});
    child.once('exit',()=>{clearTimeout(timer);no(new Error('ISOLATED_LAUNCH_EXITED'));});
    child.on('message',message=>{if(message?.type==='ANT_ISOLATED_READY'){clearTimeout(timer);ok(message);}});
  }).catch(async error=>{child.kill();await waitOwnedExit(child);throw error;});
  return {ready,async stop(){if(child.exitCode===null&&child.connected)child.send({type:'ANT_ISOLATED_STOP'});await Promise.race([exited,new Promise((_,reject)=>setTimeout(()=>reject(new Error('ISOLATED_STOP_TIMEOUT')),10000))]);}};
}

