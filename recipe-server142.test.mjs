import {it,expect} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {writeFile,access} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import * as core from '../../packages/game-core/src/index.ts';
import {shuffleOfficialMarketDecks,inspectOfficialMarketStock} from '../../packages/game-core/src/official-market-stock.ts';
import {createLocalTestGame} from '../../apps/server/src/local-test-game.ts';
import {createIsolatedServer} from '../../apps/server/src/isolated-server.ts';
import {schedulerEnv,ControlledClock} from '../../apps/server/src/scheduler-test.fixture.ts';

it('142A canonical recipe snapshot: all 117 unique instances accounted for',async()=>{
 let seed=0;for(;seed<10000;seed++){const d=shuffleOfficialMarketDecks(seed);if(d.HEAVY_WEAPON[0].startsWith('ant_heavy_bombardier_furtif#')&&d.FORBIDDEN_ARSENAL[0].startsWith('ant_forbidden_jugement_dernier#'))break;}
 expect(seed).toBeLessThan(10000);
 let g=createLocalTestGame('isolated-browser-recipes142-'+randomUUID(),{catalogue:'official',seed,random:()=>0.25});
 for(const p of Object.values(g.players)){const offered=core.projectGameView(g,p.id).own.missionDraft.offered,personal=offered.filter(m=>m.scope!=='COLLECTIVE');g=core.selectMissionDraft(g,p.id,(personal.length>=2?personal.slice(0,2):[personal[0],offered.find(m=>m.id!==personal[0].id)]).map(m=>m.id));}
 g.round=4;g=core.beginRound(g);const buyer='player-1',p=g.players[buyer];p.resources.coins=8;
 const take=definition=>{const instance=Object.values(g.cards.instances).find(c=>c.definitionId===definition&&g.market.rows.some(r=>r.deck.includes(c.id)||r.slots.some(s=>s.cardInstanceId===c.id)));if(!instance)throw Error('FIXTURE_INSTANCE_MISSING:'+definition);const row=g.market.rows.find(r=>r.deck.includes(instance.id)||r.slots.some(s=>s.cardInstanceId===instance.id));row.deck=row.deck.filter(id=>id!==instance.id);row.slots=row.slots.map(s=>s.cardInstanceId===instance.id?{index:s.index}:s);return instance.id;};
 // Explicit historical fixture: three valid one-component Weapon stacks, plus
 // two unconsumed Universal components. No evaluated purchase is pre-applied.
 for(const weapon of ['ant_weapon_fregate_lance_missiles','ant_weapon_drone_autonome','ant_weapon_missile_guide']){const c=take('ant_component_circuit_imprime'),w=take(weapon);p.stacks.push({id:'stack:'+w,ownerId:buyer,cardInstanceIds:[c,w],activeCardInstanceId:w,totalPM:2});}
 for(let i=0;i<2;i++){const c=take('ant_component_circuit_imprime');p.stacks.push({id:'stack:'+c,ownerId:buyer,cardInstanceIds:[c],activeCardInstanceId:c,totalPM:0});}
 p.constructedCardCount=8;p.private.score={cardsPM:6,missionsPM:0,rolePM:0,truthPM:0,totalPM:6};p.private.missionProgress.builtTiers=['COMPONENT','WEAPON'];
 for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
 while(core.currentMarketPlayer(g)!==buyer)g=core.passMarket(g,core.currentMarketPlayer(g));
 inspectOfficialMarketStock(g);const ids=[...g.market.rows.flatMap(r=>[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])]),...Object.values(g.players).flatMap(p=>p.stacks.flatMap(s=>s.cardInstanceIds))];expect(ids).toHaveLength(117);expect(new Set(ids).size).toBe(117);expect(core.alignmentForceBonus(g,g.players[buyer])).toBe(1);
 const directory=process.env.ANT_RECIPE142_HANDOFF;if(directory&&!resolve(directory).startsWith(resolve(tmpdir())+sep+'ant-recipe142-'))throw Error('INVALID_HANDOFF');
 const h=await createIsolatedServer(schedulerEnv,{token:()=>randomBytes(24).toString('hex'),seed:()=>seed,random:()=>0.25},{launcher:directory?'network-test':'memory-test',clock:new ControlledClock()});
 try{const sessions=await h.testing.restore(JSON.parse(JSON.stringify(g)));expect(await h.testing.snapshot(g.id)).toEqual(g);
  if(directory){await h.listen(3102);await writeFile(join(directory,'ready.json'),JSON.stringify({...sessions,buyer,seed}),{flag:'wx',mode:0o600});const end=Date.now()+180000;while(true){try{await access(join(directory,'stop'));break;}catch{}if(Date.now()>end)throw Error('HOST_TIMEOUT');await new Promise(r=>setTimeout(r,30));}
   const final=await h.testing.snapshot(g.id),owner=final.players[buyer];expect(owner.stacks).toHaveLength(2);expect(owner.private.score.cardsPM).toBe(20);expect(core.alignmentForceBonus(final,owner)).toBe(1);inspectOfficialMarketStock(final);
   const located=[...final.market.rows.flatMap(r=>[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])]),...Object.values(final.players).flatMap(p=>p.stacks.flatMap(s=>s.cardInstanceIds))];expect(located).toHaveLength(117);expect(new Set(located).size).toBe(117);
   await writeFile(join(directory,'summary.json'),JSON.stringify({result:'PASS',seed,initialRound:5,round:final.round,instances:117,unique:117,cardsPM:20,alignmentBefore:1,alignmentAfter:1,stacks:2,acceptedIds:final.processedCommands.length}),{flag:'wx',mode:0o600});
  }
 }finally{await h.close();}
},200000);
