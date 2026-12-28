import type { GameState, PlayerState } from "./index";
import type { MarketPowerHistoryEntry, MarketPowerKind, MarketPowerResult, MarketPowerTarget, OwnMarketPowersView } from "../../protocol/src/index";

/** Owner's private snapshot only. Missing on historical snapshots. */
export interface MarketPowerHistory { schemaVersion:1;complete:boolean;entries:MarketPowerHistoryEntry[] }
const journal = (p:PlayerState) => p.private.marketPowerHistory?.schemaVersion===1?p.private.marketPowerHistory:undefined;
// Whitelist the public owner-only contract, never spread persisted metadata.
const cloneEntry = (e:MarketPowerHistoryEntry):MarketPowerHistoryEntry => ({
  id:e.id,kind:e.kind,round:e.round,
  target:e.target.kind==="CARD"?{kind:"CARD",cardInstanceId:e.target.cardInstanceId,name:e.target.name}:{kind:"PLAYER",targetPlayerId:e.target.targetPlayerId},
  result:e.result?{id:e.result.id,round:e.result.round,status:e.result.status,reason:e.result.reason,
    ...(e.kind==="STRATEGIST_PLAN_MARKET"&&e.result.coinsSaved!==undefined?{coinsSaved:e.result.coinsSaved}:{})}:null,
});
export function marketPowerCardTarget(game:GameState,cardInstanceId:string):MarketPowerTarget {
  const definitionId=game.cards.instances[cardInstanceId]?.definitionId;
  return {kind:"CARD",cardInstanceId,name:definitionId?game.cards.definitions[definitionId]?.name??null:null};
}
function ownerHistory(game:GameState,id:string,history:MarketPowerHistory):GameState {
  const p=game.players[id]!;
  return {...game,players:{...game.players,[id]:{...p,private:{...p.private,marketPowerHistory:history}}}};
}
export function recordMarketActivation(before:GameState,next:GameState,ownerId:string,kind:MarketPowerKind,target:MarketPowerTarget):GameState {
  const p=next.players[ownerId]!,old=journal(p);
  // Preserve unsupported future metadata rather than overwriting it.
  if(p.private.marketPowerHistory!==undefined&&!old)return next;
  const id=JSON.stringify([before.id,ownerId,before.round,kind,next.version]);
  if(old?.entries.some(e=>e.id===id))return next;
  const entry:MarketPowerHistoryEntry={id,kind,round:before.round,target:{...target},result:null};
  return ownerHistory(next,ownerId,{schemaVersion:1,complete:old?.complete??false,entries:[...(old?.entries??[]),entry]});
}
const result = (entry:MarketPowerHistoryEntry,round:number,status:MarketPowerResult["status"],reason:MarketPowerResult["reason"],coinsSaved?:number):MarketPowerResult => ({
  id:`${entry.id}:result`,round,status,reason,...(coinsSaved!==undefined?{coinsSaved}:{})
});
function observe(before:GameState,next:GameState,resolve:(ownerId:string,e:MarketPowerHistoryEntry)=>MarketPowerResult|null):GameState {
  let observed=next;
  for(const p of Object.values(before.players)){
    const h=journal(p);if(!h)continue;
    let changed=false;
    const entries=h.entries.map(e=>{
      if(e.result)return e;
      const resolved=resolve(p.id,e);if(!resolved)return e;
      changed=true;return {...e,result:resolved};
    });
    if(changed)observed=ownerHistory(observed,p.id,{...h,entries});
  }
  return observed;
}
export function observeMarketPurchase(before:GameState,next:GameState,buyerId:string,cardInstanceId:string,price:(game:GameState,playerId:string,iid:string)=>number):GameState {
  return observe(before,next,(ownerId,e)=>{
    if(e.kind==="STRATEGIST_PLAN_MARKET"&&e.round===before.round&&e.target.kind==="CARD"){
      if(e.target.cardInstanceId===cardInstanceId){
        if(ownerId!==buyerId)return result(e,before.round,"NO_EFFECT","CARD_BOUGHT_BY_OTHER");
        // Read the unchanged authoritative price function, only for OWN saving.
        const p=before.players[buyerId]!;
        const without={...before,players:{...before.players,[buyerId]:{...p,private:{...p.private,marketRole:{...p.private.marketRole,plannedCardInstanceId:undefined}}}}};
        const saved=price(without,buyerId,cardInstanceId)-price(before,buyerId,cardInstanceId);
        return result(e,before.round,saved>0?"APPLIED":"NO_EFFECT",saved>0?"PURCHASE":"PRICE_FLOOR",saved);
      }
      if(ownerId===buyerId)return result(e,before.round,"NO_EFFECT","OTHER_CARD_BOUGHT");
    }
    if(e.kind==="SABOTEUR_MARKET_CARD"&&e.target.kind==="CARD"&&e.target.cardInstanceId===cardInstanceId
      &&before.market.cardSabotages[cardInstanceId]?.sourcePlayerId===ownerId)
      return result(e,before.round,"APPLIED","PURCHASE");
    if(e.kind==="SABOTEUR_MARKET_PLAYER"&&e.round===before.round&&e.target.kind==="PLAYER"&&e.target.targetPlayerId===buyerId
      &&before.market.playerSabotages.some(s=>s.sourcePlayerId===ownerId&&s.targetPlayerId===buyerId&&s.round===before.round&&!s.consumed))
      return result(e,before.round,"APPLIED","PURCHASE");
    return null;
  });
}
export function observeMarketPass(before:GameState,next:GameState,playerId:string):GameState {
  return observe(before,next,(ownerId,e)=>{
    if(e.round!==before.round)return null;
    if(e.kind==="STRATEGIST_PLAN_MARKET"&&ownerId===playerId)return result(e,before.round,"NO_EFFECT","MARKET_PASSED");
    if(e.kind==="SABOTEUR_MARKET_PLAYER"&&e.target.kind==="PLAYER"&&e.target.targetPlayerId===playerId)return result(e,before.round,"NO_EFFECT","TARGET_PASSED");
    return null; // Unsold card sabotage has no newly invented expiration.
  });
}
export function observeMarketRoundChange(before:GameState,next:GameState):GameState {
  return observe(before,next,(_id,e)=>e.round<next.round&&e.kind!=="SABOTEUR_MARKET_CARD"?result(e,before.round,"NO_EFFECT","ROUND_CLOSED"):null);
}
export function projectOwnMarketPowers(game:GameState,viewerId:string):OwnMarketPowersView|undefined {
  const p=game.players[viewerId]!,role=p.private.identity?.roleId;
  if(role!=="STRATEGIST"&&role!=="SABOTEUR")return undefined;
  const counter=(n:unknown)=>typeof n==="number"&&Number.isInteger(n)&&n>=0?n:null;
  const flag=(b:unknown)=>typeof b==="boolean"?b:null;
  const h=journal(p),m=p.private.marketRole;
  const entries=(h?.entries??[]).filter(e=>role==="STRATEGIST"?e.kind==="STRATEGIST_PLAN_MARKET":e.kind==="SABOTEUR_MARKET_CARD"||e.kind==="SABOTEUR_MARKET_PLAYER").map(cloneEntry);
  const current=[...entries].reverse().find(e=>e.round===game.round);
  const used=flag(role==="STRATEGIST"?m?.strategistUsedThisRound:m?.saboteurUsedThisRound);
  const programmingStatus=used===false?"NOT_USED":used===null||!current?"UNAVAILABLE":current.result?.status??"PROGRAMMED";
  return {
    ...(role==="STRATEGIST"?{strategist:{chargesRemaining:counter(m?.strategistCharges),usedThisRound:flag(m?.strategistUsedThisRound),plannedCardInstanceId:m?.plannedCardInstanceId??null,programmingStatus}}:{
      saboteur:{tokensRemaining:counter(p.private.role?.saboteurTokens),marketUses:counter(m?.saboteurMarketUses),marketUsedThisRound:flag(m?.saboteurUsedThisRound),anySabotageUsedThisRound:flag(p.private.role?.saboteurUsedThisRound),programmingStatus,
        activeCardTargets:Object.entries(game.market.cardSabotages).filter(([,s])=>s.sourcePlayerId===viewerId).map(([cardInstanceId])=>({cardInstanceId})),
        playerTargets:game.market.playerSabotages.filter(s=>s.sourcePlayerId===viewerId).map(s=>({targetPlayerId:s.targetPlayerId,round:s.round,consumed:s.consumed}))}
    }),
    programming:entries.filter(e=>e.round===game.round||!e.result).map(e=>({...cloneEntry(e),status:e.result?.status??"PROGRAMMED"})),
    history:{availability:h?(h.complete?"AVAILABLE":"PARTIAL"):"UNAVAILABLE",entries},
  };
}
