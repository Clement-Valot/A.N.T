import {expect,it} from "vitest";
import {addPlayer,beginRound,createGame} from "./index";
it("turns the Market order by one place each round, so nobody stays last",()=>{
  let g=createGame("order");for(let i=1;i<=9;i++)g=addPlayer(g,{id:`p${i}`,displayName:`P${i}`});
  const drawn=g.priorityOrder,firsts:string[]=[],lasts:string[]=[];
  for(let round=1;round<=9;round++){
    g=beginRound({...g,phase:"ROUND_START"});if(round===1)expect(g.priorityOrder).toEqual(drawn);
    expect(new Set(g.priorityOrder).size).toBe(9);firsts.push(g.priorityOrder[0]!);lasts.push(g.priorityOrder[8]!);
  }
  expect(firsts).toEqual(drawn);expect(new Set(lasts).size).toBe(9);
});
