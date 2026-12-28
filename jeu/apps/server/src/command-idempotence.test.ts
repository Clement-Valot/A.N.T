import {describe,it,expect} from "vitest";
import {addPlayer,createGame,enterMarket,installCardCatalog,type GameState} from "../../../packages/game-core/src/index";
import type {ClientCommand,CommandEnvelope} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "./index";
import {PostgresGameRepository,type SqlExecutor} from "./persistence";

function fixture():GameState {
  let g=installCardCatalog(createGame("isolated-step126","ANT_MVP_1"),[
    {id:"c",name:"Technical component",tier:"COMPONENT",families:["AIR"],cost:1,pm:1},
    {id:"w",name:"Technical weapon",tier:"WEAPON",families:["AIR"],cost:1,pm:2,recipe:{branches:[{requirements:[{kind:"ACTIVE_CARD",tier:"COMPONENT"}]}]}}
  ],{COMPONENT:["c#2","c#3"],WEAPON:["w#1"],HEAVY_WEAPON:[],FORBIDDEN_ARSENAL:[]});
  for(const id of ["a","b"])g=addPlayer(g,{id,displayName:id});
  for(const p of Object.values(g.players)){p.private.identity={armyId:"AIR",roleId:"SOLDIER"};p.resources.coins=4;p.resources.energy=4;}
  g.cards.instances["c#1"]={id:"c#1",definitionId:"c"};
  g.players.a!.stacks=[{id:"ingredient",ownerId:"a",activeCardInstanceId:"c#1",cardInstanceIds:["c#1"],totalPM:1}];
  g.players.a!.private.score.cardsPM=1;g.players.a!.private.score.totalPM=1;
  return enterMarket({...g,round:1});
}
const buy:ClientCommand={type:"PURCHASE_MARKET",payload:{tier:"WEAPON",slotIndex:0,prerequisiteStackIds:["ingredient"]}};
const envelope=(g:GameState,command:ClientCommand=buy):CommandEnvelope=>({gameId:g.id,playerId:"a",commandId:"same-original-id",expectedGameVersion:g.version,command});
async function service(g:GameState){const repo=new InMemoryGameRepository();await repo.put(g);return {repo,svc:new AuthoritativeGameService(repo,new ConnectionHub())};}

describe("Step 126 — generic authoritative command ID idempotence",()=>{
  it("returns an accepted ACK and a duplicate with no second consumption/debit",async()=>{
    const g=fixture(),{repo,svc}=await service(g),e=envelope(g);
    expect((await svc.execute(e)).ok).toBe(true);const saved=(await repo.get(g.id))!;
    expect(saved.players.a!.resources.coins).toBe(3);expect(saved.players.a!.stacks).toHaveLength(1);
    expect(saved.players.a!.stacks[0]!.cardInstanceIds).toEqual(["c#1","w#1"]);
    expect(saved.players.a!.private.score.cardsPM).toBe(3);
    expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toBe(saved);
  });
  it("recovers a lost accepted ACK after reconnect and an intervening state change",async()=>{
    const g=fixture(),{repo,svc}=await service(g),e=envelope(g);await svc.execute(e); // ACK deliberately discarded
    await svc.reconnect(g.id,{playerId:"a",send:()=>{}});await svc.setConnected(g.id,"b",false);
    const before=(await repo.get(g.id))!;
    const result=await svc.execute(e);expect(result).toMatchObject({ok:true,duplicate:true,gameVersion:before.version});
    expect(await repo.get(g.id)).toBe(before);
  });
  it("rechecks a lost refused ACK without retaining a false successful receipt",async()=>{
    const g=fixture();g.players.a!.resources.coins=0;const {repo,svc}=await service(g),e=envelope(g);
    const first=await svc.execute(e);expect(first).toMatchObject({ok:false,message:"INSUFFICIENT_COINS"});
    expect(await svc.execute(e)).toMatchObject({ok:false,message:"INSUFFICIENT_COINS"});
    expect((await repo.get(g.id))!.processedCommands).not.toContain(e.commandId);
    await svc.setConnected(g.id,"b",false);
    expect(await svc.execute(e)).toMatchObject({ok:false,code:"VERSION_CONFLICT"});
    expect((await repo.get(g.id))!.players.a!.resources.coins).toBe(0);
  });
  it("answers duplicate after a same-ID CAS race, never applying a second effect",async()=>{
    const g=fixture(),{repo,svc}=await service(g),e=envelope(g);
    const results=await Promise.all([svc.execute(e),svc.execute(e)]);
    expect(results.every(r=>r.ok)).toBe(true);expect(results.filter(r=>r.ok&&r.duplicate)).toHaveLength(1);
    const saved=(await repo.get(g.id))!;expect(saved.processedCommands).toEqual([e.commandId]);expect(saved.players.a!.resources.coins).toBe(3);
  });
  it("keeps the first payload for an accepted ID; a different payload is not executed or authenticated by that ID",async()=>{
    const g=fixture(),{repo,svc}=await service(g),e=envelope(g);await svc.execute(e);const before=(await repo.get(g.id))!;
    expect(await svc.execute({...e,command:{type:"PASS_MARKET",payload:{}}})).toMatchObject({ok:true,duplicate:true});
    expect(await repo.get(g.id)).toBe(before);expect(before.market.activePlayerIndex).toBe(1);
    // Existing ledger is IDs only. It does not claim to verify payload equality.
  });
  it("arbitrates buy/pass with different IDs at the same version",async()=>{
    const g=fixture(),{repo,svc}=await service(g),e=envelope(g);
    const results=await Promise.all([svc.execute(e),svc.execute({...e,commandId:"other-action",command:{type:"PASS_MARKET",payload:{}}})]);
    expect(results.filter(r=>r.ok)).toHaveLength(1);expect((await repo.get(g.id))!.market.activePlayerIndex).toBe(1);
  });
  it.each([
    ["preparation",{type:"PASS_PREPARATION",payload:{}}],
    ["military",{type:"PROGRAM_MILITARY",payload:{actionType:"INTEL_ARMY",targetPlayerId:"b"}}],
    ["accusation",{type:"PASS_ACCUSATION",payload:{}}],
    ["truth",{type:"SUBMIT_TRUTH",payload:{guesses:[{targetPlayerId:"b",armyId:"NAVAL",roleId:"SOLDIER"}]}}],
    ["power",{type:"DOUBLE_AGENT_COVER",payload:{intelType:"ARMY",value:"NAVAL"}}],
    ["market-pass",{type:"PASS_MARKET",payload:{}}]
  ] as const)("protects %s effects through the same service ledger",async(name,command)=>{
    let g=fixture();
    const phase=name==="preparation"||name==="power"?"PREPARATION":name==="military"?"MILITARY_PROGRAMMING":name==="accusation"?"ACCUSATION_WINDOW":name==="truth"?"TRUTH_PHASE":"MARKET";
    g={...g,phase};if(name==="power")g.players.a!.private.identity!.roleId="DOUBLE_AGENT";
    const {repo,svc}=await service(g),e=envelope(g,JSON.parse(JSON.stringify(command)) as ClientCommand);
    expect((await svc.execute(e)).ok).toBe(true);const saved=(await repo.get(g.id))!;
    expect(await svc.execute(e)).toMatchObject({ok:true,duplicate:true});expect(await repo.get(g.id)).toBe(saved);
    if(name==="military")expect(saved.players.a!.resources.committedEnergy).toBe(3);
    if(name==="power")expect(saved.players.a!.private.intelRole.doubleAgentCoverCharges).toBe(1);
    if(name==="market-pass")expect(saved.market.activePlayerIndex).toBe(1);
  });
  it("retains accepted IDs after JSON persistence and a new SQL adapter/service (historical snapshot)",async()=>{
    // Real adapter, simulated independent SQL storage; never connects to pg.
    const rows=new Map<string,string>();
    const connection=():SqlExecutor=>({async query<T>(sql:string,p:readonly unknown[]){
      const id=p[0] as string,current=rows.has(id)?JSON.parse(rows.get(id)!) as GameState:undefined;
      if(sql.startsWith("select "))return {rows:(current?[{state_json:current,version:current.version}]:[]) as T[],rowCount:current?1:0};
      if(sql.startsWith("update ")&&current?.version!==p[3])return {rows:[] as T[],rowCount:0};
      rows.set(id,JSON.stringify(p[2]));return {rows:[] as T[],rowCount:1};
    }});
    const g=fixture(),repo=new PostgresGameRepository(connection());await repo.put(g);const e=envelope(g);
    expect((await new AuthoritativeGameService(repo,new ConnectionHub()).execute(e)).ok).toBe(true);
    const stored=rows.get(g.id),restoredRepo=new PostgresGameRepository(connection());
    expect(await new AuthoritativeGameService(restoredRepo,new ConnectionHub()).execute(e)).toMatchObject({ok:true,duplicate:true});
    expect(rows.get(g.id)).toBe(stored);
  });
});
