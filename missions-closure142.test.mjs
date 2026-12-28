import {it,expect,vi} from 'vitest';
import * as core from '../../packages/game-core/src/index.ts';
import {MISSIONS_V1} from '../../packages/game-data/src/index.ts';
import {generalFixture} from '../../apps/server/src/general141.fixture.ts';
import {accusationFixture} from '../../apps/server/src/accusation141.fixture.ts';
import {scenes,sceneFixture} from './missions-closure142.fixture.mjs';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {schedulerEnv,ControlledClock} from '../../apps/server/src/scheduler-test.fixture.ts';
import {randomBytes} from 'node:crypto';
import {access,writeFile} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from '../../apps/server/src/index.ts';
vi.mock('pg',()=>{throw Error('POSTGRES_FORBIDDEN');});

// Explicit threshold snapshots: these counters describe declared prior history,
// not actions played by this test. Browser evidence is a separate obligation.
const rows=[
 ['M_BUILD_01',2,'chainProductionCompleted',true,false],
 ['M_BUILD_02',3,'same',3,2],['M_BUILD_03',3,'armies',3,2],
 ['M_BUILD_04',3,'heavyBuilt',2,1],['M_BUILD_05',4,'forbidden',1,0],
 ['M_BUILD_06',4,'active',3,2],['M_COMBAT_01',2,'combatWins',1,0],
 ['M_COMBAT_02',3,'combatWins',2,1],['M_COMBAT_03',3,'attackWins',2,1],
 ['M_COMBAT_04',3,'defenseWins',2,1],['M_COMBAT_05',4,'perfect',1,0],
 ['M_INTEL_01',2,'receivedIntel',2,1],['M_INTEL_02',3,'intelTypes',2,1],
 ['M_INTEL_03',3,'successfulCombinedAccusations',1,0],
 ['M_INTEL_04',4,'successfulAccusations',2,1],
 ['M_ECO_01',3,'builtTiers',['COMPONENT','WEAPON','HEAVY_WEAPON'],['COMPONENT','WEAPON']],
 ['M_ECO_02',2,'resources',7,6],['M_TEMPO_01',2,'exercisesResolved',2,1],
 ['M_COLLECTIVE_01',3,'combats',6,5],['M_COLLECTIVE_02',3,'globalHeavy',5,4],
 ['M_COLLECTIVE_03',4,'attempts',8,7],
];
function put(g,p,tier,families=['AIR']){
 const id='declared-'+Object.keys(g.cards.instances).length;
 g.cards.definitions[id]={id,name:id,tier,families,cost:0,pm:1,recipe:null};
 g.cards.instances[id]={id,definitionId:id};
 p.stacks.push({id:'stack:'+id,ownerId:p.id,cardInstanceIds:[id],activeCardInstanceId:id,totalPM:1});
}
function fixture(row,positive){
 const [id,,kind,yes,no]=row,v=positive?yes:no,g=generalFixture(),p=g.players['player-1'],m=p.private.missionProgress;
 g.id='isolated-browser-missions142-'+id;g.phase='ROUND_CLOSING';
 for(const player of Object.values(g.players))player.private.missions=[];
 p.private.missions=[{missionId:id,completed:false,rewarded:false}];
 if(kind==='same'||kind==='armies'||kind==='active')for(let i=0;i<v;i++)put(g,p,'WEAPON',kind==='armies'?[['AIR','NAVAL','LAND'][i]]:['AIR']);
 else if(kind==='forbidden'){if(v)put(g,p,'FORBIDDEN_ARSENAL');}
 else if(kind==='perfect'){m.combatWins=3;m.combatLosses=v?1:2;}
 else if(kind==='intelTypes'){m.receivedIntel=3;m.receivedIntelTypes=v===2?['FORCE','ARMY']:['FORCE'];}
 else if(kind==='resources'){p.resources.coins=v;p.resources.energy=4;}
 else if(kind==='combats'){g.combatHistory={resolvedCombats:v,complete:true};m.combatParticipations=2;}
 else if(kind==='globalHeavy'){m.heavyBuilt=1;for(let i=0;i<v;i++)put(g,i?g.players['player-2']:p,'HEAVY_WEAPON');}
 else if(kind==='attempts'){m.intelAttempts=2;g.intel.attempts=Array.from({length:v},(_,i)=>({id:'declared-attempt-'+i,round:1,sourcePlayerId:i<2?p.id:'player-2',targetPlayerId:'player-9',type:'FORCE',status:'BLOCKED'}));}
 else m[kind]=v;
 return g;
}
it('142F independent mission matrix covers exactly the 21 canonical IDs',()=>{
 expect(rows).toHaveLength(21);expect(new Set(rows.map(r=>r[0])).size).toBe(21);
 expect(rows.map(r=>r[0]).sort()).toEqual(MISSIONS_V1.map(m=>m.id).sort());
});
it('142F memory host restores mission scenes and checks final authoritative rewards',async()=>{
 const dir=process.env.ANT_MISSION142F_HANDOFF,ids=process.env.ANT_MISSION142F_CASES?.split(','),selected=scenes.filter(c=>!ids||ids.includes(c.id));
 if(dir&&!resolve(dir).startsWith(resolve(tmpdir())+sep+'ant-mission142f-'))throw Error('INVALID_HANDOFF');
 const h=await createIsolatedServer(schedulerEnv,{random:()=>.25,seed:()=>133,token:()=>randomBytes(24).toString('hex')},{launcher:dir?'network-test':'memory-test',clock:new ControlledClock()});
 try{
  const sessions=[];for(const c of selected){const {g,missions}=sceneFixture(c);const s=await h.testing.restore(JSON.parse(JSON.stringify(g)));expect(await h.testing.snapshot(g.id)).toEqual(g);sessions.push({...s,caseId:c.id,missions});}
  if(!dir)return;await h.listen(3102);await writeFile(join(dir,'ready.json'),JSON.stringify(sessions),{flag:'wx',mode:0o600});
  const end=Date.now()+180000;while(true){try{await access(join(dir,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');await new Promise(r=>setTimeout(r,20));}
  const summaries=[];for(const c of selected){const {g:initial}=sceneFixture(c),g=await h.testing.snapshot(initial.id),p=g.players[c.owner];expect(p.private.score.missionsPM).toBe(c.reward);expect(p.private.missions.every(m=>m.completed)).toBe(c.reward>0);if(c.id==='collective-combat'){expect(g.combatHistory.resolvedCombats).toBe(6);expect(p.private.missionProgress.combatParticipations).toBe(2);}summaries.push({caseId:c.id,round:g.round,phase:g.phase,missionsPM:p.private.score.missionsPM,missionStates:p.private.missions,combats:g.combatHistory?.resolvedCombats,ledger:g.processedCommands.length});}
  await writeFile(join(dir,'summary.json'),JSON.stringify(summaries),{flag:'wx',mode:0o600});
 }finally{await h.close();}
},200000);
for(const row of rows)for(const positive of [false,true])it('142F '+row[0]+' '+(positive?'threshold and unique reward':'below threshold, no reward'),()=>{
 let g=fixture(row,positive);const before=g.players['player-1'].private.score.totalPM;
 g=core.closeRound(g);const p=g.players['player-1'];
 expect(p.private.missions[0]).toEqual({missionId:row[0],completed:positive,rewarded:positive});
 expect(p.private.score.missionsPM).toBe(positive?row[1]:0);expect(p.private.score.totalPM).toBe(before+(positive?row[1]:0));
 g=core.deliverIntel(g);g=core.closeRound({...JSON.parse(JSON.stringify(g)),phase:'ROUND_CLOSING'});
 expect(g.players[p.id].private.score.missionsPM).toBe(positive?row[1]:0);
 const own=core.projectGameView(g,p.id),other=core.projectGameView(g,'player-2');
 expect(own.own.missionDraft.selected[0].completed).toBe(positive);
 expect(other.own.missionDraft.selected).toEqual([]);
 expect(other).not.toHaveProperty('missionProgress');
});
for(const [id,field] of [['M_COLLECTIVE_01','combatParticipations'],['M_COLLECTIVE_02','heavyBuilt'],['M_COLLECTIVE_03','intelAttempts']])it('142F '+id+' requires personal contribution despite global threshold',()=>{
 const g=fixture(rows.find(r=>r[0]===id),true);g.players['player-1'].private.missionProgress[field]=0;
 expect(core.closeRound(g).players['player-1'].private.missions[0].completed).toBe(false);
});
for(const type of ['ARMY','ROLE','ARMY_AND_ROLE'])for(const correct of [true,false])it('142F accusation '+type+' '+correct+' resolves economic delta once',()=>{
 let g=accusationFixture();const p=g.players['player-1'],truth=g.players['player-2'].private.identity;
 p.resources.coins=3;p.resources.energy=3;
 const army=correct?truth.armyId:['AIR','NAVAL','LAND'].find(a=>a!==truth.armyId),role=correct?truth.roleId:'SOLDIER';
 g=core.submitAccusation(g,p.id,'player-2',type,{...(type==='ROLE'?{}:{armyId:army}),...(type==='ARMY'?{}:{roleId:role})});
 for(const id of Object.keys(g.players).filter(id=>id!==p.id))g=core.passAccusation(g,id);
 g=core.strategistPassIntervention(g,'player-5');
 g=core.resolveAccusations({...g,phase:'ACCUSATION_RESOLUTION'});
 const delta=(type==='ARMY_AND_ROLE'?2:1)*(correct?1:-1);
 expect(g.players[p.id].resources.coins).toBe(3+delta);
 expect(g.accusations.find(a=>a.accuserId===p.id)).toMatchObject({status:'RESOLVED',success:correct,coinDelta:delta});
 expect(core.resolveAccusations({...g,phase:'ACCUSATION_RESOLUTION'}).players[p.id].resources.coins).toBe(3+delta);
});
it('142F correct accusation is capped at eight coins',()=>{
 let g=accusationFixture();g.players['player-1'].resources.coins=8;
 g=core.submitAccusation(g,'player-1','player-2','ARMY_AND_ROLE',{armyId:'AIR',roleId:'SPY'});
 g=core.resolveAccusations({...g,phase:'ACCUSATION_RESOLUTION'});
 expect(g.players['player-1'].resources.coins).toBe(8);
 expect(g.accusations[0]).toMatchObject({success:true,coinDelta:2});
});
it('142F solvency is checked against maximum penalty, refusal has no mutation',()=>{
 const g=accusationFixture();g.players['player-1'].resources.coins=1;const before=JSON.stringify(g);
 expect(()=>core.submitAccusation(g,'player-1','player-2','ARMY_AND_ROLE',{armyId:'AIR',roleId:'SPY'})).toThrow('INSUFFICIENT_COINS_FOR_PENALTY');expect(JSON.stringify(g)).toBe(before);
});
for(const correctField of ['army','role'])it('142F combined accusation with only '+correctField+' correct still loses two coins',()=>{
 let g=accusationFixture();g.players['player-1'].resources.coins=3;
 g=core.submitAccusation(g,'player-1','player-2','ARMY_AND_ROLE',{armyId:correctField==='army'?'AIR':'NAVAL',roleId:correctField==='role'?'SPY':'SOLDIER'});
 g=core.resolveAccusations({...g,phase:'ACCUSATION_RESOLUTION'});expect(g.players['player-1'].resources.coins).toBe(1);expect(g.players['player-1'].private.missionProgress.successfulCombinedAccusations).toBe(0);
});
it('142F analysis needs three delivered Intel, not only two distinct types',()=>{
 const g=fixture(rows.find(r=>r[0]==='M_INTEL_02'),true);g.players['player-1'].private.missionProgress.receivedIntel=2;expect(core.closeRound(g).players['player-1'].private.missions[0].completed).toBe(false);
});
it('142F reserves require both seven coins and four energy',()=>{
 const g=fixture(rows.find(r=>r[0]==='M_ECO_02'),true);g.players['player-1'].resources.energy=3;expect(core.closeRound(g).players['player-1'].private.missions[0].completed).toBe(false);
});
it('142F one hybrid weapon cannot replace three distinct constructed weapons',()=>{
 const g=fixture(rows.find(r=>r[0]==='M_BUILD_03'),false);const p=g.players['player-1'];p.stacks=[];put(g,p,'WEAPON',['AIR','NAVAL','LAND']);expect(core.closeRound(g).players[p.id].private.missions[0].completed).toBe(false);
});
it('142F a resolved historical fingerprint cannot be submitted again',()=>{
 let g=core.submitAccusation(accusationFixture(),'player-1','player-2','ARMY',{armyId:'AIR'});
 g=core.resolveAccusations({...g,phase:'ACCUSATION_RESOLUTION'});g.round=2;g.phase='ACCUSATION_WINDOW';g.players['player-1'].private.accusation={submitted:false};const before=JSON.stringify(g);
 expect(()=>core.submitAccusation(g,'player-1','player-2','ARMY',{armyId:'AIR'})).toThrow('ACCUSATION_FINGERPRINT_ALREADY_USED');expect(JSON.stringify(g)).toBe(before);
});
it('142F final window command commits accusation and mission rewards once; CAS failure saves nothing',async()=>{
 let g=sceneFixture(scenes.find(c=>c.id==='both-true')).g;
 g=core.submitAccusation(g,'player-1','player-2','ARMY_AND_ROLE',{armyId:'AIR',roleId:'SPY'});
 for(const id of Object.keys(g.players).filter(id=>id!=='player-1'))g=core.passAccusation(g,id);
 const repo=new InMemoryGameRepository(),hub=new ConnectionHub();await repo.put(JSON.parse(JSON.stringify(g)));const service=new AuthoritativeGameService(repo,hub),e={gameId:g.id,playerId:'player-5',commandId:'last-window',expectedGameVersion:g.version,command:{type:'STRATEGIST_PASS',payload:{}}},cas=vi.spyOn(repo,'compareAndSwap');
 expect(await service.execute(e)).toMatchObject({ok:true});expect(cas).toHaveBeenCalledTimes(1);const saved=await repo.get(g.id);expect(saved.players['player-1'].private.score.missionsPM).toBe(7);
 expect(await service.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toEqual(saved);expect(cas).toHaveBeenCalledTimes(1);
 await repo.put(g);cas.mockResolvedValue(false);expect(await service.execute(e)).toMatchObject({ok:false,code:'VERSION_CONFLICT'});expect(await repo.get(g.id)).toEqual(g);
});
it('142F private mission reward does not change third-party versions, ACK, message count/order or restored views',async()=>{
 const run=async(missionId)=>{
  let g=accusationFixture();g.id='isolated-browser-paired-mission142';g.players['player-1'].private.missions=[{missionId,completed:false,rewarded:false}];g.players['player-1'].private.missionProgress.combatWins=1;
  for(const id of Object.keys(g.players))g=core.passAccusation(g,id);
  const repo=new InMemoryGameRepository(),hub=new ConnectionHub(),messages=[[],[]];await repo.put(g);
  for(const [i,id] of ['player-2','player-9'].entries())hub.connect(g.id,{playerId:id,send:m=>messages[i].push(m)});
  const service=new AuthoritativeGameService(repo,hub),ack=await service.execute({gameId:g.id,playerId:'player-5',commandId:'close-window',expectedGameVersion:g.version,command:{type:'STRATEGIST_PASS',payload:{}}});expect(ack.ok).toBe(true);
  const saved=await repo.get(g.id),restored=JSON.parse(JSON.stringify(saved));expect(saved.players['player-1'].private.score.missionsPM).toBe(missionId==='M_COMBAT_01'?2:0);
  return {ack,messages,restoredViews:['player-2','player-9'].map(id=>core.projectGameView(restored,id))};
 };
 expect(await run('M_COMBAT_01')).toEqual(await run('M_INTEL_01'));
});
