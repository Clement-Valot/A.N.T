import {it,expect,vi} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import * as core from '../../packages/game-core/src/index.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {ControlledClock,schedulerEnv} from '../../apps/server/src/scheduler-test.fixture.ts';
vi.mock('pg',()=>{throw Error('POSTGRES_FORBIDDEN');});
export const phases={MISSION_DRAFT:90000,PREPARATION:30000,MARKET:20000,MILITARY_PROGRAMMING:30000,ACCUSATION_WINDOW:25000,TRUTH_PHASE:90000};
async function prepare(h,s,target,accepted=[]){
 let steps=0;
 while(true){const g=await h.testing.snapshot(s.gameId);if(g.phase===target)return g;if(++steps>650)throw Error('SETUP_LOOP');let id,command;
  if(g.phase==='MISSION_DRAFT'){id=Object.keys(g.players).find(id=>!g.players[id].private.missionDraft.locked);const offers=core.projectGameView(g,id).own.missionDraft.offered,p=offers.filter(m=>m.scope==='PERSONAL');command={type:'SELECT_MISSIONS',payload:{missionIds:(p.length>=2?p.slice(0,2):[p[0],offers.find(m=>m.id!==p[0].id)]).map(m=>m.id)}};}
  else if(g.phase==='PREPARATION'){id=Object.keys(g.players).find(id=>!g.players[id].private.preparation.ready);command={type:'PASS_PREPARATION',payload:{}};}
  else if(g.phase==='MARKET'){id=core.currentMarketPlayer(g);command={type:'PASS_MARKET',payload:{}};}
  else if(g.phase==='MILITARY_PROGRAMMING'){id=Object.keys(g.players).find(id=>!g.players[id].private.military.locked);command={type:'PROGRAM_MILITARY',payload:{actionType:'EXERCISE'}};}
  else if(g.phase==='ACCUSATION_WINDOW'){id=Object.keys(g.players).find(id=>!g.players[id].private.accusation.submitted);command=id?{type:'PASS_ACCUSATION',payload:{}}:{type:'STRATEGIST_PASS',payload:{}};id??=Object.keys(g.players).find(id=>g.players[id].private.identity.roleId==='STRATEGIST');}
  else throw Error('UNEXPECTED_SETUP_PHASE');
  const envelope={gameId:g.id,playerId:id,commandId:randomUUID(),expectedGameVersion:g.version,command};expect(await h.testing.execute(envelope)).toMatchObject({ok:true});accepted.push(envelope);
 }
}
function assertExpired(initial,g,owner){
 const phase=initial.phase;
 if(phase==='MISSION_DRAFT'){expect(g.phase).toBe('PREPARATION');for(const p of Object.values(g.players)){expect(p.private.missionDraft.locked).toBe(true);expect(p.private.missions).toHaveLength(2);expect(p.private.missionDraft.timeoutSelection).toBeTruthy();}}
 if(phase==='PREPARATION'){expect(g.phase).toBe('MARKET');for(const id of Object.keys(g.players))expect(g.players[id].resources).toEqual(initial.players[id].resources);}
 if(phase==='MARKET'){expect(g.phase).toBe('MARKET');expect(core.currentMarketPlayer(g)).not.toBe(owner);const eligible=initial.market.rows.find(r=>r.tier==='COMPONENT').slots.some(s=>s.cardInstanceId&&core.marketPurchaseCost(initial,owner,s.cardInstanceId)<=initial.players[owner].resources.coins);expect(g.players[owner].stacks.length).toBe(initial.players[owner].stacks.length+(eligible?1:0));if(eligible){const bought=g.players[owner].stacks.at(-1).activeCardInstanceId;expect(g.players[owner].resources.coins).toBe(initial.players[owner].resources.coins-core.marketPurchaseCost(initial,owner,bought));}else expect(g.players[owner].resources).toEqual(initial.players[owner].resources);const ids=[...g.market.rows.flatMap(r=>[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])]),...Object.values(g.players).flatMap(p=>p.stacks.flatMap(s=>s.cardInstanceIds))];expect(ids).toHaveLength(117);expect(new Set(ids).size).toBe(117);}
 if(phase==='MILITARY_PROGRAMMING'){expect(g.phase).toBe('ACCUSATION_WINDOW');for(const p of Object.values(g.players))expect(p.private.military.action.type).toBe('EXERCISE');}
 if(phase==='ACCUSATION_WINDOW'){expect(g).toMatchObject({phase:'PREPARATION',round:initial.round+1});const strat=Object.keys(g.players).find(id=>g.players[id].private.identity.roleId==='STRATEGIST');expect(g.players[strat].private.strategistIntervention.charges).toBe(initial.players[strat].private.strategistIntervention.charges);expect(g.accusations).toEqual(initial.accusations);}
 if(phase==='TRUTH_PHASE'){expect(g).toMatchObject({phase:'GAME_ENDED',round:9});expect(g.players[owner].private.score.truthPM).toBe(0);expect(g.truth.submissions[owner]).toMatchObject({locked:true,timedOut:true});expect(g.deadlines.window).toBeNull();}
}
async function run(phase,dir,scenario){
 const clock=new ControlledClock();if(dir)clock.time=Date.now();const startedAt=clock.time,make=()=>createIsolatedServer(schedulerEnv,{random:()=>.25,seed:()=>133,token:()=>randomBytes(24).toString('hex')},{launcher:dir?'network-test':'memory-test',clock});let h=await make();
 try{
  const accepted=[];let s=await h.createGame('isolated-browser-expirations142-'+phase,'official');let initial=await prepare(h,s,phase,accepted);await h.testing.idle();
  const owner=phase==='MARKET'?core.currentMarketPlayer(initial):phase==='ACCUSATION_WINDOW'?Object.keys(initial.players).find(id=>initial.players[id].private.identity.roleId==='STRATEGIST'):'player-1';
  if(scenario==='market-pass'){const row=initial.market.rows.find(r=>r.tier==='COMPONENT');row.deck.push(...row.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[]));const paid=row.deck.filter(id=>core.marketPurchaseCost(initial,owner,id)>0).slice(0,row.slots.length);expect(paid).toHaveLength(row.slots.length);row.slots=row.slots.map((s,i)=>({index:s.index,cardInstanceId:paid[i]}));row.deck=row.deck.filter(id=>!paid.includes(id));initial.players[owner].resources.coins=0;}
  expect(initial.deadlines.window).toMatchObject({phase,durationMs:phases[phase],startedAt,expiresAt:startedAt+phases[phase]});
  if(dir||scenario==='market-pass'){await h.close();expect(clock.tasks.size).toBe(0);h=await make();s=await h.testing.restore(JSON.parse(JSON.stringify(initial)));expect(await h.testing.snapshot(s.gameId)).toEqual(initial);await h.testing.idle();}
  if(!dir&&scenario==='accusation-locked'){expect(await h.testing.execute({gameId:initial.id,playerId:owner,commandId:'manual-accusation-pass',expectedGameVersion:initial.version,command:{type:'PASS_ACCUSATION',payload:{}}})).toMatchObject({ok:true});initial=await h.testing.snapshot(initial.id);}
  const guesses=Object.fromEntries(Object.keys(initial.players).map(id=>[id,Object.values(initial.players).filter(p=>p.id!==id).map(p=>({targetPlayerId:p.id,...p.private.identity}))]));
  if(!dir){await clock.advance(phases[phase]-1,()=>h.testing.idle());expect(await h.testing.snapshot(s.gameId)).toEqual(initial);await clock.advance(1,()=>h.testing.idle());const expired=await h.testing.snapshot(s.gameId);assertExpired(initial,expired,owner);await clock.advance(0,()=>h.testing.idle());expect(await h.testing.snapshot(s.gameId)).toEqual(expired);return;}
  await h.listen(3102);await writeFile(join(dir,'ready.json'),JSON.stringify({...s,phase,owner,guesses,previousEnvelope:accepted.find(e=>e.playerId===owner),deadline:initial.deadlines.window}),{flag:'wx',mode:0o600});let seq=0;const events=[],end=Date.now()+180000;
  while(true){try{await access(join(dir,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');
   let request;try{request=JSON.parse(await readFile(join(dir,'request-'+seq+'.json'),'utf8'));}catch{await new Promise(r=>setTimeout(r,10));continue;}
   const before=await h.testing.snapshot(s.gameId);if(request.op==='advance')await clock.advance(request.ms,()=>h.testing.idle());const g=await h.testing.snapshot(s.gameId);
   if(request.op==='advance'&&request.ms===phases[phase]-1)expect(g).toEqual(before);
   if(request.op==='advance'&&request.ms===0)expect(g).toEqual(before);
   if(request.op==='advance'&&request.ms===1)assertExpired(initial,g,owner);
   events.push({op:request.op,ms:request.ms??null,time:clock.time,phase:g.phase,round:g.round,version:g.version});
   await writeFile(join(dir,'response-'+seq+'.json'),JSON.stringify({phase:g.phase,round:g.round,version:g.version,window:g.deadlines.window}),{flag:'wx',mode:0o600});seq++;
  }
  const g=await h.testing.snapshot(s.gameId);if(process.env.ANT_EXPIRATION142_MODE){expect(g.phase).toBe('GAME_ENDED');expect(g.players[owner].private.score.truthPM).toBe(process.env.ANT_EXPIRATION142_MODE==='mixed'?2:0);expect(g.truth.evaluations[owner].rawScore).toBe(process.env.ANT_EXPIRATION142_MODE==='mixed'?8:-16);}else assertExpired(initial,g,owner);
  expect(h.schedulerDiagnostics().errors).toEqual([]);
  await writeFile(join(dir,'summary.json'),JSON.stringify({phase,finalPhase:g.phase,round:g.round,durationMs:phases[phase],events,truthPM:g.players[owner].private.score.truthPM,timers:h.schedulerDiagnostics().timers}),{flag:'wx',mode:0o600});
 }finally{await h.close();expect(clock.tasks.size).toBe(0);}
}
const dir=process.env.ANT_EXPIRATION142_HANDOFF;
if(dir){it('142G authoritative network host',async()=>{if(!resolve(dir).startsWith(resolve(tmpdir())+sep+'ant-expiration142-'))throw Error('INVALID_HANDOFF');await run(process.env.ANT_EXPIRATION142_PHASE,dir,process.env.ANT_EXPIRATION142_SCENARIO);},200000);}
else{for(const phase of Object.keys(phases))it('142G exact deadline, fallback once and clean stop '+phase,()=>run(phase),20000);for(const [phase,scenario] of [['MARKET','market-pass'],['ACCUSATION_WINDOW','accusation-locked']])it('142G fallback branch '+scenario,()=>run(phase,undefined,scenario),20000);}
