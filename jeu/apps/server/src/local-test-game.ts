/** Internal local harness factory. Not exported through the server API and not
 * dispatched as a player command. Never accepts or rewrites an existing state.
 */
import {createGame,addPlayer,startGame,dealMissionDrafts,type GameState,type RandomSource} from "../../../packages/game-core/src/index";
import {prepareOfficialMarketStock,shuffleOfficialMarketDecks} from "../../../packages/game-core/src/official-market-stock";
import {withDeadlineTracking,reconcileDeadlines,defaultDeadlineRuntime,type DeadlineRuntime} from "./deadlines";

type CreationOptions={catalogue?:"historical"|"official";seed?:number;random?:RandomSource;deadlineTracking?:boolean;deadlineRuntime?:Partial<DeadlineRuntime>;players?:readonly {id:string;displayName:string;auto?:boolean}[];accusations?:boolean;armyBonus?:boolean;rebalanced?:boolean};

export function createLocalTestGame(gameId:string,options:CreationOptions={}):GameState {
  if(options.catalogue!==undefined&&options.catalogue!=="historical"&&options.catalogue!=="official")throw new Error("INVALID_MARKET_CATALOGUE");
  if(options.catalogue!=="official"&&options.seed!==undefined)throw new Error("MARKET_SEED_REQUIRES_OFFICIAL_CATALOGUE");
  let game=createGame(gameId);
  if(options.accusations===false)game={...game,withoutAccusations:true};
  if(options.armyBonus)game={...game,armyBonus:true};
  if(options.rebalanced)game={...game,rebalanced:true};
  if(options.deadlineTracking)game=withDeadlineTracking(game);
  if(options.catalogue==="official"){
    if(options.seed===undefined)throw new Error("OFFICIAL_MARKET_SEED_REQUIRED");
    game=prepareOfficialMarketStock(game,shuffleOfficialMarketDecks(options.seed));
  }
  const players=options.players??Array.from({length:9},(_,i)=>({id:`player-${i+1}`,displayName:`Joueur ${i+1}`}));
  for(const player of players)game=addPlayer(game,{id:player.id,displayName:player.displayName});
  const auto=options.players?.filter(p=>p.auto).map(p=>p.id)??[];
  if(auto.length)game={...game,autoPlayerIds:auto};
  const draft=dealMissionDrafts(startGame(game,options.random),options.random);
  return options.deadlineTracking?reconcileDeadlines(game,draft,{...defaultDeadlineRuntime,...options.deadlineRuntime}):draft;
}

/** Read only on the new-game branch of the local launcher. No seed is accepted
 * from a player/environment: the local launcher supplies its entropy callback.
 * Existing snapshots are returned untouched, even if configuration changed.
 */
export function restoreOrCreateLocalTestGame(gameId:string,existing:GameState|undefined,catalogue?:string,serverSeed?:()=>number):{game:GameState;created:boolean} {
  if(existing){
    if(existing.id!==gameId)throw new Error("GAME_ID_MISMATCH");
    return {game:existing,created:false};
  }
  if(catalogue!==undefined&&catalogue!=="historical"&&catalogue!=="official")throw new Error("INVALID_MARKET_CATALOGUE");
  const options:CreationOptions=catalogue===undefined?{}:{catalogue};
  if(catalogue==="official"){
    if(!serverSeed)throw new Error("OFFICIAL_MARKET_SEED_REQUIRED");
    options.seed=serverSeed();
  }
  return {game:createLocalTestGame(gameId,options),created:true};
}
