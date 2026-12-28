import type {InlineConfig} from "vite";
import {clientEndpoint} from "./client-endpoint";

/** Dedicated config only. Values are substituted by Vite, not read from window
 * or inherited .env files at browser runtime. No change to ordinary Vite mode.
 */
export function isolatedViteConfig(options:{root:string;workspace:string;cacheDir:string;clientPort:number;wsUrl:string}):InlineConfig {
  const endpoint=clientEndpoint({VITE_ANT_ISOLATED:"1",VITE_ANT_ISOLATED_WS_URL:options.wsUrl});
  if(!endpoint.isolated)throw new Error("ISOLATED_ENDPOINT_REQUIRED");
  if(!Number.isInteger(options.clientPort)||options.clientPort<1024||options.clientPort>65535||[3000,3001,5173,5432,Number(new URL(endpoint.url).port)].includes(options.clientPort))throw new Error("NON_ISOLATED_CLIENT_PORT");
  return {
    root:options.root,configFile:false,envFile:false,cacheDir:options.cacheDir,clearScreen:false,
    define:{"import.meta.env.VITE_ANT_ISOLATED":JSON.stringify("1"),"import.meta.env.VITE_ANT_ISOLATED_WS_URL":JSON.stringify(endpoint.url)},
    server:{host:"127.0.0.1",port:options.clientPort,strictPort:true,fs:{allow:[options.workspace,options.cacheDir]}}
  };
}
