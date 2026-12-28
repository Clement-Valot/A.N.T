import {describe,it,expect,vi} from "vitest";
import {MISSIONS_V1,type MissionDefinition} from "../../game-data/src/index";
import {admissibleMissionOffer,admissibleMissionPairs,missionPairError} from "./mission-offers";
import {createGame,addPlayer,startGame,dealMissionDrafts,selectMissionDraft,projectGameView,type GameState} from "./index";
import {restoreOrCreateLocalTestGame} from "../../../apps/server/src/local-test-game";
import {AuthoritativeGameService,ConnectionHub,InMemoryGameRepository} from "../../../apps/server/src/index";

const personal=MISSIONS_V1.filter(m=>m.scope==="PERSONAL"),collective=MISSIONS_V1.filter(m=>m.scope==="COLLECTIVE");
const ids=(missions:readonly MissionDefinition[])=>missions.map(m=>m.id);
function seeded(seed:number){let n=seed>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/0x100000000;};}
function started(){let g=createGame("isolated-missions139a");for(let i=1;i<=9;i++)g=addPlayer(g,{id:`player-${i}`,displayName:`Fiction ${i}`});return startGame(g,()=>0);}
const hasPersonal=(offer:readonly string[])=>offer.some(id=>personal.some(m=>m.id===id));
const clone=<T,>(value:T):T=>JSON.parse(JSON.stringify(value));

describe("139.A — admissible mission pairs and bounded offers",()=>{
  it("preserves an ordinary valid draw and its entropy consumption exactly",()=>{
    const random=vi.fn(()=>0),catalogue=[...personal,...collective],before=clone(catalogue);
    expect(admissibleMissionOffer(catalogue,3,random)).toEqual(ids(personal.slice(0,3)));
    expect(random).not.toHaveBeenCalled();expect(catalogue).toEqual(before);
  });
  it("rejects all pairs of the three collectives and replaces the impossible offer without choosing missions",()=>{
    const order=[...collective,...personal],random=vi.fn(()=>0),before=clone(order);
    expect(admissibleMissionPairs(ids(collective),MISSIONS_V1)).toEqual([]);
    const offer=admissibleMissionOffer(order,3,random);
    expect(offer).toHaveLength(3);expect(new Set(offer).size).toBe(3);expect(hasPersonal(offer)).toBe(true);
    expect(random).toHaveBeenCalledTimes(3);expect(order).toEqual(before);
  });
  it("uses the same selection predicate for an offer with exactly one admissible pair",()=>{
    // A two-entry technical/legacy offer, not a new 3/4-entry production offer.
    const offered=ids([personal[0]!,collective[0]!]);
    expect(admissibleMissionPairs(offered,MISSIONS_V1)).toEqual([offered]);
    expect(missionPairError(offered,offered,MISSIONS_V1)).toBeNull();
  });
  it("enumerates every admissible pair without favouring personal-only combinations",()=>{
    const [p,a,b]=[personal[0]!.id,collective[0]!.id,collective[1]!.id];
    expect(admissibleMissionPairs([p,a,b],MISSIONS_V1)).toEqual([[p,a],[p,b]]);
    expect(admissibleMissionPairs(ids(personal.slice(0,3)),MISSIONS_V1)).toHaveLength(3);
  });
  it("gives every admissible fallback offer the same selection interval",()=>{
    const catalogue=[...collective,...personal.slice(0,3)],expected:string[]=[],seen=new Set<string>();
    // Independent reference: for these six unique definitions a three-card
    // offer is legal iff it includes at least one personal mission.
    for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)for(let k=j+1;k<6;k++){
      const offer=ids([catalogue[i]!,catalogue[j]!,catalogue[k]!]);if(hasPersonal(offer))expected.push([...offer].sort().join("|"));
    }
    expect(expected).toHaveLength(19);
    for(let i=0;i<19;i++){let draw=0;const offer=admissibleMissionOffer(catalogue,3,()=>draw++===0?(i+0.5)/19:0);seen.add([...offer].sort().join("|"));}
    expect([...seen].sort()).toEqual(expected.sort());
  });
  it("does not privilege the order of a chosen fallback offer",()=>{
    const catalogue=[...collective,...personal.slice(0,1)],orders=new Set<string>();
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      const draws=[0,(j+0.5)/3,(k+0.5)/2];let i=0;
      orders.add(admissibleMissionOffer(catalogue,3,()=>draws[i++]!).join("|"));
    }
    expect(orders.size).toBe(6);
  });
  it("terminates even with a constant source that would repeat an impossible draw forever",()=>{
    const random=vi.fn(()=>0),offer=admissibleMissionOffer([...collective,...personal],3,random);
    expect(hasPersonal(offer)).toBe(true);expect(random.mock.calls.length).toBe(3);
  });
  it("fails explicitly without RNG retries when the available catalogue cannot form a valid offer",()=>{
    const random=vi.fn(()=>0);
    expect(()=>admissibleMissionOffer(collective,3,random)).toThrow("NO_ADMISSIBLE_MISSION_OFFER");
    expect(()=>admissibleMissionOffer(personal.slice(0,2),3,random)).toThrow("NO_ADMISSIBLE_MISSION_OFFER");
    expect(random).not.toHaveBeenCalled();
  });
  it.each([NaN,-0.1,1,Infinity])("refuses an invalid fallback entropy value %s without mutating input",value=>{
    const order=[...collective,...personal],before=clone(order);
    expect(()=>admissibleMissionOffer(order,3,()=>value)).toThrow("INVALID_MISSION_RANDOM_SOURCE");expect(order).toEqual(before);
  });
  it("shares selection errors for duplicates, outsiders, collective limits and unknown definitions",()=>{
    const offered=ids([personal[0]!,...collective]);
    expect(missionPairError(offered,[offered[0]!],MISSIONS_V1)).toBe("MUST_SELECT_TWO_MISSIONS");
    expect(missionPairError(offered,[offered[0]!,offered[0]!],MISSIONS_V1)).toBe("MUST_SELECT_TWO_MISSIONS");
    expect(missionPairError(offered,[personal[1]!.id,offered[0]!],MISSIONS_V1)).toBe("MISSION_NOT_OFFERED");
    expect(missionPairError(offered,ids(collective.slice(0,2)),MISSIONS_V1)).toBe("MAX_ONE_COLLECTIVE_MISSION");
    expect(missionPairError(["missing",offered[0]!],["missing",offered[0]!],MISSIONS_V1)).toBe("UNKNOWN_MISSION");
  });
});

describe("139.A — authoritative generation, privacy and historical compatibility",()=>{
  it("repairs a forced original three-collective draw in dealMissionDrafts, leaving selection unlocked",()=>{
    const g=started();g.players["player-1"]!.private.identity!.roleId="SOLDIER";
    const desired=[...collective,...personal],working=[...MISSIONS_V1],draws:number[]=[];
    for(let i=working.length-1;i>0;i--){const j=working.findIndex(m=>m.id===desired[i]!.id);draws.push((j+0.5)/(i+1));[working[i],working[j]]=[working[j]!,working[i]!];}
    expect(working).toEqual(desired);let cursor=0;const before=clone(g);
    const next=dealMissionDrafts(g,()=>draws[cursor++]??0),p=next.players["player-1"]!;
    expect(g).toEqual(before);expect(next.version).toBe(g.version+1);expect(next.phase).toBe("MISSION_DRAFT");
    expect(hasPersonal(p.private.missionDraft.offeredMissionIds)).toBe(true);
    expect(p.private.missionDraft).toMatchObject({selectedMissionIds:[],locked:false,replacementUsed:false});expect(p.private.missions).toEqual([]);
    const pair=admissibleMissionPairs(p.private.missionDraft.offeredMissionIds,MISSIONS_V1)[0]!;
    expect(selectMissionDraft(next,p.id,pair).players[p.id]!.private.missionDraft.locked).toBe(true);
  });
  it("reproduces full nine-player offers with identical controlled seeds",()=>{
    const a=dealMissionDrafts(started(),seeded(139)),b=dealMissionDrafts(started(),seeded(139));
    expect(a).toEqual(b);
    const c=dealMissionDrafts(started(),seeded(140));
    expect(Object.values(a.players).map(p=>p.private.missionDraft.offeredMissionIds)).not.toEqual(Object.values(c.players).map(p=>p.private.missionDraft.offeredMissionIds));
  });
  it("keeps the Intel Officer's four-card offer and all its legal choices",()=>{
    const g=started();g.players["player-1"]!.private.identity!.roleId="INTEL_OFFICER";
    const next=dealMissionDrafts(g,seeded(91)),offer=next.players["player-1"]!.private.missionDraft.offeredMissionIds;
    expect(offer).toHaveLength(4);expect(new Set(offer).size).toBe(4);
    expect(admissibleMissionPairs(offer,MISSIONS_V1).length).toBeGreaterThanOrEqual(3);
    expect(next.players["player-1"]!.private.missionDraft.locked).toBe(false);
  });
  it("checks 2048 deterministic nine-player generations, counts, legality and absence of automatic locks",()=>{
    const initial=started();let offers=0;
    for(let seed=0;seed<2048;seed++){
      const g=dealMissionDrafts(initial,seeded(seed));
      for(const p of Object.values(g.players)){
        const o=p.private.missionDraft.offeredMissionIds;offers++;
        expect(o.length).toBe(p.private.identity!.roleId==="INTEL_OFFICER"?4:3);
        expect(new Set(o).size).toBe(o.length);expect(hasPersonal(o)).toBe(true);
        expect(admissibleMissionPairs(o,MISSIONS_V1).length).toBeGreaterThan(0);
        expect(p.private.missionDraft.locked).toBe(false);expect(p.private.missions).toEqual([]);
      }
    }
    expect(offers).toBe(18432);expect(initial.phase).toBe("SECRET_BRIEFING");
  });
  it("exhausts all 1330 three-mission combinations including the impossible original prefix",()=>{
    let count=0;
    for(let i=0;i<21;i++)for(let j=i+1;j<21;j++)for(let k=j+1;k<21;k++){
      const prefix=[MISSIONS_V1[i]!,MISSIONS_V1[j]!,MISSIONS_V1[k]!],set=new Set(ids(prefix));
      const offer=admissibleMissionOffer([...prefix,...MISSIONS_V1.filter(m=>!set.has(m.id))],3,()=>0);
      expect(hasPersonal(offer)).toBe(true);expect(new Set(offer).size).toBe(3);count++;
    }
    expect(count).toBe(1330);
  });
  it("does not expose rejected draws, RNG metadata, or another player's offers",()=>{
    const g=dealMissionDrafts(started(),seeded(8));
    for(const p of Object.values(g.players)){
      const v=projectGameView(g,p.id),raw=JSON.stringify(v);
      expect(v.own!.missionDraft.offered.map(m=>m.id)).toEqual(p.private.missionDraft.offeredMissionIds);
      for(const other of v.players)expect(Object.keys(other).sort()).toEqual(["constructedCardCount","displayName","id","isConnected"]);
      for(const key of ["offeredMissionIds","rejectedOffers","seed","random","generationAttempts"])expect(raw).not.toContain('"'+key+'"');
    }
  });
  it("reads/restores an impossible historical offer unchanged, with no silent redraw or recovery",async()=>{
    const g=dealMissionDrafts(started(),seeded(1));g.players["player-1"]!.private.missionDraft.offeredMissionIds=ids(collective);
    const saved=clone(g),entropy=vi.fn(()=>{throw new Error("MUST_NOT_REGENERATE");});
    const loaded=restoreOrCreateLocalTestGame(g.id,saved,"official",entropy);
    expect(loaded).toEqual({game:saved,created:false});expect(loaded.game).toBe(saved);expect(entropy).not.toHaveBeenCalled();
    const repo=new InMemoryGameRepository();await repo.put(saved);const svc=new AuthoritativeGameService(repo,new ConnectionHub());
    expect((await svc.view(g.id,"player-1"))!.own!.missionDraft.offered.map(m=>m.id)).toEqual(ids(collective));
    for(const pair of [[0,1],[0,2],[1,2]]){
      const result=await svc.execute({gameId:g.id,playerId:"player-1",commandId:"historical-refused-"+pair.join(""),expectedGameVersion:g.version,command:{type:"SELECT_MISSIONS",payload:{missionIds:pair.map(i=>collective[i]!.id)}}});
      expect(result).toMatchObject({ok:false,message:"MAX_ONE_COLLECTIVE_MISSION"});
    }
    expect(await repo.get(g.id)).toEqual(g);expect(()=>dealMissionDrafts(saved,entropy)).toThrow("INVALID_PHASE");expect(entropy).not.toHaveBeenCalled();
  });
  it("keeps authoritative selection and final transition unchanged",()=>{
    let g:GameState=dealMissionDrafts(started(),seeded(2));
    for(const p of Object.values(g.players)){
      const offer=p.private.missionDraft.offeredMissionIds,pair=admissibleMissionPairs(offer,MISSIONS_V1)[0]!;
      expect(()=>selectMissionDraft(g,p.id,[pair[0]!,pair[0]!])).toThrow("MUST_SELECT_TWO_MISSIONS");
      g=selectMissionDraft(g,p.id,pair);
      if(g.phase==="MISSION_DRAFT")expect(()=>selectMissionDraft(g,p.id,pair)).toThrow("MISSION_DRAFT_ALREADY_LOCKED");
    }
    expect(g.phase).toBe("ROUND_START");expect(g.round).toBe(0);
  });
});
