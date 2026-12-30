import Fastify from "fastify";
import websocket from "@fastify/websocket";
import type {SessionAuthenticator} from "./transport";
import {RealtimeGateway,failWebSocket,type JsonSocketConnection} from "./transport";

export async function buildServer(gateway:RealtimeGateway,auth:SessionAuthenticator,options:{logger?:boolean}={}){
 const app=Fastify({logger:options.logger??true});
 // The plugin owns the socket error listener. Override its raw-error logger;
 // share exact-socket, once-only cleanup with asynchronous write callbacks.
 await app.register(websocket,{errorHandler:(_error,socket)=>{failWebSocket(socket);}});
 app.get("/health",async()=>({ok:true,service:"ant-server"}));
 app.get("/ws",{websocket:true},async(socket,request)=>{
   let closed=false;
   let bound:JsonSocketConnection|undefined;
   let principal:Awaited<ReturnType<SessionAuthenticator["authenticate"]>>;
   socket.on("close",()=>{
     closed=true;
     if(principal&&bound)void gateway.disconnect(principal,bound).catch(()=>{app.log.error("CONNECTION_CLEANUP_FAILED");});
   });
   const ready=(async()=>{
     principal=await auth.authenticate(request);
     if(closed)return undefined;
     if(!principal){socket.close(1008,"UNAUTHORIZED");return undefined;}
     const connection=await gateway.connect(principal,socket);
     if(!connection){socket.close(1008,"GAME_OR_PLAYER_NOT_FOUND");return undefined;}
     if(closed){await gateway.disconnect(principal,connection);return undefined;}
     bound=connection;return connection;
   })();
   void ready.catch(()=>{socket.close(1011,"CONNECTION_FAILED");});
   socket.on("message",async (data: unknown)=>{
     try{
       const connection=await ready;
       if(closed||!principal||!connection)return;
       if(await gateway.receiveTalk(principal,String(data),connection))return;
       const result=await gateway.receive(principal,String(data),connection);
       gateway.sendResult(principal,connection,result);
     }catch{socket.close(1011,"COMMAND_FAILED");}
   });
 });
 return app;
}


