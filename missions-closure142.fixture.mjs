import * as core from '../../packages/game-core/src/index.ts';
import {generalFixture} from '../../apps/server/src/general141.fixture.ts';
import {accusationFixture} from '../../apps/server/src/accusation141.fixture.ts';
import {fixture as marketFixture,cases as marketCases} from './market-closure142.fixture.mjs';
export const scenes=[...['ARMY','ROLE','BOTH'].flatMap(type=>[true,false].map(correct=>({id:type.toLowerCase()+'-'+correct,type,correct,owner:'player-1',reward:correct?(type==='BOTH'?7:4):0}))),
 {id:'tempo-economy',owner:'player-1',reward:4,action:'EXERCISE'},
 {id:'combat',owner:'player-7',reward:3,action:'ATTACK',target:'player-2'},
 {id:'intel',owner:'player-1',reward:2,action:'INTEL_FORCE',target:'player-2'},
 {id:'collective-combat',owner:'player-7',reward:3,action:'ATTACK',target:'player-2',rounds:3},
 {id:'collective-intel',owner:'player-1',reward:4,action:'INTEL_FORCE',target:'player-2',rounds:2},
 {id:'build',owner:'player-1',reward:7,market:true},
 {id:'collective-heavy',owner:'player-1',reward:3,market:true},
 {id:'cap',type:'ARMY',correct:true,owner:'player-1',reward:4,coins:8},
 {id:'insolvent',type:'BOTH',correct:true,owner:'player-1',reward:0,coins:1,refusal:'INSUFFICIENT_COINS_FOR_PENALTY'},
 {id:'fingerprint',type:'ARMY',correct:true,owner:'player-1',reward:0,refusal:'ACCUSATION_FINGERPRINT_ALREADY_USED'}];
export function sceneFixture(c){
 let g=c.market?marketFixture(marketCases.find(x=>x.id===(c.id==='collective-heavy'?'heavy-first':'same-family'))).g:c.type?accusationFixture():generalFixture();
 g.id='isolated-browser-missionclosure142-'+c.id;
 for(const p of Object.values(g.players)){p.private.missions=[];p.resources.energy=3;p.resources.coins=3;}
 const p=g.players[c.owner],m=p.private.missionProgress;let missions=[];
 if(c.type){missions=['M_INTEL_04',...(c.type==='BOTH'?['M_INTEL_03']:[])];m.successfulAccusations=1;}
 else if(c.id==='tempo-economy'){missions=['M_TEMPO_01','M_ECO_02'];m.exercisesResolved=1;p.resources.coins=7;}
 else if(c.id==='combat'){missions=['M_COMBAT_02'];m.combatWins=1;}
 else if(c.id==='intel'){missions=['M_INTEL_01'];m.receivedIntel=1;m.receivedIntelTypes=['FORCE'];}
 else if(c.id==='collective-combat')missions=['M_COLLECTIVE_01'];
 else if(c.id==='collective-intel'){
  missions=['M_COLLECTIVE_03'];g.round=7;g.players['player-2'].private.missionProgress.intelAttempts=6;g.intel.attempts=Array.from({length:6},(_,i)=>({id:'declared-blocked-'+i,round:i+1,sourcePlayerId:'player-2',targetPlayerId:'player-3',type:'FORCE',status:'BLOCKED'}));
 }else if(c.id==='collective-heavy'){
  missions=['M_COLLECTIVE_02'];p.resources.coins=8;
  // Four canonical physical heavy weapons explicitly declared as previously
  // built by another player. They are relocated, never copied or invented.
  const row=g.market.rows.find(r=>r.tier==='HEAVY_WEAPON'),other=g.players['player-2'];
  for(let i=0;i<4;i++){const id=row.deck.shift(),pm=g.cards.definitions[g.cards.instances[id].definitionId].pm;other.stacks.push({id:'stack:'+id,ownerId:other.id,cardInstanceIds:[id],activeCardInstanceId:id,totalPM:pm});other.private.score.cardsPM+=pm;other.private.score.totalPM+=pm;other.constructedCardCount++;other.private.missionProgress.heavyBuilt++;}
 }else if(c.market){missions=['M_BUILD_05','M_ECO_01'];m.builtTiers=['COMPONENT','WEAPON'];p.resources.coins=8;}
 p.private.missions=missions.map(missionId=>({missionId,completed:false,rewarded:false}));
 if(c.id==='fingerprint'){
  g=core.submitAccusation(g,p.id,'player-2','ARMY',{armyId:'AIR'});
  g=core.resolveAccusations({...g,phase:'ACCUSATION_RESOLUTION'});g.phase='ACCUSATION_WINDOW';g.round=2;
  g.players[p.id].private.accusation={submitted:false};g.players[p.id].private.missionProgress.successfulAccusations=1;g.players[p.id].resources.coins=3;
 }
 if(c.coins!==undefined)g.players[c.owner].resources.coins=c.coins;
 if(!c.type&&!c.market){for(const id of Object.keys(g.players))g=core.passPreparation(g,id);while(g.phase==='MARKET')g=core.passMarket(g,core.currentMarketPlayer(g));}
 return {g,missions};
}
