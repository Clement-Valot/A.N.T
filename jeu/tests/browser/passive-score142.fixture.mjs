import * as core from '../../packages/game-core/src/index.ts';
import {generalFixture} from '../../apps/server/src/general141.fixture.ts';
import {officerFixture} from '../../apps/server/src/officer141.fixture.ts';
import {resolveAutomaticMilitaryPhases} from '../../apps/server/src/automatic-phases.ts';

// Independent boundary expectations, NOT computed with the scoring functions.
export const cases = [
 {id:'zero',spy:0,agent:0,general:0,wins:1,losses:0,weapons:['AIR','AIR','AIR'],expected:{GENERAL:0,SPY:3,DOUBLE_AGENT:3,MECHANIC:3,SOLDIER:0,STRATEGIST:0,SABOTEUR:0}},
 {id:'below-half',spy:1,agent:3,general:1,wins:2,losses:1,weapons:['AIR','NAVAL','LAND'],consumed:true,expected:{GENERAL:0,SPY:3,DOUBLE_AGENT:2,MECHANIC:3,SOLDIER:3,STRATEGIST:0,SABOTEUR:0}},
 {id:'half',spy:2,agent:4,general:5,wins:2,losses:2,weapons:['AIR','NAVAL'],expected:{GENERAL:2,SPY:0,DOUBLE_AGENT:0,MECHANIC:0,SOLDIER:0,STRATEGIST:0,SABOTEUR:0}},
 {id:'above-half',spy:0,agent:5,general:6,wins:3,losses:0,weapons:['AIR','AIR','NAVAL'],expected:{GENERAL:3,SPY:3,DOUBLE_AGENT:0,MECHANIC:0,SOLDIER:3,STRATEGIST:0,SABOTEUR:0}},
 {id:'cap',spy:1,agent:0,general:7,wins:0,losses:0,weapons:['NAVAL','NAVAL','NAVAL'],expected:{GENERAL:3,SPY:3,DOUBLE_AGENT:3,MECHANIC:3,SOLDIER:0,STRATEGIST:0,SABOTEUR:0}},
 {id:'sabotage-changes',combat:true,changed:true,missions:1,ally:false,expected:{SABOTEUR:3,INTEL_OFFICER:0,DIPLOMAT:3}},
 {id:'sabotage-control',combat:true,changed:false,missions:2,ally:true,expected:{SABOTEUR:0,INTEL_OFFICER:3,DIPLOMAT:0}},
];
export const rolePlayer=(g,role)=>Object.values(g.players).find(p=>p.private.identity.roleId===role);
function stack(g,p,family,pm=1,tier='WEAPON'){
 const id='technical142C-'+Object.keys(g.cards.instances).length;
 g.cards.definitions[id]={id,name:'Fixture de seuil 142.C',tier,families:[family],cost:0,pm};
 g.cards.instances[id]={id,definitionId:id};
 p.stacks.push({id:'stack:'+id,ownerId:p.id,cardInstanceIds:[id],activeCardInstanceId:id,totalPM:pm});
 p.constructedCardCount++;p.private.score.cardsPM+=pm;p.private.score.totalPM+=pm;return id;
}
export function fixture(c){
 let g=c.combat?officerFixture():generalFixture();g.id='isolated-browser-passives142-'+c.id;g.round=9;
 if(c.combat){
  // Coherent technical historical possessions, not official catalogue changes.
  // Soldier: 1 PM +1 passive =2, sabotage =>0. Opponent: 1 or 4 PM.
  const attacker=rolePlayer(g,'SOLDIER'),defender=rolePlayer(g,'MECHANIC'),sab=rolePlayer(g,'SABOTEUR');
  stack(g,attacker,'NAVAL',1);stack(g,defender,'NAVAL',c.changed?1:4);
  g=core.saboteurMilitarySabotage(g,sab.id,attacker.id,()=>0);
  for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
  while(g.phase==='MARKET')g=core.passMarket(g,core.currentMarketPlayer(g));
  for(const id of Object.keys(g.players))g=core.programMilitaryAction(g,id,id===attacker.id?'ATTACK':'EXERCISE',id===attacker.id?defender.id:undefined);
  g=resolveAutomaticMilitaryPhases(g);
  for(const id of Object.keys(g.players))g=core.passAccusation(g,id);
  if(g.phase==='ACCUSATION_WINDOW')g=core.strategistPassIntervention(g,rolePlayer(g,'STRATEGIST').id);
  g=resolveAutomaticMilitaryPhases(g);
  const officer=rolePlayer(g,'INTEL_OFFICER');
  officer.private.missions=[{missionId:'M_COMBAT_01',completed:true,rewarded:true},{missionId:'M_TEMPO_01',completed:c.missions===2,rewarded:c.missions===2}];
  officer.private.score.missionsPM=2*c.missions;officer.private.score.totalPM=2*c.missions;
  rolePlayer(g,'DIPLOMAT').private.role.diplomatAttackedByAlly=c.ally;
 }else{
  rolePlayer(g,'GENERAL').private.role.generalCommandPoints=c.general;
  for(const p of Object.values(g.players).filter(p=>p.private.identity.roleId==='SOLDIER')){p.private.missionProgress.combatWins=c.wins;p.private.missionProgress.combatLosses=c.losses;}
  const mechanic=rolePlayer(g,'MECHANIC');for(const family of c.weapons)stack(g,mechanic,family);
  if(c.consumed){
   const ids=mechanic.stacks.flatMap(s=>s.cardInstanceIds),top=stack(g,mechanic,'UNIVERSAL',0,'HEAVY_WEAPON');
   mechanic.stacks=[{id:'merged142C',ownerId:mechanic.id,cardInstanceIds:[...ids,top],activeCardInstanceId:top,totalPM:3}];
  }
  g.phase='TRUTH_PHASE';
 }
 return g;
}
export function guesses(g,id,c){
 return Object.values(g.players).filter(p=>p.id!==id).map(p=>{
  let {armyId,roleId}=p.private.identity;
  const voters=Object.keys(g.players).filter(v=>v!==p.id),rank=voters.indexOf(id);
  if(roleId==='SPY'&&rank>=c.spy)roleId='SOLDIER';
  if(roleId==='DOUBLE_AGENT'&&rank>=c.agent)armyId=armyId==='AIR'?'NAVAL':'AIR';
  return {targetPlayerId:p.id,armyId,roleId};
 });
}
export function expectedScores(g,c){return Object.fromEntries(Object.values(g.players).filter(p=>p.private.identity.roleId in c.expected).map(p=>[p.id,c.expected[p.private.identity.roleId]]));}
