/** PostgreSQL access for the persistent server only. */
import {createRequire} from "node:module";
import type {SqlExecutor} from "../apps/server/src/persistence";
import type {ServerLock} from "../apps/server/src/persistent-server";

// The driver belongs to @ant/server, not to the workspace root.
const pg=createRequire(new URL("../apps/server/package.json",import.meta.url))("pg");
const LOCK_KEY=143_202_612; // one advisory lock per database

export function databaseConfig(env:Readonly<Record<string,string|undefined>>){
 const config={host:env.PGHOST??"127.0.0.1",port:Number(env.PGPORT??5432),database:env.PGDATABASE??"ant_jeu",user:env.PGUSER??"postgres",password:env.PGPASSWORD};
 if(!config.password)throw new Error("PGPASSWORD_REQUIRED");
 // Databases of the previous servers: never opened by this one.
 if(config.port===5543||["ant_db","ant_143b_dev"].includes(config.database))throw new Error("PROTECTED_DATABASE");
 return config;
}

/** First start only: creates the dedicated database if it does not exist. */
export async function ensureDatabase(config:ReturnType<typeof databaseConfig>){
 if(!/^[a-z][a-z0-9_]{0,62}$/.test(config.database))throw new Error("INVALID_DATABASE_NAME");
 const client=new pg.Client({...config,database:"postgres",connectionTimeoutMillis:5_000});
 client.on("error",()=>{});
 await client.connect();
 try{
  const found=await client.query("select 1 from pg_database where datname=$1",[config.database]);
  if(found.rowCount)return false;
  await client.query(`create database ${config.database}`);return true;
 }finally{await client.end();}
}

export function openDatabase(config:ReturnType<typeof databaseConfig>){
 const timeouts={connectionTimeoutMillis:5_000,query_timeout:10_000};
 const pool=new pg.Pool({...config,...timeouts});
 pool.on("error",()=>{}); // an idle connection dropped; the next query reconnects
 const sql:SqlExecutor={
  async query(text,params){const r=await pool.query(text,[...params]);return {rows:r.rows,rowCount:r.rowCount??0};},
 };
 // The lock lives as long as this dedicated connection, even after a crash.
 const client=new pg.Client({...config,connectionTimeoutMillis:5_000,keepAlive:true});
 let lost=false,released=false,notify:()=>void=()=>{};
 const lose=()=>{if(!lost&&!released){lost=true;notify();}};
 client.on("error",lose);client.on("end",lose);
 const lock:ServerLock={
  async acquire(){
   await client.connect();
   const r=await client.query("select pg_try_advisory_lock($1) as ok",[LOCK_KEY]);
   return r.rows[0].ok===true;
  },
  async release(){if(released)return;released=true;await client.end().catch(()=>{});},
  onLost(listener){notify=listener;if(lost)listener();},
 };
 return {sql,lock,async close(){await lock.release();await pool.end();}};
}
