// Génère assets/cartes/entrepot/entrepot.json : l'entrepôt 14 du port (mission « Opération Docks »).
// node tools/cartes/entrepot.mjs  puis  node tools/modeles3d/build.mjs  pour le modèle 3D.
import fs from 'fs';
import path from 'path';

const L = 34, H = 23;
const g = Array.from({ length: H }, () => Array(L).fill('.'));
const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; };
const pt = (x, y, c) => { g[y][x] = c; };

// extérieur : cour à conteneurs à droite, trottoir puis route en bas
rect(27, 0, 33, 18, 'Q');
rect(0, 19, 33, 20, '='); rect(0, 21, 33, 21, '-'); rect(0, 22, 33, 22, '=');
// bâtiment
rect(1, 1, 26, 16, 'W');
rect(2, 2, 17, 15, 'H');               // hangar
rect(19, 2, 25, 5, 'L');               // laboratoire
rect(19, 7, 25, 7, 'S');               // couloir
rect(19, 9, 21, 15, 'T');              // vestiaires
rect(23, 9, 25, 15, 'O');              // bureaux
// portes
pt(22, 6, 'X');  // porte blindée du labo
pt(18, 7, 'D');  // hangar -> couloir
pt(26, 7, 'B');  // couloir -> cour (verrouillée)
pt(20, 8, 'D');  // couloir -> vestiaires
pt(24, 8, 'D');  // couloir -> bureaux
pt(18, 12, 'D'); // hangar -> vestiaires
pt(1, 9, 'B');   // porte latérale ouest (verrouillée)
pt(6, 16, 'B');  // quai de chargement (verrouillé)
pt(11, 16, 'D'); // porte piétonne
pt(24, 16, 'E'); // entrée vitrée des bureaux (verrouillée)
// fenêtres
for (const x of [3, 4, 8, 9, 14, 15]) pt(x, 16, 'G');
for (const x of [5, 6, 12, 13]) pt(x, 1, 'G');
for (const y of [10, 13]) pt(26, y, 'G');

const legende = {
  '.': { tuile: 'sol_trottoir', solide: false }, '=': { tuile: 'sol_asphalte', solide: false }, '-': { tuile: 'sol_asphalte_ligne', solide: false },
  Q: { tuile: 'sol_quai', solide: false },
  H: { tuile: 'sol_beton', solide: false, zone: 'Hangar' }, L: { tuile: 'sol_labo', solide: false, zone: 'Laboratoire' },
  S: { tuile: 'sol_beton', solide: false, zone: 'Couloir' }, T: { tuile: 'sol_carrelage', solide: false, zone: 'Vestiaires' },
  O: { tuile: 'sol_bois', solide: false, zone: 'Bureaux' },
  W: { tuile: 'mur_*', solide: true, bloqueVue: true }, G: { tuile: 'fenetre', solide: true, bloqueVue: false, cassable: true },
  D: { tuile: 'porte_fermee', porte: true }, E: { tuile: 'entree_vitree', porte: true, bloqueVue: false },
  X: { tuile: 'porte_blindee', porte: true, verrouillee: true }, B: { tuile: 'porte_service', porte: true, verrouillee: true },
};

const o = (type, x, y, rot = 0, couverture) => ({ type, x, y, rot, ...(couverture ? { couverture } : {}) });
const objets = [
  // hangar : deux rangées de rayonnages, allées au milieu
  ...[4, 6.1, 11.2, 13.3].flatMap(x => [o('rayonnage', x, 3.2, 0, 'haute'), o('rayonnage', x, 6.6, 0, 'haute')]),
  o('palette_caisses', 16.4, 3.2, 0, 'haute'), o('caisse', 16.6, 5.4, 0, 'basse'), o('caisse', 2.8, 9.2, 0, 'basse'), o('caisse', 3.6, 9.4, 12, 'basse'),
  o('palette_caisses', 8.6, 10.2, 0, 'haute'), o('caisse', 9.8, 10.6, -8, 'basse'), o('chariot_elevateur', 13.2, 10.4, 180, 'haute'),
  o('fourgon_braqueurs', 5, 13.6, 0, 'haute'), o('caisse', 9, 14.6, 0, 'basse'), o('futs', 16.4, 14.4, 0, 'basse'),
  o('palette_caisses', 14.2, 14.3, 0, 'haute'), o('extincteur', 17.6, 9), o('extincteur', 2.4, 2.4),
  // laboratoire
  o('table_labo', 20.6, 3.3, 0, 'basse'), o('table_labo', 23.6, 3.3, 0, 'basse'), o('futs', 25, 5, 0, 'basse'), o('etagere', 20.2, 2.25, 0),
  // vestiaires
  o('vestiaires', 19.3, 10.2, 90), o('banc', 21.3, 12, 90, 'basse'), o('vestiaires', 19.3, 14.4, 90),
  // bureaux
  o('bureau', 24.5, 11, 0, 'basse'), o('chaise', 24.5, 11.9, -90), o('armoire_classeur', 25.5, 13.2, 90, 'basse'), o('plante', 23.4, 15.4),
  // cour et rue
  o('conteneur_rouge', 31, 4.2, 90, 'haute'), o('conteneur_bleu', 31.2, 11.6, 90, 'haute'), o('caisse', 28.6, 14, 0, 'basse'), o('futs', 28.4, 2.4, 0, 'basse'),
  o('voiture_police', 4.5, 19.3, 0, 'haute'), o('voiture_police', 16.5, 19.2, -8, 'haute'), o('fourgon_swat', 24, 19.3, 0, 'haute'),
  o('barriere', 6, 17.7, 0), o('barriere', 16.5, 17.7, 0), o('cone', 20, 17.8), o('cone', 20.8, 17.8),
  o('lampadaire', 1.5, 17.6), o('lampadaire', 13.5, 17.6), o('lampadaire', 27, 17.6),
];

const s = (id, x, y, rot, extra = {}) => ({ id, x, y, rot, ...extra });
const apparitions = {
  police: [[8.5, 18.2], [9.5, 18.2], [10.5, 18.2], [11.5, 18.2], [9, 18.9], [10, 18.9], [11, 18.9], [12, 18.9]]
    .map(([x, y], k) => s(['chef', 'assaut', 'tireur_elite', 'bouclier', 'medecin', 'technicien', 'negociateur', 'maitre_chien'][k], x, y, -90)),
  ennemis: [
    s('braqueur_pistolet', 11.5, 13.2, 90, { nom: 'Guetteur' }),
    s('braqueur_fusil', 8.6, 5, 0, { nom: 'Trafiquant au fusil', patrouille: [[8.6, 2.6], [8.6, 8.6], [16.4, 8.4], [8.6, 8.6]] }),
    s('braqueur_pompe', 20.6, 13.4, -90, { nom: 'Trafiquant au fusil à pompe' }),
    s('tireur_ennemi', 15.4, 5, 180, { nom: 'Tireur des rayonnages' }),
    s('mitrailleur', 23.4, 4.6, 90, { nom: 'Garde du laboratoire' }),
    s('chef_gang', 23.7, 13.4, -90, { nom: 'Le Baron' }),
    s('braqueur_pistolet', 29.2, 9, 180, { nom: 'Sentinelle de la cour' }),
  ],
  civils: [
    s('otage', 15.6, 12.4, 180, { nom: 'Docker' }), s('otage', 16.4, 12.9, 180, { nom: 'Docker' }),
    s('employe', 21.6, 4.6, -90, { nom: 'Chimiste forcé' }),
    s('vigile', 24.8, 14.6, 180, { nom: 'Gardien de nuit' }),
    s('employe', 20.2, 15, -90, { nom: 'Contremaître', code: true }),
  ],
};

const carte = {
  id: 'entrepot', nom: 'Entrepôt 14 — port autonome', tailleTuile: 64, largeur: L, hauteur: H,
  note: 'Coordonnées des objets et apparitions en tuiles (centre). rot en degrés (0 = vers la droite). Généré par tools/cartes/entrepot.mjs.',
  grille: g.map(r => r.join('')), legende, objets, apparitions,
  objectifs: [{ type: 'sauver_otages', texte: 'Libérer les otages' }, { type: 'arreter', cible: 'chef_gang', texte: 'Arrêter le Baron' }, { type: 'securiser', zone: 'Laboratoire', x: 22.5, y: 3.5, texte: 'Sécuriser le laboratoire' }],
};
const out = path.join(import.meta.dirname, '..', '..', 'assets', 'cartes', 'entrepot', 'entrepot.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(carte, null, 2));
console.log(carte.grille.join('\n'));
