// True React App, dedicated Vite config only. No existing config/default changed.
import {createRequire} from "node:module";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve,join,sep} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {isolatedConfig} from "../apps/server/src/isolated-config.ts";
import {isolatedViteConfig} from "../apps/client/src/isolated-vite.ts";
const requireClient=createRequire(new URL("../apps/client/package.json",import.meta.url));
let server,ownedCache,stopping=false;
async function stop(){
  if(stopping)return;stopping=true;
  try{await server?.close();}finally{
    // This exact directory was created by mkdtemp in this process only.
    if(ownedCache&&resolve(ownedCache).startsWith(resolve(tmpdir())+sep+"ant-isolated-vite-"))await rm(ownedCache,{recursive:true,force:true});
  }
}
async function main(){
  const config=isolatedConfig(process.env);
  const {createServer}=await import(pathToFileURL(requireClient.resolve("vite")).href);
  ownedCache=await mkdtemp(join(tmpdir(),"ant-isolated-vite-"));
  server=await createServer(isolatedViteConfig({root:fileURLToPath(new URL("../apps/client",import.meta.url)),workspace:fileURLToPath(new URL("..",import.meta.url)),cacheDir:ownedCache,clientPort:config.clientPort,wsUrl:`ws://127.0.0.1:${config.serverPort}/ws`}));
  await server.listen();
  console.log(`Client isolé : http://127.0.0.1:${config.clientPort} ; endpoint dédié ; Ctrl+C pour arrêter.`);
  process.once("SIGINT",()=>void stop());process.once("SIGTERM",()=>void stop());
  if(process.send){
    process.on("message",message=>{if(message?.type==="ANT_ISOLATED_STOP")void stop().finally(()=>{if(process.connected)process.disconnect();});});
    process.send({type:"ANT_ISOLATED_READY",cacheDirectory:ownedCache});
  }
}
main().catch(async error=>{await stop();console.error(error?.code==="EADDRINUSE"?"ISOLATED_PORT_OCCUPIED":"ISOLATED_CLIENT_START_REFUSED");process.exitCode=1;});
