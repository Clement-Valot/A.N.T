type Env=Readonly<Record<string,string|undefined>>;
export function isolatedPort(value:string|undefined,fallback:number){
  const port=value===undefined?fallback:Number(value);
  if(!Number.isInteger(port)||port<1024||port>65535||[3000,3001,5173,5432].includes(port))throw new Error("NON_ISOLATED_PORT");
  return port;
}
export function isolatedConfig(env:Env){
  if(env.ANT_ISOLATED!=="1")throw new Error("ISOLATED_OPT_IN_REQUIRED");
  if(env.ANT_ISOLATED_STORAGE!==undefined&&env.ANT_ISOLATED_STORAGE!=="memory")throw new Error("MEMORY_STORAGE_REQUIRED");
  if(env.ANT_ISOLATED_HOST!==undefined&&env.ANT_ISOLATED_HOST!=="127.0.0.1")throw new Error("LOOPBACK_REQUIRED");
  if(env.ANT_GAME_ID!==undefined||env.ANT_PORT!==undefined)throw new Error("SHARED_LAUNCHER_CONFIGURATION_FORBIDDEN");
  const serverPort=isolatedPort(env.ANT_ISOLATED_SERVER_PORT,3102),clientPort=isolatedPort(env.ANT_ISOLATED_CLIENT_PORT,5174);
  if(serverPort===clientPort)throw new Error("ISOLATED_PORT_COLLISION");
  const catalogue=env.ANT_ISOLATED_CATALOGUE??"historical";
  if(catalogue!=="historical"&&catalogue!=="official")throw new Error("INVALID_MARKET_CATALOGUE");
  const createGame=env.ANT_ISOLATED_CREATE_GAME??"0";
  if(createGame!=="0"&&createGame!=="1")throw new Error("INVALID_CREATE_GAME_FLAG");
  return {host:"127.0.0.1" as const,serverPort,clientPort,catalogue:catalogue as "historical"|"official",createGame:createGame==="1",storage:"memory" as const};
}
export function isolatedGameId(id:string){
  if(!/^isolated-browser-[a-zA-Z0-9_-]{1,96}$/.test(id))throw new Error("ISOLATED_GAME_ID_REQUIRED");
  return id;
}
