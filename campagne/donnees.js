// Données de la campagne : traits, opérations (missions 3D enchaînées), améliorations et événements entre deux opérations.
import { EQUIPE } from '../jeu/config.js';
export { EQUIPE };

// ---------- traits ----------
// precision / pv / vitesse / sommation : effets en mission 3D ; risque : multiplie le risque de mourir quand l'agent tombe
export const TRAITS = {
  courageux: { nom: 'Courageux', desc: 'Ne recule devant rien : +10 PV.', pv: 10, couleur: '#f2c14e' },
  lache: { nom: 'Lâche', desc: 'Hésite sous le feu : précision −8 %.', precision: .92, couleur: '#c77' },
  fin_tireur: { nom: 'Fin tireur', desc: 'Précision +12 %.', precision: 1.12, couleur: '#52b788' },
  maladroit: { nom: 'Maladroit', desc: 'Précision −10 %.', precision: .9, couleur: '#c77' },
  costaud: { nom: 'Costaud', desc: 'Encaisse plus de coups : +20 PV.', pv: 20, couleur: '#4ea8de' },
  impulsif: { nom: 'Impulsif', desc: 'Plus rapide (+5 %), mais meurt plus souvent quand il tombe.', vitesse: 1.05, risque: 1.4, couleur: '#e76f51' },
  prudent: { nom: 'Prudent', desc: 'Survit plus souvent quand il tombe.', risque: .6, couleur: '#8ecae6' },
  diplomate: { nom: 'Diplomate', desc: 'Sommations plus efficaces (+10 %).', sommation: .1, couleur: '#9b5de5' },
  cupide: { nom: 'Cupide', desc: "Aime un peu trop l'argent : réclame des primes.", couleur: '#d4a373' },
  veteran: { nom: 'Vétéran', desc: 'A tout vu : +10 PV, précision +4 %.', pv: 10, precision: 1.04, couleur: '#f2c14e' },
  charismatique: { nom: 'Charismatique', desc: 'Sommations +5 %. Rassure les recrues.', sommation: .05, couleur: '#ffd166' },
  rapide: { nom: 'Rapide', desc: 'Se déplace 10 % plus vite.', vitesse: 1.1, couleur: '#90e0ef' },
  traumatise: { nom: 'Traumatisé', desc: 'Hanté par une opération : précision −8 %.', precision: .92, acquis: true, couleur: '#888' },
  heros: { nom: 'Héros', desc: 'Décoré pour bravoure : +10 PV, précision +5 %.', pv: 10, precision: 1.05, acquis: true, couleur: '#ffd700' },
};
export const TRAITS_DEPART = {
  chef: ['veteran', 'charismatique'], assaut: ['courageux', 'impulsif'], tireur_elite: ['fin_tireur', 'prudent'], bouclier: ['costaud', 'courageux'],
  medecin: ['prudent', 'diplomate'], technicien: ['rapide', 'cupide'], negociateur: ['diplomate', 'charismatique'], maitre_chien: ['rapide', 'lache'],
};
// traits qu'une recrue ou un agent qui monte de niveau peut obtenir
export const TRAITS_POSITIFS = ['courageux', 'fin_tireur', 'costaud', 'prudent', 'diplomate', 'rapide', 'charismatique'];
export const TRAITS_NEGATIFS = ['lache', 'maladroit', 'impulsif', 'cupide'];
export const NOMS = {
  prenoms: ['Julien', 'Sarah', 'Karim', 'Léa', 'Thomas', 'Inès', 'Hugo', 'Camille', 'Mehdi', 'Chloé', 'Lucas', 'Yasmine', 'Antoine', 'Manon', 'Nicolas', 'Aïcha', 'Pierre', 'Emma'],
  noms: ['Garnier', 'Benali', 'Rousseau', 'Mercier', 'Faure', 'Lambert', 'Girard', 'Bonnet', 'Chevalier', 'Morel', 'Fontaine', 'Perrin', 'Barbier', 'Leroy', 'Dupuis'],
  grades: ['Agt.', 'Cpl.', 'Sgt.', 'Lt.', 'Cpt.'],
};

// ---------- opérations ----------
// niveau : les suspects sont plus résistants, précis et rapides ; prime : versée en cas de succès (plus le score)
export const NIVEAUX = {
  1: { nom: 'Standard', ennemis: { pv: 1, precision: 1, reaction: 1 } },
  2: { nom: 'Aguerris', ennemis: { pv: 1.15, precision: 1.07, reaction: .9 } },
  3: { nom: 'Lourdement armés', ennemis: { pv: 1.3, precision: 1.14, reaction: .8 } },
};
export const OPERATIONS = [
  { mission: 'banque', titre: 'Opération Coffre-Fort', niveau: 1, prime: 6000,
    texte: "Premier jour à la tête de l'unité, et déjà un braquage : un gang retient les employés de la Banque Centrale. Tout le monde vous regarde." },
  { mission: 'entrepot', titre: 'Opération Docks', niveau: 1, prime: 6000,
    texte: "Les braqueurs arrêtés ont parlé : l'argent devait financer un laboratoire clandestin sur le port. Le réseau retient des dockers à l'entrepôt 14." },
  { mission: 'clinique', titre: 'Opération Blouse Blanche', niveau: 1, prime: 7000,
    texte: "Un trafiquant blessé lors de l'assaut des docks a été conduit de force à la clinique Saint-Roch. Ses complices tiennent le bâtiment et vident la pharmacie." },
  { mission: 'bureaux', titre: 'Opération Tour de verre', niveau: 2, prime: 9000,
    texte: "L'argent du réseau passe par Helios Conseil, une société écran. Son directeur financier, « le Comptable », veut effacer les serveurs avant la perquisition." },
  { mission: 'banque', titre: 'Le retour du gang', niveau: 2, prime: 8000,
    texte: 'Les survivants du gang se sont réarmés et frappent à nouveau la Banque Centrale, avec des hommes plus expérimentés.' },
  { mission: 'entrepot', titre: 'Nuit sur les quais', niveau: 3, prime: 10000,
    texte: "Le réseau a rouvert l'entrepôt 14 avec des gardes mieux armés. Un chimiste a été enlevé pour relancer la production." },
  { mission: 'banque', titre: 'Le grand coup', niveau: 3, prime: 11000,
    texte: "Le Baron finance un dernier braquage, lourdement armé, pour quitter le pays. Ses hommes n'ont plus rien à perdre." },
  { mission: 'villa', titre: 'Le Baron joue son va-tout', niveau: 3, prime: 12000,
    texte: "Acculé, le Baron s'est retranché dans sa villa avec ses derniers fidèles et la famille de son comptable. C'est la dernière opération : finissons-en." },
];

// ---------- dépenses entre deux opérations ----------
export const COUTS = { recrue: 5000, recrueNiv2: 8500, entrainement: 2500, soins: 3000 };
export const AMELIORATIONS = [
  { id: 'gilets', nom: 'Gilets pare-balles lourds', cout: 8000, desc: '+15 PV pour tous les agents.' },
  { id: 'stand_tir', nom: 'Stand de tir', cout: 9000, desc: 'Précision +5 % pour tous les agents.' },
  { id: 'grenades', nom: 'Dotation de grenades', cout: 6000, desc: 'Une grenade flash de plus par agent.' },
  { id: 'infirmerie', nom: 'Antenne médicale', cout: 10000, desc: "Un agent tombé meurt deux fois moins souvent ; les blessés se remettent plus vite." },
];
export const SEUILS_XP = [0, 100, 250, 450, 700];
export const XP_ENTRAINEMENT = 60;

// ---------- événements entre deux opérations (choix façon Crusader Kings) ----------
// cond(E, A) renvoie un contexte (ou null) ; texte, info et effet le reçoivent.
export const EVENEMENTS = [
  { id: 'prime_cupide', titre: 'Une prime, sinon rien', image: c => c.a.spec,
    cond: (E, A) => A.un(p => p.traits.includes('cupide') && p.missions > 0),
    texte: c => `${c.a.nom} frappe à votre porte : « Je risque ma peau pour un salaire de misère. Une prime, ou je demande ma mutation. »`,
    choix: [
      { texte: 'Verser 2 000 €', info: 'Il reste dans l\'unité.', effet: (E, c, A) => { A.budget(-2000); return `${c.a.nom} empoche la prime.`; } },
      { texte: 'Refuser', info: c => `50 % de chances que ${c.a.nom} quitte l'unité.`, effet: (E, c, A) => Math.random() < .5 ? (A.depart(c.a), `${c.a.nom} a quitté l'unité.`) : `${c.a.nom} reste, en grognant.` },
    ] },
  { id: 'journaliste', titre: 'Un journaliste embarqué', image: 'negociateur', unique: true,
    cond: () => ({}),
    texte: () => "Un journaliste du Quotidien veut suivre l'unité pendant la prochaine opération. Bonne publicité… si tout se passe bien.",
    choix: [
      { texte: 'Accepter', info: 'Confiance du préfet +5. La prochaine opération comptera double, en bien comme en mal.', effet: (E, c, A) => { A.confiance(5); E.drapeaux.journaliste = true; } },
      { texte: 'Refuser poliment', info: 'Aucun effet.', effet: () => {} },
    ] },
  { id: 'entrainement_nuit', titre: 'Volontaires pour un entraînement de nuit', image: 'assaut',
    cond: (E, A) => A.un(p => p.niveau < 5),
    texte: c => `${c.a.nom} propose d'organiser un entraînement de nuit au stand pour les plus jeunes. Il faut payer les heures supplémentaires.`,
    choix: [
      { texte: 'Payer 1 500 €', info: '+40 XP pour les deux agents les moins expérimentés.', effet: (E, c, A) => { A.budget(-1500); A.moinsXp(2).forEach(p => A.xp(p, 40)); return 'Les recrues progressent.'; } },
      { texte: 'Pas cette fois', info: 'Aucun effet.', effet: () => {} },
    ] },
  { id: 'trauma', titre: 'Des nuits sans sommeil', image: c => c.a.spec,
    cond: (E, A) => E.drapeaux.deuil ? A.un(p => !p.traits.includes('traumatise')) : null,
    texte: (c, E) => `Depuis la mort de ${E.drapeaux.deuil}, ${c.a.nom} ne dort plus. On le retrouve seul au vestiaire, le regard vide.`,
    choix: [
      { texte: 'Payer un suivi psychologique (2 000 €)', info: 'Il tiendra le coup.', effet: (E, c, A) => { A.budget(-2000); delete E.drapeaux.deuil; return `${c.a.nom} va mieux.`; } },
      { texte: 'Il faut avancer', info: c => `${c.a.nom} devient « Traumatisé » (précision −8 %).`, effet: (E, c, A) => { A.trait(c.a, 'traumatise'); delete E.drapeaux.deuil; } },
    ] },
  { id: 'decoration', titre: 'Une médaille pour un héros', image: c => c.a.spec,
    cond: (E, A) => E.drapeaux.exploit ? A.un(p => p.uid === E.drapeaux.exploit && !p.traits.includes('heros')) : null,
    texte: c => `Le ministère veut décorer ${c.a.nom} pour sa conduite lors de la dernière opération. La cérémonie coûte une journée et un peu d'argent.`,
    choix: [
      { texte: 'Organiser la cérémonie (1 000 €)', info: c => `${c.a.nom} devient « Héros ». Confiance +4.`, effet: (E, c, A) => { A.budget(-1000); A.trait(c.a, 'heros'); A.confiance(4); delete E.drapeaux.exploit; } },
      { texte: 'Garder la tête froide', info: 'Aucun effet.', effet: (E) => { delete E.drapeaux.exploit; } },
    ] },
  { id: 'prefet_budget', titre: 'Le préfet vous convoque', image: 'chef',
    cond: (E) => E.confiance < 45 ? {} : null,
    texte: () => "« Vos résultats ne sont pas à la hauteur, commandant. Je peux encore vous couvrir… pour l'instant. »",
    choix: [
      { texte: 'Promettre un résultat parfait', info: "Confiance +10 maintenant. Si la prochaine opération n'obtient pas 3 étoiles : −15.", effet: (E, c, A) => { A.confiance(10); E.drapeaux.promesse = true; } },
      { texte: 'Réclamer des moyens', info: 'Budget +4 000 €, confiance −5.', effet: (E, c, A) => { A.budget(4000); A.confiance(-5); } },
    ] },
  { id: 'recrue_pistonnee', titre: 'Le neveu du préfet', image: 'technicien', unique: true,
    cond: () => ({}),
    texte: () => "Le préfet vous « recommande » son neveu, tout juste sorti de l'école. Il n'a jamais tenu une arme en situation réelle.",
    choix: [
      { texte: "L'intégrer à l'unité", info: 'Une recrue maladroite gratuite. Confiance +6.', effet: (E, c, A) => { A.confiance(6); A.nouvelAgent('technicien', ['maladroit']); return 'Le neveu rejoint l\'unité.'; } },
      { texte: 'Refuser', info: 'Confiance −4.', effet: (E, c, A) => A.confiance(-4) },
    ] },
  { id: 'indic', titre: 'Un informateur', image: 'negociateur',
    cond: () => ({}),
    texte: () => "Un petit dealer propose des renseignements sur la prochaine opération contre de l'argent et un peu d'indulgence.",
    choix: [
      { texte: 'Payer 2 500 €', info: 'Les suspects de la prochaine opération seront moins préparés (−10 % PV).', effet: (E, c, A) => { A.budget(-2500); E.drapeaux.indic = true; } },
      { texte: 'Le renvoyer', info: 'Aucun effet.', effet: () => {} },
    ] },
  { id: 'rivalite', titre: 'Rivalité au vestiaire', image: c => c.a.spec,
    cond: (E, A) => { const L = A.actifs(); return L.length >= 2 ? { a: L[0], b: L[L.length - 1] } : null; },
    texte: c => `${c.a.nom} et ${c.b.nom} en sont venus aux mains : chacun accuse l'autre de l'avoir laissé seul lors de la dernière opération.`,
    choix: [
      { texte: c => `Donner raison à ${c.a.nom}`, info: c => `${c.b.nom} perd 30 XP.`, effet: (E, c, A) => A.xp(c.b, -30) },
      { texte: 'Une médiation (1 000 €)', info: 'Les deux gagnent 20 XP en débriefant ensemble.', effet: (E, c, A) => { A.budget(-1000); A.xp(c.a, 20); A.xp(c.b, 20); } },
    ] },
];
