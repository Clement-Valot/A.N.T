// A whole nine-round game: one player in a real browser, eight scripted ones.
// Checks that results and mission texts are readable on screen.
// Needs the persistent server and client already running (see M5.1 guide):
//   node tests/persistent/game.browser.mjs [screenshot folder]
import assert from "node:assert/strict";
import {join} from "node:path";
import {chromium} from "@playwright/test";
const url=process.env.ANT_JEU_URL??"http://127.0.0.1:5175",ws=process.env.ANT_JEU_WS??"ws://127.0.0.1:3103/ws",shots=process.argv[2];
const post=async(path,body={},token)=>(await fetch(url+path,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)})).json();

/** Plays the simplest legal move of each step; round 1 has fights. */
function decide(v,me){
  const own=v.own,one=v.players.find(p=>p.displayName==="Ana").id;
  if(v.phase==="MISSION_DRAFT"&&!own.missionDraft.locked){
    const o=own.missionDraft.offered,first=o.find(m=>m.scope==="PERSONAL");
    return {type:"SELECT_MISSIONS",payload:{missionIds:[first.id,o.find(m=>m!==first).id]}};
  }
  if(v.phase==="PREPARATION"&&!own.preparation.ready)return {type:"PASS_PREPARATION",payload:{}};
  if(v.phase==="MARKET"&&v.market.activePlayerId===me)return {type:"PASS_MARKET",payload:{}};
  if(v.phase==="MILITARY_PROGRAMMING"&&!own.military.locked)return v.round===1&&me===v.players[1].id?{type:"PROGRAM_MILITARY",payload:{actionType:"ATTACK",targetPlayerId:one}}:{type:"PROGRAM_MILITARY",payload:{actionType:"EXERCISE"}};
  if(v.phase==="ACCUSATION_WINDOW"){
    if(!own.accusation.submitted)return {type:"PASS_ACCUSATION",payload:{}};
    if(own.strategistIntervention?.decision==="PENDING"&&own.strategistIntervention.chargesRemaining)return {type:"STRATEGIST_PASS",payload:{}};
  }
  if(v.phase==="TRUTH_PHASE"&&!v.truth.submitted)return {type:"SUBMIT_TRUTH",payload:{guesses:v.players.filter(p=>p.id!==me).map(p=>({targetPlayerId:p.id,armyId:"AIR",roleId:"SOLDIER"}))}};
}
const views={};let sequence=0;
function bot(token,me){
  const socket=new WebSocket(`${ws}?token=${token}`);let busy=false;
  const act=()=>{const v=views[me],command=!busy&&v&&decide(v,me);if(!command)return;busy=true;
    socket.send(JSON.stringify({commandId:`robot-${me}-${++sequence}`,gameId:v.gameId,playerId:me,expectedGameVersion:v.gameVersion,command}));};
  socket.onmessage=e=>{
    const m=JSON.parse(e.data),v=m.type==="COMMAND_RESULT"?m.result.view:m.view;
    if(v&&v.gameVersion>=(views[me]?.gameVersion??0))views[me]=v;
    if(m.type==="COMMAND_RESULT"){busy=false;if(!m.result.ok&&!/CONFLICT/.test(`${m.result.code}${m.result.message}`)){console.error(me,m.result.message);return;}}
    act();
  };
  return socket;
}
const browser=await chromium.launch(process.env.ANT_CHROME?{executablePath:process.env.ANT_CHROME,args:["--no-sandbox"]}:{channel:"chrome"});
const sockets=[],problems=[];let page;
try{
  const host=await post("/lobby",{name:"Ana"}),code=host.lobby.code,seats=[];
  for(const name of ["Bruno","Chloé","David","Élise","Farid","Gaëlle","Hugo","Inès"]){const e=await post(`/lobby/${code}/join`,{name});seats.push(e);await post(`/lobby/${code}/ready`,{ready:true},e.token);}
  const started=await post(`/lobby/${code}/start`,{},host.token);assert.ok(started.gameId);
  page=await (await browser.newContext({viewport:{width:1280,height:900}})).newPage();page.setDefaultTimeout(10_000);
  page.on("pageerror",e=>problems.push(e.message));
  await page.addInitScript(()=>localStorage.setItem("ant-explication","vue"));
  await page.addInitScript(seat=>sessionStorage.setItem("ant-place",seat),JSON.stringify({code,token:host.token,playerId:started.you,name:"Ana",started:true}));
  await page.goto(url);
  const title=page.locator(".phase-header h1"),button=name=>page.getByRole("button",{name,exact:true}),results=page.locator(".round-results");
  const shot=async name=>{if(shots)await page.screenshot({path:join(shots,`${name}.png`),fullPage:true});};
  const choose=text=>page.locator(".panel.main label").filter({hasText:text}).first().click();
  const target=name=>page.locator(".targets [data-target]").filter({hasText:name}).click();
  // Two players confirming at the very same moment: the server takes one, the other asks again.
  const press=async(first,second)=>{for(let i=0;;i++)try{await button(first).click({timeout:500});await button(second).click({timeout:500});await button(first).waitFor({state:"hidden",timeout:1500});return;}catch(e){if(i===20)throw e;}};
  let moments=0;
  // Everyday choices: one press. The end of a round is shown in large, then closed by a tap.
  const once=async name=>{for(let i=0;;i++)try{await button(name).click({timeout:500});await button(name).waitFor({state:"hidden",timeout:1500});return;}catch(e){if(i===20)throw e;}};
  await title.getByText("Choix des missions").waitFor();await button("Choisir mes missions").click();
  await page.addLocatorHandler(page.locator(".moment:not(.reveal)"),async()=>{moments++;await page.locator(".moment:not(.reveal)").click({timeout:500}).catch(()=>{});});
  const card=page.locator("button.mission-card").first();
  assert.match(await card.innerText(),/[a-zé]{3,}.*\n(.*\n)?.*(Personnelle|Collective) · (Facile|Moyenne|Difficile) · \d PM/s);await shot("missions");
  const chosen=page.locator("button.mission-card").filter({hasText:"Personnelle"});await chosen.first().click();
  const other=page.locator('button.mission-card[aria-pressed="false"]');await other.first().click();
  // An open confirmation must survive the eight other players' choices.
  const version=async()=>Number((await page.getByText(/^Version de partie/).innerText()).match(/\d+/)[0]),before=await version();
  await button("Vérifier mes missions").click();
  for(const e of seats)sockets.push(bot(e.token,e.lobby.you));
  while(await version()<before+8)await page.waitForTimeout(20);
  await button("Confirmer mes missions").click({timeout:500});
  // Each step is answered once; the loop ends with the final ranking.
  let told=false,done="",round=()=>page.locator(".phase-header .phase").innerText();
  for(const end=Date.now()+100_000;;){
    if(Date.now()>end)throw new Error("GAME_TOO_LONG");
    const step=await title.textContent(),key=`${await round()} ${step}`,first=/MANCHE 1$/i.test(await round());
    if(step==="Partie terminée")break;
    if(key!==done){
      // Preparation goes by itself for a role without any power left: the results are then read at the market.
      if(!told&&/MANCHE 2$/i.test(await round())&&(step==="Préparation"||step==="Marché")){
          told=true;
          const text=await results.innerText();
          assert.match(text,/Vos résultats de la manche 1/);assert.match(text,/(Victoire|Défaite|Égalité)\s*Vous avez attaqué Chloé\./);
          assert.match(text,/(Victoire|Défaite|Égalité)\s*Bruno vous a attaqué\./);assert.doesNotMatch(text,/accus/i);
          await shot("resultats");
          await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
          if(shots&&await results.isVisible())await results.screenshot({path:join(shots,"resultats-mobile.png")});await page.setViewportSize({width:1280,height:900});
          await page.reload();await results.getByText("Vous avez attaqué Chloé.").waitFor({state:"attached"});continue;
      }
      if(step==="Préparation"){
        if(!await button("Terminer ma préparation").isEnabled({timeout:300}).catch(()=>false)){await page.waitForTimeout(30);continue;}
        await once("Terminer ma préparation");
      }else if(step==="Marché"){
        if(!await button("Passer mon tour").isEnabled().catch(()=>false)){await page.waitForTimeout(30);continue;}
        await button("Passer mon tour").click();
      }else if(step==="Opérations militaires"){
        await choose(first?"Attaque":"Exercice");
        if(first){await target("Chloé");await shot("action");}
        await once("Valider mon action");
      }else if(step==="Intervention du Stratège"){
        // The eight others already chose: only a Strategist has something to press, and nobody is ever asked to accuse.
        assert.equal(await page.getByRole("button",{name:/accusation/i}).count(),0);
        if(!await page.locator(".strategist-panel").count()){await page.waitForTimeout(30);continue;}
        await once("Passer mon intervention");
      }else if(step==="Instant de Vérité"){
        await page.locator(".truth-steps button").first().click();await page.locator(".moment").waitFor({state:"detached"});
        await shot("verite");
        await page.setViewportSize({width:390,height:664});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        if(shots)await page.screenshot({path:join(shots,"verite-mobile.png")});await page.setViewportSize({width:1280,height:900});
        assert.match(await results.innerText(),/manche 9/);
        // One player at a time: the second answer brings the next one.
        for(const name of ["Bruno","Chloé","David","Élise","Farid","Gaëlle","Hugo","Inès"]){await page.locator(".truth-rival h3").getByText(name).waitFor();await choose("Naval");await choose("Soldat");}
        if(shots){await button("Vérifier mes réponses").click();await shot("verite-recapitulatif");await button("Modifier mes choix").click();}
        await press("Vérifier mes réponses","Confirmer et verrouiller mes réponses");
      }else{await page.waitForTimeout(30);continue;}
      done=key;
    }
    await page.waitForTimeout(30);
  }
  assert.ok(moments>=8,`Fins de manche vues : ${moments}`);
  // The end is told one secret at a time, from the weakest army to the winner, once.
  const reveal=page.locator(".reveal");await reveal.getByText(/^Armée (navale|de)/).first().waitFor();await page.waitForTimeout(shots?1800:0);await shot("fin-armee");
  for(let i=0;i<3;i++)await page.locator(".reveal-next").click();await reveal.getByText(/^\d+e place$/).waitFor();
  for(let i=0;i<9&&!await reveal.getByText("Vainqueur").count();i++)await page.locator(".reveal-next").click();await reveal.getByText("Vainqueur").waitFor();await page.waitForTimeout(shots?1800:0);await shot("fin-vainqueur");
  if(shots){await page.setViewportSize({width:390,height:664});await page.screenshot({path:join(shots,"fin-vainqueur-mobile.png")});await page.setViewportSize({width:1280,height:900});}
  // Several winners can be level: one more tap for each.
  for(let i=0;i<9&&await reveal.count();i++)await page.locator(".reveal-next").click({timeout:2000}).catch(()=>{});await reveal.waitFor({state:"detached"});
  await button("Revoir la fin").click();await button("Passer").click();await reveal.waitFor({state:"detached"});
  if(shots)await page.screenshot({path:join(shots,"fin-boutons.png")});
  const ranking=await page.locator(".final-results").innerText();
  assert.match(ranking,/Missions : .+\((non accomplie|accomplie, \d PM)\)/);assert.doesNotMatch(ranking,/SOLDIER|LAND|M_[A-Z]+_\d/);await shot("fin");
  const text=await page.locator("main").innerText();assert.equal(await results.locator("details section").count(),8);assert.doesNotMatch(text,/PERSONAL|COLLECTIVE\b ·/);
  // Nobody else is told about the fight between Ana and Chloé.
  const david=views[seats[2].lobby.you];assert.deepEqual(david.own.roundResults[0].combats,[]);
  // The way out is always there: a finished game keeps no seat.
  if(shots){await page.setViewportSize({width:390,height:664});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(shots,"fin-boutons-mobile.png")});}
  await button("Revenir au menu").click();await button("Créer une partie").waitFor();assert.equal(await page.getByText("Vous avez une place dans la partie").count(),0);
  assert.deepEqual(problems,[]);console.log("Partie complète : neuf manches, OK");
}catch(error){console.error(problems,page&&(await page.locator("main").innerText().catch(()=>"")).slice(0,1500));if(shots&&page)await page.screenshot({path:join(shots,"echec.png"),fullPage:true}).catch(()=>{});throw error;}
finally{for(const s of sockets)s.close();await browser.close();}
