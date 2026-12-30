import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import type {LobbyView} from "../../../packages/protocol/src/lobby";
import {LobbyHome,LobbyRoom} from "./LobbyScreen";
import {LobbyRequestError,SeatMemory,inviteLink,invitedCode,lobbyApi,startBlocker,type Seat} from "./lobby";

const box=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};};
const seat:Seat={code:"ABC234",token:"t".repeat(48),playerId:"player-2",name:"Bob",started:false};
const lobby=(count:number,change:Partial<LobbyView>={}):LobbyView=>({code:"ABC234",size:9,you:"player-1",hostId:"player-1",gameId:null,
  members:Array.from({length:count},(_,i)=>({playerId:`player-${i+1}`,name:`Nom ${i+1}`,ready:true,present:true})),...change});
const nothing=()=>{};
const room=(view:LobbyView)=>renderToStaticMarkup(<LobbyRoom lobby={view} link="lien" busy={false} error="" onReady={nothing} onRemove={nothing} onFill={nothing} onSize={nothing} onLeave={nothing} onStart={nothing}/>);

describe("lobby client",()=>{
  it("reads the code from an invitation link only",()=>{
    expect(invitedCode(new URL(inviteLink("http://jeu.test","ABC234")).hash)).toBe("ABC234");
    for(const bad of ["","#partie=","#partie=<b>","#autre=ABC234"])expect(invitedCode(bad)).toBe("");
  });
  it("keeps one seat per tab and only offers the last one elsewhere",()=>{
    const browser=box(),one=new SeatMemory(box(),browser),two=new SeatMemory(box(),browser);
    one.save(seat);expect(two.current()).toBeNull();expect(two.last()).toEqual(seat);
    two.save({...seat,token:"u".repeat(48)});expect(one.current()).toEqual(seat);
    one.clear(true);expect(one.current()).toBeNull();expect(two.last()?.token).toBe("u".repeat(48));
  });
  it("ignores damaged stored data",()=>{const tab=box();tab.setItem("ant-place","{oops");expect(new SeatMemory(tab,box()).current()).toBeNull();});
  it("sends the token in a header, never in the address, and explains errors",async()=>{
    const calls:[string,{headers:Record<string,string>}][]=[];
    const api=lobbyApi(async(path,init)=>{calls.push([path,init]);return {ok:false,json:async()=>({error:"LOBBY_FULL"})};});
    await expect(api.state(seat)).rejects.toThrow("Cette partie est complète.");
    expect(calls[0]![0]).toBe("/lobby/ABC234/state");expect(calls[0]![1].headers.authorization).toBe(`Bearer ${seat.token}`);
    const down=lobbyApi(async()=>{throw new Error("network");});
    await expect(down.create("Ana")).rejects.toMatchObject({code:"UNAVAILABLE",lost:false});
    expect(new LobbyRequestError("NOT_A_MEMBER").lost).toBe(true);
  });
  it("says what blocks the start",()=>{
    expect(startBlocker(lobby(7))).toBe("Il manque 2 joueurs.");expect(startBlocker(lobby(8))).toBe("Il manque 1 joueur.");expect(startBlocker(lobby(9))).toBeNull();
    const view=lobby(9);view.members[3]!.ready=false;expect(startBlocker(view)).toBe("En attente de : Nom 4.");
  });
  it("shows start and removal to the host only",()=>{
    const host=room(lobby(9)),guest=room(lobby(9,{you:"player-2"}));
    expect(host).toContain("Lancer la partie");expect(host).toContain("Retirer Nom 2");expect(host).not.toContain("Retirer Nom 1");
    expect(guest).not.toContain("Lancer la partie");expect(guest).not.toContain("Retirer");
    expect(room(lobby(8))).toContain("Compléter avec des joueurs automatiques");
    for(const other of [host,guest,room(lobby(8,{you:"player-2"}))])expect(other).not.toContain("Compléter");
    const robot=lobby(2);robot.members[1]!.auto=true;expect(room(robot)).toContain("Automatique");
    expect(room(lobby(8))).toMatch(/disabled=""[^>]*>Lancer la partie/);
  });
  it("lets the host, and only the host, choose a table of six",()=>{
    const six=room(lobby(6,{size:6})),nine=room(lobby(7));
    expect(six).toContain("Joueurs (6 sur 6)");expect(six).not.toContain("Place libre");expect(six).toMatch(/aria-checked="true"[^>]*><strong>6 joueurs/);
    expect(nine).toMatch(/aria-checked="false"[^>]*disabled=""[^>]*><strong>6 joueurs/);expect(room(lobby(6,{size:6,you:"player-2"}))).not.toContain("radiogroup");
  });
  it("adapts the home screen to an invitation",()=>{
    const home=(invited:string)=>renderToStaticMarkup(<LobbyHome invited={invited} last={null} busy={false} error="" onCreate={nothing} onJoin={nothing} onResume={nothing} onToken={nothing} onSettings={nothing} onShop={nothing}/>);
    expect(home("")).toContain("Créer une partie");expect(home("ABC234")).toContain("Rejoindre la partie");
  });
});
