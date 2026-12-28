import type {GameView} from "../../../packages/protocol/src/index";

/** What an open confirmation relies on: the step and the player's own state.
 * The game version alone also moves when somebody else plays, which changes
 * nothing for this player. Each panel still checks its command before sending,
 * and the server refuses anything out of date. */
export const decisionKey=(view:GameView)=>JSON.stringify([view.gameId,view.round,view.phase,view.own,view.ownStacks]);
