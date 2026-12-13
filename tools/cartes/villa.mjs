// Génère assets/cartes/villa/villa.json : la villa du Baron sur les hauteurs (mission « Opération Villa »).
// node tools/cartes/villa.mjs  puis  node tools/modeles3d/cartes.mjs villa
import { grille, LEGENDE_BASE, o, s, departPolice, ecrire } from './outils.mjs';

const { g, rect, pt, pts } = grille(34, 23, 'J');
// rue en bas, allée de gravier jusqu'au garage, piscine à l'est
rect(0, 19, 33, 19, '.'); rect(0, 20, 33, 20, '='); rect(0, 21, 33, 21, '-'); rect(0, 22, 33, 22, '=');
rect(20, 16, 23, 18, 'Y');
rect(28, 4, 32, 9, 'U');
// maison : chambre, bureau, pièce forte en haut ; couloir ; salon, cuisine, garage en bas
rect(5, 2, 26, 15, 'W');
rect(6, 3, 11, 6, 'P');    // chambre
rect(13, 3, 18, 6, 'O');   // bureau du Baron
rect(20, 3, 25, 6, 'V');   // pièce forte
rect(6, 8, 25, 8, 'S');    // couloir
rect(6, 10, 14, 14, 'M');  // salon
rect(16, 10, 19, 14, 'R'); // cuisine
rect(21, 10, 25, 14, 'H'); // garage
// portes
pts([[9, 7], [15, 7], [8, 9], [13, 9], [18, 9], [22, 9], [15, 12], [20, 12], [12, 15], [26, 8]], 'D');
pt(22, 7, 'X');            // porte de la pièce forte
pt(9, 15, 'E');            // baie vitrée du salon (verrouillée)
pts([[21, 15], [22, 15]], 'B'); // porte du garage (verrouillée)
pt(5, 8, 'B');             // porte arrière ouest (verrouillée)
// fenêtres
for (const x of [7, 11, 17, 18]) pt(x, 15, 'G');
for (const x of [7, 8, 10, 14, 16, 17]) pt(x, 2, 'G');
for (const y of [4, 5, 11, 12]) pt(5, y, 'G');
for (const y of [11, 12]) pt(26, y, 'G');

const legende = {
  ...LEGENDE_BASE,
  P: { tuile: 'sol_parquet', solide: false, zone: 'Chambre' }, O: { tuile: 'sol_bois', solide: false, zone: 'Bureau du Baron' },
  V: { tuile: 'sol_coffre', solide: false, zone: 'Pièce forte' }, S: { tuile: 'sol_beton', solide: false, zone: 'Couloir' },
  M: { tuile: 'sol_marbre', solide: false, zone: 'Salon' }, R: { tuile: 'sol_carrelage_cuisine', solide: false, zone: 'Cuisine' },
  H: { tuile: 'sol_beton', solide: false, zone: 'Garage' },
};

const objets = [
  // chambre
  o('lit', 8, 4.2, 0, 'basse'), o('armoire_classeur', 11.5, 3.4, 0, 'basse'), o('etagere', 6.3, 5.5, 90, 'haute'), o('plante', 11.5, 6.4),
  // bureau du Baron
  o('bureau', 16, 4.2, 0, 'basse'), o('chaise', 16, 3.4, 90), o('etagere', 14.5, 3.3, 0, 'haute'), o('armoire_classeur', 18.5, 5.5, 90, 'basse'),
  o('palette_billets', 13.8, 5.8, 0, 'basse'), o('plante', 18.5, 3.4),
  // pièce forte
  o('casiers_coffre', 21, 3.3, 0, 'haute'), o('casiers_coffre', 22.2, 3.3, 0, 'haute'), o('casiers_coffre', 23.4, 3.3, 0, 'haute'),
  o('palette_billets', 24.8, 4, 0, 'basse'), o('palette_billets', 24.8, 5.8, 0, 'basse'), o('sac_argent', 21, 5.5), o('lingots', 21.8, 5.8),
  // salon
  o('tapis', 9, 11.6), o('canape', 9, 12.6, 0, 'basse'), o('table_basse', 9, 11.3, 0, 'basse'), o('canape', 6.5, 11.6, 90, 'basse'),
  o('etagere', 11.2, 10.3, 0, 'haute'), o('table_reunion', 12, 13, 0, 'basse'), o('plante', 14.5, 14.4), o('plante', 6.4, 14.5),
  // cuisine
  o('plan_travail', 17.5, 14.65, 0, 'basse'), o('table_basse', 17.5, 12.2, 0, 'basse'), o('armoire_classeur', 16.4, 10.4, 0, 'basse'),
  // garage
  o('fourgon_braqueurs', 24.6, 12.3, 90, 'haute'), o('caisse', 21.6, 13.6, 0, 'basse'),
  // jardin : haies le long de la rue, arbres, bord de piscine
  o('haie', 3, 17.6, 0, 'basse'), o('haie', 5.3, 17.6, 0, 'basse'), o('haie', 7.6, 17.6, 0, 'basse'), o('haie', 15.6, 17.6, 0, 'basse'), o('haie', 17.9, 17.6, 0, 'basse'),
  o('haie', 27.5, 17.6, 0, 'basse'), o('haie', 29.8, 17.6, 0, 'basse'),
  o('arbre', 2.5, 4, 0, 'haute'), o('arbre', 2.5, 12, 0, 'haute'), o('arbre', 32.4, 2.2, 0, 'haute'), o('arbre', 31, 14.5, 0, 'haute'), o('arbre', 14, 0.9, 0, 'haute'),
  o('banc', 30, 11, 0, 'basse'), o('table_basse', 32.6, 11, 0, 'basse'), o('plante', 27.4, 3.6), o('plante', 27.4, 9.6),
  o('voiture_civile', 25.6, 17.6, 90, 'haute'),
  // rue
  o('voiture_police', 6, 21.2, 0, 'haute'), o('voiture_police', 16, 21.2, -6, 'haute'), o('fourgon_swat', 28, 21.2, 0, 'haute'),
  o('lampadaire', 1, 19.4), o('lampadaire', 19.4, 19.4), o('lampadaire', 32.5, 19.4),
];

const apparitions = {
  police: departPolice(10.5, 19.25),
  ennemis: [
    s('braqueur_fusil', 4.2, 16.6, -90, { nom: 'Sentinelle du jardin', patrouille: [[4.2, 16.6], [4.2, 1], [27.2, 1], [27.2, 16.2], [4.2, 16.6]] }),
    s('braqueur_pompe', 10.5, 5, 180, { nom: 'Gardien de la chambre' }),
    s('braqueur_pistolet', 7.5, 13.8, 0, { nom: 'Homme du salon' }),
    s('braqueur_pistolet', 18.5, 11.5, 180, { nom: 'Homme de la cuisine' }),
    s('tireur_ennemi', 21.6, 11.5, 0, { nom: 'Tireur du garage' }),
    s('mitrailleur', 23, 5, 90, { nom: 'Garde de la pièce forte' }),
    s('chef_gang', 17.5, 5.8, 180, { nom: 'Le Baron' }),
    s('braqueur_pistolet', 27.5, 10.5, 0, { nom: 'Garde de la piscine' }),
  ],
  civils: [
    s('otage', 7.2, 6.2, -90, { nom: 'Épouse du comptable' }), s('otage', 8.6, 6.2, -90, { nom: 'Fils du comptable' }),
    s('employe', 17, 13.3, 0, { nom: 'Le comptable', code: true }),
    s('employe', 13.8, 11.2, 180, { nom: 'Femme de ménage' }),
    s('vigile', 31, 12.6, 180, { nom: 'Jardinier' }),
  ],
};

ecrire('villa', {
  nom: 'Villa du Baron', largeur: 34, hauteur: 23,
  note: 'Généré par tools/cartes/villa.mjs. Coordonnées en tuiles (centre), rot en degrés.',
  grille: g.map(r => r.join('')), legende, objets, apparitions,
  objectifs: [{ type: 'sauver_otages', texte: 'Libérer la famille du comptable' }, { type: 'arreter', cible: 'chef_gang', texte: 'Arrêter le Baron' }, { type: 'securiser', zone: 'Pièce forte', x: 22.5, y: 4.5, texte: 'Sécuriser la pièce forte' }],
});
