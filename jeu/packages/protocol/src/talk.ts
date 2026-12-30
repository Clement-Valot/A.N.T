import type {ArmyId,GameId,PlayerId} from "./index";
/** Ready-made sentences between players. The server never says whether one is true. */
export type Saying =
  | {kind:"MY_ARMY";armyId:ArmyId}
  | {kind:"ALLIANCE"} | {kind:"TRUCE"} | {kind:"DOUBT"} | {kind:"YES"} | {kind:"NO"}
  | {kind:"ATTACK";about:PlayerId}
  | {kind:"THINK_ARMY";about:PlayerId;armyId:ArmyId};
/** `id` counts inside the reader's own list: it must not reveal that others talk in secret. */
export interface TalkView { id:number; round:number; from:PlayerId; /** Null: said to everyone. */ to:PlayerId|null; say:Saying }
/** Outside the game state on purpose: talking never changes the game version, so it cannot make a choice fail. */
export interface TalkRequest { type:"TALK"; to:PlayerId|null; say:Saying }
export type TalkMessage =
  | {type:"TALK";gameId:GameId;/** The whole list, after a connection. */full?:true;messages:TalkView[]}
  | {type:"TALK_REFUSED";gameId:GameId;reason:"TOO_FAST"|"INVALID"};
