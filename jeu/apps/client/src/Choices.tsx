import React from "react";

/** One choice among a few, all visible at once: quicker to tap than a drop-down list. */
export function Choices({name,value,options,onChange,labelledBy,disabled=false}:{name:string;value:string;options:readonly (readonly [string,string])[];onChange:(value:string)=>void;labelledBy?:string;disabled?:boolean}){
  return <div className="target-tiles" role="radiogroup" {...(labelledBy?{"aria-labelledby":labelledBy}:{})}>
    {options.map(([id,label])=><label key={id} className={`target-tile${value===id?" target-tile-on":""}`}>
      <input type="radio" name={name} value={id} checked={value===id} disabled={disabled} onChange={()=>onChange(id)}/>{label}</label>)}
  </div>;
}
