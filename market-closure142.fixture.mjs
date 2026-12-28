import * as core from '../../packages/game-core/src/index.ts';
import {createLocalTestGame} from '../../apps/server/src/local-test-game.ts';
import {inspectOfficialMarketStock} from '../../packages/game-core/src/official-market-stock.ts';
const C='ant_component_',W='ant_weapon_',H='ant_heavy_',F='ant_forbidden_';
export const cases=[
 {id:'heavy-first',definition:H+'bombardier_furtif',ingredients:[W+'chasseur_intercepteur',C+'circuit_imprime',C+'batterie_haute_capacite'],valid:[0],invalid:[0,1],cost:3,initialPM:2,finalPM:6},
 {id:'linked',definition:F+'canon_orbital',ingredients:[H+'bombardier_furtif',W+'fregate_lance_missiles',C+'chenilles_blindees'],valid:[0,1],invalid:[0,2],cost:2,initialPM:7,finalPM:13},
 {id:'same-family',definition:F+'lame_de_dieu',ingredients:[W+'chasseur_intercepteur',W+'bombardier_tactique',W+'helicoptere_d_attaque',W+'fregate_lance_missiles'],valid:[0,1,2],invalid:[0,1,3],cost:0,initialPM:8,finalPM:18},
 {id:'universal-three',definition:F+'jugement_dernier',ingredients:[W+'drone_autonome',W+'missile_guide',W+'systeme_de_guerre_electronique'],valid:[0,1,2],invalid:[0,1],cost:0,initialPM:6,finalPM:16},
 {id:'explicit-universal',definition:H+'force_expeditionnaire',ingredients:[W+'drone_autonome',C+'circuit_imprime',C+'turboreacteur'],valid:[0,1],invalid:[0,2],cost:3,initialPM:3,finalPM:6},
 {id:'arsenal-first',definition:F+'armageddon',ingredients:[H+'bombardier_furtif',C+'circuit_imprime',W+'chasseur_intercepteur'],valid:[0,1],invalid:[0,2],cost:3,initialPM:6,finalPM:11},
 {id:'arsenal-second',definition:F+'armageddon',ingredients:[W+'chasseur_intercepteur',W+'bombardier_tactique'],valid:[0,1],invalid:[0],cost:3,initialPM:4,finalPM:9},
 {id:'three-slots',definition:F+'charge_exterminatrice',ingredients:[C+'circuit_imprime',W+'chasseur_intercepteur',W+'fregate_lance_missiles'],valid:[0,1,2],invalid:[0,1],cost:2,initialPM:4,finalPM:10},
 {id:'other-buyer',definition:C+'circuit_imprime',ingredients:[],valid:[],cost:1,initialPM:0,finalPM:0,buyer:'player-2',plan:'same',planResult:'NO_EFFECT'},
 {id:'other-card',definition:C+'circuit_imprime',ingredients:[],valid:[],cost:1,initialPM:0,finalPM:0,plan:'other',planResult:'NO_EFFECT'},
 {id:'floor',definition:C+'turboreacteur',ingredients:[],valid:[],cost:0,initialPM:0,finalPM:1,plan:'same',planResult:'NO_EFFECT'},
 {id:'cumulative',definition:C+'circuit_imprime',ingredients:[],valid:[],cost:2,initialPM:0,finalPM:0,plan:'same',planResult:'APPLIED'},
 {id:'exhaustion',definition:C+'circuit_imprime',ingredients:[],valid:[],cost:1,initialPM:0,finalPM:0},
];
export function inventory(g){
 inspectOfficialMarketStock(g);const ids=[...g.market.rows.flatMap(r=>[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])]),...Object.values(g.players).flatMap(p=>p.stacks.flatMap(s=>s.cardInstanceIds))];
 if(ids.length!==117||new Set(ids).size!==117||Object.keys(g.cards.instances).some(id=>!ids.includes(id)))throw Error('PHYSICAL_INVENTORY_NOT_EXACTLY_117');return ids;
}
export function fixture(c){
 let g=createLocalTestGame('isolated-browser-marketclosure142-'+c.id,{catalogue:'official',seed:133,random:()=>0.25});
 for(const p of Object.values(g.players)){const offers=core.projectGameView(g,p.id).own.missionDraft.offered,personal=offers.filter(m=>m.scope==='PERSONAL');g=core.selectMissionDraft(g,p.id,(personal.length>=2?personal.slice(0,2):[personal[0],offers.find(m=>m.id!==personal[0].id)]).map(m=>m.id));}
 g.round=4;g=core.beginRound(g);const buyer=c.buyer??'player-1',p=g.players[buyer];p.resources.coins=8;
 const locate=(id)=>g.market.rows.flatMap(r=>[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])]).includes(id);
 const take=definition=>{const card=Object.values(g.cards.instances).find(x=>x.definitionId===definition&&locate(x.id));if(!card)throw Error('MISSING_FIXTURE_INSTANCE:'+definition);for(const row of g.market.rows){row.deck=row.deck.filter(id=>id!==card.id);row.slots=row.slots.map(s=>s.cardInstanceId===card.id?{index:s.index}:s);}return card.id;};
 const own=(player,id)=>{const pm=g.cards.definitions[g.cards.instances[id].definitionId].pm;player.stacks.push({id:'stack:'+id,ownerId:player.id,cardInstanceIds:[id],activeCardInstanceId:id,totalPM:pm});player.constructedCardCount++;player.private.score.cardsPM+=pm;player.private.score.totalPM+=pm;};
 const iid=take(c.definition),tier=g.cards.definitions[c.definition].tier,row=g.market.rows.find(r=>r.tier===tier);if(row.slots[0].cardInstanceId)row.deck.unshift(row.slots[0].cardInstanceId);row.slots[0]={index:0,cardInstanceId:iid};
 for(const definition of c.ingredients)own(p,take(definition));
 // Restore holes caused by relocating fixtures, preserving every physical card.
 for(const r of g.market.rows)for(const s of r.slots)if(!s.cardInstanceId&&r.deck.length)s.cardInstanceId=r.deck.shift();
 if(c.id==='exhaustion'){
  const r=g.market.rows.find(r=>r.tier==='COMPONENT'),remaining=[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId&&s.cardInstanceId!==iid?[s.cardInstanceId]:[])];
  for(const id of remaining)own(g.players['player-9'],id);r.deck=[];r.slots=r.slots.map((s,i)=>i===0?{index:0,cardInstanceId:iid}:{index:i});
 }
 if(c.id==='cumulative'){
  g.round=4;g=core.saboteurMarketCard(g,'player-5',iid);g=core.beginRound({...g,phase:'ROUND_START'});g.players[buyer].resources.coins=8;
  g=core.saboteurMarketPlayer(g,'player-5',buyer);
 }
 let planned=iid;if(c.plan==='other')planned=g.market.rows.find(r=>r.tier==='COMPONENT').slots.find(s=>s.cardInstanceId&&s.cardInstanceId!==iid).cardInstanceId;
 if(c.plan)g=core.strategistPlanMarket(g,'player-1',planned);
 g.priorityOrder=[buyer,...g.priorityOrder.filter(id=>id!==buyer)];for(const id of Object.keys(g.players))g=core.passPreparation(g,id);
 inventory(g);return {g,buyer,iid,tier,stackIds:g.players[buyer].stacks.map(s=>s.id),alignment:core.alignmentForceBonus(g,g.players[buyer])};
}
export function command(f,indices){return {type:'PURCHASE_MARKET',payload:{tier:f.tier,slotIndex:0,prerequisiteStackIds:indices.map(i=>f.stackIds[i])}};}
export function assertPurchase(expect,g,f,c){
 inventory(g);const p=g.players[f.buyer];expect(p.resources.coins).toBe(8-c.cost);expect(p.private.score.cardsPM).toBe(c.finalPM);
 expect(p.stacks.some(s=>s.activeCardInstanceId===f.iid)).toBe(true);expect(core.alignmentForceBonus(g,p)).toBe(f.alignment);
 const merged=p.stacks.find(s=>s.activeCardInstanceId===f.iid);for(const i of c.valid)expect(merged.cardInstanceIds).toContain(f.stackIds[i].slice(6));
 if(c.planResult){const entry=g.players['player-1'].private.marketPowerHistory.entries.find(e=>e.kind==='STRATEGIST_PLAN_MARKET');expect(entry.result.status).toBe(c.planResult);}
 if(c.id==='floor'){const p=g.players['player-1'];expect(p.private.marketRole.strategistCharges).toBe(2);expect(p.private.marketPowerHistory.entries[0].result).toMatchObject({status:'NO_EFFECT',reason:'PRICE_FLOOR',coinsSaved:0});}
 if(c.id==='exhaustion'){const row=g.market.rows.find(r=>r.tier==='COMPONENT');expect(row.deck).toEqual([]);expect(row.slots.every(s=>!s.cardInstanceId)).toBe(true);}
}
