/** Prepared adapter: existing service/gateway contracts, no listener or launcher. */
import type {CommandEnvelope} from '../../../packages/protocol/src/index';
import {AuthoritativeGameService,ConnectionHub,type GameRepository} from './index';
import {OwnedGamePersistence,OwnershipError} from './ownership143b';
import {ownedSystemActions} from './system-mutations143b';
import type {DeadlineRuntime} from './deadlines';

export function ownedGameService(owner:OwnedGamePersistence,hub:ConnectionHub,runtime:Partial<DeadlineRuntime>={}):AuthoritativeGameService{
 const repository=(commandId?:string):GameRepository=>({
  async get(id){if(id!==owner.gameId)throw new OwnershipError('INVALID_CONTEXT');return owner.read();},
  async put(){throw new OwnershipError('MUTATION_REJECTED');},
  async compareAndSwap(candidate,version){if(commandId===undefined)throw new OwnershipError('MUTATION_REJECTED');return (await owner.commitCommandCandidate(commandId,candidate,version)).status==='ACCEPTED';},
 });
 class OwnedService extends AuthoritativeGameService {
  override execute(e:CommandEnvelope){return new AuthoritativeGameService(repository(e.commandId),hub,runtime).execute(e);}
  override async setConnected(gameId:string,playerId:string,connected:boolean){
   if(gameId!==owner.gameId)throw new OwnershipError('INVALID_CONTEXT');
   return ownedSystemActions(owner,runtime,hub).setConnected(playerId,connected,globalThis.crypto.randomUUID());
  }
  override async expireDeadline(gameId:string,windowId:string,decisionId:string){
   if(gameId!==owner.gameId)throw new OwnershipError('INVALID_CONTEXT');
   return ownedSystemActions(owner,runtime,hub).expireDeadline(windowId,decisionId);
  }
  // No inherited legacy timer write can bypass the metadata-scoped system bridge.
  override async applyTimeout(gameId:string,playerId:string,expected?:{phase:import('../../../packages/game-core/src/index').GameState['phase'];round:number}){
   if(gameId!==owner.gameId)throw new OwnershipError('INVALID_CONTEXT');
   const g=await owner.read();if(!g||expected&&(g.phase!==expected.phase||g.round!==expected.round))return g;
   const context=expected??{phase:g.phase,round:g.round};
   return ownedSystemActions(owner,runtime,hub).applyLegacyTimeout(playerId,JSON.stringify([context.round,context.phase,playerId]),context);
  }
 }
 return new OwnedService(repository(),hub,runtime);
}
