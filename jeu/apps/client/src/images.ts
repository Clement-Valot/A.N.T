/** Pictures of the game. Vite needs each address written in full. */
export const IMAGES={
  map:new URL("./images/carte.webp",import.meta.url).href,
  mapGarden:new URL("./images/carte-jardin.webp",import.meta.url).href,
  mapStaff:new URL("./images/carte-etat-major.webp",import.meta.url).href,
  soldier:new URL("./images/soldat.webp",import.meta.url).href,
  logo:new URL("./images/logo.webp",import.meta.url).href,
  jet:new URL("./images/avion.webp",import.meta.url).href,
  tank:new URL("./images/char.webp",import.meta.url).href,
  crateUnknown:new URL("./images/caisse-inconnue.webp",import.meta.url).href,
  COMPONENT:new URL("./images/caisse-composant.webp",import.meta.url).href,
  WEAPON:new URL("./images/caisse-arme.webp",import.meta.url).href,
  HEAVY_WEAPON:new URL("./images/caisse-lourde.webp",import.meta.url).href,
  FORBIDDEN_ARSENAL:new URL("./images/caisse-interdite.webp",import.meta.url).href
} as const;
