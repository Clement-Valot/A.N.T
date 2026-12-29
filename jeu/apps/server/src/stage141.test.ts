import {describe,it,expect} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {createLocalTestGame} from "./local-test-game";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {admissibleMissionPairs} from "../../../packages/game-core/src/mission-offers";
import {MISSIONS_V1} from "../../../packages/game-data/src/index";
const make=()=>createLocalTestGame("isolated-browser-stage141-unit",{random:()=>0,deadlineTracking:true,deadlineRuntime:{now:()=>1000,windowId:()=>"stage-window"}});
describe("141N authoritative deadline projection",()=>{
 it("projects only three safe fields, common absolute ISO date, never decisions",()=>{
  const g=make(),before=JSON.stringify(g);
  for(const id of Object.keys(g.players)){const v=core.projectGameView(g,id);expect(v.decisionDeadline).toEqual({phase:"MISSION_DRAFT",round:0,expiresAt:new Date(91000).toISOString()});expect(Object.keys(v.decisionDeadline!)).toEqual(["phase","round","expiresAt"]);expect(v).not.toHaveProperty("deadlines");expect(JSON.stringify(v)).not.toContain("stage-window");expect(v.players.every(p=>!("missionDraft" in p))).toBe(true);}
  expect(JSON.stringify(g)).toBe(before);
 });
 it("preserves the date after lock, reconnect and snapshot restore, even after expiration",async()=>{
  const g=make(),repo=new InMemoryGameRepository();await repo.put(g);const svc=new AuthoritativeGameService(repo,new ConnectionHub(),{now:()=>999999});
  const first=core.projectGameView(g,"player-1").decisionDeadline;
  await svc.reconnect(g.id,{playerId:"player-1",send:()=>{}});
  const restored=JSON.parse(JSON.stringify((await repo.get(g.id))!));expect(core.projectGameView(restored,"player-1").decisionDeadline).toEqual(first);
  const pair=admissibleMissionPairs(g.players["player-1"]!.private.missionDraft.offeredMissionIds,MISSIONS_V1)[0]!;
  const next=core.selectMissionDraft(restored,"player-1",pair);expect(core.projectGameView(next,"player-1").decisionDeadline).toEqual(first);
 });
 it("projects preparation only from its matching existing window",()=>{
  let g=make();for(const id of Object.keys(g.players))g=core.selectMissionDraft(g,id,admissibleMissionPairs(g.players[id]!.private.missionDraft.offeredMissionIds,MISSIONS_V1)[0]!);
  g=core.beginRound(g);g.deadlines!.window={...make().deadlines!.window!,phase:"PREPARATION",round:1,startedAt:2000,durationMs:30000,expiresAt:32000};
  const v=core.projectGameView(g,"player-1");expect(v.decisionDeadline).toEqual({phase:"PREPARATION",round:1,expiresAt:new Date(32000).toISOString()});
  const ready=core.passPreparation(g,"player-1");expect(core.projectGameView(ready,"player-1").decisionDeadline).toEqual(v.decisionDeadline);expect(ready.players["player-1"]!.private.preparation.ready).toBe(true);
 });
 it.each(["MARKET","MILITARY_PROGRAMMING","TRUTH_PHASE","GAME_ENDED"] as const)("never exposes another step's window in %s",phase=>{const g=make();g.phase=phase;expect(core.projectGameView(g,"player-1")).not.toHaveProperty("decisionDeadline");});
 it.each(["MILITARY_PROGRAMMING","ACCUSATION_WINDOW","TRUTH_PHASE"] as const)("projects the same common date to everyone in %s",phase=>{
  const g=make();g.phase=phase;g.round=1;g.deadlines!.window={...g.deadlines!.window!,phase,round:1};
  const dates=Object.keys(g.players).map(id=>JSON.stringify(core.projectGameView(g,id).decisionDeadline));
  expect(new Set(dates).size).toBe(1);expect(JSON.parse(dates[0]!)).toEqual({phase,round:1,expiresAt:new Date(91000).toISOString()});
 });
 it("projects the Market date only for the turn being played",()=>{
  const g=make();g.phase="MARKET";g.round=1;g.priorityOrder=Object.keys(g.players);g.market.activePlayerIndex=0;
  g.deadlines!.window={...g.deadlines!.window!,phase:"MARKET",round:1,scope:"TURN",activePlayerId:g.priorityOrder[0]!};
  expect(core.projectGameView(g,"player-2").decisionDeadline).toMatchObject({phase:"MARKET",round:1});
  g.market.activePlayerIndex=1;expect(core.projectGameView(g,"player-2")).not.toHaveProperty("decisionDeadline");
 });
 it.each(["legacy","no-window","wrong-round","wrong-phase","wrong-game","invalid-date"])("omits unavailable or inconsistent %s metadata",kind=>{
  const g=make();if(kind==="legacy")delete g.deadlines;else if(kind==="no-window")g.deadlines!.window=null;else {const w=g.deadlines!.window!;if(kind==="wrong-round")w.round=9;if(kind==="wrong-phase")w.phase="PREPARATION";if(kind==="wrong-game")w.gameId="different";if(kind==="invalid-date")w.expiresAt=NaN;}
  expect(core.projectGameView(g,"player-1")).not.toHaveProperty("decisionDeadline");
 });
});
