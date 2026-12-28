import {it,expect} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {officerFixture} from '../../apps/server/src/officer141.fixture.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {schedulerEnv,ControlledClock} from '../../apps/server/src/scheduler-test.fixture.ts';

// A documented focused snapshot, not a claim that rounds 1-8 were played in Chrome.
// Thresholds are one short: Soldier one win, General one Commandment,
// Officer one completed/rewarded mission and one resolved Exercise.
it('142A legal focused score snapshot restores without premature rewards',async()=>{
 const g=officerFixture();g.id='isolated-browser-effectscore142-'+randomUUID();g.round=9;
 const officer=Object.values(g.players).find(p=>p.private.identity.roleId==='INTEL_OFFICER');
 const soldier=Object.values(g.players).find(p=>p.private.identity.roleId==='SOLDIER');
 const general=Object.values(g.players).find(p=>p.private.identity.roleId==='GENERAL');
 officer.private.missions=[{missionId:'M_COMBAT_01',completed:true,rewarded:true},{missionId:'M_TEMPO_01',completed:false,rewarded:false}];
 officer.private.missionDraft.offeredMissionIds=['M_COMBAT_01','M_TEMPO_01','M_BUILD_01','M_COMBAT_02'];
 officer.private.missionDraft.selectedMissionIds=['M_COMBAT_01','M_TEMPO_01'];
 officer.private.missionProgress.combatWins=1;officer.private.missionProgress.combatParticipations=1;officer.private.missionProgress.exercisesResolved=1;
 officer.private.score={cardsPM:0,missionsPM:2,rolePM:0,truthPM:0,totalPM:2};
 soldier.private.missionProgress.combatWins=1;soldier.private.missionProgress.combatParticipations=1;
 general.private.role.generalCommandPoints=1;
 const directory=process.env.ANT_142A_HANDOFF;
 if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-effectscore142-'))throw Error('INVALID_HANDOFF');
 const h=await createIsolatedServer(schedulerEnv,{token:()=>randomBytes(24).toString('hex'),seed:()=>133,random:()=>0.25},{launcher:directory?'network-test':'memory-test',clock:new ControlledClock()});
 try{
  const sessions=await h.testing.restore(JSON.parse(JSON.stringify(g)));
  const restored=await h.testing.snapshot(g.id);expect(restored).toEqual(g);
  expect(Object.values(g.players).filter(p=>p.private.identity.roleId==='SOLDIER')).toHaveLength(3);
  expect(new Set(Object.values(g.players).filter(p=>p.private.identity.roleId!=='SOLDIER').map(p=>p.private.identity.roleId)).size).toBe(6);
  expect((await h.view(g.id,soldier.id)).own.score.rolePM).toBe(0);
  if(directory){await h.listen(3102);await writeFile(join(directory,'ready.json'),JSON.stringify({...sessions,actors:{soldier:soldier.id,officer:officer.id,general:general.id,target:'player-3'}}),{flag:'wx',mode:0o600});
   const end=Date.now()+180000;while(true){try{await access(join(directory,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');await new Promise(r=>setTimeout(r,30));}
   const final=await h.testing.snapshot(g.id);expect(final.phase).toBe('GAME_ENDED');
   expect(final.players[soldier.id].private.missionProgress.combatWins).toBe(2);
   expect(final.players[officer.id].private.missions.every(m=>m.completed&&m.rewarded)).toBe(true);
   expect(final.players[general.id].private.role.generalCommandPoints).toBe(2);
   await writeFile(join(directory,'summary.json'),JSON.stringify({phase:final.phase,round:final.round,soldierWins:2,generalCommands:2,officerMissions:2,scores:Object.fromEntries([soldier,officer,general].map(p=>[p.id,final.players[p.id].private.score])),acceptedIds:final.processedCommands.length}),{flag:'wx',mode:0o600});
  }
 }finally{await h.close();}
},200000);
