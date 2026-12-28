import type { GameView, ServerMessage } from "../../../packages/protocol/src/index";

export type ViewAcceptance = "accepted"|"stale"|"foreign"|"invalid";
export function checkAuthoritativeView(current:GameView|null, incoming:GameView, expectedGameId?:string):ViewAcceptance {
  if(!incoming.gameId||!Number.isSafeInteger(incoming.gameVersion)||incoming.gameVersion<0)return "invalid";
  if((expectedGameId&&incoming.gameId!==expectedGameId)||(current&&current.gameId!==incoming.gameId))return "foreign";
  // Equal versions are safe: reconnect can return exactly the persisted version.
  return current&&incoming.gameVersion<current.gameVersion?"stale":"accepted";
}

export function shouldResetPreparationChoices(previous:GameView|null,next:GameView):boolean {
  return !previous||previous.gameId!==next.gameId||previous.round!==next.round;
}
export const emptyPreparationChoices = () => ({spyTargetId:"",coverType:"ARMY" as "ARMY"|"ROLE",coverValue:""});

/** Connection epochs bind private views to their originating socket/player.
 * GameView has no recipient ID: identity comes from the authenticated transport,
 * never from inferred army/role data. No view is shown until the new socket replies.
 */
export class AuthoritativeViewSync {
  private epoch=0;
  private active:{epoch:number;playerId:string;endpoint:string;gameId:string|null}|null=null;
  private current:GameView|null=null;
  private retained:{playerId:string;endpoint:string;view:GameView}|null=null;

  begin(playerId:string,endpoint:string,expectedGameId?:string):number {
    this.current=null;
    this.active={epoch:++this.epoch,playerId,endpoint,gameId:expectedGameId??null};
    return this.epoch;
  }
  isActive(epoch:number):boolean { return this.active?.epoch===epoch; }
  end(epoch:number):void {
    if(!this.isActive(epoch))return;
    this.active=null;this.current=null;
  }
  receive(epoch:number,message:ServerMessage):{status:ViewAcceptance|"no-view";view?:GameView} {
    const active=this.active;
    if(!active||active.epoch!==epoch)return {status:"foreign"};
    const view=message.type==="COMMAND_RESULT"?message.result.view:message.view;
    if(!view)return {status:"no-view"};
    if(message.type!=="COMMAND_RESULT"&&message.gameId!==view.gameId)return {status:"foreign"};
    const retained=this.retained;
    const floor=this.current??(retained&&retained.playerId===active.playerId&&retained.endpoint===active.endpoint&&retained.view.gameId===view.gameId?retained.view:null);
    const status=checkAuthoritativeView(floor,view,active.gameId??undefined);
    if(status!=="accepted")return {status};
    active.gameId=view.gameId;
    this.current=view;
    this.retained={playerId:active.playerId,endpoint:active.endpoint,view};
    return {status,view};
  }
}
