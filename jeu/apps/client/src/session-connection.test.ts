import {describe,it,expect} from "vitest";
import {createSessionConnection} from "./session-connection";
import {CommandRecovery} from "./command-recovery";
import {AuthoritativeViewSync} from "./view-sync";

describe("144A connection construction failure",()=>{
  it("encodes the token and returns a connecting transport, not a synchronized session",()=>{
    const urls:string[]=[],socket={};
    const result=createSessionConnection("ws://example.invalid/ws","fiction &?",url=>{urls.push(url);return socket;});
    expect(result).toEqual({status:"CONNECTING",socket});
    expect(urls).toEqual(["ws://example.invalid/ws?token=fiction%20%26%3F"]);
  });
  it("turns a synchronous browser refusal into a retryable error without exposing its URL",()=>{
    let calls=0;
    const result=createSessionConnection("ws://example.invalid/ws","fiction-secret",url=>{calls++;throw new Error(`SecurityError ${url}`);});
    expect(calls).toBe(1);
    expect(result.status).toBe("ERROR");
    expect(JSON.stringify(result)).not.toContain("fiction-secret");
    expect(JSON.stringify(result)).not.toContain("example.invalid");
    expect(JSON.stringify(result)).not.toContain("SecurityError");
  });
  it("handles an unencodable token before invoking the socket factory",()=>{
    let calls=0;
    expect(createSessionConnection("ws://example.invalid/ws","\uD800",()=>{calls++;return {};} ).status).toBe("ERROR");
    expect(calls).toBe(0);
  });
  it("allows a later explicit attempt without automatic retry",()=>{
    let calls=0;
    const factory=()=>{calls++;if(calls===1)throw new Error("refused");return {};};
    expect(createSessionConnection("ws://example.invalid/ws","fiction",factory).status).toBe("ERROR");
    expect(calls).toBe(1);
    expect(createSessionConnection("ws://example.invalid/ws","fiction",factory).status).toBe("CONNECTING");
    expect(calls).toBe(2);
  });
  it("can retire a failed epoch while preserving an uncertain original command",()=>{
    const recovery=new CommandRecovery(),sync=new AuthoritativeViewSync();
    const envelope={gameId:"fiction-game",playerId:"player-1",expectedGameVersion:1,commandId:"original",command:{type:"PASS_PREPARATION" as const,payload:{}}};
    recovery.capture(envelope);recovery.markUncertain();
    const epoch=sync.begin("player-1","ws://example.invalid/ws");
    const result=createSessionConnection("ws://example.invalid/ws","fiction",()=>{throw new Error("refused");});
    if(result.status==="ERROR")sync.end(epoch);
    expect(sync.isActive(epoch)).toBe(false);
    expect(recovery.hasPending()).toBe(true);
    expect(recovery.isUncertain()).toBe(true);
    const sent:string[]=[];
    recovery.sendOriginal({send:raw=>sent.push(raw)});
    expect(sent).toEqual([JSON.stringify(envelope)]);
  });
});
