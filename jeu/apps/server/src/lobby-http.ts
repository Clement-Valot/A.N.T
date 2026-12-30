import {z} from "zod";
import type {LobbyErrorCode} from "../../../packages/protocol/src/lobby";
import type {buildServer} from "./http";
import {LobbyError,type LobbyService} from "./lobby";

const STATUS:Record<LobbyErrorCode,number>={INVALID_REQUEST:400,INVALID_NAME:400,NAME_TAKEN:409,LOBBY_NOT_FOUND:404,LOBBY_FULL:409,ALREADY_STARTED:409,NOT_A_MEMBER:401,HOST_ONLY:403,PLAYER_NOT_FOUND:404,NOT_ENOUGH_PLAYERS:409,NOT_READY:409,TOO_MANY_LOBBIES:503,TOO_MANY_REQUESTS:429,CONFLICT:409,UNAVAILABLE:503};
const name=z.string().max(100),code=z.string().min(1).max(20),playerId=z.string().min(1).max(20);
const PER_MINUTE=60;
type Request={ip:string;headers:Record<string,string|string[]|undefined>;params:unknown;body:unknown};

export function registerLobby(app:Awaited<ReturnType<typeof buildServer>>,lobbies:LobbyService,now:()=>number){
 // Guessing codes or filling the server is slowed down per address.
 let minute=0;const attempts=new Map<string,number>();
 const limit=(ip:string)=>{
  const current=Math.floor(now()/60_000);if(current!==minute){minute=current;attempts.clear();}
  const count=(attempts.get(ip)??0)+1;attempts.set(ip,count);
  if(count>PER_MINUTE)throw new LobbyError("TOO_MANY_REQUESTS");
 };
 const parse=<T>(schema:z.ZodType<T>,value:unknown)=>{const r=schema.safeParse(value);if(!r.success)throw new LobbyError("INVALID_REQUEST");return r.data;};
 const member=(request:Request)=>{
  const match=/^Bearer (\S{24,128})$/.exec(String(request.headers.authorization??""));
  if(!match)throw new LobbyError("NOT_A_MEMBER");
  return [parse(z.object({code}),request.params).code,match[1]!] as const;
 };
 const route=(path:string,run:(request:Request)=>Promise<unknown>)=>app.post(path,{bodyLimit:2048},async(request,reply)=>{
  try{return await run(request as Request)??{ok:true};}
  catch(error){
   // Storage errors stay vague on purpose.
   const code=error instanceof LobbyError?error.code:"UNAVAILABLE";
   return reply.code(STATUS[code]).send({error:code});
  }
 });
 route("/lobby",r=>{limit(r.ip);return lobbies.create(parse(z.object({name}),r.body).name);});
 route("/lobby/:code/join",r=>{limit(r.ip);return lobbies.join(parse(z.object({code}),r.params).code,parse(z.object({name}),r.body).name);});
 route("/lobby/:code/state",r=>lobbies.state(...member(r)));
 route("/lobby/:code/ready",r=>lobbies.setReady(...member(r),parse(z.object({ready:z.boolean()}),r.body).ready));
 route("/lobby/:code/remove",r=>lobbies.remove(...member(r),parse(z.object({playerId}),r.body).playerId));
 route("/lobby/:code/fill",r=>lobbies.fill(...member(r)));
 route("/lobby/:code/size",r=>lobbies.resize(...member(r),parse(z.object({size:z.union([z.literal(6),z.literal(9)])}),r.body).size));
 route("/lobby/:code/leave",r=>lobbies.leave(...member(r)));
 route("/lobby/:code/start",r=>lobbies.start(...member(r)));
}
