import {describe,it,expect} from 'vitest';
import {createGame,addPlayer,startGame,beginRound,type GameState} from '../../../packages/game-core/src/index';
import {OwnedGamePersistence,type DedicatedOwnershipConnection,ownership143bConfiguration} from './ownership143b';
import {ownedSystemActions} from './system-mutations143b';
import {withDeadlineTracking,reconcileDeadlines,defaultDeadlineRuntime} from './deadlines';
import {ownedGameService} from './owned-game-service143b';
import {ConnectionHub} from './index';
import {RealtimeGateway} from './transport';

/** Explicit SQL double. Does NOT parse/execute PL/pgSQL or demonstrate PostgreSQL security. */
class Model {
 generation=0;owner:Fake|undefined;state:GameState|undefined;journal:string[]=[];systemKeys=new Set<string>();
 connect=async()=>new Fake(this);
}
class Fake implements DedicatedOwnershipConnection {
 handler=()=>{};closed=false;failCommit=false;failAfterMutation=false;
 private backup:{state:GameState|undefined;journal:string[];generation:number;owner:Fake|undefined;systemKeys:Set<string>}|undefined;
 private token='';
 constructor(readonly db:Model){}
 onFailure(f:()=>void){this.handler=f;}
 async end(){if(this.closed)return;this.closed=true;if(this.db.owner===this)this.db.owner=undefined;}
 lose(){this.handler();}
 async query<T>(sql:string,p:readonly unknown[]){
  const rows:unknown[]=[];
  if(this.closed)throw Error('secret driver failure');
  if(sql==='BEGIN')this.backup={state:structuredClone(this.db.state),journal:[...this.db.journal],generation:this.db.generation,owner:this.db.owner,systemKeys:new Set(this.db.systemKeys)};
  else if(sql==='ROLLBACK'){
   if(this.backup){this.db.state=this.backup.state;this.db.journal=this.backup.journal;this.db.generation=this.backup.generation;this.db.owner=this.backup.owner;this.db.systemKeys=this.backup.systemKeys;}
   this.backup=undefined;
  }else if(sql==='COMMIT'){
   this.backup=undefined;if(this.failCommit)throw Error('secret: ACK lost after COMMIT');
  }else if(sql.includes('acquire_game')){
   if(this.db.owner)throw {code:'AO002',message:'secret'};
   this.db.owner=this;this.db.generation++;this.token=`00000000-0000-4000-8000-${String(this.db.generation).padStart(12,'0')}`;
   this.db.journal.push('ACQUIRE');rows.push({ownerId:this.token,generation:String(this.db.generation)});
  }else{
   if(this.db.owner!==this||p[1]!==this.token||p[2]!==String(this.db.generation))throw {code:'AO001',message:'secret token'};
   if(sql.includes('read_game'))rows.push({state:structuredClone(this.db.state)??null});
   else if(sql.includes('create_game')){
    if(this.db.state)throw {code:'AO004'};this.db.state=structuredClone(p[3] as GameState);this.db.journal.push('CREATE');
   }else if(sql.includes('commit_game')){
    const current=this.db.state!,id=p[4] as string,next=p[5] as GameState;
    if(current.processedCommands.includes(id))rows.push({status:'DUPLICATE',version:current.version});
    else{
     if(p[3]!==current.version)throw {code:'AO003'};
     if(next.id!==current.id||next.version<=current.version)throw {code:'AO004'};
     this.db.state=structuredClone(next);this.db.journal.push('MUTATE');
     if(this.failAfterMutation)throw {code:'AO004',message:'secret payload'};
     rows.push({status:'ACCEPTED',version:next.version});
    }
   }else if(sql.includes('commit_system')){
    const key=JSON.stringify([p[4],p[5]]),current=this.db.state!,next=p[6] as GameState;
    if(this.db.systemKeys.has(key))rows.push({status:'DUPLICATE',version:current.version});
    else{
     if(p[3]!==current.version)throw {code:'AO003'};
     if(next.version<=current.version||JSON.stringify(next.processedCommands)!==JSON.stringify(current.processedCommands))throw {code:'AO004'};
     this.db.state=structuredClone(next);this.db.systemKeys.add(key);this.db.journal.push(String(p[4]));
     if(this.failAfterMutation)throw {code:'AO004'};
     rows.push({status:'ACCEPTED',version:next.version});
    }
   }else if(sql.includes('release_game'))this.db.journal.push('RELEASE');
  }
  return {rows:rows as T[],rowCount:rows.length};
 }
}
const mutate=(g:GameState):GameState=>({...g,version:g.version+1});
async function setup(game=createGame('test')){const db=new Model();const a=await OwnedGamePersistence.acquireOwnership(db.connect,'test');await a.create(game);return {db,a};}

describe('143B-R7 local connection state machine — SQL MODEL ONLY',()=>{
 it('acquires, reads and renews without changing generation/game deadline',async()=>{
  const {db,a}=await setup();const before=structuredClone(db.state);await a.verifyOwnership();await a.renewOwnership();expect(await a.read()).toEqual(before);expect(db.generation).toBe(1);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('refuses a second acquisition without replacing the owner',async()=>{const {db,a}=await setup();await expect(OwnedGamePersistence.acquireOwnership(db.connect,'test')).rejects.toMatchObject({code:'OWNERSHIP_CONFLICT'});expect(db.owner).toBeDefined();await a.verifyOwnership();await a.releaseOwnership();});
 it('refuses stale generation and invalid renewal',async()=>{const {db,a}=await setup();db.generation++;await expect(a.renewOwnership()).rejects.toMatchObject({code:'OWNERSHIP_LOST'});expect(a.diagnostics()).toEqual({state:'LOST'});});
 it('connection failure permanently loses ownership and never reconnects',async()=>{const {db,a}=await setup();db.owner!.lose();await expect(a.read()).rejects.toMatchObject({code:'OWNERSHIP_LOST'});expect(db.owner).toBeUndefined();});
 it('duplicates before version rejection and never runs the second reducer',async()=>{
  const {db,a}=await setup();await a.executeAuthoritativeMutation({commandId:'same',expectedVersion:0,apply:mutate});
  expect(await a.executeAuthoritativeMutation({commandId:'same',expectedVersion:0,apply:()=>{throw Error('must not run');}})).toEqual({status:'DUPLICATE',version:1});
  expect(db.journal.filter(x=>x==='MUTATE')).toHaveLength(1);expect(db.state!.processedCommands).toEqual(['same']);await a.releaseOwnership();
 });
 it('rejects incorrect CAS without effects or audit',async()=>{const {db,a}=await setup();const before=structuredClone(db.state);await expect(a.executeAuthoritativeMutation({commandId:'wrong',expectedVersion:2,apply:mutate})).rejects.toMatchObject({code:'VERSION_CONFLICT'});expect(db.state).toEqual(before);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();});
 it('rolls back reducer rejection and strips secret error',async()=>{
  const {db,a}=await setup();await expect(a.executeAuthoritativeMutation({commandId:'refused',expectedVersion:0,apply:()=>{throw Error('secret army and role');}})).rejects.toMatchObject({message:'MUTATION_REJECTED'});
  expect(db.state!.version).toBe(0);expect(db.state!.processedCommands).toEqual([]);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('rolls back snapshot and ledger when a mutation transaction fails',async()=>{const {db,a}=await setup();db.owner!.failAfterMutation=true;await expect(a.executeAuthoritativeMutation({commandId:'failed',expectedVersion:0,apply:mutate})).rejects.toMatchObject({code:'MUTATION_REJECTED'});expect(db.state!.version).toBe(0);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();});
 it('serializes double submits into one effect and a duplicate',async()=>{const {db,a}=await setup();const results=await Promise.all([1,2].map(()=>a.executeAuthoritativeMutation({commandId:'double',expectedVersion:0,apply:mutate})));expect(results.map(r=>r.status)).toEqual(['ACCEPTED','DUPLICATE']);expect(db.state!.version).toBe(1);await a.releaseOwnership();});
 it('ambiguous commit keeps ID, closes old session, replay on new authority has no second effect',async()=>{
  const {db,a}=await setup();db.owner!.failCommit=true;
  await expect(a.executeAuthoritativeMutation({commandId:'lost-ack',expectedVersion:0,apply:mutate})).rejects.toMatchObject({code:'COMMIT_OUTCOME_UNKNOWN'});
  const b=await OwnedGamePersistence.acquireOwnership(db.connect,'test');
  expect(await b.executeAuthoritativeMutation({commandId:'lost-ack',expectedVersion:0,apply:mutate})).toEqual({status:'DUPLICATE',version:1});expect(db.generation).toBe(2);expect(db.journal.filter(x=>x==='MUTATE')).toHaveLength(1);await b.releaseOwnership();
 });
 it('refuses reused connection objects even after release',async()=>{const db=new Model(),client=await db.connect();const a=await OwnedGamePersistence.acquireOwnership(async()=>client,'test');await a.releaseOwnership();await expect(OwnedGamePersistence.acquireOwnership(async()=>client,'test')).rejects.toMatchObject({code:'INVALID_CONTEXT'});});
 it('refuses mutation after release and publishes only safe diagnostics',async()=>{const {a}=await setup();await a.releaseOwnership();await expect(a.executeAuthoritativeMutation({commandId:'closed',expectedVersion:0,apply:mutate})).rejects.toMatchObject({code:'OWNERSHIP_LOST'});expect(JSON.stringify(a.diagnostics())).toBe('{"state":"CLOSED"}');expect(ownership143bConfiguration.enabled).toBe(false);});
 it('rejects a malformed context before connecting',async()=>{let calls=0;await expect(OwnedGamePersistence.acquireOwnership(async()=>{calls++;return new Fake(new Model());},'')).rejects.toMatchObject({code:'INVALID_CONTEXT'});expect(calls).toBe(0);});
 it('sanitizes factory failures instead of returning credentials from a driver',async()=>{await expect(OwnedGamePersistence.acquireOwnership(async()=>{throw Error('password=secret');},'test')).rejects.toMatchObject({code:'STORAGE_ERROR',message:'STORAGE_ERROR'});});
 it('serializes repeated release calls into one release transaction',async()=>{const {db,a}=await setup();await Promise.all([a.releaseOwnership(),a.releaseOwnership()]);expect(db.journal.filter(x=>x==='RELEASE')).toHaveLength(1);expect(a.diagnostics()).toEqual({state:'CLOSED'});});
});

describe('143B-R8 system bridge — explicit SQL model, no PG security proof',()=>{
 const clock={...defaultDeadlineRuntime,now:()=>1000000,random:()=>0.42,windowId:()=> 'fixture-window'};
 function preparation(){
  let g=withDeadlineTracking(createGame('test'));for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});
  const before=g;g=beginRound({...startGame(g,()=>0.42),phase:'ROUND_START',round:0});
  return reconcileDeadlines(before,g,{...clock,now:()=>0});
 }
 it('commits system effects without a forged player commandId',async()=>{
  const {db,a}=await setup(),next={...db.state!,version:1};
  expect(await a.commitSystemCandidate('RESOLUTION','stable',next,0)).toEqual({status:'ACCEPTED',version:1});
  expect(await a.commitSystemCandidate('RESOLUTION','stable',next,0)).toEqual({status:'DUPLICATE',version:1});
  expect(db.state!.processedCommands).toEqual([]);expect(db.journal).toEqual(['ACQUIRE','CREATE','RESOLUTION']);await a.releaseOwnership();
 });
 it('rejects attempts to change the accepted player ledger via a system mutation',async()=>{
  const {db,a}=await setup();await expect(a.commitSystemCandidate('PRESENCE','bad',{...db.state!,version:1,processedCommands:['forged']},0)).rejects.toMatchObject({code:'MUTATION_REJECTED'});
  expect(db.state!.version).toBe(0);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('rolls back system state, journal and idempotence key together',async()=>{
  const {db,a}=await setup();db.owner!.failAfterMutation=true;
  await expect(a.commitSystemCandidate('PRESENCE','rollback',{...db.state!,version:1},0)).rejects.toMatchObject({code:'MUTATION_REJECTED'});
  expect(db.systemKeys.size).toBe(0);expect(db.state!.version).toBe(0);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('uses the existing phase/pending guards and consumes one timeout only',async()=>{
  const g=preparation(),{db,a}=await setup(g),actions=ownedSystemActions(a,clock),w=g.deadlines!.window!;
  const result=await Promise.all([actions.expireDeadline(w.id,w.decisions[0]!.id),actions.expireDeadline(w.id,w.decisions[0]!.id)]);
  expect(result.filter(r=>r.status==='APPLIED')).toHaveLength(1);
  expect(db.state!.players.p1!.private.preparation.ready).toBe(true);expect(db.journal.filter(x=>x==='TIMEOUT')).toHaveLength(1);
  expect(db.state!.deadlines).toEqual(g.deadlines);expect(db.state!.processedCommands).toEqual([]);await a.releaseOwnership();
 });
 it('does not apply an early timeout or replace a persisted deadline',async()=>{
  const g=preparation(),{db,a}=await setup(g),w=g.deadlines!.window!;
  expect(await ownedSystemActions(a,{...clock,now:()=>w.expiresAt-1}).expireDeadline(w.id,w.decisions[0]!.id)).toMatchObject({status:'NOT_DUE'});
  expect(db.state).toEqual(g);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('revalidates the legacy timeout phase/round inside the existing service read',async()=>{
  const g=preparation();delete g.deadlines;const {db,a}=await setup(g);
  expect(await ownedSystemActions(a,clock).applyLegacyTimeout('p1','stale',{phase:'MARKET',round:99})).toEqual(g);
  expect(db.state).toEqual(g);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('uses the existing presence mutation and does not change unrelated private state',async()=>{
  const g=preparation(),{db,a}=await setup(g);await ownedSystemActions(a,clock).setConnected('p1',!g.players.p1!.isConnected,'presence');
  expect(db.state!.players.p1!.isConnected).toBe(!g.players.p1!.isConnected);expect(db.state!.players.p2).toEqual(g.players.p2);
  expect(db.state!.deadlines).toEqual(g.deadlines);expect(db.journal.at(-1)).toBe('PRESENCE');await a.releaseOwnership();
 });
 it('restores without adding an event, deadline or new player command',async()=>{
  const {db,a}=await setup();const before=structuredClone(db.state);expect(await ownedSystemActions(a,clock).recover()).toEqual(before);expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('runs automatic round-end effects once and preserves a historical absence of deadlines',async()=>{
  let g=createGame('test');for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g={...g,phase:'ROUND_END',round:1};
  const {db,a}=await setup(g),actions=ownedSystemActions(a,clock);await actions.resolve('round-end');const once=structuredClone(db.state);
  await actions.resolve('round-end');expect(db.state).toEqual(once);expect(db.state!.phase).toBe('PREPARATION');expect(db.state!.deadlines).toBeUndefined();expect(db.journal.filter(x=>x==='RESOLUTION')).toHaveLength(1);await a.releaseOwnership();
 });
 it('refuses unknown operation kinds before any system mutation is sent',async()=>{
  const {db,a}=await setup();await expect(a.commitSystemCandidate('FORCE' as never,'bad',{...db.state!,version:1},0)).rejects.toMatchObject({code:'INVALID_CONTEXT'});expect(db.journal).toEqual(['ACQUIRE','CREATE']);await a.releaseOwnership();
 });
 it('routes explicit administrative resume through the fenced system commit',async()=>{
  let g=createGame('test');for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g={...g,phase:'ROUND_END',round:1};
  const {db,a}=await setup(g);const {resumeConfirmation}=await import('./round-end-admin');
  expect(await ownedSystemActions(a,clock).resume({gameId:g.id,expectedVersion:g.version,confirmation:resumeConfirmation(g.id,g.version)},'admin')).toMatchObject({ok:true});
  expect(db.journal.at(-1)).toBe('ADMIN_RESUME');expect(db.state!.processedCommands).toEqual([]);await a.releaseOwnership();
 });
 it('opens an administrative transition deadline in the same CAS only for an already tracked game',async()=>{
  let g=withDeadlineTracking(createGame('test'));for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});g={...g,phase:'ROUND_END',round:1};
  const {db,a}=await setup(g);const {resumeConfirmation}=await import('./round-end-admin');
  expect(await ownedSystemActions(a,clock).resume({gameId:g.id,expectedVersion:g.version,confirmation:resumeConfirmation(g.id,g.version)},'tracked-admin')).toMatchObject({ok:true});
  expect(db.state!.deadlines!.window).toMatchObject({phase:'PREPARATION',round:2,startedAt:1000000,expiresAt:1030000});
  expect(db.journal.filter(x=>x==='ADMIN_RESUME')).toHaveLength(1);expect(db.state!.processedCommands).toEqual([]);await a.releaseOwnership();
 });
 it('uses real gateway ACK/revocation/projection guards locally without a network server',async()=>{
  const g=preparation();g.players.p2!.resources.coins=987654321;
  const {db,a}=await setup(g),hub=new ConnectionHub(),gw=new RealtimeGateway(ownedGameService(a,hub,clock),hub);
  const own:unknown[]=[],third:unknown[]=[],replacement:unknown[]=[];
  const p1={gameId:'test',playerId:'p1'},p3={gameId:'test',playerId:'p3'};
  const socket=(frames:unknown[])=>({send:(s:string)=>{frames.push(JSON.parse(s));}});
  const old=await gw.connect(p1,socket(own));await gw.connect(p3,socket(third));
  const e={gameId:'test',playerId:'p1',commandId:'gateway-once',expectedGameVersion:db.state!.version,command:{type:'PASS_PREPARATION',payload:{}}};
  const accepted=await gw.receive(p1,JSON.stringify(e),old!);expect(accepted.ok).toBe(true);gw.sendResult(p1,old!,accepted);
  const count=third.length;await gw.connect(p1,socket(replacement));const oldCount=own.length;
  const denied=await gw.receive(p1,JSON.stringify(e),old!);expect(denied).toMatchObject({ok:false,code:'UNAUTHORIZED'});gw.sendResult(p1,old!,denied);
  await gw.disconnect(p1,old!);expect(third).toHaveLength(count);expect(own).toHaveLength(oldCount+1);
  expect(JSON.stringify([...own,...third,...replacement])).not.toContain('987654321');expect(db.state!.processedCommands).toEqual(['gateway-once']);await a.releaseOwnership();
 });
});

