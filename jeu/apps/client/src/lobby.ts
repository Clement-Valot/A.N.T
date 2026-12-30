import type {LobbyEntry,LobbyErrorCode,LobbyView} from "../../../packages/protocol/src/lobby";

/** A seat kept by this browser: enough to come back after a reload. */
export type Seat={code:string;token:string;playerId:string;name:string;started:boolean};
type Storage={getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem(key:string):void};
const KEY="ant-place";

const read=(storage:Storage):Seat|null=>{
  try{
    const s=JSON.parse(storage.getItem(KEY)??"null") as Seat|null;
    return s&&[s.code,s.token,s.playerId,s.name].every(v=>typeof v==="string"&&v)?{...s,started:s.started===true}:null;
  }catch{return null;}
};
/** The tab keeps its own seat; the browser remembers the last one, offered but never imposed. */
export class SeatMemory {
  constructor(private readonly tab:Storage,private readonly browser:Storage){}
  current(){return read(this.tab);}
  last(){return read(this.browser);}
  save(seat:Seat){for(const s of [this.tab,this.browser])try{s.setItem(KEY,JSON.stringify(seat));}catch{/* private browsing: the page still works */}}
  /** Leaves this tab's seat; `forget` also drops the "resume" offer. */
  clear(forget:boolean){
    const mine=read(this.tab);
    try{this.tab.removeItem(KEY);if(forget&&mine?.token===read(this.browser)?.token)this.browser.removeItem(KEY);}catch{/* nothing stored */}
  }
}

const MESSAGES:Record<LobbyErrorCode,string>={
  INVALID_REQUEST:"La demande est incomplète.",
  INVALID_NAME:"Choisissez un pseudo de 2 à 20 caractères : lettres, chiffres, espaces ou tirets.",
  NAME_TAKEN:"Ce pseudo est déjà pris dans cette partie.",
  LOBBY_NOT_FOUND:"Aucune partie en attente avec ce code. Vérifiez-le auprès de l’hôte.",
  LOBBY_FULL:"Cette partie est complète.",
  ALREADY_STARTED:"Cette partie a déjà commencé.",
  NOT_A_MEMBER:"Vous n’êtes plus dans cette partie.",
  HOST_ONLY:"Seul l’hôte peut faire cela.",
  PLAYER_NOT_FOUND:"Ce joueur est déjà parti.",
  NOT_ENOUGH_PLAYERS:"Il manque des joueurs pour lancer.",
  NOT_READY:"Tous les joueurs ne sont pas prêts.",
  TOO_MANY_LOBBIES:"Trop de parties sont ouvertes. Réessayez plus tard.",
  TOO_MANY_REQUESTS:"Trop de tentatives. Attendez une minute.",
  CONFLICT:"La partie vient de changer. Réessayez.",
  UNAVAILABLE:"Le serveur ne répond pas. Réessayez dans un instant.",
};
export class LobbyRequestError extends Error {
  constructor(readonly code:LobbyErrorCode){super(MESSAGES[code]);}
  /** The seat no longer exists: stop asking. */
  get lost(){return this.code==="NOT_A_MEMBER"||this.code==="LOBBY_NOT_FOUND";}
}
export type Fetch=(path:string,init:{method:"POST";headers:Record<string,string>;body:string})=>Promise<{ok:boolean;json():Promise<unknown>}>;

export function lobbyApi(fetch:Fetch){
  const post=async<T>(path:string,body:object,token?:string):Promise<T>=>{
    let ok=false,data:unknown;
    try{
      const r=await fetch(path,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
      ok=r.ok;data=await r.json();
    }catch{throw new LobbyRequestError("UNAVAILABLE");}
    if(!ok){const code=(data as {error?:LobbyErrorCode}|null)?.error;throw new LobbyRequestError(code&&code in MESSAGES?code:"UNAVAILABLE");}
    return data as T;
  };
  const at=(code:string,action:string)=>`/lobby/${encodeURIComponent(code)}/${action}`;
  return {
    create:(name:string)=>post<LobbyEntry>("/lobby",{name}),
    join:(code:string,name:string)=>post<LobbyEntry>(at(code,"join"),{name}),
    state:(s:Seat)=>post<LobbyView>(at(s.code,"state"),{},s.token),
    ready:(s:Seat,ready:boolean)=>post<LobbyView>(at(s.code,"ready"),{ready},s.token),
    remove:(s:Seat,playerId:string)=>post<LobbyView>(at(s.code,"remove"),{playerId},s.token),
    fill:(s:Seat)=>post<LobbyView>(at(s.code,"fill"),{},s.token),
    size:(s:Seat,size:6|9)=>post<LobbyView>(at(s.code,"size"),{size},s.token),
    leave:(s:Seat)=>post<{ok:true}>(at(s.code,"leave"),{},s.token),
    start:(s:Seat)=>post<LobbyView>(at(s.code,"start"),{},s.token),
  };
}
export type LobbyApi=ReturnType<typeof lobbyApi>;

export const inviteLink=(origin:string,code:string)=>`${origin}/#partie=${code}`;
export const invitedCode=(hash:string)=>/^#partie=([A-Za-z0-9]{4,12})$/.exec(hash)?.[1]?.toUpperCase()??"";

/** What the host still waits for, or null when the game can start. */
export function startBlocker(lobby:LobbyView):string|null{
  const missing=lobby.size-lobby.members.length;
  if(missing>0)return missing===1?"Il manque 1 joueur.":`Il manque ${missing} joueurs.`;
  const waiting=lobby.members.filter(m=>!m.ready).map(m=>m.name);
  return waiting.length?`En attente de : ${waiting.join(", ")}.`:null;
}
