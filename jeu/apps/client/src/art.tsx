import React from "react";

/** Drawings of the game, all in SVG so they follow the colours of the theme. */
const FAMILY_ART:Record<string,React.ReactNode>={
  AIR:<><path d="M60 5c4 0 6 6 6 15v8l42 20v8L66 47v16l13 9v6l-19-5-19 5v-6l13-9V47L12 56v-8l42-20v-8c0-9 2-15 6-15z"/><path d="M57 14h6v9h-6z" fill="var(--art-cut)"/></>,
  NAVAL:<><path d="M6 50h108l-13 20H20z"/><path d="M34 36h46v11H34zM46 23h22v11H46zM55 8h4v13h-4zM59 10h15v3H59z"/><path d="M83 38h22v4H83z"/><path d="M28 55h6v5h-6zM42 55h6v5h-6zM56 55h6v5h-6zM70 55h6v5h-6z" fill="var(--art-cut)"/></>,
  LAND:<><path d="M37 21h34l7 15H29z"/><path d="M74 24h42v6H76z"/><path d="M12 39h92l9 9-8 21H16L6 50z"/><path d="M22 51h76a7 7 0 0 1 0 14H22a7 7 0 0 1 0-14z" fill="var(--art-cut)"/><circle cx="26" cy="58" r="4.500"/><circle cx="43" cy="58" r="4.500"/><circle cx="60" cy="58" r="4.500"/><circle cx="77" cy="58" r="4.500"/><circle cx="94" cy="58" r="4.500"/></>,
  UNIVERSAL:<><path d="M60 6l28 16v34L60 72 32 56V22z"/><path d="M60 19l17 10v20L60 59 43 49V29z" fill="var(--art-cut)"/><path d="M60 28l9 5.500v11L60 50l-9-5.500v-11z"/></>
};
const COG=<><path fillRule="evenodd" d="M54 6h12l2 9 7 3 8-5 8 8-5 8 3 7 9 2v12l-9 2-3 7 5 8-8 8-8-5-7 3-2 9H54l-2-9-7-3-8 5-8-8 5-8-3-7-9-2V38l9-2 3-7-5-8 8-8 8 5 7-3zM60 31a13 13 0 1 0 0 26 13 13 0 0 0 0-26z" transform="translate(6 1) scale(.9)"/></>;
const BLAST=<><path d="M60 5C38 5 24 16 24 29c0 9 8 15 18 16h10c0 9-3 17-12 25h40c-9-8-12-16-12-25h10c10-1 18-7 18-16C96 16 82 5 60 5z"/><path d="M38 28c3-7 12-12 22-12v4c-8 0-15 3-18 9z" fill="var(--art-cut)"/></>;

const cut="var(--art-cut)";
const line=(width:number)=>({fill:"none",stroke:"currentColor",strokeWidth:width,strokeLinecap:"round",strokeLinejoin:"round"} as const);
const MISSILE=<g transform="rotate(-28 60 39)"><path d="M26 31h52c12 0 20 4 26 8-6 4-14 8-26 8H26z"/><path d="M34 31 22 16h14l14 15zM34 47 22 62h14l14-15zM10 34h13v10H10l5-5z"/><path d="M74 31h5v16h-5zM44 31h4v16h-4z" fill={cut}/></g>;
const ROUND=<><path d="M27 70V33c0-10 4-17 9-23 5 6 9 13 9 23v37zM51 70V33c0-10 4-17 9-23 5 6 9 13 9 23v37zM75 70V33c0-10 4-17 9-23 5 6 9 13 9 23v37z"/><path d="M27 35h18v4H27zM51 35h18v4H51zM75 35h18v4H75zM27 61h18v3H27zM51 61h18v3H51zM75 61h18v3H75z" fill={cut}/></>;
const RADAR=<><path d="M37 13c-7 21 4 41 28 44z"/><path d="M50 48 35 73h38L61 55z"/><path d="M52 35 70 21"  {...line(4)}/><circle cx="72" cy="19" r="5"/><path d="M80 34c7-5 9-13 7-21M90 41c10-8 13-20 10-32" {...line(4)}/></>;
const DRONE=<><path d="M46 31h28l5 9-7 13H48l-7-13z"/><path d="M45 36 24 24M75 36l21-12M46 47 29 60M74 47l17 13" {...line(5)}/><path d="M8 18h32v5H8zM80 18h32v5H80zM14 58h30v5H14zM76 58h30v5H76z"/><circle cx="60" cy="42" r="6" fill={cut}/></>;
const PLATE=<><path d="M60 5 94 16v22c0 18-13 29-34 36-21-7-34-18-34-36V16z"/><path d="M60 15 84 23v15c0 12-8 20-24 26z" fill={cut}/></>;
const TRACK=<><path d="M29 20h62a19 19 0 0 1 0 38H29a19 19 0 0 1 0-38z"/><path d="M30 28h60a11 11 0 0 1 0 22H30a11 11 0 0 1 0-22z" fill={cut}/><circle cx="32" cy="39" r="7"/><circle cx="51" cy="39" r="7"/><circle cx="70" cy="39" r="7"/><circle cx="89" cy="39" r="7"/></>;
const GUN=<><path d="M40 33 104 9l4 9-61 27z"/><circle cx="42" cy="52" r="18"/><circle cx="42" cy="52" r="9" fill={cut}/><path d="M42 58 12 71h36z"/></>;
/** The drawing follows what the card is called; the colour gives its army. First match wins. */
const SUBJECTS:[RegExp,React.ReactNode][]=[
  [/canon orbital|satellite|omniscient|marteau/i,<g transform="rotate(-18 60 39)"><path d="M48 26h24v26H48zM10 28h32v22H10zM78 28h32v22H78zM42 37h36v4H42zM56 52h8v14h-8z"/><path d="M20 28h3v22h-3zM30 28h3v22h-3zM88 28h3v22h-3zM98 28h3v22h-3z" fill={cut}/></g>],
  [/virus|chimérique|nuée/i,<><circle cx="60" cy="39" r="20"/><path d="M60 19V7M60 59v12M40 39H28M80 39h12M46 25l-9-9M74 25l9-9M46 53l-9 9M74 53l9 9" {...line(5)}/><circle cx="53" cy="33" r="5" fill={cut}/><circle cx="68" cy="43" r="6" fill={cut}/></>],
  [/climatique/i,<path d="M20 9h80v9H20zM28 23h68v9H28zM38 37h50v9H38zM48 51h32v8H48zM56 64h14v8H56z"/>],
  [/lame/i,<><path d="M60 3 71 16v38H49V16z"/><path d="M36 54h48v7H36zM56 61h8v14h-8z"/><path d="M58 14h4v36h-4z" fill={cut}/></>],
  [/missile/i,MISSILE],[/munitions/i,ROUND],[/radar|sol-air|anti-aérien|guerre électronique|avionique/i,RADAR],[/drone/i,DRONE],
  [/hélicoptère/i,<><path d="M12 9h92v5H12zM56 14h5v9h-5zM36 25h32c13 0 21 9 21 18 0 7-6 11-14 11H46c-8 0-13-5-15-13L7 34v-7z"/><path d="M4 20h6v20H4zM42 54l-4 9M74 54l4 9M30 65h58" {...line(4)}/><path d="M68 30c7 1 13 6 14 12H68z" fill={cut}/></>],
  [/bombardier|aile/i,<><path d="M60 14 114 52l-15 1-13 8-13-6-13 11-13-11-13 6-13-8-15-1z"/><path d="M60 26l7 12H53z" fill={cut}/></>],
  [/sous-marin/i,<><path d="M50 13h20l4 17c22 1 36 7 36 16S92 62 62 62H30L12 70V22l18 8h17z"/><circle cx="58" cy="46" r="4" fill={cut}/><circle cx="74" cy="46" r="4" fill={cut}/><circle cx="90" cy="46" r="4" fill={cut}/></>],
  [/hélice|turboréacteur/i,<><path d="M60 34C47 26 47 8 60 5c13 3 13 21 0 29zM64 42c1-15 17-24 26-15 4 13-11 22-26 15zM56 42c-15 7-30-2-26-15 9-9 25 0 26 15zM57 45c12 9 9 26-4 29-13-5-10-23 4-29zM65 45c14 5 17 23 5 29-13-2-17-19-5-29z"/><circle cx="60" cy="40" r="6" fill={cut}/></>],
  [/sonar|visée/i,<><circle cx="60" cy="39" r="27" {...line(5)}/><circle cx="60" cy="39" r="12" {...line(5)}/><path d="M60 3v20M60 55v20M24 39h20M76 39h20" {...line(5)}/></>],
  [/chenilles|chaîne/i,TRACK],[/coque|paroi|alliage|blindage|défense intégrée/i,PLATE],[/canon|artillerie|roquettes/i,GUN],
  [/suspension/i,<path d="M38 8h44M42 17l36 7-36 9 36 9-36 9 36 9M38 70h44" {...line(6)}/>],
  [/circuit/i,<><path d="M41 20h38v38H41z"/><path d="M50 20V8M60 20V8M70 20V8M50 58v12M60 58v12M70 58v12M41 29H28M41 39H28M41 49H28M79 29h13M79 39h13M79 49h13" {...line(4)}/><path d="M50 29h20v20H50z" fill={cut}/></>],
  [/batterie haute/i,<><path d="M24 20h66v40H24zM92 32h7v16h-7z"/><path d="M62 24 46 42h11l-4 14 17-19H59z" fill={cut}/></>]
];

export function CardArt({name="",tier,families}:{name?:string;tier:string;families:readonly string[]}){
  const drawing=SUBJECTS.find(([words])=>words.test(name))?.[1]??(tier==="COMPONENT"?COG:tier==="FORBIDDEN_ARSENAL"?BLAST:FAMILY_ART[families[0]??""]??FAMILY_ART.UNIVERSAL);
  return <svg className="card-art" viewBox="0 0 120 78" aria-hidden="true" focusable="false">{drawing}</svg>;
}
export function ArmyEmblem({army}:{army:string}){
  return <svg className={`emblem family-${army}`} viewBox="0 0 120 78" aria-hidden="true" focusable="false">{FAMILY_ART[army]??FAMILY_ART.UNIVERSAL}</svg>;
}
/** The head of an ant in a helmet, seen from the front. */
export function AntMark({className="ant-mark"}:{className?:string}){
  return <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path d="M37 31C33 17 24 10 9 9M63 31c4-14 13-21 28-22" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M50 21c19 0 30 13 30 29 0 13-7 21-15 25l-7 3H42l-7-3c-8-4-15-12-15-25 0-16 11-29 30-29z"/>
    <path d="M36 77c-5 4-6 11 1 18l9 2c-5-6-5-10-2-16zM64 77c5 4 6 11-1 18l-9 2c5-6 5-10 2-16z"/>
    <path d="M25 48c8-1 16 3 19 12-9 3-17-1-19-12zM75 48c-8-1-16 3-19 12 9 3 17-1 19-12z" fill="var(--art-cut)"/>
    <path d="M48 25h4v22h-4z" fill="var(--art-cut)"/>
  </svg>;
}
const ICONS:Record<string,React.ReactNode>={
  coin:<><circle cx="12" cy="12" r="9"/><path d="M9 8h6v2h-6zM9 14h6v2H9zM11 8h2v8h-2z" fill="var(--art-cut)"/></>,
  energy:<path d="M14 2 5 14h6l-2 8 10-13h-6z"/>,
  pm:<path d="m12 2 2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.200l-6.100 3.400 1.400-6.800L2.200 9.100l6.900-.8z"/>,
  map:<path d="M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM5 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 9.500 6.500 15M14 9.500l3.500 5.500M8 18h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>,
  ATTACK:<path d="m3 3 5 1 10 10 2-2 1 1-3.500 3.500L21 20l-1 1-3.500-3.500L13 21l-1-1 2-2L4 8zM21 3l-5 1-4 4 3 3 5-5zM9 12l-4 4-2-1-1 1 6 6 1-1-1-2 4-4z"/>,
  DEFENSE:<path d="M12 2 21 5v7c0 5-4 8.500-9 10-5-1.500-9-5-9-10V5z"/>,
  JAMMER:<path d="M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6.500 6.500a8 8 0 0 0 0 11M17.500 6.500a8 8 0 0 1 0 11M3.500 3.500a12 12 0 0 0 0 17M20.500 3.500a12 12 0 0 1 0 17M4 20 20 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>,
  INTEL:<path d="M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zm10-4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z" fillRule="evenodd"/>,
  EXERCISE:<path d="M2 9h2V6h4v5h8V6h4v3h2v6h-2v3h-4v-5H8v5H4v-3H2z"/>,
  action:<path d="M12 2v5M12 17v5M2 12h5M17 12h5M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="none" stroke="currentColor" strokeWidth="2.200"/>,
  arsenal:<path d="M3 8l9-5 9 5-9 5zM3 12.500l9 5 9-5M3 17l9 5 9-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>,
  dossier:<path d="M4 4h6l2 3h8v13H4zM8 12h8M8 16h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>,
  players:<path d="M8 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-4 2.500-6 6-6s6 2 6 6M16 11a3 3 0 1 0 0-6M17 14c3 .4 5 2.400 5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>,
  lock:<path d="M6 10V7a6 6 0 0 1 12 0v3h2v11H4V10zm3 0h6V7a3 3 0 0 0-6 0z" fillRule="evenodd"/>
};
export const Icon=({name}:{name:string})=><svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[name]}</svg>;
