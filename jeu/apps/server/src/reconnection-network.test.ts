import {describe,it,expect,vi} from "vitest";
import type {CommandEnvelope,CommandResult,GameView,ServerMessage} from "../../../packages/protocol/src/index";
import {createIsolatedServer} from "./isolated-server";
import {AuthoritativeGameService} from "./index";

vi.mock("pg",()=>{throw new Error("POSTGRES_IMPORT_FORBIDDEN");});
async function until(check:()=>boolean){
  const deadline=Date.now()+5000;
  while(!check()){
    if(Date.now()>deadline)throw new Error("RECONNECTION_NETWORK_TIMEOUT");
    await new Promise(resolve=>setTimeout(resolve,5));
  }
}
class Client {
  readonly socket:WebSocket;
  readonly frames:ServerMessage[]=[];
  constructor(address:string,token:string){
    this.socket=new WebSocket(`${address.replace("http:","ws:")}/ws?token=${encodeURIComponent(token)}`);
    this.socket.addEventListener("error",()=>{});
    this.socket.addEventListener("message",event=>this.frames.push(JSON.parse(String(event.data)) as ServerMessage));
  }
  async ready(){await until(()=>this.frames.some(f=>f.type==="RESYNC_REQUIRED"));}
  view():GameView{
    const views=this.frames.flatMap(f=>f.type==="COMMAND_RESULT"?f.result.view?[f.result.view]:[]:[f.view]);
    return views.reduce((latest,v)=>v.gameVersion>=latest.gameVersion?v:latest);
  }
  async send(envelope:CommandEnvelope):Promise<CommandResult>{
    const count=this.frames.length;this.socket.send(JSON.stringify(envelope));
    const find=()=>this.frames.slice(count).find(f=>f.type==="COMMAND_RESULT"&&f.result.commandId===envelope.commandId);
    await until(()=>!!find());return (find() as Extract<ServerMessage,{type:"COMMAND_RESULT"}>).result;
  }
  async close(){
    if(this.socket.readyState===WebSocket.CLOSED)return;
    const done=new Promise<void>(resolve=>this.socket.addEventListener("close",()=>resolve(),{once:true}));
    this.socket.close();await done;
  }
}

describe("Step 129 — real overlapping WebSockets in the isolated memory harness",()=>{
  it("redacts the late network ACK of an engaged command and recovers it on the replacement",async()=>{
    const crypto=await vi.importActual<{randomUUID():string;randomBytes(size:number):{toString(encoding:string):string}}>("node:crypto");
    const h=await createIsolatedServer({ANT_ISOLATED:"1"},{token:()=>crypto.randomBytes(24).toString("hex"),seed:()=>129});
    const clients:Client[]=[];let release!:()=>void,entered!:()=>void;
    const gate=new Promise<void>(resolve=>{release=resolve;}),engaged=new Promise<void>(resolve=>{entered=resolve;});
    const execute=AuthoritativeGameService.prototype.execute;
    let spy:{mockRestore():void}|undefined;
    try{
      const created=await h.createGame(`isolated-browser-inflight129-${crypto.randomUUID()}`),address=await h.listen(0);
      const a=new Client(address,created.credentials[0]!.token);clients.push(a);await a.ready();
      const offers=a.view().own!.missionDraft.offered,personal=offers.filter(m=>m.scope!=="COLLECTIVE");
      const missions=personal.length>=2?personal.slice(0,2):[personal[0]!,offers.find(m=>m.id!==personal[0]!.id)!];
      const envelope:CommandEnvelope={gameId:created.gameId,playerId:created.credentials[0]!.playerId,commandId:"engaged-network-original",expectedGameVersion:a.view().gameVersion,command:{type:"SELECT_MISSIONS",payload:{missionIds:missions.map(m=>m.id)}}};
      spy=vi.spyOn(AuthoritativeGameService.prototype,"execute").mockImplementationOnce(async function(this:AuthoritativeGameService,envelope:CommandEnvelope){entered();await gate;return execute.call(this,envelope);});
      const oldResponse=a.send(envelope);await engaged;
      const b=new Client(address,created.credentials[0]!.token);clients.push(b);await b.ready();
      const aCount=a.frames.length;release();
      expect(await oldResponse).toEqual({ok:false,commandId:envelope.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"});
      await until(()=>b.view().own!.missionDraft.locked);
      expect(a.frames.slice(aCount)).toHaveLength(1);
      const saved=await h.view(created.gameId,envelope.playerId);
      expect(await b.send(envelope)).toMatchObject({ok:true,duplicate:true});
      expect(await h.view(created.gameId,envelope.playerId)).toEqual(saved);
      expect(b.view().own!.missionDraft.locked).toBe(true);
    }finally{release();spy?.mockRestore();await Promise.all(clients.map(c=>c.close()));await h.close();}
  },15000);
  it.each(["historical","official"] as const)("revokes A, permits B/C and ignores stale closes (%s sessions)",async catalogue=>{
    const crypto=await vi.importActual<{randomUUID():string;randomBytes(size:number):{toString(encoding:string):string}}>("node:crypto");
    const h=await createIsolatedServer({ANT_ISOLATED:"1",ANT_ISOLATED_CATALOGUE:catalogue},{token:()=>crypto.randomBytes(24).toString("hex"),seed:()=>129});
    const clients:Client[]=[];let address="";
    try{
      const created=await h.createGame(`isolated-browser-reconnect129-${crypto.randomUUID()}`);
      address=await h.listen(0);
      const connect=async(index=0)=>{const c=new Client(address,created.credentials[index]!.token);clients.push(c);await c.ready();return c;};
      const a=await connect(),observer=await connect(1),b=await connect();
      expect(a.socket.readyState).toBe(WebSocket.OPEN);expect(b.socket.readyState).toBe(WebSocket.OPEN);
      const view=b.view(),personal=view.own!.missionDraft.offered.filter(m=>m.scope!=="COLLECTIVE");
      const selected=personal.length>=2?personal.slice(0,2):[personal[0]!,view.own!.missionDraft.offered.find(m=>m.id!==personal[0]!.id)!];
      const envelope:CommandEnvelope={gameId:created.gameId,playerId:created.credentials[0]!.playerId,commandId:"same-original-id",expectedGameVersion:view.gameVersion,command:{type:"SELECT_MISSIONS",payload:{missionIds:selected.map(m=>m.id)}}};
      const before=await h.view(created.gameId,envelope.playerId);
      const denied=await a.send(envelope);
      expect(denied).toEqual({ok:false,commandId:envelope.commandId,code:"UNAUTHORIZED",message:"CONNECTION_REPLACED"});
      expect(await h.view(created.gameId,envelope.playerId)).toEqual(before);
      const aCount=a.frames.length;
      const accepted=await b.send(envelope);expect(accepted.ok).toBe(true);
      await until(()=>observer.frames.some(f=>f.type==="GAME_VIEW"&&f.gameVersion===accepted.gameVersion));
      expect(observer.view().own!.missionDraft.locked).toBe(false);
      expect(observer.view().players.every(p=>!("private" in p)&&!("resources" in p)&&!("identity" in p))).toBe(true);
      // Barrier on A's own socket: any preceding leaked broadcast would have
      // arrived before this refusal. No arbitrary sleep for a negative assertion.
      await a.send({...envelope,commandId:"old-A-probe"});
      expect(a.frames.slice(aCount)).toHaveLength(1);
      expect(a.frames.slice(aCount)[0]).toMatchObject({type:"COMMAND_RESULT",result:{ok:false,message:"CONNECTION_REPLACED"}});
      const c=await connect();expect(c.view().own!.missionDraft.locked).toBe(true);
      await b.close();await a.close(); // reverse-order late closes after C is active
      const saved=await h.view(created.gameId,envelope.playerId);
      const duplicate=await c.send(envelope);expect(duplicate).toMatchObject({ok:true,duplicate:true});
      expect(await h.view(created.gameId,envelope.playerId)).toEqual(saved);
      expect(duplicate.view!.players.find(p=>p.id===envelope.playerId)!.isConnected).toBe(true);
      // New C command and its fresh projection still work after those closes.
      const current=(await h.view(created.gameId,envelope.playerId))!;
      const refusal=await c.send({...envelope,commandId:"current-C-domain-probe",expectedGameVersion:current.gameVersion});
      expect(refusal).toMatchObject({ok:false,code:"DOMAIN_REJECTED"});
      expect(refusal.view?.own!.missionDraft.locked).toBe(true);
      expect(c.view().players.find(p=>p.id===envelope.playerId)!.isConnected).toBe(true);
      await c.close();
      await until(()=>observer.view().players.find(p=>p.id===envelope.playerId)?.isConnected===false);
      const d=await connect();await until(()=>d.view().players.find(p=>p.id===envelope.playerId)?.isConnected===true);
      expect(d.view().own!.missionDraft.locked).toBe(true);
      expect(await d.send(envelope)).toMatchObject({ok:true,duplicate:true});
    }finally{await Promise.all(clients.map(c=>c.close()));await h.close();}
    await expect(fetch(`${address}/health`)).rejects.toThrow();
  },15000);
});
