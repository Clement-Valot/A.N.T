// Fictitious compatibility snapshots, never imported by production launchers.
import * as core from "../../../packages/game-core/src/index";
import {createLocalTestGame} from "./local-test-game";
import {resolveAutomaticMilitaryPhases} from "./automatic-phases";

export function legacyPowerSnapshot(id:string,partial:boolean){
  let game=createLocalTestGame(id,{catalogue:"official",seed:133,random:()=>0});
  // Isolate restoration from mission selection, already covered separately.
  game=core.beginRound({...game,phase:"ROUND_START",round:0});
  const owner=Object.values(game.players).find(p=>p.private.identity!.roleId==="STRATEGIST")!.id;
  const saboteur=Object.values(game.players).find(p=>p.private.identity!.roleId==="SABOTEUR")!.id;
  const opponent=Object.values(game.players).find(p=>p.private.identity!.roleId==="SOLDIER")!.id;
  // Complete the first round so preparation has actual unsold visible cards.
  // The official first preparation legitimately has no revealed stock yet.
  for(const pid of Object.keys(game.players))game=core.passPreparation(game,pid);
  while(game.phase==="MARKET")game=core.passMarket(game,core.currentMarketPlayer(game)!);
  for(const pid of Object.keys(game.players))game=core.programMilitaryAction(game,pid,"EXERCISE");
  game=resolveAutomaticMilitaryPhases(game);
  for(const pid of Object.keys(game.players))game=core.passAccusation(game,pid);
  if(game.phase==="ACCUSATION_WINDOW")game=core.strategistPassIntervention(game,owner);
  game=resolveAutomaticMilitaryPhases(game);
  const card=game.market.rows.find(r=>r.tier==="COMPONENT")!.slots[0]!.cardInstanceId!;
  // Actual activations establish coherent charges, locks and markers. Removing
  // only the later-added journal models the pre-136.A persisted format.
  game=core.strategistPlanMarket(game,owner,card);
  game=core.saboteurMarketPlayer(game,saboteur,opponent);
  for(const player of Object.values(game.players))delete player.private.marketPowerHistory;
  if(partial){
    // A subsequent round on a legacy state creates a PARTIAL journal through
    // the real activation observer, without backfilling previous activations.
    for(const pid of Object.keys(game.players))game=core.passPreparation(game,pid);
    while(game.phase==="MARKET")game=core.passMarket(game,core.currentMarketPlayer(game)!);
    for(const pid of Object.keys(game.players))game=core.programMilitaryAction(game,pid,"EXERCISE");
    game=resolveAutomaticMilitaryPhases(game);
    for(const pid of Object.keys(game.players))game=core.passAccusation(game,pid);
    if(game.phase==="ACCUSATION_WINDOW")game=core.strategistPassIntervention(game,owner);
    game=resolveAutomaticMilitaryPhases(game);
    game=core.strategistPlanMarket(game,owner,card);
    game=core.saboteurMarketPlayer(game,saboteur,opponent);
    for(const pid of Object.keys(game.players))game=core.passPreparation(game,pid);
    while(core.currentMarketPlayer(game)!==owner)game=core.passMarket(game,core.currentMarketPlayer(game)!);
    game=core.purchaseMarketCard(game,owner,"COMPONENT",0,[]);
  }
  return {game,owner,saboteur,opponent,card};
}
