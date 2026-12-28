/** A.N.T. local-only integration harness. NOT for deployment on a public network. */
import {randomBytes} from "node:crypto";
import pg from "pg";
import {loadOrCreateLocalGame} from "../apps/server/src/local-game-creation";
import {AuthoritativeGameService,ConnectionHub} from "../apps/server/src/index";
import {PostgresGameRepository} from "../apps/server/src/persistence";
import {RealtimeGateway,type SessionAuthenticator,type SessionPrincipal} from "../apps/server/src/transport";
import {buildServer} from "../apps/server/src/http";

const {Pool}=pg;
const gameId=process.env.ANT_GAME_ID ?? "ant-local-m3";
const port=Number(process.env.ANT_PORT ?? 3000);
const pool=new Pool({host:"127.0.0.1",port:5432,database:"ant_db",user:"postgres",password:process.env.PGPASSWORD});
const database={
 async query<T=unknown>(sql:string,params:readonly unknown[]){
   const r=await pool.query(sql,[...params]);
   return {rows:r.rows as T[],rowCount:r.rowCount??0};
 }
};
const repository=new PostgresGameRepository(database);
const hub=new ConnectionHub();
const service=new AuthoritativeGameService(repository,hub);
const sessions=new Map<string,SessionPrincipal>();
const auth:SessionAuthenticator={
 async authenticate(request:unknown){
   const r=request as {url?:string};
   const token=new URL(r.url??"/", "http://localhost").searchParams.get("token");
   return token?sessions.get(token):undefined;
 }
};
async function main(){
 if(!process.env.PGPASSWORD)throw new Error("PGPASSWORD absent : dÃ©finis-le localement dans PowerShell.");
 await pool.query("select 1");
 const {game,created}=await loadOrCreateLocalGame(gameId,id=>repository.get(id),database,process.env.ANT_MARKET_CATALOGUE,()=>randomBytes(4).readUInt32LE(0));
 if(created){
   console.log("Nouvelle partie de test crÃ©Ã©e dans PostgreSQL.");
 }else{
   console.log(`Partie existante rÃ©cupÃ©rÃ©e : phase=${game.phase}, version=${game.version}`);
 }
 for(const id of Object.keys(game.players)){
   const token=randomBytes(24).toString("hex");
   sessions.set(token,{gameId,playerId:id});
   console.log(`${id}: ws://127.0.0.1:${port}/ws?token=${token}`);
 }
 const app=await buildServer(new RealtimeGateway(service,hub),auth);
 try{
   await app.listen({host:"127.0.0.1",port});
   console.log(`SantÃ© du serveur : http://127.0.0.1:${port}/health`);
   console.log("LOCAL UNIQUEMENT. Ne publie pas ces URL de session.");
 }catch(e){await pool.end();throw e;}
 const shutdown=async()=>{await app.close();await pool.end();};
 process.once("SIGINT",()=>{void shutdown();});
 process.once("SIGTERM",()=>{void shutdown();});
}
main().catch(e=>{console.error("DEMARRAGE IMPOSSIBLE:",e);void pool.end().finally(()=>{process.exitCode=1;});});

