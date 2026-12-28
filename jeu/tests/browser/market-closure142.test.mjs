import {it,expect,vi} from 'vitest';
import {randomBytes} from 'node:crypto';
import {writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import * as core from '../../packages/game-core/src/index.ts';
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from '../../apps/server/src/index.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {schedulerEnv,ControlledClock} from '../../apps/server/src/scheduler-test.fixture.ts';
import {cases,fixture,inventory,command,assertPurchase} from './market-closure142.fixture.mjs';
vi.mock('pg',()=>{throw Error('POSTGRES_FORBIDDEN');});
async function setup(c){const f=fixture(c),repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(JSON.parse(JSON.stringify(f.g)));return {...f,repo,hub,svc:new AuthoritativeGameService(repo,hub),e:{gameId:f.g.id,playerId:f.buyer,expectedGameVersion:f.g.version,commandId:'purchase-original',command:command(f,c.valid)}};}
for(const c of cases)it('142E canonical class, economic result and exact restore '+c.id,async()=>{
 const f=await setup(c);expect(f.g.players[f.buyer].private.score.cardsPM).toBe(c.initialPM);expect(core.marketPurchaseCost(f.g,f.buyer,f.iid)).toBe(c.cost);
 if(c.invalid){const r=await f.svc.execute({...f.e,command:command(f,c.invalid)});expect(r).toMatchObject({ok:false,message:'INVALID_RECIPE'});expect(await f.repo.get(f.g.id)).toEqual(f.g);}
 const cas=vi.spyOn(f.repo,'compareAndSwap');expect(await f.svc.execute(f.e)).toMatchObject({ok:true});expect(cas).toHaveBeenCalledTimes(1);const saved=await f.repo.get(f.g.id);assertPurchase(expect,saved,f,c);
 expect(await f.svc.execute(f.e)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(1);expect(await f.repo.get(f.g.id)).toEqual(saved);
 const restored=JSON.parse(JSON.stringify(saved));inventory(restored);for(const id of Object.keys(saved.players))expect(core.projectGameView(restored,id)).toEqual(core.projectGameView(saved,id));
});
it('142E same physical top cannot be consumed twice, no partial resource or stock change',async()=>{
 const f=await setup(cases[0]);expect(await f.svc.execute({...f.e,command:command(f,[0,0])})).toMatchObject({ok:false,message:'DUPLICATE_STACK'});expect(await f.repo.get(f.g.id)).toEqual(f.g);inventory(await f.repo.get(f.g.id));
});
it('142E insufficient resources refuse with exact stock, stacks, charges and history unchanged',async()=>{
 const f=await setup(cases[11]);const g=JSON.parse(JSON.stringify(f.g));g.players[f.buyer].resources.coins=1;await f.repo.put(g);expect(await f.svc.execute(f.e)).toMatchObject({ok:false,message:'INSUFFICIENT_COINS'});expect(await f.repo.get(g.id)).toEqual(g);inventory(g);
});
it('142E failed CAS cannot consume ingredients or sabotage; concurrent purchases have one winner',async()=>{
 for(const c of [cases[0],cases[11]]){const f=await setup(c),messages=[];f.hub.connect(f.g.id,{playerId:'player-9',send:m=>messages.push(m)});const cas=f.repo.compareAndSwap.bind(f.repo);f.repo.compareAndSwap=async()=>false;
  expect(await f.svc.execute(f.e)).toMatchObject({ok:false,code:'VERSION_CONFLICT'});expect(await f.repo.get(f.g.id)).toEqual(f.g);expect(messages).toEqual([]);
  f.repo.compareAndSwap=cas;const r=await Promise.all([f.svc.execute(f.e),f.svc.execute({...f.e,commandId:'competing'})]);expect(r.filter(x=>x.ok)).toHaveLength(1);const final=await f.repo.get(f.g.id);assertPurchase(expect,final,f,c);expect(final.processedCommands).toHaveLength(1);expect(await f.svc.execute(f.e)).toMatchObject({ok:true,duplicate:true});expect(await f.repo.get(f.g.id)).toEqual(final);
 }
});
it('142E exhausted category stays empty next round and cannot mint or recycle a card',async()=>{
 const f=await setup(cases.at(-1));await f.svc.execute(f.e);let g=await f.repo.get(f.g.id);const bought=g.players[f.buyer].stacks[0].activeCardInstanceId;g=core.beginRound({...g,phase:'ROUND_START'});inventory(g);const row=g.market.rows.find(r=>r.tier==='COMPONENT');expect(row.deck).toEqual([]);expect(row.slots.every(s=>!s.cardInstanceId)).toBe(true);expect(g.players[f.buyer].stacks[0].activeCardInstanceId).toBe(bought);
});
it('142E projections reveal no reserves or opponent stack histories',()=>{
 const f=fixture(cases[1]);for(const id of Object.keys(f.g.players)){const v=core.projectGameView(f.g,id);expect(v.players.every(p=>!('armyId'in p)&&!('roleId'in p)&&!('resources'in p))).toBe(true);expect(v.market.rows.every(r=>!('deck'in r))).toBe(true);if(id!==f.buyer)expect(v.ownStacks).toEqual([]);expect(JSON.stringify(v)).not.toContain('cardInstanceIds');}
});
it('142E isolated host restores official scenes with 117 located physical cards',async()=>{
 const directory=process.env.ANT_MARKET142E_HANDOFF,chosen=process.env.ANT_MARKET142E_CASES?.split(','),selected=cases.filter(c=>!chosen||chosen.includes(c.id));
 if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-market142e-'))throw Error('INVALID_HANDOFF');
 const h=await createIsolatedServer(schedulerEnv,{random:()=>0.25,seed:()=>133,token:()=>randomBytes(24).toString('hex')},{launcher:directory?'network-test':'memory-test',clock:new ControlledClock()});
 try{const sessions=[];for(const c of selected){const f=fixture(c),s=await h.testing.restore(JSON.parse(JSON.stringify(f.g)));expect(await h.testing.snapshot(f.g.id)).toEqual(f.g);sessions.push({...s,caseId:c.id,buyer:f.buyer,iid:f.iid,tier:f.tier,stackIds:f.stackIds});}if(!directory)return;
  await h.listen(3102);await writeFile(join(directory,'ready.json'),JSON.stringify(sessions),{flag:'wx',mode:0o600});const end=Date.now()+180000;while(true){try{await access(join(directory,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');await new Promise(r=>setTimeout(r,20));}
  const summary=[];for(const c of selected){const f=fixture(c),g=await h.testing.snapshot(f.g.id);assertPurchase(expect,g,f,c);summary.push({caseId:c.id,round:g.round,phase:g.phase,instances:inventory(g).length,uniqueInstances:new Set(inventory(g)).size,cost:c.cost,cardsPM:g.players[f.buyer].private.score.cardsPM,alignment:core.alignmentForceBonus(g,g.players[f.buyer]),ledger:g.processedCommands.length});}
  await writeFile(join(directory,'summary.json'),JSON.stringify(summary),{flag:'wx',mode:0o600});
 }finally{await h.close();}
},200000);
