import {selectMissionDraft,type GameState} from "../../../packages/game-core/src/index";
import {admissibleMissionPairs} from "../../../packages/game-core/src/mission-offers";
import {MISSIONS_V1} from "../../../packages/game-data/src/index";

/** Called only after persisted window/time/pending guards, before the same CAS.
 * The accepted draw and one stable private event are persisted with the choice.
 * No client data, logging, clock, database or regeneration of the offer.
 */
export function selectTimedOutMissions(game:GameState,playerId:string,windowId:string,decisionId:string,random:()=>number):GameState {
  const pairs=admissibleMissionPairs(game.players[playerId]!.private.missionDraft.offeredMissionIds,MISSIONS_V1);
  if(!pairs.length)throw new Error("NO_ADMISSIBLE_MISSION_PAIR");
  const draw=random();
  if(!Number.isFinite(draw)||draw<0||draw>=1)throw new Error("INVALID_MISSION_RANDOM_SOURCE");
  const next=selectMissionDraft(game,playerId,pairs[Math.floor(draw*pairs.length)]!);
  const p=next.players[playerId]!;
  return {...next,players:{...next.players,[playerId]:{...p,private:{...p.private,missionDraft:{...p.private.missionDraft,
    timeoutSelection:{id:JSON.stringify([game.id,windowId,decisionId]),windowId,draw},
  }}}}};
}
