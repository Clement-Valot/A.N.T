// Dedicated opt-in harness. Never imports dev-server.ts or pg.
import {randomBytes,randomUUID} from "node:crypto";
import {mkdtemp,writeFile,unlink,rmdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve,join,sep} from "node:path";
import {createIsolatedServer} from "../apps/server/src/isolated-server.ts";

let harness,ownedDirectory,ownedFile,stopping=false;
async function stop(){
  if(stopping)return;stopping=true;
  try{await harness?.close();}finally{
    // Exact paths created by this process only; no recursive deletion.
    if(ownedDirectory&&resolve(ownedDirectory).startsWith(resolve(tmpdir())+sep+"ant-isolated-")){
      if(ownedFile===join(ownedDirectory,"sessions.json"))await unlink(ownedFile).catch(()=>{});
      await rmdir(ownedDirectory).catch(()=>{});
    }
  }
}
async function main(){
  harness=await createIsolatedServer(process.env,{token:()=>randomBytes(24).toString("hex"),seed:()=>randomBytes(4).readUInt32LE(0)},{launcher:"dedicated"});
  await harness.listen(); // EADDRINUSE fails; no automatic next-port fallback
  if(harness.config.createGame){
    const session=await harness.createGame(`isolated-browser-${randomUUID()}`);
    ownedDirectory=await mkdtemp(join(tmpdir(),"ant-isolated-"));
    ownedFile=join(ownedDirectory,"sessions.json");
    await writeFile(ownedFile,JSON.stringify(session),{flag:"wx",mode:0o600});
    console.log(`Sessions éphémères dans le fichier local : ${ownedFile}`);
  }
  console.log(`Serveur isolé : http://127.0.0.1:${harness.config.serverPort}/health ; stockage mémoire ; Ctrl+C pour arrêter.`);
  if(!harness.config.createGame)console.log("Aucune partie créée (création explicite désactivée).");
  process.once("SIGINT",()=>void stop());process.once("SIGTERM",()=>void stop());
  // Parent-owned test process: graceful shutdown also works on Windows, where
  // child.kill(SIGTERM) would skip the signal handlers and temporary-file cleanup.
  if(process.send){
    process.on("message",message=>{if(message?.type==="ANT_ISOLATED_STOP")void stop().finally(()=>{if(process.connected)process.disconnect();});});
    process.send({type:"ANT_ISOLATED_READY",sessionsFile:ownedFile??null});
  }
}
main().catch(async error=>{await stop();console.error(error?.code==="EADDRINUSE"?"ISOLATED_PORT_OCCUPIED":"ISOLATED_SERVER_START_REFUSED");process.exitCode=1;});
