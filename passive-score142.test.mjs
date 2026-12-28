import {it,expect,vi} from 'vitest';
import {randomBytes} from 'node:crypto';
import {writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import * as core from '../../packages/game-core/src/index.ts';
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from '../../apps/server/src/index.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {ControlledClock,schedulerEnv} from '../../apps/server/src/scheduler-test.fixture.ts';
import {cases,fixture,guesses,expectedScores,rolePlayer} from './passive-score142.fixture.mjs';
vi.mock('pg',()=>{throw Error('POSTGRES_FORBIDDEN');});
const envelope=(g,id,c,commandId='truth:'+id)=>({gameId:g.id,playerId:id,expectedGameVersion:g.version,commandId,command:{type:'SUBMIT_TRUTH',payload:{guesses:guesses(g,id,c)}}});
async function setup(g){const repo=new InMemoryGameRepository();await repo.put(g);return {repo,svc:new AuthoritativeGameService(repo,new ConnectionHub())};}
for(const c of cases)it('142C independent role boundaries '+c.id,async()=>{
 const g=fixture(c),expected=expectedScores(g,c),f=await setup(JSON.parse(JSON.stringify(g))),ids=Object.keys(g.players),cas=vi.spyOn(f.repo,'compareAndSwap');
 expect(g.phase).toBe('TRUTH_PHASE');expect(g.rulesetVersion).toBe('ANT_MVP_1_PRIVATE_SABOTAGE');
 if(c.combat){expect(rolePlayer(g,'SABOTEUR').private.role.saboteurChangedWin).toBe(c.changed);expect(g.combat.combats).toHaveLength(1);expect(g.combat.combats[0].outcome).toBe('DEFENDER_WIN');expect(g.combat.combats[0].attackerSnapshot.breakdown.sabotage).toBe(-2);}
 for(const id of ids.slice(0,-1)){
  const before=await f.repo.get(g.id),r=await f.svc.execute(envelope(before,id,c));expect(r.ok).toBe(true);
  for(const other of ids){const v=await f.svc.view(g.id,other);expect(v.phase).toBe('TRUTH_PHASE');expect(v.debrief).toBeUndefined();expect(v.own.score.rolePM).toBe(0);expect(v.players.every(p=>!('armyId' in p)&&!('roleId' in p))).toBe(true);}
 }
 const before=await f.repo.get(g.id),e=envelope(before,ids.at(-1),c);expect(await f.svc.execute(e)).toMatchObject({ok:true});expect(cas).toHaveBeenCalledTimes(9);
 const final=await f.repo.get(g.id);expect(final.phase).toBe('GAME_ENDED');expect(final.round).toBe(9);
 for(const [id,pm] of Object.entries(expected))expect(final.players[id].private.score.rolePM,id).toBe(pm);
 expect(await f.svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(cas).toHaveBeenCalledTimes(9);expect(await f.repo.get(g.id)).toEqual(final);
 const restored=JSON.parse(JSON.stringify(final));expect(core.projectGameView(restored,ids[0])).toEqual(core.projectGameView(final,ids[0]));
});
it('142C losing final CAS and invalid truth persist no partial score',async()=>{
 const c=cases[0];let g=fixture(c);for(const id of Object.keys(g.players).slice(0,-1))g=core.submitTruth(g,id,guesses(g,id,c));
 const f=await setup(g),e=envelope(g,'player-9',c),before=JSON.stringify(g);
 expect(await f.svc.execute({...e,command:{type:'SUBMIT_TRUTH',payload:{guesses:[]}}})).toMatchObject({ok:false});expect(JSON.stringify(await f.repo.get(g.id))).toBe(before);
 f.repo.compareAndSwap=async()=>false;expect(await f.svc.execute(e)).toMatchObject({ok:false,code:'VERSION_CONFLICT'});expect(JSON.stringify(await f.repo.get(g.id))).toBe(before);
});
it('142C concurrent ninth truths have one winner and one scoring commit',async()=>{
 const c=cases[1];let g=fixture(c);for(const id of Object.keys(g.players).slice(0,-1))g=core.submitTruth(g,id,guesses(g,id,c));
 const f=await setup(g),e=envelope(g,'player-9',c),r=await Promise.all([f.svc.execute(e),f.svc.execute({...e,commandId:'rival'})]);expect(r.filter(x=>x.ok)).toHaveLength(1);expect((await f.repo.get(g.id)).processedCommands).toHaveLength(1);
});
it('142C hidden discovery thresholds have identical pre-reveal projections and traces',async()=>{
 const observe=async(n)=>{const c={...cases[0],spy:n,agent:n},g=fixture(c),repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages=[];await repo.put(g);hub.connect(g.id,{playerId:'player-9',send:m=>messages.push(m)});const svc=new AuthoritativeGameService(repo,hub),acks=[];
  for(const id of Object.keys(g.players).slice(0,-1))acks.push(await svc.execute(envelope(await repo.get(g.id),id,c)));
  return {messages,acks,views:await Promise.all(Object.keys(g.players).map(id=>svc.view(g.id,id)))};};
 expect(await observe(0)).toEqual(await observe(2));
});
it('142C sabotage winning counterfactual remains secret through final truth waiting',async()=>{
 const observe=async(c)=>{const g=fixture(c);g.id='isolated-browser-passives142-paired';const sab=rolePlayer(g,'SABOTEUR').id,repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages=[];await repo.put(g);hub.connect(g.id,{playerId:sab,send:m=>messages.push(m)});const svc=new AuthoritativeGameService(repo,hub);
  const before=await svc.view(g.id,sab);for(const id of Object.keys(g.players).filter(id=>id!==sab))expect((await svc.execute(envelope(await repo.get(g.id),id,c))).ok).toBe(true);
  return {before,messages,reconnected:core.projectGameView(JSON.parse(JSON.stringify(await repo.get(g.id))),sab)};};
 expect(await observe(cases[5])).toEqual(await observe(cases[6]));
});
it('142C isolated browser host restores real snapshots and validates final results',async()=>{
 const directory=process.env.ANT_PASSIVE142_HANDOFF;
 if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-passive142-'))throw Error('INVALID_HANDOFF');
 const h=await createIsolatedServer(schedulerEnv,{token:()=>randomBytes(24).toString('hex'),seed:()=>142,random:()=>0.25},{launcher:directory?'network-test':'memory-test',clock:new ControlledClock()});
 try{
  const sessions=[];for(const c of cases){const g=fixture(c),s=await h.testing.restore(JSON.parse(JSON.stringify(g)));expect(await h.testing.snapshot(g.id)).toEqual(g);sessions.push({...s,caseId:c.id,expected:expectedScores(g,c),guesses:Object.fromEntries(Object.keys(g.players).map(id=>[id,guesses(g,id,c)]))});}
  if(!directory)return;
  await h.listen(3102);await writeFile(join(directory,'ready.json'),JSON.stringify(sessions),{flag:'wx',mode:0o600});
  const end=Date.now()+180000;while(true){try{await access(join(directory,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');await new Promise(r=>setTimeout(r,20));}
  const summaries=[];for(const c of cases){const g=fixture(c),final=await h.testing.snapshot(g.id);expect(final.phase).toBe('GAME_ENDED');for(const [id,pm] of Object.entries(expectedScores(g,c)))expect(final.players[id].private.score.rolePM).toBe(pm);expect(final.processedCommands).toHaveLength(9);summaries.push({caseId:c.id,phase:final.phase,round:final.round,ledger:9,rolePM:expectedScores(g,c)});}
  await writeFile(join(directory,'summary.json'),JSON.stringify(summaries),{flag:'wx',mode:0o600});
 }finally{await h.close();}
},200000);
