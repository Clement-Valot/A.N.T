import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach,beforeEach,describe,expect,it} from "vitest";
import {createGame} from "../packages/game-core/src/index";
import {FileGameStore} from "./file-store";
import type {Lobby} from "../apps/server/src/lobby";

let folder="",path="";
beforeEach(async()=>{folder=await mkdtemp(join(tmpdir(),"ant-essai-"));path=join(folder,"sous-dossier","parties.json");});
afterEach(()=>rm(folder,{recursive:true,force:true}));
const open=async()=>{const store=new FileGameStore(path);await store.prepare();return store;};
const lobby:Lobby={code:"ABC234",version:0,createdAt:5,hostId:"p1",members:[]},sessions=[{tokenHash:"h1",playerId:"p1"}];

describe("trial store in one file",()=>{
 it("finds the game, its seats and its lobby again after a restart",async()=>{
  const store=await open(),game={...createGame("g"),deadlines:{} as never};
  expect(await store.insertLobby(lobby)).toBe(true);expect(await store.insertLobby(lobby)).toBe(false);
  await store.createFromLobby(game,sessions,{...lobby,version:1,gameId:"g"});await store.close();
  const again=await open();expect(await again.get("g")).toEqual(JSON.parse(JSON.stringify(game)));
  expect(await again.listActive()).toEqual(["g"]);expect(await again.findSession("h1")).toEqual({gameId:"g",playerId:"p1"});expect((await again.getLobby("ABC234"))?.gameId).toBe("g");
 });
 it("writes only over the expected version and never shares its own copy",async()=>{
  const store=await open(),game=createGame("g");await store.create(game,sessions);
  const next={...game,version:game.version+1};expect(await store.compareAndSwap(next,game.version+7)).toBe(false);expect(await store.compareAndSwap(next,game.version)).toBe(true);
  expect(await store.compareAndSwap(next,game.version)).toBe(false);(await store.get("g"))!.round=99;expect((await store.get("g"))!.round).toBe(game.round);
  await expect(store.create(game,sessions)).rejects.toThrow("GAME_CREATION_CONFLICT");await store.close();
 });
 it("revokes old seats, purges old lobbies and forgets finished games",async()=>{
  const store=await open();await store.create({...createGame("g"),phase:"GAME_ENDED"},sessions);await store.replaceSessions("g",[{tokenHash:"h2",playerId:"p1"}]);
  expect(await store.findSession("h1")).toBeUndefined();expect(await store.findSession("h2")).toBeDefined();
  await store.insertLobby(lobby);await store.purgeLobbies(6);expect(await store.countLobbies()).toBe(0);await store.close();
  expect(await (await open()).get("g")).toBeUndefined();
 });
 it("refuses a damaged file without erasing it",async()=>{
  await (await open()).close();await writeFile(path,"{cassé");await expect(open()).rejects.toThrow("SAVE_FILE_UNREADABLE");expect(await readFile(path,"utf8")).toBe("{cassé");
 });
});
