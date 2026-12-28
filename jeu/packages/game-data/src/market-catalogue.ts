import type { CardDefinition, CardTier } from "./index";

/** Historical workbook values, interpreted by the five LOCKED decisions of
 * 2026-10-27. Source text/names (including trailing spaces) are preserved.
 * No runtime registration, shuffle or mutation of a game occurs in this module.
 * See docs/market/CATALOGUE-SOURCE-9P.md and CATALOGUE-MAPPING.md.
 */
export interface CanonicalMarketCardDefinition extends CardDefinition {
  quantity9P: number;
  sourceRow: number;
}
export const CANONICAL_MARKET_SOURCE = Object.freeze({
  workbook: "A.N.T. (1).xlsx", sheet: "Liste des cartes",
  sha256: "B5E9BF173D61936ED4E77952602C260D1ED813476A8C69F944AF1C8BCEA9F566"
});

function freezeDeep<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
  return value;
}

export const CANONICAL_MARKET_CATALOGUE: readonly CanonicalMarketCardDefinition[] = freezeDeep([
  {"id":"ant_component_turboreacteur","name":"Turboréacteur","tier":"COMPONENT","cost":0,"pm":1,"families":["AIR"],"quantity9P":1,"sourceRow":35},
  {"id":"ant_component_aile_composite","name":"Aile composite","tier":"COMPONENT","cost":0,"pm":1,"families":["AIR"],"quantity9P":1,"sourceRow":36},
  {"id":"ant_component_avionique_embarquee","name":"Avionique embarquée","tier":"COMPONENT","cost":0,"pm":1,"families":["AIR"],"quantity9P":1,"sourceRow":37},
  {"id":"ant_component_train_d_atterrissage","name":"Train d'atterrissage","tier":"COMPONENT","cost":0,"pm":1,"families":["AIR"],"quantity9P":0,"sourceRow":38},
  {"id":"ant_component_siege_ejectable","name":"Siège éjectable","tier":"COMPONENT","cost":0,"pm":1,"families":["AIR"],"quantity9P":0,"sourceRow":39},
  {"id":"ant_component_helice_marine","name":"Hélice marine","tier":"COMPONENT","cost":0,"pm":1,"families":["NAVAL"],"quantity9P":1,"sourceRow":40},
  {"id":"ant_component_sonar_tactique","name":"Sonar tactique","tier":"COMPONENT","cost":0,"pm":1,"families":["NAVAL"],"quantity9P":1,"sourceRow":41},
  {"id":"ant_component_coque_blindee","name":"Coque blindée","tier":"COMPONENT","cost":0,"pm":1,"families":["NAVAL"],"quantity9P":1,"sourceRow":42},
  {"id":"ant_component_gouvernail_renforce","name":"Gouvernail renforcé","tier":"COMPONENT","cost":0,"pm":1,"families":["NAVAL"],"quantity9P":0,"sourceRow":43},
  {"id":"ant_component_pont_d_envol","name":"Pont d'envol","tier":"COMPONENT","cost":0,"pm":1,"families":["NAVAL"],"quantity9P":0,"sourceRow":44},
  {"id":"ant_component_chenilles_blindees","name":"Chenilles blindées","tier":"COMPONENT","cost":0,"pm":1,"families":["LAND"],"quantity9P":1,"sourceRow":45},
  {"id":"ant_component_canon_de_char","name":"Canon de char","tier":"COMPONENT","cost":0,"pm":1,"families":["LAND"],"quantity9P":1,"sourceRow":46},
  {"id":"ant_component_suspension_renforcee","name":"Suspension renforcée","tier":"COMPONENT","cost":0,"pm":1,"families":["LAND"],"quantity9P":1,"sourceRow":47},
  {"id":"ant_component_tourelle_motorisee","name":"Tourelle motorisée","tier":"COMPONENT","cost":0,"pm":1,"families":["LAND"],"quantity9P":0,"sourceRow":48},
  {"id":"ant_component_blindage_reactif","name":"Blindage réactif","tier":"COMPONENT","cost":0,"pm":1,"families":["LAND"],"quantity9P":0,"sourceRow":49},
  {"id":"ant_component_radar_longue_portee","name":"Radar longue portée","tier":"COMPONENT","cost":1,"pm":1,"families":["AIR","NAVAL"],"quantity9P":2,"sourceRow":50},
  {"id":"ant_component_missiles_de_croisiere","name":"Missiles de croisière","tier":"COMPONENT","cost":1,"pm":1,"families":["AIR","NAVAL"],"quantity9P":2,"sourceRow":51},
  {"id":"ant_component_paroi_etanche","name":"Paroi étanche","tier":"COMPONENT","cost":1,"pm":1,"families":["AIR","NAVAL"],"quantity9P":2,"sourceRow":52},
  {"id":"ant_component_systeme_anti_aerien","name":"Système anti-aérien","tier":"COMPONENT","cost":1,"pm":1,"families":["NAVAL","LAND"],"quantity9P":2,"sourceRow":53},
  {"id":"ant_component_chaine_blindee","name":"Chaîne blindée","tier":"COMPONENT","cost":1,"pm":1,"families":["NAVAL","LAND"],"quantity9P":2,"sourceRow":54},
  {"id":"ant_component_alliage_renforce","name":"Alliage renforcé","tier":"COMPONENT","cost":1,"pm":1,"families":["NAVAL","LAND"],"quantity9P":2,"sourceRow":55},
  {"id":"ant_component_systeme_de_visee","name":"Système de visée","tier":"COMPONENT","cost":1,"pm":1,"families":["LAND","AIR"],"quantity9P":2,"sourceRow":56},
  {"id":"ant_component_munitions_guidees","name":"Munitions guidées","tier":"COMPONENT","cost":1,"pm":1,"families":["LAND","AIR"],"quantity9P":2,"sourceRow":57},
  {"id":"ant_component_radar_tactique","name":"Radar tactique","tier":"COMPONENT","cost":1,"pm":1,"families":["LAND","AIR"],"quantity9P":2,"sourceRow":58},
  {"id":"ant_component_circuit_imprime","name":"Circuit imprimé","tier":"COMPONENT","cost":1,"pm":0,"families":["UNIVERSAL"],"quantity9P":12,"sourceRow":59},
  {"id":"ant_component_batterie_haute_capacite","name":"Batterie haute capacité","tier":"COMPONENT","cost":1,"pm":0,"families":["UNIVERSAL"],"quantity9P":12,"sourceRow":60},
  {"id":"ant_component_reserve_de_munitions","name":"Réserve de munitions","tier":"COMPONENT","cost":1,"pm":0,"families":["UNIVERSAL"],"quantity9P":12,"sourceRow":61},
  {"id":"ant_weapon_chasseur_intercepteur","name":"Chasseur Intercepteur","tier":"WEAPON","cost":1,"pm":2,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":1,"sourceRow":66},
  {"id":"ant_weapon_bombardier_tactique","name":"Bombardier Tactique","tier":"WEAPON","cost":1,"pm":2,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":1,"sourceRow":67},
  {"id":"ant_weapon_helicoptere_d_attaque","name":"Hélicoptère d'Attaque","tier":"WEAPON","cost":1,"pm":2,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":1,"sourceRow":68},
  {"id":"ant_weapon_drone_de_combat","name":"Drone de Combat","tier":"WEAPON","cost":1,"pm":2,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":0,"sourceRow":69},
  {"id":"ant_weapon_avion_de_guerre_electronique","name":"Avion de Guerre Électronique","tier":"WEAPON","cost":1,"pm":2,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":0,"sourceRow":70},
  {"id":"ant_weapon_fregate_lance_missiles","name":"Frégate Lance-Missiles","tier":"WEAPON","cost":1,"pm":2,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":1,"sourceRow":71},
  {"id":"ant_weapon_sous_marin_d_attaque","name":"Sous-Marin d'Attaque","tier":"WEAPON","cost":1,"pm":2,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":1,"sourceRow":72},
  {"id":"ant_weapon_destroyer","name":"Destroyer","tier":"WEAPON","cost":1,"pm":2,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":1,"sourceRow":73},
  {"id":"ant_weapon_corvette_rapide","name":"Corvette Rapide","tier":"WEAPON","cost":1,"pm":2,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":0,"sourceRow":74},
  {"id":"ant_weapon_porte_avions_leger","name":"Porte-Avions Léger","tier":"WEAPON","cost":1,"pm":2,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":0,"sourceRow":75},
  {"id":"ant_weapon_char_de_combat","name":"Char de Combat","tier":"WEAPON","cost":1,"pm":2,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":1,"sourceRow":76},
  {"id":"ant_weapon_vehicule_blinde","name":"Véhicule Blindé","tier":"WEAPON","cost":1,"pm":2,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":1,"sourceRow":77},
  {"id":"ant_weapon_batterie_d_artillerie","name":"Batterie d'Artillerie","tier":"WEAPON","cost":1,"pm":2,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":1,"sourceRow":78},
  {"id":"ant_weapon_lance_roquettes_multiple","name":"Lance-Roquettes Multiple","tier":"WEAPON","cost":1,"pm":2,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":0,"sourceRow":79},
  {"id":"ant_weapon_escadron_de_drones_terrestres","name":"Escadron de Drones Terrestres","tier":"WEAPON","cost":1,"pm":2,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":0,"sourceRow":80},
  {"id":"ant_weapon_missile_anti_navire","name":"Missile Anti-Navire","tier":"WEAPON","cost":2,"pm":2,"families":["AIR","NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":2,"sourceRow":81},
  {"id":"ant_weapon_patrouilleur_aerien","name":"Patrouilleur Aérien","tier":"WEAPON","cost":2,"pm":2,"families":["AIR","NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":1,"sourceRow":82},
  {"id":"ant_weapon_helicoptere_embarque","name":"Hélicoptère Embarqué","tier":"WEAPON","cost":2,"pm":2,"families":["AIR","NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]}]},"quantity9P":1,"sourceRow":83},
  {"id":"ant_weapon_canon_lourd","name":"Canon Lourd","tier":"WEAPON","cost":2,"pm":2,"families":["NAVAL","LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":2,"sourceRow":84},
  {"id":"ant_weapon_vehicule_amphibie","name":"Véhicule Amphibie","tier":"WEAPON","cost":2,"pm":2,"families":["NAVAL","LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":1,"sourceRow":85},
  {"id":"ant_weapon_missile_de_croisiere","name":"Missile de Croisière","tier":"WEAPON","cost":2,"pm":2,"families":["NAVAL","LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]}]},"quantity9P":1,"sourceRow":86},
  {"id":"ant_weapon_missile_tactique","name":"Missile Tactique","tier":"WEAPON","cost":2,"pm":2,"families":["LAND","AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":2,"sourceRow":87},
  {"id":"ant_weapon_drone_de_reconnaissance","name":"Drone de Reconnaissance","tier":"WEAPON","cost":2,"pm":2,"families":["LAND","AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":1,"sourceRow":88},
  {"id":"ant_weapon_systeme_sol_air_mobile","name":"Système Sol-Air Mobile","tier":"WEAPON","cost":2,"pm":2,"families":["LAND","AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"AIR"}]}]},"quantity9P":1,"sourceRow":89},
  {"id":"ant_weapon_drone_autonome","name":"Drone Autonome","tier":"WEAPON","cost":2,"pm":2,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":2,"sourceRow":90},
  {"id":"ant_weapon_missile_guide","name":"Missile Guidé","tier":"WEAPON","cost":2,"pm":2,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":2,"sourceRow":91},
  {"id":"ant_weapon_systeme_de_guerre_electronique","name":"Système de Guerre Électronique","tier":"WEAPON","cost":2,"pm":2,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":2,"sourceRow":92},
  {"id":"ant_heavy_bombardier_furtif","name":"Bombardier Furtif","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":1,"sourceRow":98},
  {"id":"ant_heavy_chasseur_dominant","name":"Chasseur Dominant","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":0,"sourceRow":99},
  {"id":"ant_heavy_plateforme_aerienne","name":"Plateforme Aérienne","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":0,"sourceRow":100},
  {"id":"ant_heavy_croiseur_lance_missiles","name":"Croiseur Lance-Missiles","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":1,"sourceRow":101},
  {"id":"ant_heavy_sous_marin_fantome","name":"Sous-marin Fantôme","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":0,"sourceRow":102},
  {"id":"ant_heavy_cuirrase_moderne","name":"Cuirrasé Moderne","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":0,"sourceRow":103},
  {"id":"ant_heavy_char_de_rupture","name":"Char de Rupture","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":1,"sourceRow":104},
  {"id":"ant_heavy_canon_de_siege","name":"Canon de Siège ","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":0,"sourceRow":105},
  {"id":"ant_heavy_forteresse_blindee","name":"Forteresse Blindée","tier":"HEAVY_WEAPON","cost":3,"pm":4,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":0,"sourceRow":106},
  {"id":"ant_heavy_force_expeditionnaire","name":"Force Expéditionnaire","tier":"HEAVY_WEAPON","cost":3,"pm":3,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"UNIVERSAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"UNIVERSAL"}]}]},"quantity9P":2,"sourceRow":107},
  {"id":"ant_heavy_intercepteur_generalise","name":"Intercepteur Généralisé ","tier":"HEAVY_WEAPON","cost":3,"pm":3,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"UNIVERSAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"UNIVERSAL"}]}]},"quantity9P":2,"sourceRow":108},
  {"id":"ant_heavy_systeme_de_defense_integree","name":"Système de Défense Intégrée","tier":"HEAVY_WEAPON","cost":3,"pm":3,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"UNIVERSAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT","family":"UNIVERSAL"}]}]},"quantity9P":2,"sourceRow":109},
  {"id":"ant_heavy_hydravion_d_assaut","name":"Hydravion d'Assaut","tier":"HEAVY_WEAPON","cost":4,"pm":4,"families":["AIR","NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":2,"sourceRow":110},
  {"id":"ant_heavy_escadron_amphibie","name":"Escadron Amphibie","tier":"HEAVY_WEAPON","cost":4,"pm":4,"families":["AIR","NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":1,"sourceRow":111},
  {"id":"ant_heavy_blinde_amphibie","name":"Blindé Amphibie","tier":"HEAVY_WEAPON","cost":4,"pm":4,"families":["NAVAL","LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":2,"sourceRow":112},
  {"id":"ant_heavy_lance_missiles_littoral","name":"Lance-Missiles Littoral","tier":"HEAVY_WEAPON","cost":4,"pm":4,"families":["NAVAL","LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":1,"sourceRow":113},
  {"id":"ant_heavy_drone_de_soutien","name":"Drone de Soutien","tier":"HEAVY_WEAPON","cost":4,"pm":4,"families":["LAND","AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":2,"sourceRow":114},
  {"id":"ant_heavy_char_aeroporte","name":"Char Aéroporté","tier":"HEAVY_WEAPON","cost":4,"pm":4,"families":["LAND","AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]}]},"quantity9P":1,"sourceRow":115},
  {"id":"ant_forbidden_armageddon","name":"Armageddon","tier":"FORBIDDEN_ARSENAL","cost":3,"pm":5,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]}]},"quantity9P":1,"sourceRow":121},
  {"id":"ant_forbidden_virus_de_guerre","name":"Virus de Guerre","tier":"FORBIDDEN_ARSENAL","cost":3,"pm":5,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]}]},"quantity9P":1,"sourceRow":122},
  {"id":"ant_forbidden_arme_climatique","name":"Arme Climatique","tier":"FORBIDDEN_ARSENAL","cost":3,"pm":5,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]}]},"quantity9P":1,"sourceRow":123},
  {"id":"ant_forbidden_ogive_nucleaire","name":"Ogive Nucléaire ","tier":"FORBIDDEN_ARSENAL","cost":2,"pm":6,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":1,"sourceRow":124},
  {"id":"ant_forbidden_jugement_dernier","name":"Jugement Dernier ","tier":"FORBIDDEN_ARSENAL","cost":0,"pm":10,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"EACH_ARMY_WEAPON"}]}]},"quantity9P":1,"sourceRow":125},
  {"id":"ant_forbidden_charge_cobalt","name":"Charge Cobalt ","tier":"FORBIDDEN_ARSENAL","cost":1,"pm":8,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":1,"sourceRow":126},
  {"id":"ant_forbidden_lame_de_dieu","name":"Lame de Dieu","tier":"FORBIDDEN_ARSENAL","cost":0,"pm":10,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"SAME_FAMILY_WEAPONS","count":3}]}]},"quantity9P":1,"sourceRow":127},
  {"id":"ant_forbidden_charge_exterminatrice","name":"Charge Exterminatrice","tier":"FORBIDDEN_ARSENAL","cost":2,"pm":6,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":1,"sourceRow":128},
  {"id":"ant_forbidden_canon_orbital","name":"Canon Orbital","tier":"FORBIDDEN_ARSENAL","cost":2,"pm":6,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":1,"sourceRow":129},
  {"id":"ant_forbidden_bombe_thermobarique","name":"Bombe Thermobarique","tier":"FORBIDDEN_ARSENAL","cost":0,"pm":10,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":0,"sourceRow":130},
  {"id":"ant_forbidden_arsenal_chimerique","name":"Arsenal Chimérique ","tier":"FORBIDDEN_ARSENAL","cost":1,"pm":8,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":0,"sourceRow":131},
  {"id":"ant_forbidden_satellite_exterminateur","name":"Satellite Exterminateur ","tier":"FORBIDDEN_ARSENAL","cost":2,"pm":6,"families":["UNIVERSAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"COMPONENT"},{"kind":"ACTIVE_CARD","tier":"WEAPON"},{"kind":"ACTIVE_CARD","tier":"WEAPON"}]}]},"quantity9P":0,"sourceRow":132},
  {"id":"ant_forbidden_reseau_omniscient","name":"Réseau Omniscient","tier":"FORBIDDEN_ARSENAL","cost":3,"pm":5,"families":["LAND"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"LAND"}]}]},"quantity9P":0,"sourceRow":133},
  {"id":"ant_forbidden_nuee_autonome","name":"Nuée Autonome","tier":"FORBIDDEN_ARSENAL","cost":3,"pm":5,"families":["NAVAL"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"NAVAL"}]}]},"quantity9P":0,"sourceRow":134},
  {"id":"ant_forbidden_marteau_celeste","name":"Marteau Céleste ","tier":"FORBIDDEN_ARSENAL","cost":3,"pm":5,"families":["AIR"],"recipe":{"branches":[{"requirements":[{"kind":"ACTIVE_CARD","tier":"HEAVY_WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"COMPONENT"}]},{"requirements":[{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"},{"kind":"ACTIVE_CARD","tier":"WEAPON","family":"AIR"}]}]},"quantity9P":0,"sourceRow":135},
] satisfies CanonicalMarketCardDefinition[]);

/** A physical instance is only an ID and a definition reference. It is neither
 * a visible Market slot nor a constructed card/stack owned by a player.
 */
export interface MarketCardInstance { id: string; definitionId: string }
export interface Mvp9MarketDeck {
  instances: MarketCardInstance[];
  decks: Record<CardTier, string[]>;
}

/** Fresh, deterministic physical IDs in source-row order, numbered from 1.
 * Zero-quantity definitions stay in the catalogue but produce no instances.
 * Composition only: no shuffle, distribution or game-state installation.
 */
export function buildMvp9MarketDeck(): Mvp9MarketDeck {
  const instances: MarketCardInstance[] = [];
  const decks: Record<CardTier, string[]> = { COMPONENT: [], WEAPON: [], HEAVY_WEAPON: [], FORBIDDEN_ARSENAL: [] };
  for (const definition of CANONICAL_MARKET_CATALOGUE) {
    for (let copy = 1; copy <= definition.quantity9P; copy++) {
      const id = definition.id + "#" + copy;
      instances.push({ id, definitionId: definition.id });
      decks[definition.tier].push(id);
    }
  }
  return { instances, decks };
}
