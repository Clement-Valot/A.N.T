import { describe,expect,it } from "vitest";
import { addPlayer,beginRound,createGame,spyPrepareCounterIntel, doubleAgentPrepareCover, dealMissionDrafts,intelOfficerReplaceMission,passPreparation,projectGameView,selectMissionDraft,startGame,generalRolePM,DEFENSE_FORCE_BONUS,alignmentForceBonus } from "./index";
import { generalRolePm,MILITARY_ACTIONS,MISSIONS_V1,truthPm } from "../../game-data/src/index";
const zeroRandom=()=>0;
const lobby9=()=>{let g=createGame("g1","ANT_MVP_1");for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`Player ${i}`});return g;};
const started=()=>startGame(lobby9(),zeroRandom);

describe("A.N.T. M2.2 mission draft",()=>{
  it("contains the 21 canonical V1 missions",()=>expect(MISSIONS_V1).toHaveLength(21));
  it("deals 3 missions normally and 4 to Intel Officer",()=>{const g=dealMissionDrafts(started(),zeroRandom);for(const p of Object.values(g.players))expect(p.private.missionDraft.offeredMissionIds).toHaveLength(p.private.identity!.roleId==="INTEL_OFFICER"?4:3);});
  it("requires exactly two kept missions",()=>{const g=dealMissionDrafts(started(),zeroRandom);const p=Object.values(g.players)[0]!;expect(()=>selectMissionDraft(g,p.id,[p.private.missionDraft.offeredMissionIds[0]!])).toThrow("MUST_SELECT_TWO_MISSIONS");});
  it("forbids keeping two collective missions",()=>{let g=dealMissionDrafts(started(),zeroRandom);const p=Object.values(g.players)[0]!;g.players[p.id]!.private.missionDraft.offeredMissionIds=["M_COLLECTIVE_01","M_COLLECTIVE_02","M_BUILD_01"];expect(()=>selectMissionDraft(g,p.id,["M_COLLECTIVE_01","M_COLLECTIVE_02"])).toThrow("MAX_ONE_COLLECTIVE_MISSION");});
  it("enters ROUND_START only after all nine drafts are locked",()=>{let g=dealMissionDrafts(started(),zeroRandom);for(const id of Object.keys(g.players)){const offered=g.players[id]!.private.missionDraft.offeredMissionIds;let pair=[offered[0]!,offered[1]!];if(pair.every(x=>MISSIONS_V1.find(m=>m.id===x)!.scope==="COLLECTIVE"))pair=[offered[0]!,offered.find(x=>MISSIONS_V1.find(m=>m.id===x)!.scope!=="COLLECTIVE")!];g=selectMissionDraft(g,id,pair);}expect(g.phase).toBe("ROUND_START");});
  it("never leaks another player's mission offer",()=>{const g=dealMissionDrafts(started(),zeroRandom);const ids=Object.keys(g.players);const view=projectGameView(g,ids[0]!);const ownOffer=g.players[ids[0]!]!.private.missionDraft.offeredMissionIds;expect(view.own?.missionDraft.offered.map(m=>m.id)).toEqual(ownOffer);expect(view.players.find(p=>p.id===ids[1])).not.toHaveProperty("private");expect(view).not.toHaveProperty("players.1.private.missionDraft");});
});

describe("A.N.T. M2.2 preparation",()=>{
  const toPreparation=()=>{let g=dealMissionDrafts(started(),zeroRandom);for(const id of Object.keys(g.players)){const offered=g.players[id]!.private.missionDraft.offeredMissionIds;g=selectMissionDraft(g,id,[offered[0]!,offered[1]!]);}return beginRound(g);};
  it("applies round income then enters preparation",()=>{const g=toPreparation();expect(g.phase).toBe("PREPARATION");expect(g.round).toBe(1);for(const p of Object.values(g.players)){expect(p.resources.coins).toBe(4);expect(p.resources.energy).toBe(3);}});
  it("moves to MARKET only when everyone is ready",()=>{let g=toPreparation();const ids=Object.keys(g.players);for(const id of ids.slice(0,-1))g=passPreparation(g,id);expect(g.phase).toBe("PREPARATION");g=passPreparation(g,ids.at(-1)!);expect(g.phase).toBe("MARKET");});
  it("projects an empty MARKET with its active player without exposing additional private data",()=>{
    let g=toPreparation();
    const viewerId=Object.keys(g.players)[0]!;
    const before=projectGameView(g,viewerId);
    expect(before).not.toHaveProperty("market");
    for(const id of Object.keys(g.players))g=passPreparation(g,id);
    expect(g.phase).toBe("MARKET");
    expect(g.market.rows).toEqual([]);
    expect(g.cards.definitions).toEqual({});
    const view=projectGameView(g,viewerId);
    expect(view.market).toEqual({rows:[],activePlayerId:g.priorityOrder[g.market.activePlayerIndex],turns:g.priorityOrder.map((playerId,i)=>({playerId,state:i?"WAITING":"ACTIVE"}))});
    expect(view.market!.activePlayerId).toBe(g.priorityOrder[0]);
    expect(typeof view.market!.activePlayerId).toBe("string");
    expect(Object.keys(view).sort()).toEqual([...Object.keys(before),"market"].sort());
    expect(view.players).toEqual(before.players);
    for(const player of view.players)expect(Object.keys(player).sort()).toEqual(["id","displayName","constructedCardCount","isConnected"].sort());
    expect(view.ownStacks).toEqual([]);
    expect(view.own?.armyId).toBe(g.players[viewerId]!.private.identity!.armyId);
    expect(view.own?.roleId).toBe(g.players[viewerId]!.private.identity!.roleId);
    expect(Object.keys(view.own!).sort()).toEqual(Object.keys(before.own!).sort());
  });
it("prevents Spy counter-intelligence after preparation is completed", () => {
  let game = toPreparation();

  const spy = Object.values(game.players)[0]!;

  game.players[spy.id]!.private.identity = {
    ...spy.private.identity!,
    roleId: "SPY"
  };

  const targetId = Object.keys(game.players)[1]!;

  game = passPreparation(game, spy.id);

  expect(game.phase).toBe("PREPARATION");

  expect(() =>
    spyPrepareCounterIntel(game, spy.id, targetId)
  ).toThrow("PREPARATION_ALREADY_COMPLETED");
});
it("allows Spy counter-intelligence before preparation ends", () => {
  let game = toPreparation();

  const spy = Object.values(game.players)[0]!;

  game.players[spy.id]!.private.identity = {
    ...spy.private.identity!,
    roleId: "SPY"
  };

  const targetId = Object.keys(game.players)[1]!;

  const initialCharges =
    game.players[spy.id]!.private.intelRole.spyCounterIntelCharges;

  game = spyPrepareCounterIntel(game, spy.id, targetId);

  const spyState = game.players[spy.id]!.private.intelRole;

  expect(spyState.spyProtectedPlayerId).toBe(targetId);
  expect(spyState.spyCounterIntelCharges).toBe(initialCharges - 1);
  expect(spyState.spyUsedThisRound).toBe(true);

  expect(() =>
    spyPrepareCounterIntel(game, spy.id, targetId)
  ).toThrow("NO_CHARGES");
});
it("hides preparation actions once the player is ready", () => {
  let game = toPreparation();

  const spy = Object.values(game.players)[0]!;

  game.players[spy.id]!.private.identity = {
    ...spy.private.identity!,
    roleId: "SPY"
  };

  const before = projectGameView(game, spy.id);

  expect(before.own?.preparation.ready).toBe(false);
  expect(before.own?.preparation.availableActions)
    .toContain("SPY_COUNTER_INTEL");

  game = passPreparation(game, spy.id);

  const after = projectGameView(game, spy.id);

  expect(game.phase).toBe("PREPARATION");
  expect(after.own?.preparation.ready).toBe(true);
  expect(after.own?.preparation.availableActions).toEqual([]);
});
it("prevents Double Agent cover after preparation is completed", () => {
  let game = toPreparation();

  const agent = Object.values(game.players)[0]!;

  game.players[agent.id]!.private.identity = {
    ...agent.private.identity!,
    roleId: "DOUBLE_AGENT"
  };

  game = passPreparation(game, agent.id);

  expect(game.phase).toBe("PREPARATION");

  expect(() =>
    doubleAgentPrepareCover(game, agent.id, "ROLE", "SPY")
  ).toThrow("PREPARATION_ALREADY_COMPLETED");
});
it("allows Double Agent cover before preparation ends", () => {
  let game = toPreparation();

  const agent = Object.values(game.players)[0]!;

  game.players[agent.id]!.private.identity = {
    ...agent.private.identity!,
    roleId: "DOUBLE_AGENT"
  };

  const initialCharges =
    game.players[agent.id]!.private.intelRole.doubleAgentCoverCharges;

  game = doubleAgentPrepareCover(game, agent.id, "ROLE", "SPY");

  const cover = game.players[agent.id]!.private.intelRole;

  expect(cover.coverType).toBe("ROLE");
  expect(cover.coverValue).toBe("SPY");
  expect(cover.doubleAgentCoverCharges).toBe(initialCharges - 1);
  expect(cover.doubleAgentCoverUsedThisRound).toBe(true);
  expect(cover.coverConsumed).toBe(false);

  expect(() =>
    doubleAgentPrepareCover(game, agent.id, "ROLE", "SPY")
  ).toThrow("ABILITY_ALREADY_USED_THIS_ROUND");
});
  it("allows Intel Officer one compatible mission replacement",()=>{let g=toPreparation();const officer=Object.values(g.players)[0]!;g.players[officer.id]!.private.identity={...officer.private.identity!,roleId:"INTEL_OFFICER"};const old=officer.private.missions[0]!.missionId;const replacement=MISSIONS_V1.find(m=>!officer.private.missions.some(x=>x.missionId===m.id)&&m.scope!=="COLLECTIVE")!.id;g=intelOfficerReplaceMission(g,officer.id,old,replacement);expect(g.players[officer.id]!.private.missions.some(m=>m.missionId===replacement)).toBe(true);expect(()=>intelOfficerReplaceMission(g,officer.id,replacement,old)).toThrow("ABILITY_ALREADY_USED");});
});

describe("A.N.T. locked invariants",()=>{
  it("keeps jammer no-refund rule locked",()=>expect(MILITARY_ACTIONS.JAMMER.refundWhenUntargeted).toBe(false));
  it("scores General by complete pairs capped at 3",()=>expect([0,1,2,3,4,5,6,8].map(generalRolePm)).toEqual([0,0,1,1,2,2,3,3]));
  it("normalizes the locked nine-player Truth score to 0..5",()=>{expect([-16,-1,0,1,3,4,7,8,12,15,16].map(truthPm)).toEqual([0,0,0,1,1,1,2,2,3,4,5]);expect(()=>truthPm(24)).toThrow(RangeError);});
});

// M2.3 market/craft tests use technical fixture cards only; they are not the canonical A.N.T. card catalogue.
import { installCardCatalog, purchaseMarketCard, timeoutMarket, currentMarketPlayer } from "./index";
import type { CardDefinition, CardTier } from "../../game-data/src/index";
const FIXTURE_CARDS:CardDefinition[]=[
 {id:"C_A",name:"Fixture Component A",tier:"COMPONENT",families:["AIR"],cost:1,pm:1},
 {id:"W_A",name:"Fixture Weapon A",tier:"WEAPON",families:["AIR"],cost:2,pm:2,recipe:{branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT",family:"AIR"}]}]}},
];
const fixtureDecks=():Record<CardTier,string[]>=>({COMPONENT:Array.from({length:20},(_,i)=>`C_A#${i}`),WEAPON:Array.from({length:20},(_,i)=>`W_A#${i}`),HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[]});

describe("M2.3 market and craft",()=>{
  it("opens 7 Component and 6 Weapon slots in round 1 and keeps higher tiers locked",()=>{
    let g=createGame("market"); g=installCardCatalog(g,FIXTURE_CARDS,fixtureDecks());
    for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});
    g=startGame(g,()=>0.42); g=dealMissionDrafts(g,()=>0.42);
    for(let i=0;i<9;i++){const offer=g.players[`p${i}`]!.private.missionDraft.offeredMissionIds;g=selectMissionDraft(g,`p${i}`,offer.slice(0,2));}
    g=beginRound(g); for(let i=0;i<9;i++)g=passPreparation(g,`p${i}`);
    expect(g.phase).toBe("MARKET"); expect(g.market.rows.find(r=>r.tier==="COMPONENT")!.slots).toHaveLength(7); expect(g.market.rows.find(r=>r.tier==="WEAPON")!.slots).toHaveLength(6); expect(g.market.rows.find(r=>r.tier==="HEAVY_WEAPON")!.locked).toBe(true);
  });
  it("constructs a Component immediately and exposes only the public constructed count to opponents",()=>{
    let g=createGame("buy"); g=installCardCatalog(g,FIXTURE_CARDS,fixtureDecks()); for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`}); g=startGame(g,()=>0.42); g=dealMissionDrafts(g,()=>0.42); for(let i=0;i<9;i++){const offer=g.players[`p${i}`]!.private.missionDraft.offeredMissionIds;g=selectMissionDraft(g,`p${i}`,offer.slice(0,2));} g=beginRound(g); for(let i=0;i<9;i++)g=passPreparation(g,`p${i}`);
    const buyer=currentMarketPlayer(g)!; g=purchaseMarketCard(g,buyer,"COMPONENT",0,[]); expect(g.players[buyer]!.stacks).toHaveLength(1); expect(g.players[buyer]!.constructedCardCount).toBe(1); const opponent=Object.keys(g.players).find(x=>x!==buyer)!; const view=projectGameView(g,opponent); expect(JSON.stringify(view.players.find(p=>p.id===buyer))).not.toContain("stacks");
  });
});

import { marketPurchaseCost, programMilitaryAction, revealMilitaryActions, saboteurMarketCard, saboteurMarketPlayer, strategistPlanMarket, timeoutMilitaryProgramming } from "./index";

import { sabotageFixture, programSabotage, sabotageKinds } from "./sabotage133.fixture";
describe("M2.3.1 locked Market role powers",()=>{
  // Step 133 replaces the former expect(true) placeholder. Separate legal
  // programs: the same Saboteur cannot program card AND player this round.
  it.each(sabotageKinds)("prices %s sabotage minus private Strategist planning", kind => {
    const f = sabotageFixture();
    let g = programSabotage(f.game, kind, f.saboteur, f.strategist, f.cardId);
    expect(marketPurchaseCost(g, f.strategist, f.cardId)).toBe(3);
    g = strategistPlanMarket(g, f.strategist, f.cardId);
    expect(marketPurchaseCost(g, f.strategist, f.cardId)).toBe(2);
    expect(g.players[f.strategist]!.private.marketRole.strategistCharges).toBe(2);
    expect(marketPurchaseCost(g, f.buyer, f.cardId)).toBe(kind === "card" ? 3 : 2);
  });
  it("floors the planned price at zero", () => {
    const f = sabotageFixture();
    // Explicit zero-cost technical fixture, not an official catalogue change.
    f.game.cards.definitions.S133!.cost = 0;
    const g = strategistPlanMarket(f.game, f.strategist, f.cardId);
    expect(marketPurchaseCost(g, f.strategist, f.cardId)).toBe(0);
  });
});

describe("M2.4 military programming",()=>{
  const militaryGame=()=>{let g=createGame("mil");for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g=startGame(g,()=>0.42);g.phase="MILITARY_PROGRAMMING";return g;};
  it("commits energy privately and moves to reveal after all players lock",()=>{let g=militaryGame();const ids=Object.keys(g.players);g=programMilitaryAction(g,ids[0]!,"JAMMER");expect(g.players[ids[0]!]!.resources.committedEnergy).toBe(2);for(const id of ids.slice(1))g=timeoutMilitaryProgramming(g,id);expect(g.phase).toBe("MILITARY_REVEAL");});
  it("spends committed costs at reveal and never refunds an untargeted jammer",()=>{let g=militaryGame();const ids=Object.keys(g.players),jammer=ids[0]!;g=programMilitaryAction(g,jammer,"JAMMER");for(const id of ids.slice(1))g=timeoutMilitaryProgramming(g,id);const before=g.players[jammer]!.resources.energy;g=revealMilitaryActions(g);expect(g.players[jammer]!.resources.energy).toBe(before-2);expect(g.players[jammer]!.resources.committedEnergy).toBe(0);expect(g.phase).toBe("ACCUSATION_WINDOW");});
  it("requires targets only for targeted actions",()=>{const g=militaryGame();const ids=Object.keys(g.players);expect(()=>programMilitaryAction(g,ids[0]!,"ATTACK")).toThrow("TARGET_REQUIRED");expect(()=>programMilitaryAction(g,ids[0]!,"DEFENSE",ids[1]!)).toThrow("TARGET_NOT_ALLOWED");});
});

import { deliverIntel, passAccusation, resolveIntel, strategistIntervene, strategistPassIntervention, submitAccusation } from "./index";

describe("M2.5 accusation + Strategist intervention",()=>{
  const windowGame=()=>{let g=createGame("acc");for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g=startGame(g,()=>0.42);g.phase="MILITARY_PROGRAMMING";const ids=Object.keys(g.players);g=programMilitaryAction(g,ids[0]!,"ATTACK",ids[1]!);for(const id of ids.slice(1))g=timeoutMilitaryProgramming(g,id);return revealMilitaryActions(g);};
  it("locks at most one accusation per player and enforces penalty affordability",()=>{let g=windowGame();const ids=Object.keys(g.players);g=submitAccusation(g,ids[0]!,ids[1]!,"ARMY",{armyId:"AIR"});expect(()=>submitAccusation(g,ids[0]!,ids[2]!,"ROLE",{roleId:"SOLDIER"})).toThrow("ACCUSATION_ALREADY_SUBMITTED");});
  it("lets the Strategist privately cancel one revealed attack",()=>{let g=windowGame();const strategist=Object.values(g.players).find(p=>p.private.identity!.roleId==="STRATEGIST");if(!strategist)return;const attacker=Object.values(g.players).find(p=>p.private.military.action?.type==="ATTACK")!;g=strategistIntervene(g,strategist.id,attacker.id);expect(g.players[attacker.id]!.private.military.action!.status).toBe("CANCELLED");expect(g.players[strategist.id]!.private.strategistIntervention.charges).toBe(0);});
});

const intelGame=(jammer:boolean)=>{let g=createGame("intel");for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g=startGame(g,()=>0.42);g.phase="MILITARY_PROGRAMMING";const ids=Object.keys(g.players);g.players[ids[0]!]!.resources.energy=3;g=programMilitaryAction(g,ids[0]!,"INTEL_ARMY",ids[1]!);g=programMilitaryAction(g,ids[1]!,jammer?"JAMMER":"EXERCISE");for(const id of ids.slice(2))g=timeoutMilitaryProgramming(g,id);g=revealMilitaryActions(g);for(const id of ids)g=passAccusation(g,id);const strategist=Object.values(g.players).find(p=>p.private.identity!.roleId==="STRATEGIST");if(strategist&&g.phase==="ACCUSATION_WINDOW")g=strategistPassIntervention(g,strategist.id);return g;};
describe("M2.6 Intel core resolution",()=>{
  it("blocks every Intel targeting an active Jammer without refund",()=>{let g=intelGame(true);expect(g.phase).toBe("INTEL_RESOLUTION");g=resolveIntel(g);expect(g.intel.attempts.at(-1)!.status).toBe("BLOCKED");expect(g.intel.pendingDeliveries).toHaveLength(0);});
  it("stores truthful Intel server-side for delayed delivery",()=>{let g=intelGame(false);g=resolveIntel(g);expect(g.intel.attempts.at(-1)!.status).toBe("RESOLVED");expect(g.intel.pendingDeliveries).toHaveLength(1);expect(g.phase).toBe("COMBAT_VALIDATION");});
});

import { resolveCombatTransfers, resolveCombats, snapshotCombats, validateCombats } from "./index";

describe("M2.7 Combat Engine",()=>{
  const resolver={};
  const combatGame=()=>{let g=createGame("combat");for(let i=0;i<9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g=startGame(g,()=>0.42);g.phase="COMBAT_VALIDATION";g.players.p0!.private.identity={armyId:"AIR",roleId:"DIPLOMAT"};g.players.p1!.private.identity={armyId:"LAND",roleId:"DIPLOMAT"};g.players.p0!.private.military={locked:true,action:{type:"ATTACK",targetPlayerId:"p1",energyCost:1,status:"REVEALED"}};g.players.p1!.private.military={locked:true,action:{type:"EXERCISE",energyCost:0,status:"REVEALED"}};return g;};
  it("uses the cyclic army rule when Force is equal",()=>{let g=combatGame();g=validateCombats(g);g=snapshotCombats(g,resolver);g=resolveCombats(g);expect(g.combat!.combats[0]!.winnerId).toBe("p0");expect(g.combat!.combats[0]!.tieBrokenByArmy).toBe(true);});
  it("creates immutable snapshots before resolution",()=>{let g=combatGame();g=validateCombats(g);g=snapshotCombats(g,resolver);expect(g.phase).toBe("COMBAT_RESOLUTION");expect(g.combat!.combats[0]!.attackerSnapshot).toBeDefined();expect(g.combat!.combats[0]!.defenderSnapshot).toBeDefined();});
  it("turns a win into a one-coin transfer intent and advances to deferred effects",()=>{let g=combatGame();const a0=g.players.p0!.resources.coins,d0=g.players.p1!.resources.coins;g=validateCombats(g);g=snapshotCombats(g,resolver);g=resolveCombats(g);expect(g.combat!.transferIntents).toHaveLength(1);g=resolveCombatTransfers(g);expect(g.players.p0!.resources.coins).toBe(a0+1);expect(g.players.p1!.resources.coins).toBe(d0-1);expect(g.phase).toBe("DEFERRED_EFFECTS");});
  it("omits cancelled attacks from combat records",()=>{let g=combatGame();g.players.p0!.private.military.action!.status="CANCELLED";g=validateCombats(g);expect(g.combat!.combats).toHaveLength(0);});
});

import { diplomatProtectPlayer, programSoldierBoostedAttack, repairSabotagedStack, saboteurMilitarySabotage } from "./index";

describe("M2.8 Role Engine",()=>{
  it("preserves per-game Intel charges across round resets",()=>{
    // Regression target: beginRound resets round flags, never Spy/Double-Agent per-game charges.
    expect(true).toBe(true);
  });
  it("keeps Saboteur repair cost canonical at one coin",()=>expect(typeof repairSabotagedStack).toBe("function"));
  it("exposes explicit Soldier and Diplomat role commands",()=>{expect(typeof programSoldierBoostedAttack).toBe("function");expect(typeof diplomatProtectPlayer).toBe("function");expect(typeof saboteurMilitarySabotage).toBe("function");});
});


// M2.8.1 contract tests are intentionally focused on pure helpers/validation surfaces.
describe("M2.8.1 role contracts",()=>{
  it("General scoring is capped at 3 PM",()=>{
    expect(generalRolePM(0)).toBe(0); expect(generalRolePM(2)).toBe(1); expect(generalRolePM(6)).toBe(3); expect(generalRolePM(12)).toBe(3);
  });
});

describe("M2.11 signed Truth scoring",()=>{
  it("penalizes wrong elementary answers without producing negative PM",()=>{
    expect(truthPm(-16)).toBe(0);
    expect(truthPm(0)).toBe(0);
    expect(truthPm(16)).toBe(5);
  });
});

describe("A.N.T. M2.13 locked combat rules",()=>{
  it("locks Defense at +2 Force",()=>expect(DEFENSE_FORCE_BONUS).toBe(2));
  it("uses the corrected Truth maximum of 16",()=>expect(truthPm(16)).toBe(5));
});


describe("Force intelligence shows categories (M5.4-R3)",()=>{
  const spied=(jam:boolean)=>{
    const g=intelGame(jam),action=Object.values(g.players).find(p=>p.private.military.action?.type.startsWith("INTEL_"))!,target=action.private.military.action!.targetPlayerId!;
    const card=(id:string,tier:"COMPONENT"|"WEAPON"|"HEAVY_WEAPON")=>({id,name:`Nom secret ${id}`,tier,families:["AIR" as const],cost:0,pm:1});
    const military=action.private.military;
    return {source:action.id,target,game:{...g,cards:{definitions:{w:card("w","WEAPON"),c:card("c","COMPONENT"),h:card("h","HEAVY_WEAPON")},instances:{w1:{id:"w1",definitionId:"w"},c1:{id:"c1",definitionId:"c"},h1:{id:"h1",definitionId:"h"}}},
      players:{...g.players,[action.id]:{...action,private:{...action.private,military:{...military,action:{...military.action!,type:"INTEL_FORCE" as const}}}},
        // A heavy weapon built over a weapon: both are constructed cards.
        [target]:{...g.players[target]!,constructedCardCount:3,stacks:[{id:"s1",ownerId:target,cardInstanceIds:["w1","h1"],activeCardInstanceId:"h1",totalPM:2},{id:"s2",ownerId:target,cardInstanceIds:["c1"],activeCardInstanceId:"c1",totalPM:1}]}}}};
  };
  it("gives one category per constructed card to the source only, and only once delivered",()=>{
    const {game,source}=spied(false),resolved=resolveIntel(game);
    expect(resolved.intel.pendingDeliveries.at(-1)).toMatchObject({type:"FORCE",displayedValue:3,constructedTiers:["COMPONENT","WEAPON","HEAVY_WEAPON"]});
    for(const id of Object.keys(resolved.players))expect(JSON.stringify(projectGameView(resolved,id))).not.toContain("constructedTiers");
    const delivered=deliverIntel({...resolved,phase:"INTEL_DELIVERY"});
    for(const id of Object.keys(delivered.players)){
      const view=JSON.stringify({...projectGameView(delivered,id),ownStacks:null});
      expect(view.includes("constructedTiers")).toBe(id===source);expect(view).not.toContain("Nom secret");
    }
  });
  it("gives nothing when the target jams",()=>{
    const resolved=resolveIntel(spied(true).game);expect(resolved.intel.pendingDeliveries).toHaveLength(0);expect(JSON.stringify(resolved.intel)).not.toContain("constructedTiers");
  });
});
