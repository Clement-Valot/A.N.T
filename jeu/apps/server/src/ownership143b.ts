/** Prepared-only persistence boundary. Not imported by any launcher or scheduler. */
import type {GameState} from '../../../packages/game-core/src/index';
import type {SqlExecutor} from './persistence';

export type OwnershipCode = 'INVALID_CONTEXT'|'OWNERSHIP_CONFLICT'|'OWNERSHIP_LOST'|'VERSION_CONFLICT'|'MUTATION_REJECTED'|'COMMIT_OUTCOME_UNKNOWN'|'STORAGE_ERROR';
export class OwnershipError extends Error {
  constructor(readonly code:OwnershipCode){super(code);this.name='OwnershipError';}
}
/** Must be a fresh, non-pooled backend, never reused after end/error. */
export interface DedicatedOwnershipConnection extends SqlExecutor {
  end():Promise<void>;
  onFailure(listener:()=>void):void;
}
export type OwnershipConnectionFactory=()=>Promise<DedicatedOwnershipConnection>;
type Token={ownerId:string;generation:string};
type Reply={status:'ACCEPTED'|'DUPLICATE';version:number};
export const systemMutationKinds=['PRESENCE','TIMEOUT','RESOLUTION','ADMIN_RESUME'] as const;
export type SystemMutationKind=typeof systemMutationKinds[number];
const identifier=(s:string)=>typeof s==='string'&&s.length>0&&s.length<=200&&!/[\x00-\x1f]/.test(s);
const tokenValid=(t:Token)=>typeof t.ownerId==='string'&&/^[0-9a-f-]{36}$/i.test(t.ownerId)&&typeof t.generation==='string'&&/^[1-9][0-9]*$/.test(t.generation);
const leasedConnections=new WeakSet<object>();

/** No temporal lease: renew verifies the same authority; it extends no deadline. */
export class OwnedGamePersistence {
  private state:'ACQUIRING'|'ACTIVE'|'DRAINING'|'CLOSED'|'LOST'='ACQUIRING';
  private token:Token|undefined;
  private queue:Promise<unknown>=Promise.resolve();
  private ended=false;
  private closing:Promise<void>|undefined;
  private constructor(private readonly client:DedicatedOwnershipConnection,readonly gameId:string){
    client.onFailure(()=>{if(!this.ended){this.state='LOST';void this.dispose();}});
  }
  static async acquireOwnership(factory:OwnershipConnectionFactory,gameId:string){
    if(!identifier(gameId))throw new OwnershipError('INVALID_CONTEXT');
    let client:DedicatedOwnershipConnection;
    try{client=await factory();}catch{throw new OwnershipError('STORAGE_ERROR');}
    if(leasedConnections.has(client))throw new OwnershipError('INVALID_CONTEXT');
    leasedConnections.add(client);
    const owned=new OwnedGamePersistence(client,gameId);
    try {
      const row=await owned.transaction(async()=>{
        const r=await client.query<Token>('select owner_id as "ownerId", generation::text from ant_api.acquire_game($1)',[gameId]);
        const t=r.rows[0];if(!t||!tokenValid(t))throw new OwnershipError('OWNERSHIP_CONFLICT');return t;
      });
      if(owned.state==='LOST')throw new OwnershipError('OWNERSHIP_LOST');
      owned.token=Object.freeze(row);owned.state='ACTIVE';return owned;
    }catch(e){owned.state='LOST';await owned.dispose();throw owned.safeError(e);}
  }
  private safeError(e:unknown):OwnershipError {
    if(e instanceof OwnershipError)return e;
    // Never surface a driver error, SQL text, parameters, credentials or candidate state.
    const code=(e as {code?:string}|null)?.code;
    return new OwnershipError(code==='AO001'?'OWNERSHIP_LOST':code==='AO002'?'OWNERSHIP_CONFLICT':code==='AO003'?'VERSION_CONFLICT':code==='AO004'?'MUTATION_REJECTED':'STORAGE_ERROR');
  }
  private async dispose(){if(!this.ended){this.ended=true;await this.client.end().catch(()=>{});}}
  private assertActive(){if(this.state!=='ACTIVE')throw new OwnershipError('OWNERSHIP_LOST');}
  private args(){if(!this.token)throw new OwnershipError('OWNERSHIP_LOST');return [this.gameId,this.token.ownerId,this.token.generation];}
  private async serial<T>(job:()=>Promise<T>):Promise<T>{
    this.assertActive();
    const result=this.queue.then(async()=>{this.assertActive();try{return await job();}catch(e){const safe=this.safeError(e);if(['OWNERSHIP_LOST','STORAGE_ERROR','COMMIT_OUTCOME_UNKNOWN'].includes(safe.code)){this.state='LOST';await this.dispose();}throw safe;}});
    this.queue=result.catch(()=>{});return result;
  }
  private async transaction<T>(job:()=>Promise<T>):Promise<T>{
    let committing=false;
    try {await this.client.query('BEGIN',[]);const value=await job();committing=true;await this.client.query('COMMIT',[]);return value;}
    catch(e){if(committing){this.state='LOST';await this.dispose();throw new OwnershipError('COMMIT_OUTCOME_UNKNOWN');}try{await this.client.query('ROLLBACK',[]);}catch{this.state='LOST';await this.dispose();throw new OwnershipError('OWNERSHIP_LOST');}throw e;}
  }
  verifyOwnership(){return this.serial(()=>this.transaction(async()=>{await this.client.query('select ant_api.verify_game($1,$2,$3)',this.args());}));}
  renewOwnership(){return this.verifyOwnership();}
  read(){return this.serial(()=>this.transaction(async()=>{
    const r=await this.client.query<{state:GameState|null}>('select ant_api.read_game($1,$2,$3) as state',this.args());
    return r.rows[0]?.state??undefined;
  }));}
  create(game:GameState){return this.serial(()=>this.transaction(async()=>{
    if(game.id!==this.gameId)throw new OwnershipError('INVALID_CONTEXT');
    await this.client.query('select ant_api.create_game($1,$2,$3,$4)',[...this.args(),game]);
  }));}
  /** Existing pure reducer/core supplies the candidate; no business rule is implemented here. */
  executeAuthoritativeMutation(command:{commandId:string;expectedVersion:number;apply:(current:GameState)=>GameState}):Promise<Reply>{
    return this.serial(()=>this.transaction(async()=>{
      if(!identifier(command.commandId)||!Number.isSafeInteger(command.expectedVersion)||command.expectedVersion<0)throw new OwnershipError('INVALID_CONTEXT');
      const r=await this.client.query<{state:GameState|null}>('select ant_api.read_game($1,$2,$3) as state',this.args());
      const current=r.rows[0]?.state;
      if(!current)throw new OwnershipError('MUTATION_REJECTED');
      // Same ordering as AuthoritativeGameService: duplicate before stale version.
      if(current.processedCommands.includes(command.commandId))return {status:'DUPLICATE',version:current.version};
      if(current.version!==command.expectedVersion)throw new OwnershipError('VERSION_CONFLICT');
      let next:GameState;
      try {next=command.apply(structuredClone(current));}catch{throw new OwnershipError('MUTATION_REJECTED');}
      next={...next,processedCommands:[...current.processedCommands,command.commandId]};
      const commit=await this.client.query<Reply>('select status,version from ant_api.commit_game($1,$2,$3,$4,$5,$6)',[...this.args(),command.expectedVersion,command.commandId,next]);
      const reply=commit.rows[0];if(!reply||!['ACCEPTED','DUPLICATE'].includes(reply.status))throw new OwnershipError('STORAGE_ERROR');
      return reply;
    }));
  }
  /** Internal only: never accepts a client commandId or changes processedCommands. */
  commitCommandCandidate(commandId:string,candidate:GameState,expectedVersion:number):Promise<Reply>{
    return this.serial(()=>this.transaction(async()=>{
      if(!identifier(commandId)||candidate.id!==this.gameId||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw new OwnershipError('INVALID_CONTEXT');
      const r=await this.client.query<Reply>('select status,version from ant_api.commit_game($1,$2,$3,$4,$5,$6)',[...this.args(),expectedVersion,commandId,candidate]);
      const reply=r.rows[0];if(!reply||!['ACCEPTED','DUPLICATE'].includes(reply.status))throw new OwnershipError('STORAGE_ERROR');return reply;
    }));
  }
  /** Internal only: never accepts a client commandId or changes processedCommands. */
  commitSystemCandidate(kind:SystemMutationKind,operationId:string,candidate:GameState,expectedVersion:number):Promise<Reply>{
    return this.serial(()=>this.transaction(async()=>{
      if(!systemMutationKinds.includes(kind)||typeof operationId!=='string'||!operationId.length||operationId.length>4096||/[\x00-\x1f]/.test(operationId)||candidate.id!==this.gameId||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw new OwnershipError('INVALID_CONTEXT');
      const r=await this.client.query<Reply>('select status,version from ant_api.commit_system($1,$2,$3,$4,$5,$6,$7)',[...this.args(),expectedVersion,kind,operationId,candidate]);
      const reply=r.rows[0];if(!reply||!['ACCEPTED','DUPLICATE'].includes(reply.status))throw new OwnershipError('STORAGE_ERROR');return reply;
    }));
  }
  releaseOwnership(){
    return this.closing??(this.closing=this.releaseOnce());
  }
  private async releaseOnce(){
    if(this.state==='CLOSED'||this.state==='LOST'){await this.dispose();return;}
    this.state='DRAINING';await this.queue;
    try {if(this.diagnostics().state!=='LOST')await this.transaction(async()=>{await this.client.query('select ant_api.release_game($1,$2,$3)',this.args());});if(this.diagnostics().state!=='LOST')this.state='CLOSED';}
    catch(e){this.state='LOST';throw this.safeError(e);}
    finally{await this.dispose();}
  }
  /** Only safe lifecycle metadata; no token, candidate or driver object. */
  diagnostics(){return {state:this.state};}
}

export const ownership143bConfiguration=Object.freeze({enabled:false,host:'127.0.0.1',port:5543,database:'ant_143b_dev',runtimeRole:'ant_143b_runtime',migrationsAllowed:false});
