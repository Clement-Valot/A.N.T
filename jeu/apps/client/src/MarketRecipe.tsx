import React from "react";
import type {MarketRecipeView} from "../../../packages/protocol/src/index";
import {familyLabel,tierLabel} from "./labels";

type Ingredient=MarketRecipeView["branches"][number]["requirements"][number];
const ingredients={COMPONENT:"composant",WEAPON:"arme",HEAVY_WEAPON:"arme lourde",FORBIDDEN_ARSENAL:"arsenal interdit"};

/** Text presentation only: no selection, matching, budget or feasibility test. */
export function ingredientText(req:Ingredient):string {
  if(!req)return "Ingrédient indisponible.";
  switch(req.kind){
    case "ACTIVE_CARD":return `1 ${req.tier?ingredients[req.tier]:"construction"}${req.family?` ${familyLabel(req.family)}`:", de n’importe quelle armée"}`;
    case "SAME_FAMILY_WEAPONS":return Number.isFinite(req.count)?`${req.count} armes de même famille`:"Nombre d’armes indisponible.";
    case "EACH_ARMY_WEAPON":return "3 armes : une Air, une Naval et une Terre.";
    default:return "Ingrédient indisponible.";
  }
}

/** One short line for a market card. The full recipe is shown once the card is chosen. */
export function recipeSummary(recipe:MarketRecipeView|null|undefined):string {
  if(recipe===null)return "Sans prérequis";
  const branches=recipe?.branches;
  if(!Array.isArray(branches)||!branches.length)return "Données de recette indisponibles.";
  const short=(req:Ingredient)=>req.kind==="SAME_FAMILY_WEAPONS"?`${req.count} armes de même famille`:req.kind==="EACH_ARMY_WEAPON"?"3 armes, une par armée":`${req.tier?tierLabel(req.tier):"Carte"}${req.family?` ${familyLabel(req.family)}`:""}`;
  const text=branches.map(b=>Array.isArray(b?.requirements)&&b.requirements.length?b.requirements.map(short).join(" + "):"rien");
  return `Demande : ${text.length>2?`${text[0]}, ou ${text.length-1} autres recettes`:text.join(" ou ")}`;
}

export function MarketRecipe({recipe}:{recipe:MarketRecipeView|null|undefined}) {
  if(recipe===null)return <p className="market-recipe muted">Aucun prérequis.</p>;
  if(!recipe||!Array.isArray(recipe.branches)||!recipe.branches.length)return <p className="market-recipe muted">Données de recette indisponibles.</p>;
  return <details className="market-recipe">
    <summary>Ce qu’il faut pour la construire{recipe.branches.length>1?` · ${recipe.branches.length} possibilités`:""}</summary>
    {recipe.branches.map((branch,i)=><React.Fragment key={i}>
      {i>0&&<p className="market-recipe-or">OU</p>}
      <div className="market-recipe-branch">
        {Array.isArray(branch?.requirements)?branch.requirements.length?
          <ul>{branch.requirements.map((req,index)=><li key={index}>{ingredientText(req)}</li>)}</ul>:
          <p>Rien d’autre à fournir.</p>:
          <p>Ingrédients indisponibles.</p>}
      </div>
    </React.Fragment>)}
    {recipe.distinctActiveCards===true&&<p className="muted">Une même construction ne compte qu’une fois.</p>}
    {!!recipe.universalMatches?.length&&<p className="muted">Une construction universelle peut remplacer {recipe.universalMatches.map(familyLabel).join(", ")}.</p>}
  </details>;
}
