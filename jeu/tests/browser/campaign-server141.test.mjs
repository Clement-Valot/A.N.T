import {it,expect,vi} from 'vitest';
import * as core from '../../packages/game-core/src/index.ts';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {schedulerEnv,ControlledClock} from '../../apps/server/src/scheduler-test.fixture.ts';
import {createLocalTestGame} from '../../apps/server/src/local-test-game.ts';

it('141Z preflight: complementary legal rosters and isolated real-deadline host',async()=>{
 const roles=[];
 for(const random of [()=>0.999999,()=>0.25]){
  const g=createLocalTestGame('isolated-browser-preflight141Z',{catalogue:'official',seed:133,random});
  const r=Object.values(g.players).map(p=>p.private.identity.roleId);roles.push(r);
  expect(r.filter(x=>x==='SOLDIER')).toHaveLength(3);expect(new Set(r.filter(x=>x!=='SOLDIER')).size).toBe(6);
 }
 expect(new Set(roles.flat()).size).toBe(9);
 const directory=process.env.ANT_141Z_HANDOFF;
 if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-campaign141z-'))throw Error('INVALID_HANDOFF');
 const campaign=process.env.ANT_141Z_CAMPAIGN==='B'?'B':'A';
 const transitions=[],spies=[];
 if(directory)for(const name of ['advanceRoundEnd','beginRound','closeRound','deliverIntel','resolveAccusations','resolveCombatTransfers','resolveCombats','resolveDeferredEffects','resolveIntel','revealMilitaryActions','resolveFinalScoring','revealDebrief','snapshotCombats','validateCombats']){
  const original=core[name];spies.push(vi.spyOn(core,name).mockImplementation((...args)=>{const before=args[0],next=original(...args);transitions.push({fn:name,from:before.phase,to:next.phase,round:before.round,nextRound:next.round,beforeVersion:before.version,afterVersion:next.version,...(name==='resolveCombats'?{resolvedCombats:next.combat?.combats?.map(c=>({attackerId:c.attackerId,defenderId:c.defenderId,outcome:c.outcome}))??[]}:{} )});return next;}));
 }
 const h=await createIsolatedServer({...schedulerEnv,ANT_ISOLATED_CATALOGUE:'official'},
  {token:()=>randomBytes(24).toString('hex'),seed:()=>133,random:()=>campaign==='A'?0.999999:0.25},
  directory?{launcher:'network-test'}:{launcher:'memory-test',clock:new ControlledClock()});
 try{
  if(directory)await h.listen(3102);
  const sessions=await h.createGame('isolated-browser-campaign141z-'+campaign+'-'+randomUUID());
  const initial=await h.testing.snapshot(sessions.gameId);expect(initial.phase).toBe('MISSION_DRAFT');expect(initial.deadlines).toBeDefined();
  if(directory){
   await writeFile(join(directory,'ready.json'),JSON.stringify(sessions),{flag:'wx',mode:0o600});
   const end=Date.now()+1200000;
   let restored=false;
   while(true){
    try{await access(join(directory,'stop'));break;}catch{}
    if(!restored){try{await access(join(directory,'restore'));const source=await h.testing.snapshot(sessions.gameId);expect(source.phase).toBe('GAME_ENDED');const copy=JSON.parse(JSON.stringify(source));copy.id+='-restored';const next=await h.testing.restore(copy);const loaded=await h.testing.snapshot(copy.id);expect(loaded.truth).toEqual(source.truth);expect(loaded.processedCommands).toEqual(source.processedCommands);await writeFile(join(directory,'restored.json'),JSON.stringify(next),{flag:'wx',mode:0o600});restored=true;}catch(e){if(e.code!=='ENOENT')throw e;}}
    if(Date.now()>end)throw Error('CAMPAIGN_HOST_TIMEOUT');await new Promise(r=>setTimeout(r,50));
   }
   const final=await h.testing.snapshot(sessions.gameId);
   await writeFile(join(directory,'summary.json'),JSON.stringify({phase:final.phase,round:final.round,version:final.version,acceptedIds:final.processedCommands.length,ranking:final.truth.ranking,transitions}),{flag:'wx',mode:0o600});
  }
 }finally{await h.close();for(const spy of spies)spy.mockRestore();}
},1220000);
