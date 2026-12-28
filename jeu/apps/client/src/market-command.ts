import type {ClientCommand,GameView} from "../../../packages/protocol/src/index";
import {isOwnMarketTurn} from "./market";
import {reconcileMarketDraft,selectedMarketCard,type MarketDraft} from "./market-draft";

export type MarketCommand=Extract<ClientCommand,{type:"PASS_MARKET"|"PURCHASE_MARKET"}>;
export interface MarketReceipt {gameId:string;playerId:string;instanceId:string;proposedStacks:{id:string;name:string}[]}
export function purchaseMarketCommand(view:GameView|null,playerId:string,draft:MarketDraft):MarketCommand|null {
  if(!view||!isOwnMarketTurn(view,playerId)||reconcileMarketDraft(draft,view,playerId)!==draft)return null;
  const card=selectedMarketCard(view,draft);
  if(!card||card.recipe===undefined||!draft.card)return null;
  return {type:"PURCHASE_MARKET",payload:{tier:draft.card.tier,slotIndex:draft.card.slotIndex,prerequisiteStackIds:draft.stacks.map(s=>s.id),...(draft.mechanicBypassRequirementIndex!==undefined?{mechanicBypassRequirementIndex:draft.mechanicBypassRequirementIndex}:{})}};
}
const turn=(v:GameView,p:string)=>JSON.stringify([v.gameId,v.round,p]);
interface Pending {id:string;turn:string;uncertain:boolean;receipt:MarketReceipt|null}
/** One synchronous gate for both actions. A broadcast alone is not an ACK. */
export class MarketCommandGuard {
  private session="";private pending:Pending|null=null;private completed=new Set<string>();private retired=new Map<string,Pending>();
  bindSession(session:string){if(session!==this.session){this.session=session;this.pending=null;this.completed.clear();this.retired.clear();}}
  canAct(v:GameView|null,p:string){return !!v&&isOwnMarketTurn(v,p)&&!this.pending&&!this.completed.has(turn(v,p));}
  isPending(){return this.pending!==null;}
  isUncertain(){return !!this.pending?.uncertain;}
  claim(v:GameView,p:string,id:string,command:MarketCommand,draft?:MarketDraft):boolean {
    if(!this.canAct(v,p))return false;
    let receipt:MarketReceipt|null=null;
    if(command.type==="PURCHASE_MARKET"){
      const expected=draft?purchaseMarketCommand(v,p,draft):null;
      if(!expected||JSON.stringify(expected)!==JSON.stringify(command))return false;
      receipt={gameId:v.gameId,playerId:p,instanceId:draft!.card!.instanceId,proposedStacks:draft!.stacks.map(s=>({id:s.id,name:v.ownStacks!.find(x=>x.id===s.id)!.activeCard.name}))};
    }
    this.pending={id,turn:turn(v,p),uncertain:false,receipt};return true;
  }
  settle(id:string,accepted:boolean):{receipt:MarketReceipt|null;purchase:boolean;active:boolean}|null {
    const pending=this.pending?.id===id?this.pending:this.retired.get(id);
    if(!pending)return null;
    const active=this.pending?.id===id;
    if(accepted)this.completed.add(pending.turn);
    if(this.pending?.id===id)this.pending=null;
    this.retired.delete(id);
    return {receipt:accepted?pending.receipt:null,purchase:!!pending.receipt,active};
  }
  markUncertain(){if(this.pending)this.pending.uncertain=true;}
  observe(v:GameView,p:string){
    if(this.pending?.uncertain&&(this.pending.turn!==turn(v,p)||!isOwnMarketTurn(v,p))){this.completed.add(this.pending.turn);this.retired.set(this.pending.id,this.pending);this.pending=null;}
  }
}
export function marketCommandError(code:string):string {
  const messages:Record<string,string>={
    NO_CHARGES:"Aucune charge de Mécanicien disponible : aucun achat accepté.",ROLE_NOT_ALLOWED:"Ce pouvoir est réservé au Mécanicien.",
    INVALID_RECIPE_WITH_BYPASS:"Les piles proposées ne satisfont pas les exigences restantes du contournement.",
    MECHANIC_BYPASS_TIER_NOT_ALLOWED:"Le contournement est réservé aux armes et armes lourdes.",NO_RECIPE_TO_BYPASS:"Aucune recette à contourner sur cette carte.",
    INSUFFICIENT_COINS:"Pièces insuffisantes : aucun achat accepté.",INVALID_RECIPE:"Les piles proposées ne satisfont pas la recette.",
    STACK_NOT_OWNED:"Une pile proposée n’est plus disponible.",DUPLICATE_STACK:"Une même pile ne peut pas être proposée deux fois.",
    DUPLICATE_CARD_INSTANCE:"Les piles proposées partagent une même carte physique.",EMPTY_MARKET_SLOT:"Cette carte n’est plus disponible à cet emplacement.",
    MARKET_ROW_LOCKED:"Cette catégorie est encore verrouillée.",NOT_MARKET_TURN:"Ce n’est plus votre tour au Marché.",INVALID_PHASE:"La phase ne permet plus cet achat.",
    VERSION_CONFLICT:"La vue a changé. Vérifiez votre préparation avant de confirmer à nouveau.",CONCURRENT_COMMAND_CONFLICT:"Une autre action a été enregistrée. Vérifiez la vue actualisée."
  };
  return messages[code]??`Commande Marché refusée : ${code}`;
}
