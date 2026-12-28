import {describe,expect,it} from "vitest";
import * as core from "../../../packages/game-core/src/index";
import {strategistFixture,strategistAttacker as other,strategistId} from "../../server/src/strategist141.fixture";
import {domainFixture} from "../../server/src/domains141.fixture";
import {decisionKey} from "./decision-key";

const key=(g:core.GameState,id:string)=>decisionKey(core.projectGameView(g,id));
describe("decision key",()=>{
  it("ignores other players' decisions in every simultaneous step",()=>{
    let g=domainFixture() as core.GameState;const me="player-1",kept=key(g,me);expect(g.phase).toBe("PREPARATION");
    g=core.passPreparation(g,"player-2");expect(key(g,me)).toBe(kept);expect(key(g,"player-2")).not.toBe(kept);
    const w=strategistFixture(),mine=key(w,strategistId);
    expect(key(core.passAccusation(w,other),strategistId)).toBe(mine);
  });
  it("changes with the player's own state, the step or the round",()=>{
    const g=strategistFixture(),mine=key(g,strategistId),me=g.players[strategistId]!;
    expect(key(core.passAccusation(g,strategistId),strategistId)).not.toBe(mine);
    expect(key({...g,phase:"INTEL_RESOLUTION"},strategistId)).not.toBe(mine);
    expect(key({...g,round:g.round+1},strategistId)).not.toBe(mine);
    expect(key({...g,players:{...g.players,[strategistId]:{...me,resources:{...me.resources,coins:me.resources.coins-1}}}},strategistId)).not.toBe(mine);
  });
});
