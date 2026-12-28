// Technical cards only, copied from existing command-idempotence fixture; never canonical.
import * as core from '../../packages/game-core/src/index.ts';
export function marketFixture(id){
 let g=core.installCardCatalog(core.createGame(id,'ANT_MVP_1'),[
  {id:'c',name:'Technical component',tier:'COMPONENT',families:['AIR'],cost:1,pm:1},
  {id:'w',name:'Technical weapon',tier:'WEAPON',families:['AIR'],cost:1,pm:2,recipe:{branches:[{requirements:[{kind:'ACTIVE_CARD',tier:'COMPONENT'}]}]}}
 ],{COMPONENT:['c#2','c#3'],WEAPON:['w#1'],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[]});
 for(const p of ['p1','p2'])g=core.addPlayer(g,{id:p,displayName:p});
 for(const p of Object.values(g.players)){p.private.identity={armyId:'AIR',roleId:'SOLDIER'};p.resources.coins=4;p.resources.energy=4;}
 g.cards.instances['c#1']={id:'c#1',definitionId:'c'};
 g.players.p1.stacks=[{id:'ingredient',ownerId:'p1',activeCardInstanceId:'c#1',cardInstanceIds:['c#1'],totalPM:1}];
 g.players.p1.private.score.cardsPM=1;g.players.p1.private.score.totalPM=1;
 return core.enterMarket({...g,round:1});
}
export function buyFixtureWeapon(g){return core.purchaseMarketCard(g,'p1','WEAPON',0,['ingredient']);}
