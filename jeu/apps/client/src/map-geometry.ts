import type {ArmyId} from "../../../packages/protocol/src/index";

/** Width of the original view for a height of 1, and how many such views a wide picture holds. */
const VIEW=1620/1548,WIDE=2.15,PULL=1.2,TALL=.78;
/** What the screen shows: how many original views fit across, and which part of the height. */
export type Frame={readonly views:number;readonly top:number;readonly span:number};
export const FULL:Frame={views:1,top:0,span:1};
/** A wide picture shows more on both sides instead of being pulled; on a very low screen it also loses some sky and ground.
 * On a narrow phone fewer views fit, or the pawns would hide each other. */
export function frameFor(width:number,height:number,wide:boolean):Frame{
  if(!width||!height)return FULL;
  const shape=width/height/VIEW,across=wide?Math.min(WIDE,Math.max(1,width/280)):1,most=across*PULL,span=Math.max(TALL,Math.min(1,most/shape));
  return {views:Math.min(across,Math.max(1,shape*span)),top:(1-span)*.7,span};
}
export const pictureBox=(f:Frame,wide:boolean)=>({width:`${(wide?WIDE:1)/f.views*100}%`,height:`${100/f.span}%`,top:`${-f.top/f.span*100}%`});
/** From the original view, where every place is remembered, to the screen and back. */
export const toScreen=(at:Point,f:Frame):Point=>({x:Math.min(.96,Math.max(.04,.5+(at.x-.5)/f.views)),y:Math.min(.96,Math.max(.17,(at.y-f.top)/f.span))});
export const fromScreen=(at:Point,f:Frame):Point=>({x:.5+(at.x-.5)*f.views,y:Math.min(.95,Math.max(.17,f.top+at.y*f.span))});
/** How far left or right a pawn may stand. */
const EDGE=.42;

/** The map picture, in fractions of its width and height: air base on top, sea on the left, land on the right. */
const HORIZON=.46;
const SHORE:readonly (readonly [number,number])[]=[[.4,.5],[.468,.5],[.5,.6],[.54,.665],[.58,.695],[.64,.68],[.7,.635],[.75,.59],[.8,.525],[.85,.46],[.9,.39],[.95,.315],[1,.24]];
export const ARMY_ORDER:readonly ArmyId[]=["AIR","NAVAL","LAND"];
/** One army, or two when I hesitate. */
export type Place={readonly armies:readonly ArmyId[];readonly x:number;readonly y:number};
type Point={readonly x:number;readonly y:number};

function shore(y:number):number{
  for(let i=1;i<SHORE.length;i++){
    const [a,x]=SHORE[i-1]!,[b,z]=SHORE[i]!;
    if(y<=b)return x+(z-x)*Math.max(0,(y-a)/(b-a));
  }
  return SHORE.at(-1)![1];
}
export const sortArmies=(armies:readonly ArmyId[]):ArmyId[]=>ARMY_ORDER.filter(a=>armies.includes(a));
/** Near a border the pawn stands between the two armies. */
export function armiesAt(x:number,y:number):ArmyId[]{
  if(y<HORIZON-.11)return ["AIR"];
  const side=x<shore(y)?"NAVAL":"LAND";
  if(y<HORIZON+.07)return ["AIR",side];
  return Math.abs(x-shore(y))<.085?["NAVAL","LAND"]:[side];
}
const FREE:Record<string,readonly (readonly [number,number])[]>={
  AIR:[[.22,.27],[.6,.29],[.83,.27],[.42,.28],[.1,.3]],NAVAL:[[.2,.72],[.4,.68],[.12,.92],[.42,.58],[.12,.58]],LAND:[[.88,.74],[.9,.93],[.85,.6],[.7,.93],[.6,.95]],
  "AIR,NAVAL":[[.17,.46],[.36,.46],[.27,.46]],"AIR,LAND":[[.66,.45],[.87,.45],[.77,.45]],"NAVAL,LAND":[[.56,.76],[.44,.88],[.65,.66],[.3,.97]]
};
export const HOME:Record<ArmyId,Point>={AIR:{x:.52,y:.33},NAVAL:{x:.28,y:.86},LAND:{x:.72,y:.88}};
const taken=(x:number,y:number,others:readonly Point[])=>others.some(o=>Math.abs(o.x-x)<.165&&Math.abs(o.y-y)<.2);
/** The free spot closest to where the pawn was dropped, still inside the same armies. */
export function settle(x:number,y:number,armies:readonly ArmyId[],others:readonly Point[],views=1):Place{
  const left=.5-EDGE*views,right=.5+EDGE*views,key=sortArmies(armies).join();
  for(let r=0;r<.75;r+=.03)for(let k=0;k<24;k++){
    const u=x+Math.cos(k*Math.PI/12)*r,v=y+Math.sin(k*Math.PI/12)*r;
    if(u>left&&u<right&&v>.17&&v<.95&&armiesAt(u,v).join()===key&&!taken(u,v,others))return {armies:sortArmies(armies),x:u,y:v};
  }
  return {armies:sortArmies(armies),x:Math.min(right,Math.max(left,x)),y:Math.min(.95,Math.max(.17,y))};
}
/** Where a pawn goes when its army is chosen by name. */
export function spotFor(armies:readonly ArmyId[],others:readonly Point[]):Place{
  const sorted=sortArmies(armies),spots=FREE[sorted.join()]??FREE.LAND!,[x,y]=spots.find(([u,v])=>!taken(u,v,others))??[-1,-1];
  return x<0?settle(...spots[0]!,sorted,others):{armies:sorted,x,y};
}
