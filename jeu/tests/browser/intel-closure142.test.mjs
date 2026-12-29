import {it,expect,vi} from 'vitest';
import {randomBytes} from 'node:crypto';
import {writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import * as core from '../../packages/game-core/src/index.ts';
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from '../../apps/server/src/index.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {schedulerEnv,ControlledClock} from '../../apps/server/src/scheduler-test.fixture.ts';
import {scenes,fixture,powers,action,assertOutcome} from './intel-closure142.fixture.mjs';
vi.mock('pg',()=>{throw Error('POSTGRES_FORBIDDEN');});
async function setup(scene){const g=fixture(scene),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(g);const svc=new AuthoritativeGameService(repo,hub,{random:()=>0.25});let counter=0;
 const send=async(id,command)=>{const before=await repo.get(g.id),e={gameId:g.id,playerId:id,expectedGameVersion:before.version,commandId:'intel142D-'+(++counter),command};const r=await svc.execute(e);expect(r.ok,r.message).toBe(true);const saved=await repo.get(g.id);expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toEqual(saved);return e;};
 return {g,repo,hub,svc,send};}
for(const scene of scenes)it('142D authoritative chain and complete notebook restore '+scene,async()=>{
 const f=await setup(scene);for(const [id,command] of powers(scene))await f.send(id,command);
 const snapshots=[];
 while((await f.repo.get(f.g.id)).phase==='PREPARATION'){
  const round=(await f.repo.get(f.g.id)).round;
  for(const id of Object.keys(f.g.players))await f.send(id,{type:'PASS_PREPARATION',payload:{}});
  while((await f.repo.get(f.g.id)).phase==='MARKET')await f.send(core.currentMarketPlayer(await f.repo.get(f.g.id)),{type:'PASS_MARKET',payload:{}});
  for(const id of Object.keys(f.g.players))await f.send(id,{type:'PROGRAM_MILITARY',payload:action(scene,round,id)});
  for(const p of Object.values((await f.repo.get(f.g.id)).players))expect(p.private.intelNotebook).toHaveLength(scene==='diplomat-deliveries'&&round===9&&p.id==='player-1'?1:0);
  await f.send('player-5',{type:'STRATEGIST_PASS',payload:{}});
  for(const id of Object.keys(f.g.players))await f.send(id,{type:'PASS_ACCUSATION',payload:{}});
  const g=await f.repo.get(f.g.id);snapshots.push({round,coins:g.players['player-1'].resources.coins,entries:g.players['player-1'].private.intelNotebook.length,bonus:g.players['player-1'].private.role.diplomatIntelCoinGranted});
 }
 const g=await f.repo.get(f.g.id);assertOutcome(expect,g,scene);
 if(scene==='diplomat-deliveries')expect(snapshots).toEqual([{round:7,coins:4,entries:0,bonus:false},{round:8,coins:6,entries:1,bonus:true},{round:9,coins:6,entries:2,bonus:true}]);
 for(const id of Object.keys(g.players)){const v=core.projectGameView(g,id),restored=core.projectGameView(JSON.parse(JSON.stringify(g)),id);expect(restored).toEqual(v);expect(v.players.every(p=>!('armyId' in p)&&!('roleId' in p)&&!('resources' in p))).toBe(true);expect(JSON.stringify(v)).not.toMatch(/resolutionSource|disinformationValue|spyProtectionConsumed/);for(const e of v.own.intelNotebook)expect(Object.keys(e).sort()).toEqual(['attemptId',...(e.type==='FORCE'?['constructedTiers']:[]),'displayedValue','round','targetPlayerId','type']);}
});
it('142D failed CAS and duplicate programming cannot consume charges or reveal a candidate',async()=>{
 const f=await setup('spy-disinformation-ARMY'),g=f.g,messages=[];f.hub.connect(g.id,{playerId:'player-9',send:m=>messages.push(m)});const e={gameId:g.id,playerId:'player-3',commandId:'original',expectedGameVersion:g.version,command:powers('spy-disinformation-ARMY')[0][1]};
 const cas=f.repo.compareAndSwap.bind(f.repo);f.repo.compareAndSwap=async()=>false;expect(await f.svc.execute(e)).toMatchObject({ok:false,code:'VERSION_CONFLICT'});expect(await f.repo.get(g.id)).toEqual(g);expect(messages).toEqual([]);
 f.repo.compareAndSwap=cas;const results=await Promise.all([f.svc.execute(e),f.svc.execute({...e,commandId:'rival'})]);expect(results.filter(r=>r.ok)).toHaveLength(1);const saved=await f.repo.get(g.id);expect(saved.players['player-3'].private.intelRole.doubleAgentDisinformationCharges).toBe(0);expect(saved.processedCommands).toHaveLength(1);expect(await f.svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await f.repo.get(g.id)).toEqual(saved);
});
it('142D false values have no programming oracle in ACK, versions or observer messages',async()=>{
 const observe=async(random)=>{const f=await setup('spy-disinformation-ARMY'),svc=new AuthoritativeGameService(f.repo,f.hub,{random}),messages=[];f.hub.connect(f.g.id,{playerId:'player-9',send:m=>messages.push(m)});const e={gameId:f.g.id,playerId:'player-3',commandId:'original',expectedGameVersion:f.g.version,command:powers('spy-disinformation-ARMY')[0][1]},ack=await svc.execute(e);expect(ack.ok).toBe(true);const saved=await f.repo.get(f.g.id);return {ack,messages,views:Object.keys(saved.players).map(id=>core.projectGameView(JSON.parse(JSON.stringify(saved)),id))};};
 expect(await observe(()=>0)).toEqual(await observe(()=>0.99));
});
it('142D delivery and first coin roll back on losing CAS and commit once on replay',async()=>{
 const f=await setup('diplomat-cap');f.g.players['player-1'].resources.coins=3;
 for(const id of Object.keys(f.g.players))await f.send(id,{type:'PASS_PREPARATION',payload:{}});
 while((await f.repo.get(f.g.id)).phase==='MARKET')await f.send(core.currentMarketPlayer(await f.repo.get(f.g.id)),{type:'PASS_MARKET',payload:{}});
 for(const id of Object.keys(f.g.players))await f.send(id,{type:'PROGRAM_MILITARY',payload:action('diplomat-cap',9,id)});
 await f.send('player-5',{type:'STRATEGIST_PASS',payload:{}});for(const id of Object.keys(f.g.players).slice(0,-1))await f.send(id,{type:'PASS_ACCUSATION',payload:{}});
 const before=JSON.parse(JSON.stringify(await f.repo.get(f.g.id))),e={gameId:f.g.id,playerId:'player-9',expectedGameVersion:before.version,commandId:'delivery-close',command:{type:'PASS_ACCUSATION',payload:{}}};
 expect(before.players['player-1'].private.intelNotebook).toEqual([]);expect(before.players['player-1'].private.role.diplomatIntelCoinGranted).toBe(false);
 const cas=f.repo.compareAndSwap.bind(f.repo);f.repo.compareAndSwap=async()=>false;expect(await f.svc.execute(e)).toMatchObject({ok:false,code:'VERSION_CONFLICT'});expect(await f.repo.get(f.g.id)).toEqual(before);
 f.repo.compareAndSwap=vi.fn(cas);expect(await f.svc.execute(e)).toMatchObject({ok:true});const final=await f.repo.get(f.g.id);expect(final.players['player-1'].resources.coins).toBe(4);expect(final.players['player-1'].private.intelNotebook).toHaveLength(1);expect(final.players['player-1'].private.role.diplomatIntelCoinGranted).toBe(true);expect(f.repo.compareAndSwap).toHaveBeenCalledTimes(1);
 expect(await f.svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await f.repo.get(f.g.id)).toEqual(final);expect(f.repo.compareAndSwap).toHaveBeenCalledTimes(1);
});
it('142D real isolated host restores deterministic Intel scenes',async()=>{
 const directory=process.env.ANT_INTEL142D_HANDOFF;if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-intel142d-'))throw Error('INVALID_HANDOFF');
 const h=await createIsolatedServer(schedulerEnv,{random:()=>0.25,seed:()=>142,token:()=>randomBytes(24).toString('hex')},{launcher:directory?'network-test':'memory-test',clock:new ControlledClock()});
 try{const sessions=[];for(const scene of scenes){const g=fixture(scene),s=await h.testing.restore(JSON.parse(JSON.stringify(g)));expect(await h.testing.snapshot(g.id)).toEqual(g);sessions.push({...s,scene});}if(!directory)return;
  await h.listen(3102);await writeFile(join(directory,'ready.json'),JSON.stringify(sessions),{flag:'wx',mode:0o600});const end=Date.now()+180000;while(true){try{await access(join(directory,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');await new Promise(r=>setTimeout(r,20));}
  const summary=[];for(const scene of scenes){const g=await h.testing.snapshot(fixture(scene).id);assertOutcome(expect,g,scene);summary.push({scene,phase:g.phase,round:g.round,acceptedIds:g.processedCommands.length,coins:g.players['player-1'].resources.coins,notebookCounts:Object.fromEntries(Object.values(g.players).map(p=>[p.id,p.private.intelNotebook.length]))});}await writeFile(join(directory,'summary.json'),JSON.stringify(summary),{flag:'wx',mode:0o600});
 }finally{await h.close();}
},200000);
