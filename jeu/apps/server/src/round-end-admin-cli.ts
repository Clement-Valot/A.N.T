import type { GameState } from "../../../packages/game-core/src/index";
import { previewRoundEnd, resumeRoundEnd, resumeConfirmation, validAdminGameId, type RoundEndRepository } from "./round-end-admin";

interface AdminSqlClient {
  query(sql:string, params?:unknown[]):Promise<{rows:Record<string,unknown>[];rowCount:number|null}>;
  end():Promise<void>;
}
interface AdminConnection {
  host:string;port:number;database:string;user:string;password:string;options:string;connectionTimeoutMillis:number;
}
export interface AdminCliDependencies {
  connect:(config:AdminConnection)=>Promise<AdminSqlClient>;
  confirm:(phrase:string)=>Promise<string>;
  output:(safeSummary:unknown)=>void;
}
const usage = "--game <id> --database <name> [--preview | --execute --expected-version <n>]";

export async function runRoundEndAdminCli(argv:string[], env:Readonly<Record<string,string|undefined>>, io:AdminCliDependencies):Promise<number> {
  if (argv.length===1 && argv[0]==="--help") { io.output({usage}); return 0; }
  let gameId="",database="",mode:"preview"|"execute"="preview",expectedVersion:number|undefined;
  const seen=new Set<string>();
  for(let i=0;i<argv.length;i++) {
    const arg=argv[i]!;
    if(seen.has(arg)){io.output({ok:false,code:"INVALID_ARGUMENTS",usage});return 1;}seen.add(arg);
    if(arg==="--preview"||arg==="--execute") {
      if(seen.has(arg==="--preview"?"--execute":"--preview")){io.output({ok:false,code:"INVALID_ARGUMENTS",usage});return 1;}
      mode=arg==="--execute"?"execute":"preview";
    } else if(arg==="--game"||arg==="--database"||arg==="--expected-version") {
      const value=argv[++i];
      if(!value||value.startsWith("--")){io.output({ok:false,code:"INVALID_ARGUMENTS",usage});return 1;}
      if(arg==="--game")gameId=value;
      else if(arg==="--database")database=value;
      else {if(!/^\d+$/.test(value)){io.output({ok:false,code:"INVALID_VERSION"});return 1;}expectedVersion=Number(value);}
    } else {io.output({ok:false,code:"INVALID_ARGUMENTS",usage});return 1;}
  }
  if(!validAdminGameId(gameId)||!database||/[\r\n\0]/.test(database)||
      (expectedVersion!==undefined&&(!Number.isSafeInteger(expectedVersion)||expectedVersion<0))||
      (mode==="execute"&&expectedVersion===undefined)) {
    io.output({ok:false,code:"EXPLICIT_GAME_DATABASE_AND_VERSION_REQUIRED",usage});return 1;
  }
  if(!env.PGUSER||!env.PGPASSWORD){io.output({ok:false,code:"PGUSER_AND_PGPASSWORD_REQUIRED"});return 1;}
  const port=Number(env.PGPORT??5432);
  if(!Number.isInteger(port)||port<1||port>65535){io.output({ok:false,code:"INVALID_PGPORT"});return 1;}
  let client:AdminSqlClient|undefined;
  let transaction=false,committing=false;
  try {
    client=await io.connect({host:env.PGHOST??"127.0.0.1",port,database,user:env.PGUSER,password:env.PGPASSWORD,
      options:"-c default_transaction_read_only=on -c statement_timeout=5000 -c lock_timeout=5000",connectionTimeoutMillis:5000});
    if((await client.query("SELECT current_setting('default_transaction_read_only') AS read_only, current_database() AS database")).rows[0]?.read_only!=="on")throw new Error();
    const identity=(await client.query("SELECT current_database() AS database")).rows[0];
    if(identity?.database!==database)throw new Error();
    const repo:RoundEndRepository={
      async get(id){
        const row=(await client!.query("SELECT state_json, version FROM ant_game_snapshot WHERE game_id=$1",[id])).rows[0];
        if(!row)return undefined;
        const state=row.state_json as GameState;
        if(state?.id!==id||state.version!==row.version)throw new Error();
        return state;
      },
      async compareAndSwap(state,version){
        const result=await client!.query("UPDATE ant_game_snapshot SET version=$2, state_json=$3, updated_at=now() WHERE game_id=$1 AND version=$4",[state.id,state.version,state,version]);
        return result.rowCount===1;
      }
    };
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");transaction=true;
    if((await client.query("SELECT current_setting('transaction_read_only') AS read_only")).rows[0]?.read_only!=="on")throw new Error();
    const preview=await previewRoundEnd(repo,gameId,expectedVersion);
    await client.query("ROLLBACK");transaction=false;
    io.output({...preview,mode:"preview",database});
    if(!preview.ok)return 1;
    if(mode==="preview")return 0;
    const phrase=resumeConfirmation(gameId,expectedVersion!);
    if(await io.confirm(phrase)!==phrase){io.output({ok:false,code:"CONFIRMATION_REQUIRED"});return 1;}
    await client.query("BEGIN READ WRITE");transaction=true;
    const result=await resumeRoundEnd(repo,{gameId,expectedVersion:expectedVersion!,confirmation:phrase});
    if(!result.ok){await client.query("ROLLBACK");transaction=false;io.output(result);return 1;}
    committing=true;
    await client.query("COMMIT");transaction=false;committing=false;
    io.output({...result,mode:"committed",database});return 0;
  } catch {
    // Never print raw driver errors, connection options or snapshots. No retries.
    io.output({ok:false,code:committing?"COMMIT_OUTCOME_UNKNOWN_RECHECK_BEFORE_RETRY":"ADMIN_OPERATION_FAILED"});return 1;
  } finally {
    if(client&&transaction)await client.query("ROLLBACK").catch(()=>{});
    if(client)await client.end().catch(()=>{});
  }
}

