import {describe,expect,it} from "vitest";
import type {TalkMessage} from "../../../packages/protocol/src/talk";
import {createLocalTestGame} from "./local-test-game";
import {ConnectionHub,InMemoryGameRepository} from "./index";
import {autoReply} from "./auto-players";
import {TALK_LIMIT,TalkRoom} from "./talk";
async function room(){
 const repo=new InMemoryGameRepository(),hub=new ConnectionHub();let now=0;await repo.put(createLocalTestGame("g"));
 const got=new Map<string,TalkMessage[]>();
 for(let i=1;i<=9;i++){const playerId=`player-${i}`;got.set(playerId,[]);hub.connect("g",{playerId,send(){},talk:m=>{got.get(playerId)!.push(m);}});}
 return {repo,talk:new TalkRoom(repo,hub,()=>now),got,wait:(ms:number)=>{now+=ms;}};
}
const say=(to:string|null,s:object={kind:"ALLIANCE"})=>({type:"TALK",to,say:s});
describe("messages between players",()=>{
 it("shows a secret message to its two players only, and numbers nothing for the others",async()=>{
  const {talk,got,repo}=await room(),before=await repo.get("g");
  expect(await talk.receive("g","player-1",say("player-2"))).toBe(true);
  expect(got.get("player-2")).toMatchObject([{type:"TALK",messages:[{id:1,from:"player-1",to:"player-2"}]}]);
  for(let i=3;i<=9;i++){expect(got.get(`player-${i}`)).toEqual([]);expect(talk.list("g",`player-${i}`)).toEqual([]);}
  await talk.receive("g","player-1",say(null));expect(talk.list("g","player-9").map(m=>m.id)).toEqual([1]);
  // The game itself has not moved: nobody's current choice can be refused because of a message.
  expect(await repo.get("g")).toBe(before);
 });
 it("refuses oneself, unknown players, free text and a target who is the reader",async()=>{
  const {talk,got}=await room();
  for(const bad of [say("player-1"),say("nobody"),say("player-2",{kind:"ATTACK",about:"player-2"}),say(null,{kind:"ATTACK",about:"player-1"}),say(null,{kind:"ALLIANCE",text:"hello"}),say(null,{kind:"FREE"}),{type:"TALK"}])
   expect(await talk.receive("g","player-1",bad)).toBe(false);
  expect(got.get("player-1")!.every(m=>m.type==="TALK_REFUSED")).toBe(true);expect(got.get("player-2")).toEqual([]);
 });
 it("limits a flood, then lets the player talk again",async()=>{
  const {talk,got,wait}=await room();
  for(let i=0;i<TALK_LIMIT.count;i++)expect(await talk.receive("g","player-1",say(null))).toBe(true);
  expect(await talk.receive("g","player-1",say(null))).toBe(false);expect(got.get("player-1")!.at(-1)).toMatchObject({reason:"TOO_FAST"});
  expect(await talk.receive("g","player-2",say(null))).toBe(true);wait(TALK_LIMIT.withinMs);expect(await talk.receive("g","player-1",say(null))).toBe(true);
 });
 it("sends the whole list again after a reconnection",async()=>{
  const {talk,got}=await room();await talk.receive("g","player-1",say("player-2"));got.get("player-2")!.length=0;
  talk.sync("g","player-2");expect(got.get("player-2")).toMatchObject([{full:true,messages:[{id:1}]}]);
 });
 it("lets a robot answer from its own view only",()=>{
  const view={own:{armyId:"AIR"}} as never;
  expect(autoReply(view,{kind:"TRUCE"},()=>0)).toEqual({kind:"YES"});expect(autoReply(view,{kind:"TRUCE"},()=>.9)).toEqual({kind:"NO"});expect(autoReply(view,{kind:"YES"},()=>0)).toBeNull();
 });
});
