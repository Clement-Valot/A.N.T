/** Internal local-launcher creation path. No new GameRepository/player API. */
import type {GameState} from "../../../packages/game-core/src/index";
import type {SqlExecutor} from "./persistence";
import {restoreOrCreateLocalTestGame} from "./local-test-game";

/** Atomic insert-only operation; PostgreSQL's existing game_id primary key
 * arbitrates across connections/processes. Never falls back to an UPDATE.
 */
export async function insertLocalGame(db:SqlExecutor,game:GameState):Promise<void> {
  const result=await db.query(
    `insert into ant_game_snapshot(game_id,version,state_json,updated_at) values($1,$2,$3,now())
     on conflict(game_id) do nothing`,[game.id,game.version,game]
  );
  if(result.rowCount!==1)throw new Error("GAME_CREATION_CONFLICT");
}

/** Restore and create are deliberately separate: a successful read never
 * writes, draws a seed, or applies creation configuration. A lost insertion
 * race is explicit; do not silently continue with the losing candidate.
 */
export async function loadOrCreateLocalGame(
  gameId:string,read:(id:string)=>Promise<GameState|undefined>,db:SqlExecutor,
  catalogue?:string,serverSeed?:()=>number
):Promise<{game:GameState;created:boolean}> {
  const result=restoreOrCreateLocalTestGame(gameId,await read(gameId),catalogue,serverSeed);
  if(result.created)await insertLocalGame(db,result.game);
  return result;
}
