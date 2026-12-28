import {generalFixture} from '../../apps/server/src/general141.fixture.ts';
import {diplomatFixture} from '../../apps/server/src/diplomat141.fixture.ts';
export const scenes=['diplomat-deliveries','diplomat-cap','diplomat-multiple','spy-disinformation-ARMY','spy-disinformation-ROLE','jammer-disinformation'];
export function fixture(scene){
 const g=scene.startsWith('diplomat')?diplomatFixture():generalFixture();g.id='isolated-browser-intelclosure142-'+scene;
 g.round=scene==='diplomat-deliveries'?7:9;
 // Explicit balances isolate Intel/transfer coins from earlier fixture income
 // and from the distinct Exercise-at-energy-cap coin rule.
 for(const p of Object.values(g.players)){p.resources.energy=3;p.resources.coins=3;}
 if(scene==='diplomat-cap')g.players['player-1'].resources.coins=8;
 if(['diplomat-cap','diplomat-deliveries'].includes(scene)){
  const p=g.players['player-7'];
  for(const pm of [2,3]){const id='technical-force142D-'+pm;g.cards.definitions[id]={id,name:'Fixture FORCE construite',tier:'WEAPON',families:['LAND'],cost:0,pm};g.cards.instances[id]={id,definitionId:id};p.stacks.push({id:'stack:'+id,ownerId:p.id,cardInstanceIds:[id],activeCardInstanceId:id,totalPM:pm});p.constructedCardCount++;p.private.score.cardsPM+=pm;p.private.score.totalPM+=pm;}
 }
 return g;
}
export function powers(scene){
 if(scene==='diplomat-multiple')return [['player-1',{type:'DIPLOMAT_PROTECT',payload:{targetPlayerId:'player-2'}}]];
 if(scene.startsWith('diplomat'))return [];
 const type=scene.endsWith('ROLE')?'ROLE':'ARMY';
 return [['player-3',{type:'DOUBLE_AGENT_DISINFORMATION',payload:{targetPlayerId:'player-1',intelType:type}}],['player-2',{type:'SPY_COUNTER_INTEL',payload:{targetPlayerId:'player-1'}}]];
}
export function action(scene,round,id){
 if(scene==='diplomat-multiple')return ['player-7','player-8'].includes(id)?{actionType:'ATTACK',targetPlayerId:'player-2'}:{actionType:'EXERCISE'};
 if(scene.startsWith('diplomat')){
  if(id==='player-1')return {actionType:'INTEL_FORCE',targetPlayerId:'player-7'};
  if(scene==='diplomat-deliveries'&&round===7&&id==='player-7')return {actionType:'JAMMER'};
  return {actionType:'EXERCISE'};
 }
 if(['player-7','player-8','player-9'].includes(id))return {actionType:scene.endsWith('ROLE')?'INTEL_ROLE':'INTEL_ARMY',targetPlayerId:'player-1'};
 if(scene==='jammer-disinformation'&&id==='player-1')return {actionType:'JAMMER'};
 return {actionType:'EXERCISE'};
}
export function assertOutcome(expect,g,scene){
 expect(g.phase).toBe('TRUTH_PHASE');expect(g.round).toBe(9);
 if(scene==='diplomat-deliveries'||scene==='diplomat-cap'){
  const p=g.players['player-1'];expect(p.private.intelNotebook.map(e=>({type:e.type,round:e.round,target:e.targetPlayerId,value:e.displayedValue}))).toEqual((scene==='diplomat-cap'?[9]:[8,9]).map(round=>({type:'FORCE',round,target:'player-7',value:5})));
  expect(p.resources.coins).toBe(scene==='diplomat-cap'?8:6);expect(p.private.role.diplomatIntelCoinGranted).toBe(true);
 }else if(scene==='diplomat-multiple'){
  expect(g.combat.combats).toHaveLength(2);for(const c of g.combat.combats){expect(c.outcome).toBe('DEFENDER_WIN');expect(c.attackerSnapshot.breakdown.temporary).toBe(-2);}
  expect(g.players['player-2'].resources.coins).toBe(5);for(const id of ['player-7','player-8'])expect(g.players[id].resources.coins).toBe(2);
 }else{
  const entries=['player-7','player-8','player-9'].map(id=>g.players[id].private.intelNotebook);
  const jammer=scene==='jammer-disinformation';expect(entries.map(e=>e.length)).toEqual(jammer?[0,0,0]:[0,1,1]);
  expect(g.players['player-3'].private.intelRole.disinformationConsumed).toBe(!jammer);
  expect(g.players['player-2'].private.intelRole.spyProtectionConsumed).toBe(!jammer);
  expect(g.players['player-3'].private.intelRole.doubleAgentDisinformationCharges).toBe(0);
  expect(g.players['player-2'].private.intelRole.spyCounterIntelCharges).toBe(0);
  if(!jammer){expect(entries[1][0].displayedValue).toBe(scene.endsWith('ROLE')?'SPY':'NAVAL');expect(entries[2][0].displayedValue).toBe(scene.endsWith('ROLE')?'GENERAL':'AIR');}
 }
}
