// React client connected to the persistent server.
import {createRequire} from "node:module";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {isolatedPort} from "../apps/server/src/isolated-config.ts";
import {isolatedViteConfig} from "../apps/client/src/isolated-vite.ts";
const requireClient=createRequire(new URL("../apps/client/package.json",import.meta.url));
const serverPort=isolatedPort(process.env.ANT_JEU_PORT,3103),clientPort=isolatedPort(process.env.ANT_JEU_CLIENT_PORT,5175);
const {createServer}=await import(pathToFileURL(requireClient.resolve("vite")).href);
const cacheDir=await mkdtemp(join(tmpdir(),"ant-client-vite-"));
const config=isolatedViteConfig({root:fileURLToPath(new URL("../apps/client",import.meta.url)),workspace:fileURLToPath(new URL("..",import.meta.url)),cacheDir,clientPort,wsUrl:`ws://127.0.0.1:${serverPort}/ws`});
const server=await createServer({...config,define:{...config.define,"import.meta.env.VITE_ANT_LOBBY":JSON.stringify("1")},
  server:{...config.server,proxy:{"^/lobby(/|$)":`http://127.0.0.1:${serverPort}`}}});
let stopping;
const stop=()=>stopping??=server.close().finally(()=>rm(cacheDir,{recursive:true,force:true}));
process.once("SIGINT",()=>void stop());process.once("SIGTERM",()=>void stop());
try{await server.listen();console.log(`Écran du jeu : http://127.0.0.1:${clientPort} (Ctrl+C pour arrêter)`);}
catch(error){console.error(error?.code==="EADDRINUSE"||/already in use/.test(error?.message)?"Le port de l'écran est déjà utilisé.":"L'écran n'a pas pu démarrer.");process.exitCode=1;await stop();}
