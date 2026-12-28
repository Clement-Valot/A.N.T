/** A.N.T. server with saved games AND running deadlines. Local network only. */
import {randomBytes,randomUUID} from "node:crypto";
import {isolatedPort} from "../apps/server/src/isolated-config";
import {startPersistentServer,type PlayerLink} from "../apps/server/src/persistent-server";
import {PostgresGameStore} from "../apps/server/src/persistent-store";
import {databaseConfig,ensureDatabase,openDatabase} from "./persistent-database";

const messages:Record<string,string>={
 PGPASSWORD_REQUIRED:"Le mot de passe PostgreSQL manque (variable PGPASSWORD).",
 PROTECTED_DATABASE:"Cette base appartient aux anciens serveurs. Utilisez une base dédiée, par exemple ant_jeu.",
 SERVER_ALREADY_RUNNING:"Un serveur A.N.T. utilise déjà cette base.",
 NON_ISOLATED_PORT:"Port refusé : il est réservé aux anciens serveurs.",
 GAME_NOT_FOUND:"Partie introuvable.",
 EADDRINUSE:"Le port du serveur est déjà utilisé.",
 ECONNREFUSED:"PostgreSQL ne répond pas.",
 INVALID_DATABASE_NAME:"Nom de base refusé : minuscules, chiffres et _ seulement.",
 "3D000":"La base n'existe pas encore. Relancez avec ANT_CREER_BASE=1 pour la créer.",
 "28P01":"Mot de passe PostgreSQL refusé.",
};
const explain=(error:unknown)=>{
 const e=error as {code?:string;message?:string};
 return messages[e?.code??""]??messages[e?.message??""]??`Erreur ${e?.code??"inconnue"}.`;
};
const showLinks=(gameId:string,links:PlayerLink[])=>{
 console.log(`\nPartie ${gameId} : jetons à donner en privé, affichés une seule fois.`);
 for(const l of links)console.log(`  ${l.playerId} : ${l.token}`);
};

async function main(){
 const env=process.env,port=isolatedPort(env.ANT_JEU_PORT,3103);
 const config=databaseConfig(env);
 if(env.ANT_CREER_BASE==="1"&&await ensureDatabase(config))console.log(`Base ${config.database} créée.`);
 const database=openDatabase(config);
 let server:Awaited<ReturnType<typeof startPersistentServer>>|undefined;
 let stopping:Promise<void>|undefined;
 const stop=(code:number)=>stopping??=(async()=>{
  process.exitCode=code;
  try{await server?.close();}finally{await database.close();}
 })();
 try{
  const store=new PostgresGameStore(database.sql);await store.prepare();
  server=await startPersistentServer({store,lock:database.lock,
   entropy:{token:()=>randomBytes(24).toString("hex"),seed:()=>randomBytes(4).readUInt32LE(0)},
   report:e=>console.error(`Délais, partie ${e.gameId} : ${e.code}${e.retryInMs?`, nouvel essai dans ${e.retryInMs/1000} s`:", partie bloquée"}`),
   onLockLost:()=>{console.error("Connexion à PostgreSQL perdue. Arrêt ; relancez le serveur pour reprendre les parties.");void stop(1);}});
  process.once("SIGINT",()=>void stop(0));process.once("SIGTERM",()=>void stop(0));
  await server.listen(port);
  for(const id of server.resumed)console.log(`Partie reprise : ${id} (les anciens jetons restent valables)`);
  if(env.ANT_NOUVEAUX_JETONS)showLinks(env.ANT_NOUVEAUX_JETONS,await server.renewLinks(env.ANT_NOUVEAUX_JETONS));
  if(env.ANT_NOUVELLE_PARTIE==="1"||!server.resumed.length){
   const id=`partie-${randomUUID()}`;showLinks(id,await server.createGame(id));
  }
  console.log(`\nServeur A.N.T. prêt sur le port ${port}. Ctrl+C pour arrêter ; les parties sont sauvegardées.`);
 }catch(error){console.error(explain(error));await stop(1);}
}
main().catch(error=>{console.error(explain(error));process.exitCode=1;});
