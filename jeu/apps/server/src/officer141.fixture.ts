import * as core from "../../../packages/game-core/src/index";
/** Isolated legal role/draft distribution, no MAIN/TEST identifiers or storage. */
export function officerFixture(){
 let g=core.createGame("isolated-browser-officer141");
 for(let i=1;i<=9;i++)g=core.addPlayer(g,{id:`player-${i}`,displayName:`Fiction ${i}`});
 g=core.dealMissionDrafts(core.startGame(g,()=>0.25),()=>0.25);
 for(const p of Object.values(g.players)){
  const personal=p.private.missionDraft.offeredMissionIds.filter(id=>core.projectGameView(g,p.id).own!.missionDraft.offered.find(m=>m.id===id)!.scope==="PERSONAL");
  g=core.selectMissionDraft(g,p.id,[personal[0]!,personal[1]??p.private.missionDraft.offeredMissionIds.find(id=>id!==personal[0])!]);
 }
 return core.beginRound(g);
}
export function officerId(g:core.GameState){return Object.values(g.players).find(p=>p.private.identity?.roleId==="INTEL_OFFICER")!.id;}
