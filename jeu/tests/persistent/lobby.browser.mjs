// Nine real browsers sessions, from the home page to the running game and back.
// Needs the persistent server and client already running (see M5.1 guide):
//   node tests/persistent/lobby.browser.mjs [screenshot folder]
import assert from "node:assert/strict";
import {join} from "node:path";
import {chromium} from "@playwright/test";
const url=process.env.ANT_JEU_URL??"http://127.0.0.1:5175",shots=process.argv[2];
const browser=await chromium.launch(process.env.ANT_CHROME?{executablePath:process.env.ANT_CHROME,args:["--no-sandbox"]}:{channel:"chrome"});
const problems=[];
const open=async(viewport={width:1280,height:900})=>{
  const page=await (await browser.newContext({viewport,permissions:["clipboard-read","clipboard-write"]})).newPage();
  await page.addInitScript(()=>localStorage.setItem("ant-explication","vue"));page.on("pageerror",e=>problems.push(e.message));page.setDefaultTimeout(10_000);return page;
};
const shot=async(page,name)=>{if(shots)await page.screenshot({path:join(shots,`${name}.png`),fullPage:true});};
const button=(page,name)=>page.getByRole("button",{name,exact:true});
const fits=async page=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,"no sideways scrolling");
try{
  const host=await open();await host.goto(url);await shot(host,"accueil");
  await host.getByLabel("Votre pseudo").fill("Ana");await button(host,"Créer une partie").click();
  await button(host,"Copier le lien d’invitation").click();await host.getByText("Lien copié.").waitFor();
  const link=await host.evaluate(()=>navigator.clipboard.readText());assert.match(link,/#partie=[A-Z0-9]{6}$/);
  const guests=[];
  for(const name of ["Bruno","Chloé","David","Élise","Farid","Gaëlle","Hugo","Inès"]){
    const page=await open(guests.length?undefined:{width:390,height:844});await page.goto(link);
    if(!guests.length){await fits(page);await shot(page,"invitation-mobile");}
    await page.getByLabel("Votre pseudo").fill(name);await button(page,"Rejoindre la partie").click();
    await button(page,"Je suis prêt").waitFor();guests.push(page);
  }
  const tenth=await open();await tenth.goto(link);await tenth.getByLabel("Votre pseudo").fill("Zoé");await button(tenth,"Rejoindre la partie").click();
  await tenth.getByText("Cette partie est complète.").waitFor();
  // Reload in the waiting room keeps the seat.
  await guests[0].reload();await button(guests[0],"Je suis prêt").waitFor();
  // The host removes one player, who is told and can come back.
  await button(host,"Retirer Inès").click();await guests[7].getByText("Vous n’êtes plus dans cette partie.").waitFor();
  await guests[7].getByLabel("Votre pseudo").fill("Inès");await guests[7].getByLabel("Code de la partie").fill(link.slice(-6));await button(guests[7],"Rejoindre la partie").click();
  for(const page of guests.slice(1))await button(page,"Je suis prêt").click();
  await host.getByText("En attente de : Bruno.").waitFor();assert.equal(await button(host,"Lancer la partie").isDisabled(),true);
  await shot(host,"attente-hote");await fits(guests[0]);await shot(guests[0],"attente-mobile");
  await button(guests[0],"Je suis prêt").click();await host.getByText("Tout le monde est prêt. Vous pouvez lancer.").waitFor();
  await button(host,"Lancer la partie").click();
  for(const page of [host,...guests]){await page.getByText("Connecté — session synchronisée").waitFor();await button(page,"Choisir mes missions").click();}
  assert.equal(await host.getByText("Chloé",{exact:false}).count()>0,true);await shot(host,"partie");
  // Reload during the game reconnects without typing anything.
  await guests[3].reload();await guests[3].getByText("Connecté — session synchronisée").waitFor();
  // Home then resume.
  await guests[4].locator(".my-profile").click();await button(guests[4],"Revenir à l’accueil").click();await button(guests[4],"Reprendre ma place").click();await guests[4].getByText("Connecté — session synchronisée").waitFor();
  assert.deepEqual(problems,[]);console.log("Lobby : neuf navigateurs, OK");
}catch(error){console.error(problems);for(const c of browser.contexts())for(const p of c.pages()){const t=(await p.locator("main").innerText().catch(()=>"")).slice(0,300);if(t)console.error("---",t);}throw error;}
finally{await browser.close();}
