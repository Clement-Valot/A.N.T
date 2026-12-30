import {describe,it,expect,vi} from "vitest";
import type {GameState} from "../../../packages/game-core/src/index";
import {alignmentForceBonus,marketPurchaseCost} from "../../../packages/game-core/src/index";
import {CANONICAL_MARKET_CATALOGUE,MISSIONS_V1} from "../../../packages/game-data/src/index";
import {shuffleOfficialMarketDecks,inspectOfficialMarketStock} from "../../../packages/game-core/src/official-market-stock";
import type {ClientCommand} from "../../../packages/protocol/src/index";
import {AuthoritativeGameService,ConnectionHub} from "./index";
import {PostgresGameRepository,type SqlExecutor} from "./persistence";
import {loadOrCreateLocalGame} from "./local-game-creation";

const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
/** No pg, sockets, env, launcher or external storage. Only these SQL statements
 * can execute, against snapshots owned by this test instance. */
function isolatedSql(){
  const snapshots=new Map<string,GameState>();let inserts=0;
  const connect=():SqlExecutor=>({async query<T>(sql:string,params:readonly unknown[]){
    const id=params[0] as string;
    if(!id.startsWith("isolated-step119-"))throw new Error("OUTSIDE_ISOLATED_STORAGE");
    const current=snapshots.get(id);
    if(sql.startsWith("select state_json, version from ant_game_snapshot"))return {rows:(current?[{state_json:clone(current),version:current.version}]:[]) as T[],rowCount:current?1:0};
    if(sql.startsWith("insert into ant_game_snapshot")&&/on conflict\(game_id\) do nothing\s*$/.test(sql)){
      if(current)return {rows:[] as T[],rowCount:0};
      snapshots.set(id,clone(params[2] as GameState));inserts++;return {rows:[] as T[],rowCount:1};
    }
    if(sql.startsWith("update ant_game_snapshot set version=$2")&&sql.includes("where game_id=$1 and version=$4")){
      if(!current||current.version!==params[3])return {rows:[] as T[],rowCount:0};
      snapshots.set(id,clone(params[2] as GameState));return {rows:[] as T[],rowCount:1};
    }
    throw new Error("UNSUPPORTED_ISOLATED_SQL");
  }});
  return {connect,snapshots,inserts:()=>inserts};
}
const byId=new Map(CANONICAL_MARKET_CATALOGUE.map(d=>[d.id,d]));
const def=(iid:string)=>byId.get(iid.split("#")[0]!)!;
// Select reproducible orders that offer a basic ingredient and a simple weapon
// for each army. We never reorder cards or override a rule after creation.
const seeds:number[]=[];
for(let seed=0;seeds.length<3&&seed<10000;seed++){
  const d=shuffleOfficialMarketDecks(seed);
  if((["AIR","NAVAL","LAND"] as const).every(f=>
    d.COMPONENT.slice(0,7).some(id=>def(id).families.includes(f))&&
    d.WEAPON.slice(0,6).some(id=>def(id).families.includes(f)&&def(id).recipe?.branches.some(b=>b.requirements.length===1&&b.requirements[0]!.kind==="ACTIVE_CARD"&&b.requirements[0]!.tier==="COMPONENT"&&b.requirements[0]!.family===f))
  ))seeds.push(seed);
}

describe("Step 119 — isolated official Market through real SQL adapter/service/orchestrator",()=>{
  it.each([0,1,2])("plays from mission draft to round 5 using controlled stock scenario %s",async scenario=>{
    expect(seeds).toHaveLength(3);
    const canonical=JSON.stringify(CANONICAL_MARKET_CATALOGUE),store=isolatedSql(),db=store.connect();
    let repo=new PostgresGameRepository(db),hub=new ConnectionHub(),service=new AuthoritativeGameService(repo,hub);
    const id=`isolated-step119-play-${scenario}`;
    // Control the existing identity/mission RNG only during fictitious creation.
    // Market stock has its own explicit seed, independent of Math.random.
    const creation=await (async()=>{
      const random=vi.spyOn(Math,"random").mockReturnValue(0.42);
      try{return await loadOrCreateLocalGame(id,x=>repo.get(x),db,"official",()=>seeds[scenario]!);}
      finally{random.mockRestore();}
    })();
    expect(creation.created).toBe(true);expect(Object.keys(creation.game.players)).toHaveLength(9);
    expect(Object.keys(creation.game.cards.instances)).toHaveLength(117);expect(store.inserts()).toBe(1);
    const read=async()=>(await repo.get(id))!;let sequence=0;
    const partitions=async()=>{
      const g=await read();inspectOfficialMarketStock(g);
      const locations=[...g.market.rows.flatMap(r=>[...r.deck,...r.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])]),...Object.values(g.players).flatMap(p=>p.stacks.flatMap(s=>s.cardInstanceIds))];
      expect(locations).toHaveLength(117);expect(new Set(locations).size).toBe(117);
      for(const player of Object.values(g.players)){
        const v=(await service.view(id,player.id))!,json=JSON.stringify(v);
        expect(v.own!.armyId).toBe(player.private.identity!.armyId);
        expect(v.ownStacks?.map(s=>s.activeCard.instanceId)).toEqual(player.stacks.map(s=>s.activeCardInstanceId));
        expect(v.players.every(p=>!("private" in p)&&!("identity" in p))).toBe(true);
        for(const key of ["deck","seed","definitions","resolutionSource","pendingDeliveries"])expect(json).not.toContain(`"${key}"`);
        for(const row of g.market.rows)for(const card of row.deck)expect(json).not.toContain(`"${card}"`);
        expect(v).not.toHaveProperty("ranking");expect(v).not.toHaveProperty("debrief");
      }
    };
    const execute=async(playerId:string,command:ClientCommand)=>{
      const before=await read(),envelope={gameId:id,playerId,commandId:`isolated-119-${++sequence}`,expectedGameVersion:before.version,command};
      const result=await service.execute(envelope);
      expect(result.ok,JSON.stringify(result.ok?{}:result)).toBe(true);
      const saved=await read();expect(saved.version).toBeGreaterThan(before.version);
      expect(await service.execute(envelope)).toMatchObject({ok:true,duplicate:true});
      expect(await read()).toEqual(saved);return saved;
    };
    let game=await read();
    for(const p of Object.values(game.players)){
      const offers=p.private.missionDraft.offeredMissionIds;
      const personal=offers.filter(m=>MISSIONS_V1.find(d=>d.id===m)!.scope!=="COLLECTIVE");
      const missionIds=personal.length>=2?personal.slice(0,2):[personal[0]!,offers.find(m=>m!==personal[0])!];
      game=await execute(p.id,{type:"SELECT_MISSIONS",payload:{missionIds}});
    }
    expect(game).toMatchObject({phase:"PREPARATION",round:1});
    const buyer=game.priorityOrder[0]!,army=game.players[buyer]!.private.identity!.armyId;
    let componentId="",weaponId="",stackId="",componentPM=0;
    const bought=new Set<string>();let previousRows:GameState["market"]["rows"]|undefined;
    for(let round=1;round<=5;round++){
      game=await read();expect(game).toMatchObject({phase:"PREPARATION",round});
      expect(game.market.rows.map(r=>r.slots.length)).toEqual([7,6,round>=3?3:0,round>=5?1:0]);
      if(previousRows){
        for(let i=0;i<4;i++){
          const old=previousRows[i]!,now=game.market.rows[i]!;
          if(old.slots.length)expect(now).toEqual(old);
          else expect(now.deck).toEqual(old.deck.slice(now.slots.length));
        }
      }
      for(const p of Object.values(game.players))game=await execute(p.id,{type:"PASS_PREPARATION",payload:{}});
      expect(game.phase).toBe("MARKET");
      if(round===1||round===2){
        // The Market order turns: the first buyer is last in round 2.
        while(game.priorityOrder[game.market.activePlayerIndex]!==buyer)game=await execute(game.priorityOrder[game.market.activePlayerIndex]!,{type:"PASS_MARKET",payload:{}});
        const tier=round===1?"COMPONENT":"WEAPON",row=game.market.rows.find(r=>r.tier===tier)!;
        const slotIndex=row.slots.findIndex(s=>{
          const d=def(s.cardInstanceId!);
          return round===1?d.families.includes(army):d.families.includes(army)&&d.recipe?.branches.some(b=>b.requirements.length===1&&b.requirements[0]!.kind==="ACTIVE_CARD"&&b.requirements[0]!.family===army);
        });
        expect(slotIndex).toBeGreaterThanOrEqual(0);
        const iid=row.slots[slotIndex]!.cardInstanceId!,d=def(iid),coins=game.players[buyer]!.resources.coins;
        const price=marketPurchaseCost(game,buyer,iid),reserve=[...row.deck],untouched=row.slots.filter((_,i)=>i!==slotIndex);
        expect((await service.view(id,buyer))!.market!.rows.find(r=>r.tier===tier)!.slots[slotIndex]!.cost).toBe(price);
        game=await execute(buyer,{type:"PURCHASE_MARKET",payload:{tier,slotIndex,prerequisiteStackIds:round===1?[]:[stackId]}});
        bought.add(iid);const p=game.players[buyer]!;expect(p.resources.coins).toBe(coins-price);
        expect(price).toBe(Math.max(0,d.cost-(round===1&&p.private.identity!.roleId==="MECHANIC"&&d.cost>0?1:0)));
        const updated=game.market.rows.find(r=>r.tier===tier)!;
        expect(updated.slots[slotIndex]!.cardInstanceId).toBe(reserve[0]);expect(updated.deck).toEqual(reserve.slice(1));
        expect(updated.slots.filter((_,i)=>i!==slotIndex)).toEqual(untouched);
        if(round===1){componentId=iid;componentPM=d.pm;stackId=p.stacks[0]!.id;expect(p.private.score.cardsPM).toBe(d.pm);}
        else{
          weaponId=iid;expect(p.stacks).toHaveLength(1);expect(p.stacks[0]!.cardInstanceIds).toEqual([componentId,weaponId]);
          expect(p.stacks[0]!.totalPM).toBe(componentPM+d.pm);expect(p.private.score.cardsPM).toBe(componentPM+d.pm);
          expect(alignmentForceBonus(game,p)).toBe(2);
        }
      }
      while(game.phase==="MARKET")game=await execute(game.priorityOrder[game.market.activePlayerIndex]!,{type:"PASS_MARKET",payload:{}});
      previousRows=clone(game.market.rows);
      // Drop all runtime adapters and restore exclusively from SQL snapshots.
      repo=new PostgresGameRepository(store.connect());hub=new ConnectionHub();service=new AuthoritativeGameService(repo,hub);
      const before=await read();
      const restored=await loadOrCreateLocalGame(id,x=>repo.get(x),store.connect(),"historical",()=>{throw new Error("NO_RESEED");});
      expect(restored).toEqual({game:before,created:false});expect(store.inserts()).toBe(1);
      for(const row of before.market.rows)for(const iid of [...row.deck,...row.slots.flatMap(s=>s.cardInstanceId?[s.cardInstanceId]:[])])expect(bought.has(iid)).toBe(false);
      await partitions();
      if(round===5)break;
      for(const p of Object.values(game.players))game=await execute(p.id,{type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}});
      expect(game.phase).toBe("ACCUSATION_WINDOW");
      for(const p of Object.values(game.players))game=await execute(p.id,{type:"PASS_ACCUSATION",payload:{}});
      if(game.phase==="ACCUSATION_WINDOW"){
        const strategist=Object.values(game.players).find(p=>p.private.identity!.roleId==="STRATEGIST")!;
        game=await execute(strategist.id,{type:"STRATEGIST_PASS",payload:{}});
      }
      expect(game).toMatchObject({phase:"PREPARATION",round:round+1});
    }
    expect(componentId).not.toBe("");expect(weaponId).not.toBe("");
    expect(JSON.stringify(CANONICAL_MARKET_CATALOGUE)).toBe(canonical);expect(store.snapshots.size).toBe(1);
  });

  it("arbitrates two concurrent creators in the independent SQL store without an overwrite",async()=>{
    const store=isolatedSql(),a=store.connect(),b=store.connect();
    const repo=new PostgresGameRepository(a);let count=0,release!:()=>void;
    const gate=new Promise<void>(resolve=>{release=resolve;});
    const read=async(id:string)=>{const snapshot=await repo.get(id);if(++count===2)release();await gate;return snapshot;};
    const results=await Promise.allSettled([
      loadOrCreateLocalGame("isolated-step119-race",read,a,"official",()=>119),
      loadOrCreateLocalGame("isolated-step119-race",read,b,"historical")
    ]);
    expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(1);
    const failure=results.find(r=>r.status==="rejected") as PromiseRejectedResult;
    expect(failure.reason.message).toBe("GAME_CREATION_CONFLICT");
    const winner=results.find(r=>r.status==="fulfilled") as PromiseFulfilledResult<{game:GameState;created:boolean}>;
    expect(await repo.get("isolated-step119-race")).toEqual(winner.value.game);expect(store.inserts()).toBe(1);
  });
});
