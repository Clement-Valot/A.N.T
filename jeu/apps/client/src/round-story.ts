import type {GameView,OwnRoundResultView} from "../../../packages/protocol/src/index";
import {armyLabel,intelTypeLabel,intelValueLabel,roleLabel} from "./labels";

export type Tone="win"|"loss"|"draw";
/** One action and what came of it, always side by side. */
export type StoryLine={key:string;mine:boolean;icon:string;what:string;outcome:string;tone:Tone};
const FIGHT={WIN:"Victoire",LOSS:"Défaite",DRAW:"Égalité"} as const,TONE={WIN:"win",LOSS:"loss",DRAW:"draw"} as const;
const many=(n:number,word:string)=>`${n} ${word}${n>1?"s":""}`;
/** Everything this player did or suffered in a round. Nothing is deduced: a line without a result says so. */
export function roundStory(view:GameView,result:OwnRoundResultView):StoryLine[]{
  const name=(id:string)=>view.players.find(p=>p.id===id)?.displayName??"Un joueur",lines:StoryLine[]=[],{action,accusation:a}=result;
  const attacks=result.combats?.filter(c=>c.side==="ATTACKER")??[],suffered=result.combats?.filter(c=>c.side==="DEFENDER")??[],notes=view.own?.intelNotebook?.filter(e=>e.round===result.round)??[];
  const add=(key:string,icon:string,what:string,outcome:string,tone:Tone,mine=true)=>lines.push({key,mine,icon,what,outcome,tone});
  attacks.forEach((c,i)=>add(`attack${i}`,"ATTACK",`Vous avez attaqué ${name(c.opponentId)}`,FIGHT[c.result],TONE[c.result]));
  if(result.cancelledAttackTargetId)add("cancelled","ATTACK",`Vous avez attaqué ${name(result.cancelledAttackTargetId)}`,"Annulé par le Stratège","draw");
  if(action?.type==="DEFENSE")add("defense","DEFENSE","Vous vous êtes défendu : +2 Force",suffered.length?many(suffered.length,"attaque")+` reçue${suffered.length>1?"s":""}`:"Personne ne vous a attaqué","draw");
  if(action?.type==="JAMMER")add("jammer","JAMMER","Vous avez brouillé les espions","Aucun espionnage contre vous n’a abouti","win");
  if(action?.type==="EXERCISE"){const gain=[action.energy&&`+${many(action.energy,"énergie")}`,action.coins&&`+${many(action.coins,"pièce")}`].filter(Boolean).join(", ");add("exercise","EXERCISE","Vous avez fait un exercice",gain||"Aucun gain : vous étiez au maximum",gain?"win":"draw");}
  const told=(e:typeof notes[number])=>`${e.type==="FORCE"?"Puissance":intelTypeLabel(e.type)} ${intelValueLabel(e.displayedValue)}${e.type==="FORCE"?"":", à vérifier"}`;
  // Every attempt has its line, even when nothing came back. Older servers only send what was received.
  for(const x of result.intel??notes.map(e=>({attemptId:e.attemptId,targetPlayerId:e.targetPlayerId,type:e.type,received:true}))){
    const note=notes.find(e=>e.attemptId===x.attemptId);
    add(`intel${x.attemptId}`,"INTEL",`Vous avez espionné ${name(x.targetPlayerId)}`,note?told(note):x.received?"Renseignement reçu":"Bloqué : rien appris",note||x.received?"win":"loss");
  }
  suffered.forEach((c,i)=>add(`suffered${i}`,"ATTACK",`${name(c.opponentId)} vous a attaqué`,FIGHT[c.result],TONE[c.result],false));
  if(a)add("accusation","INTEL",`Vous avez accusé ${name(a.targetPlayerId)} : ${[a.armyId&&`armée ${armyLabel(a.armyId)}`,a.roleId&&`rôle ${roleLabel(a.roleId)}`].filter(Boolean).join(" et ")}`,a.success?"Juste":"Fausse",a.success?"win":"loss");
  return lines;
}
