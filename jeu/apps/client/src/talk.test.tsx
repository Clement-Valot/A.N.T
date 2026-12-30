import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {describe,expect,it} from "vitest";
import type {GameView} from "../../../packages/protocol/src/index";
import type {TalkView} from "../../../packages/protocol/src/talk";
import {addTalk,isTalkMessage,readSeen,saveSeen,sentence,unread} from "./talk";
import {TalkDialog} from "./TalkPanel";
const m=(id:number,from="b",to:string|null="a"):TalkView=>({id,round:1,from,to,say:{kind:"TRUCE"}});
describe("messages between players",()=>{
  it("words a sentence for one player or for everyone",()=>{
    expect(sentence({kind:"TRUCE"},false,String)).toContain("je ne t’attaquerai pas");expect(sentence({kind:"TRUCE"},true,String)).toContain("je ne vous attaquerai pas");
    expect(sentence({kind:"THINK_ARMY",about:"Léo",armyId:"NAVAL"},false,String)).toBe("Je pense que Léo est dans l’armée navale.");
  });
  it("adds each message once, and a full list replaces everything",()=>{
    const one=addTalk(null,{type:"TALK",gameId:"g",full:true,messages:[m(1)]}),two=addTalk(one,{type:"TALK",gameId:"g",messages:[m(1),m(2)]});
    expect(two.map(x=>x.id)).toEqual([1,2]);expect(addTalk(two,{type:"TALK",gameId:"g",full:true,messages:[]})).toEqual([]);
    expect(isTalkMessage({type:"GAME_VIEW"})).toBe(false);expect(isTalkMessage(null)).toBe(false);
  });
  it("counts only what others said since the last reading, per game",()=>{
    expect(unread([m(1),m(2,"a","b"),m(3)],"a",1).map(x=>x.id)).toEqual([3]);
    const box=new Map<string,string>(),store={getItem:(k:string)=>box.get(k)??null,setItem:(k:string,v:string)=>{box.set(k,v);}};
    saveSeen(store,"g:a",4);expect(readSeen(store,"g:a")).toBe(4);expect(readSeen(store,"h:a")).toBe(0);
  });
  it("shows who can read a message, and offers nothing once the game is over",()=>{
    const view={gameId:"g",phase:"PREPARATION",round:1,players:[{id:"a",displayName:"Ana"},{id:"b",displayName:"Léo"},{id:"c",displayName:"Zoé"}],own:null} as unknown as GameView;
    const draw=(v:GameView,first:string|null)=>renderToStaticMarkup(<TalkDialog view={v} playerId="a" talk={[m(1)]} connected error="" first={first} onSend={()=>{}} onClose={()=>{}}/>);
    expect(draw(view,"b")).toContain("Seul Léo le lira");expect(draw(view,null)).toContain("Tout le monde le lira");expect(draw(view,null)).toContain("à vous, en secret");
    expect(draw({...view,phase:"GAME_ENDED"},null)).not.toContain("Que dire");
  });
});
