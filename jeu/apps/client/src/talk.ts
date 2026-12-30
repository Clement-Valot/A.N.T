import type {ArmyId,GameView,PlayerId} from "../../../packages/protocol/src/index";
import type {Saying,TalkMessage,TalkRequest,TalkView} from "../../../packages/protocol/src/talk";

export const IN_ARMY:Record<ArmyId,string>={AIR:"l’armée de l’Air",NAVAL:"l’armée navale",LAND:"l’armée de Terre"};
/** The sentence as it is read. `everyone`: said to all, so the wording is plural. */
export function sentence(say:Saying,everyone:boolean,name:(id:PlayerId)=>string):string{
  switch(say.kind){
    case "MY_ARMY":return `Je suis dans ${IN_ARMY[say.armyId]}.`;
    case "ALLIANCE":return everyone?"Je propose une alliance. Qui en veut ?":"Je te propose une alliance.";
    case "TRUCE":return everyone?"Ne m’attaquez pas, je ne vous attaquerai pas.":"Ne m’attaque pas, je ne t’attaquerai pas.";
    case "ATTACK":return `Attaquons ${name(say.about)}.`;
    case "THINK_ARMY":return `Je pense que ${name(say.about)} est dans ${IN_ARMY[say.armyId]}.`;
    case "DOUBT":return everyone?"Je ne vous crois pas.":"Je ne te crois pas.";
    case "YES":return "D’accord.";
    case "NO":return "Non.";
  }
}
export const isTalkMessage=(message:unknown):message is TalkMessage=>{const type=(message as {type?:unknown}|null)?.type;return type==="TALK"||type==="TALK_REFUSED";};
/** A full list replaces what was known; otherwise each message is added once, in order. */
export function addTalk(known:readonly TalkView[]|null,message:Extract<TalkMessage,{type:"TALK"}>):TalkView[]{
  if(message.full||!known)return [...message.messages];
  const last=known.at(-1)?.id??0;
  return [...known,...message.messages.filter(m=>m.id>last)];
}
export const talkFrame=(to:PlayerId|null,say:Saying)=>JSON.stringify({type:"TALK",to,say} satisfies TalkRequest);
export const playerName=(view:GameView,me:PlayerId)=>(id:PlayerId)=>id===me?"vous":view.players.find(p=>p.id===id)?.displayName??"un joueur";
/** What came from others since the reader last opened the list. */
export const unread=(talk:readonly TalkView[]|null,me:PlayerId,seen:number)=>talk?.filter(m=>m.from!==me&&m.id>seen)??[];

const KEY="ant-messages-lus";
export function readSeen(store:Pick<Storage,"getItem">|undefined,game:string):number{
  try{const saved=JSON.parse(store?.getItem(KEY)??"null") as {game?:unknown;id?:unknown}|null;return saved?.game===game&&typeof saved.id==="number"?saved.id:0;}catch{return 0;}
}
export function saveSeen(store:Pick<Storage,"setItem">|undefined,game:string,id:number){try{store?.setItem(KEY,JSON.stringify({game,id}));}catch{/* The badge comes back after a reload. */}}
