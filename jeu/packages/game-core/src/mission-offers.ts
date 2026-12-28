import type {MissionDefinition} from "../../game-data/src/index";

// Internal helpers shared by generation and the authoritative selection path.
export const isDistinctMissionPair=(ids:readonly string[])=>ids.length===2&&new Set(ids).size===2;
export function missionPairError(offered:readonly string[],selected:readonly string[],catalogue:readonly MissionDefinition[]):string|null {
  if(!isDistinctMissionPair(selected))return "MUST_SELECT_TWO_MISSIONS";
  if(selected.some(id=>!offered.includes(id)))return "MISSION_NOT_OFFERED";
  const definitions=selected.map(id=>catalogue.find(m=>m.id===id));
  if(definitions.some(m=>!m))return "UNKNOWN_MISSION";
  return definitions.filter(m=>m!.scope==="COLLECTIVE").length>1?"MAX_ONE_COLLECTIVE_MISSION":null;
}
export function admissibleMissionPairs(offered:readonly string[],catalogue:readonly MissionDefinition[]):string[][] {
  const pairs:string[][]=[];
  for(let i=0;i<offered.length;i++)for(let j=i+1;j<offered.length;j++){
    const pair=[offered[i]!,offered[j]!];
    if(missionPairError(offered,pair,catalogue)===null)pairs.push(pair);
  }
  return pairs;
}

/** The caller supplies the existing Fisher-Yates permutation. A valid prefix is
 * returned unchanged (including RNG consumption). Only an impossible prefix
 * triggers a bounded enumeration of the catalogue's valid offers. With uniform
 * input entropy this is the original distribution conditioned on admissibility,
 * not a preference for personal/easy missions. No rejected offer is persisted.
 */
export function admissibleMissionOffer(shuffled:readonly MissionDefinition[],count:number,random:()=>number):string[] {
  if((count!==3&&count!==4)||shuffled.length<count||new Set(shuffled.map(m=>m.id)).size!==shuffled.length)
    throw new Error("NO_ADMISSIBLE_MISSION_OFFER");
  const ids=shuffled.map(m=>m.id),first=ids.slice(0,count);
  if(admissibleMissionPairs(first,shuffled).length)return first;
  const offers:string[][]=[];
  const visit=(from:number,prefix:string[])=>{
    if(prefix.length===count){if(admissibleMissionPairs(prefix,shuffled).length)offers.push([...prefix]);return;}
    const remaining=count-prefix.length;
    for(let i=from;i<=ids.length-remaining;i++){prefix.push(ids[i]!);visit(i+1,prefix);prefix.pop();}
  };
  visit(0,[]);
  if(!offers.length)throw new Error("NO_ADMISSIBLE_MISSION_OFFER");
  const index=(bound:number)=>{
    const value=random();
    if(!Number.isFinite(value)||value<0||value>=1)throw new Error("INVALID_MISSION_RANDOM_SOURCE");
    return Math.floor(value*bound);
  };
  const chosen=[...offers[index(offers.length)]!];
  // Unordered offers have equal numbers of orders; preserve order neutrality too.
  for(let i=chosen.length-1;i>0;i--){const j=index(i+1);[chosen[i],chosen[j]]=[chosen[j]!,chosen[i]!];}
  return chosen;
}
