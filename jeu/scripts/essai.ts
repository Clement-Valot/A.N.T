/** One double-click: game server, screen and browser, on this computer only. No PostgreSQL, no password. */
import {randomBytes} from "node:crypto";
import {spawn} from "node:child_process";
import {connect} from "node:net";
import {homedir} from "node:os";
import {join} from "node:path";
import {FileGameStore} from "./file-store";
import {isolatedPort} from "../apps/server/src/isolated-config";
import {startPersistentServer} from "../apps/server/src/persistent-server";

const env=process.env,port=isolatedPort(env.ANT_JEU_PORT,3103),screen=`http://127.0.0.1:${isolatedPort(env.ANT_JEU_CLIENT_PORT,5175)}`;
// Outside the game folder: that one may be synchronised online.
const file=env.ANT_ESSAI_FICHIER??join(env.LOCALAPPDATA??homedir(),"ANT-essai","parties.json");
const busy=()=>new Promise<boolean>(done=>{const socket=connect(port,"127.0.0.1");socket.once("connect",()=>{socket.destroy();done(true);});socket.once("error",()=>done(false));});
const openBrowser=()=>{if(process.platform==="win32"&&env.ANT_SANS_NAVIGATEUR!=="1")spawn("cmd",["/c","start","",screen],{stdio:"ignore",windowsHide:true}).on("error",()=>{});};
const messages:Record<string,string>={
 SAVE_FILE_UNREADABLE:`La sauvegarde est illisible. Renommez ce fichier puis relancez : ${file}`,
 EADDRINUSE:"Le port du jeu est déjà utilisé."
};

async function main(){
 if(await busy()){console.log(`Le jeu semble déjà ouvert : ${screen}`);openBrowser();return;}
 const store=new FileGameStore(file,()=>console.error("La sauvegarde n'a pas pu être écrite. La partie continue."));
 await store.prepare();
 const server=await startPersistentServer({store,lock:{acquire:async()=>true,release:async()=>{},onLost:()=>{}},
  entropy:{token:()=>randomBytes(24).toString("hex"),seed:()=>randomBytes(4).readUInt32LE(0)},
  report:e=>console.error(`Délais, partie ${e.gameId} : ${e.code}`)});
 let stopping:Promise<void>|undefined;
 const stop=()=>stopping??=server.close().finally(()=>store.close());
 process.once("SIGINT",()=>void stop());process.once("SIGTERM",()=>void stop());
 try{await server.listen(port);}catch(error){await stop();throw error;}
 await import("./persistent-client.mjs" as string);
 if(process.exitCode){await stop();return;}
 console.log(`\nLe jeu est prêt. S'il ne s'ouvre pas tout seul, tapez cette adresse dans Chrome ou Edge :\n\n   ${screen}\n\nGardez cette fenêtre ouverte pendant la partie. Fermez-la pour arrêter.`);
 openBrowser();
}
main().catch(error=>{const e=error as {code?:string;message?:string};console.error(messages[e.code??""]??messages[e.message??""]??`Le jeu n'a pas pu démarrer : ${e.code??e.message??"erreur inconnue"}`);process.exitCode=1;});
