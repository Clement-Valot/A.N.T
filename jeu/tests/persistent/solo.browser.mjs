// One person and eight automatic players, from the home page to the third round.
// Needs the persistent server and client already running (see M5.1 guide):
//   node tests/persistent/solo.browser.mjs [screenshot folder]
// ANT_JOUEURS=6 plays at the smaller table.
import assert from "node:assert/strict";
import {join} from "node:path";
import {chromium} from "@playwright/test";
const url=process.env.ANT_JEU_URL??"http://127.0.0.1:5175",shots=process.argv[2],seats=Number(process.env.ANT_JOUEURS??9);
const browser=await chromium.launch(process.env.ANT_CHROME?{executablePath:process.env.ANT_CHROME,args:["--no-sandbox"]}:{channel:"chrome"});
const page=await browser.newPage({viewport:{width:390,height:844}}),problems=[];page.setDefaultTimeout(10_000);page.on("pageerror",e=>problems.push(e.message));
const button=name=>page.getByRole("button",{name,exact:true}),title=page.locator(".phase-header h1"),began=Date.now();
const shot=async name=>{if(shots)await page.screenshot({path:join(shots,`${name}.png`),fullPage:true});};
const press=async(first,second)=>{for(let i=0;;i++)try{await button(first).click({timeout:500});await button(second).click({timeout:500});await button(first).waitFor({state:"hidden",timeout:1500});return;}catch(e){if(i===10)throw e;}};
// Everyday choices: one press.
const once=async name=>{for(let i=0;;i++)try{await button(name).click({timeout:500});await button(name).waitFor({state:"hidden",timeout:1500});return;}catch(e){if(i===20)throw e;}};
try{
  await page.goto(url);
  // First visit: the explanation opens by itself, once.
  for(let i=0;i<5;i++)await button("Suivant").click();await button("C’est compris").click();await page.locator(".tuto").waitFor({state:"detached"});await page.reload();assert.equal(await page.locator(".tuto").count(),0);
  await page.getByLabel("Votre pseudo").fill("Ana");await button("Créer une partie").click();
  if(seats===6)await page.getByRole("radio",{name:/6 joueurs/}).click();
  await button("Compléter avec des joueurs automatiques").click();
  await page.getByText("Tout le monde est prêt. Vous pouvez lancer.").waitFor();assert.equal(await page.getByText("Automatique",{exact:true}).count(),seats-1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await shot("salle-robots");
  await button("Lancer la partie").click();await title.getByText("Choix des missions").waitFor();
  // My role is told in full once, before the missions.
  await page.locator(".role-dialog").getByText("Bonus de fin de partie").waitFor();await shot("role");await button("Choisir mes missions").click();await page.reload();await title.getByText("Choix des missions").waitFor();assert.equal(await page.locator(".role-dialog").count(),0);
  const cards=page.locator("button.mission-card").filter({hasText:"Personnelle"});await cards.first().click();await page.locator('button.mission-card[aria-pressed="false"]').first().click();
  await press("Vérifier mes missions","Confirmer mes missions");
  for(const round of [1,2]){
    await page.locator(".phase-header .phase").filter({hasText:new RegExp(`Manche ${round}$`,"i")}).waitFor({state:"attached"});await title.getByText(/Préparation|Marché/).waitFor();
    if(round===1){
      await button("Aide du jeu").click();await page.locator(".help").getByText("En ce moment").waitFor();await shot("aide");await button("Fermer l’aide").click();
      // Only during Preparation, which goes by itself for a role without any power.
      if(await title.textContent()==="Préparation"&&await page.locator(".role-recall").count()){await page.locator(".role-recall").click();await button("Fermer").click();}
      // The menu: one switch for the sounds, no music during a game, then the way out and back to the same seat.
      await button("Menu").click();assert.deepEqual(await page.locator("#menu").locator("xpath=ancestor::dialog").getByRole("switch").evaluateAll(l=>l.map(e=>e.closest("label").querySelector("strong").textContent)),["Bruits"]);await shot("menu");await button("Revenir au menu général").click();
      await page.getByText("Vous avez une place dans la partie").waitFor();await shot("retour-accueil");await button("Reprendre ma place").click();await title.getByText(/Préparation|Marché/).waitFor();
    }
    if(round===2){await page.locator(".moment").waitFor();await shot("fin-de-manche");await page.locator(".moment").click();await page.locator(".moment").waitFor({state:"detached"});await page.getByRole("heading",{name:"Vos résultats de la manche 1"}).waitFor();await shot("manche-2-robots");}
    // Without any power to use, the step goes by itself.
    if(await title.textContent()==="Préparation"&&await button("Terminer ma préparation").isEnabled({timeout:500}).catch(()=>false))await once("Terminer ma préparation");
    await title.getByText("Marché").waitFor();const market=Date.now();await page.locator(".topbar .clock").waitFor();
    if(shots&&round===1)await shot("marche");
    while(await title.textContent()==="Marché"){if(await button("Passer mon tour").isEnabled().catch(()=>false))await button("Passer mon tour").click({timeout:500}).catch(()=>{});await page.waitForTimeout(50);}
    console.log(`Marché manche ${round} : ${Math.round((Date.now()-market)/1000)} s`);
    await page.locator(".action-tile").filter({hasText:"Attaque"}).click();await shot("cible");await page.locator(".targets [data-target]").first().click();
    await once("Valider mon action");
    // Straight to the end of the round, unless I am the Strategist and somebody attacks.
    for(const next=new RegExp(`Manche ${round+1}$`,"i");!next.test(await page.locator(".phase-header .phase").textContent());await page.waitForTimeout(50))if(await page.locator(".strategist-panel fieldset").count())await once("Passer mon intervention");
  }
  await page.locator(".phase-header .phase").filter({hasText:/Manche 3$/i}).waitFor({state:"attached"});
  assert.deepEqual(problems,[]);console.log(`Partie seul avec ${seats-1} robots : OK (${Math.round((Date.now()-began)/1000)} s)`);
}catch(error){console.error(problems,(await page.locator("main").innerText().catch(()=>"")).slice(0,1200));throw error;}
finally{await browser.close();}
