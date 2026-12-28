/** Prepared-only bridge. No launcher imports this module. No timers or sockets. */
import {AuthoritativeGameService,ConnectionHub,type GameRepository} from './index';
import {resumeRoundEnd} from './round-end-admin';
import {resolveAutomaticMilitaryPhases} from './automatic-phases';
import {defaultDeadlineRuntime,reconcileDeadlines,type DeadlineRuntime} from './deadlines';
import {OwnedGamePersistence,OwnershipError,type SystemMutationKind} from './ownership143b';

export function ownedSystemActions(owner:OwnedGamePersistence,runtime:Partial<DeadlineRuntime>={},hub=new ConnectionHub()){
  const clock={...defaultDeadlineRuntime,...runtime,durations:{...defaultDeadlineRuntime.durations,...runtime.durations}};
  const repository=(kind:SystemMutationKind,id:string):GameRepository=>({
    async get(gameId){if(gameId!==owner.gameId)throw new OwnershipError('INVALID_CONTEXT');return owner.read();},
    async put(){throw new OwnershipError('MUTATION_REJECTED');},
    async compareAndSwap(candidate,expected){
      // The legacy admin helper computes core transitions only. Reconcile a tracked
      // window before THIS SAME CAS, never after commit or during recovery/read.
      if(kind==='ADMIN_RESUME'){
        const before=await owner.read();if(!before||before.version!==expected)return false;
        candidate=reconcileDeadlines(before,candidate,clock);
      }
      return (await owner.commitSystemCandidate(kind,id,candidate,expected)).status==='ACCEPTED';
    },
  });
  const service=(kind:SystemMutationKind,id:string)=>new AuthoritativeGameService(repository(kind,id),hub,clock);
  return {
    // Presence and admin operation IDs are internal stable technical IDs, never new player commands.
    setConnected(playerId:string,connected:boolean,operationId:string){return service('PRESENCE',operationId).setConnected(owner.gameId,playerId,connected);},
    expireDeadline(windowId:string,decisionId:string){return service('TIMEOUT',JSON.stringify([windowId,decisionId])).expireDeadline(owner.gameId,windowId,decisionId);},
    applyLegacyTimeout(playerId:string,operationId:string,expected?:{phase:import('../../../packages/game-core/src/index').GameState['phase'];round:number}){
      return service('TIMEOUT',operationId).applyTimeout(owner.gameId,playerId,expected);
    },
    resume(request:Parameters<typeof resumeRoundEnd>[1],operationId:string){return resumeRoundEnd(repository('ADMIN_RESUME',operationId),request);},
    async resolve(operationId:string){
      const game=await owner.read();if(!game)return undefined;
      const next=reconcileDeadlines(game,resolveAutomaticMilitaryPhases(game),clock);
      if(next.version===game.version)return game;
      const result=await owner.commitSystemCandidate('RESOLUTION',operationId,next,game.version);
      if(result.status==='ACCEPTED')hub.broadcastProjected(next);
      return result.status==='ACCEPTED'?next:owner.read();
    },
    // Recovery restores the committed state; no invented timeout or recovery state mutation.
    recover(){return owner.read();},
  };
}
