import type {RoleId} from "../../../packages/protocol/src/index";

/** when: the step where the power is used, in the words shown on screen. */
export type RolePower={name:string;when:"Toujours actif"|"Missions"|"Préparation"|"Marché"|"Opérations"|"Après les opérations";times:string;text:readonly string[]};
export type RoleGuide={brief:string;powers:readonly RolePower[];bonus:string};
/** The rules of game-core, told in full to the player who holds the role. Nothing is decided here: update both together. */
export const ROLE_GUIDES:Readonly<Record<RoleId,RoleGuide>>={
  SOLDIER:{brief:"Vous êtes le plus fort au combat.",powers:[
    {name:"Entraînement",when:"Toujours actif",times:"Toute la partie",text:["Vous avez +1 Force dans tous vos combats, en attaque comme en défense. Vous n’avez rien à faire."]},
    {name:"Attaque renforcée",when:"Opérations",times:"1 fois par partie",text:["Votre attaque gagne +2 Force de plus. Elle coûte 1 énergie, comme une attaque normale."]}
  ],bonus:"+3 PM si vous finissez avec au moins 2 victoires et 1 défaite au maximum."},
  DIPLOMAT:{brief:"Vous protégez les autres, ou vous-même.",powers:[
    {name:"Protection",when:"Préparation",times:"1 fois par partie",text:["Choisissez un joueur, ou vous-même. Pendant cette manche, toutes les attaques contre lui perdent 2 Force."]},
    {name:"Bons contacts",when:"Toujours actif",times:"1 fois par partie",text:["Le premier renseignement que vous recevez vous rapporte aussi 1 pièce."]}
  ],bonus:"+3 PM si aucun joueur de votre armée ne vous a attaqué de toute la partie."},
  SPY:{brief:"Vous découvrez les secrets, et vous protégez les vôtres.",powers:[
    {name:"Réseau clandestin",when:"Préparation",times:"2 fois par partie, 1 par manche",text:["Espionnez l’armée, le rôle ou la puissance d’un adversaire, sans dépenser d’énergie. La réponse arrive en fin de manche.","Vous gardez votre opération militaire normale. Vous ne pouvez pas viser deux fois le même joueur."]},
    {name:"Contre-renseignement",when:"Préparation",times:"1 fois par partie",text:["Protégez un joueur, ou vous-même : le premier espionnage contre lui échoue pendant cette manche."]}
  ],bonus:"+3 PM si, à l’Instant de Vérité, un seul joueur au maximum devine que vous êtes l’Espion."},
  DOUBLE_AGENT:{brief:"Vous trompez ceux qui espionnent.",powers:[
    {name:"Couverture",when:"Préparation",times:"2 fois par partie, 1 par manche",text:["Choisissez de cacher votre armée ou votre rôle. Le premier joueur qui l’espionne pendant cette manche reçoit une fausse réponse."]},
    {name:"Désinformation",when:"Préparation",times:"1 fois par partie",text:["Même effet, mais sur un autre joueur : le premier qui espionne son armée, ou son rôle, reçoit une fausse réponse pendant cette manche."]}
  ],bonus:"+2 PM si moins de la moitié des joueurs devinent votre armée à l’Instant de Vérité, et +1 PM de plus si personne ne la trouve."},
  MECHANIC:{brief:"Vous construisez moins cher et plus vite.",powers:[
    {name:"Récupération",when:"Marché",times:"2 fois par partie",text:["Vos deux premiers composants payants coûtent 1 pièce de moins. La réduction est automatique."]},
    {name:"Bricolage",when:"Marché",times:"1 fois par partie",text:["Achetez une arme, ou une arme lourde, alors qu’il vous manque une des cartes demandées. Les autres restent obligatoires.","Cela ne marche pas quand une seule carte est demandée, ni pour l’arsenal interdit."]}
  ],bonus:"+3 PM si vous construisez trois armes de la même armée, ou une arme Air, une Mer et une Terre."},
  STRATEGIST:{brief:"Vous prévoyez vos achats et vous arrêtez une attaque.",powers:[
    {name:"Achat planifié",when:"Préparation",times:"3 fois par partie, 1 par manche",text:["Choisissez une carte visible au marché. Si vous l’achetez pendant cette manche, elle vous coûte 1 pièce de moins.","Si un autre l’achète avant vous, l’utilisation est perdue."]},
    {name:"Annulation",when:"Après les opérations",times:"1 fois par partie",text:["Quand des attaques sont révélées, vous pouvez en annuler une. Vous voyez qui attaque qui avant de choisir."]}
  ],bonus:"+3 PM si l’attaque que vous avez annulée aurait été gagnée."},
  GENERAL:{brief:"Vous donnez des ordres, sans que l’on sache que c’est vous.",powers:[
    {name:"Ordre public",when:"Préparation",times:"1 fois par manche",text:["Donnez une consigne à tous : attaquer, défendre, espionner ou s’exercer. Votre nom n’apparaît pas.","Si au moins un joueur de votre armée la suit, vous gagnez 1 Commandement."]}
  ],bonus:"+1 PM tous les 2 Commandements, 3 PM au maximum."},
  SABOTEUR:{brief:"Vous gênez les achats et vous abîmez les armes.",powers:[
    {name:"Saboter une construction",when:"Préparation",times:"3 jetons en tout, 1 par manche",text:["Une construction de l’adversaire, tirée au hasard, perd 2 Force tant qu’il ne paie pas 1 pièce pour la réparer.","S’il n’a encore rien construit, le jeton est perdu."]},
    {name:"Saboter le marché",when:"Préparation",times:"Mêmes jetons, 2 fois au maximum",text:["Choisissez une carte visible, ou un joueur : l’achat coûtera 1 pièce de plus.","Une carte reste sabotée jusqu’à son achat. Un joueur ne l’est que pendant cette manche."]}
  ],bonus:"+3 PM si l’un de vos sabotages empêche une victoire en combat."},
  INTEL_OFFICER:{brief:"Vous choisissez mieux vos missions.",powers:[
    {name:"Quatrième dossier",when:"Missions",times:"Au début",text:["Vous choisissez vos deux missions parmi quatre, au lieu de trois."]},
    {name:"Changer de mission",when:"Préparation",times:"1 fois par partie",text:["Remplacez une mission que vous n’avez pas encore accomplie par une autre."]}
  ],bonus:"+3 PM si vous accomplissez vos deux missions."}
};
