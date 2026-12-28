import {describe,it,expect,vi} from "vitest";
import {clientEndpoint,websocketEndpoint} from "./client-endpoint";
import {isolatedViteConfig} from "./isolated-vite";
import {build,createServer,type ViteDevServer} from "vite";

const fs=await vi.importActual<{mkdtemp(prefix:string):Promise<string>;rm(path:string,options:{recursive:boolean;force:boolean}):Promise<void>}>("node:fs/promises");
const os=await vi.importActual<{tmpdir():string}>("node:os");
const path=await vi.importActual<{join(...paths:string[]):string;resolve(path:string):string}>("node:path");
const url=await vi.importActual<{fileURLToPath(url:URL):string}>("node:url");
const env={VITE_ANT_ISOLATED:"1",VITE_ANT_ISOLATED_WS_URL:"ws://127.0.0.1:3102/ws"};

describe("Step 127 — explicit isolated client endpoint, no shared fallback",()=>{
  it("preserves historical defaults without isolated variables",()=>{
    const config=clientEndpoint({});expect(config).toEqual({isolated:false});
    expect(websocketEndpoint(config,3001)).toBe("ws://127.0.0.1:3001/ws");
    expect(websocketEndpoint(config,3000)).toBe("ws://127.0.0.1:3000/ws");
  });
  it("uses the explicit isolated endpoint regardless of the historical selector value",()=>{
    const config=clientEndpoint(env);expect(config.isolated).toBe(true);
    expect(websocketEndpoint(config,3000)).toBe(env.VITE_ANT_ISOLATED_WS_URL);
    expect(websocketEndpoint(config,3001)).toBe(env.VITE_ANT_ISOLATED_WS_URL);
  });
  it.each([
    {VITE_ANT_ISOLATED:"1"}, {VITE_ANT_ISOLATED_WS_URL:env.VITE_ANT_ISOLATED_WS_URL},
    {...env,VITE_ANT_ISOLATED:"0"},
    ...["ws://127.0.0.1:3000/ws","ws://127.0.0.1:3001/ws","ws://127.0.0.1:5173/ws","ws://127.0.0.1:5432/ws","wss://127.0.0.1:3102/ws","ws://localhost:3102/ws","ws://example.com:3102/ws","ws://127.0.0.1:3102/other","ws://127.0.0.1:3102/ws?x=1"].map(endpoint=>({...env,VITE_ANT_ISOLATED_WS_URL:endpoint}))
  ])("rejects invalid/non-isolated environment without defaulting: %j",unsafe=>{
    expect(()=>clientEndpoint(unsafe)).toThrow();
  });
  it("builds a strict loopback Vite config without .env or existing config files",()=>{
    const c=isolatedViteConfig({root:"technical-root",workspace:"technical-workspace",cacheDir:"technical-owned-cache",clientPort:5174,wsUrl:env.VITE_ANT_ISOLATED_WS_URL});
    expect(c.server).toMatchObject({host:"127.0.0.1",port:5174,strictPort:true});expect(c.envFile).toBe(false);expect(c.configFile).toBe(false);
    expect(c.cacheDir).toBe("technical-owned-cache");expect(c.define!["import.meta.env.VITE_ANT_ISOLATED_WS_URL"]).toContain("3102");
    expect(()=>isolatedViteConfig({root:"r",workspace:"w",cacheDir:"c",clientPort:5173,wsUrl:env.VITE_ANT_ISOLATED_WS_URL})).toThrow();
  });
  it("substitutes isolated values in real Vite dev transforms and production build, without listening",async()=>{
    const prefix=path.join(os.tmpdir(),"ant-isolated-vite-test-");
    const owned=await fs.mkdtemp(prefix);let dev:ViteDevServer|undefined;
    try{
      const config=isolatedViteConfig({root:url.fileURLToPath(new URL("../",import.meta.url)),workspace:url.fileURLToPath(new URL("../../../",import.meta.url)),cacheDir:owned,clientPort:5174,wsUrl:env.VITE_ANT_ISOLATED_WS_URL});
      dev=await createServer({...config,logLevel:"silent",server:{...config.server,middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]}});
      const transformed=await dev.transformRequest("/src/main.tsx");
      expect(transformed?.code.includes("ws://127.0.0.1:3102/ws")).toBe(true);expect(transformed?.code.includes("VITE_ANT_ISOLATED")).toBe(true);
      await dev.close();dev=undefined;
      const result=await build({...config,logLevel:"silent",build:{write:false,minify:false}});
      const output=(result as {output:{type:string;code?:string}[]}).output;
      const compiled=output.filter(o=>o.type==="chunk").map(o=>o.code).join("\n");
      expect(compiled).toContain("ws://127.0.0.1:3102/ws");expect(compiled).toContain("VITE_ANT_ISOLATED");
      // No runtime window/env override: only the explicitly baked object is read.
      expect(compiled).not.toContain("window.VITE_ANT");
    }finally{
      await dev?.close();
      // Verify the exact absolute mkdtemp target before recursive deletion.
      if(!path.resolve(owned).startsWith(path.resolve(prefix)))throw new Error("UNSAFE_TEST_CACHE_CLEANUP");
      await fs.rm(owned,{recursive:true,force:true});
    }
  },30000);
});
