// Génère assets/cartes/bureaux/bureaux.json : le siège de la société Helios Conseil (mission « Opération Tour de verre »).
// node tools/cartes/bureaux.mjs  puis  node tools/modeles3d/cartes.mjs bureaux
import { grille, LEGENDE_BASE, o, s, departPolice, ecrire } from './outils.mjs';

const { g, rect, pt, pts } = grille(34, 23);
// rue en bas, parking à droite
rect(0, 20, 33, 20, '='); rect(0, 21, 33, 21, '-'); rect(0, 22, 33, 22, '=');
rect(31, 0, 33, 17, '=');
// bâtiment
rect(1, 1, 30, 17, 'W');
rect(2, 2, 9, 9, 'P');     // salle de réunion
rect(2, 11, 9, 16, 'M');   // hall d'accueil
rect(11, 2, 23, 12, 'N');  // open space
rect(25, 2, 29, 7, 'T');   // salle des serveurs
rect(25, 9, 29, 16, 'O');  // bureau du PDG
rect(11, 14, 17, 16, 'R'); // cafétéria
rect(19, 14, 23, 16, 'S'); // couloir de service
// portes
pts([[10, 5], [10, 12], [5, 10], [24, 11], [14, 13], [21, 13], [18, 15]], 'D');
pt(24, 4, 'X');  // porte blindée de la salle des serveurs
pt(5, 17, 'E');  // entrée vitrée (verrouillée)
pt(22, 17, 'B'); // sortie de service (verrouillée)
pt(1, 14, 'B');  // issue de secours du hall (verrouillée)
// comptoir d'accueil
rect(6, 13, 8, 13, 'K');
// fenêtres
for (const x of [4, 5, 7, 13, 14, 17, 18, 21, 22]) pt(x, 1, 'G');
for (const y of [10, 11, 14, 15]) pt(30, y, 'G');
for (const x of [3, 7, 12, 15]) pt(x, 17, 'G');
for (const y of [3, 4, 7]) pt(1, y, 'G');

const legende = {
  ...LEGENDE_BASE,
  P: { tuile: 'sol_parquet', solide: false, zone: 'Salle de réunion' }, M: { tuile: 'sol_marbre', solide: false, zone: 'Hall' },
  N: { tuile: 'sol_moquette_grise', solide: false, zone: 'Open space' }, T: { tuile: 'sol_carrelage', solide: false, zone: 'Salle des serveurs' },
  O: { tuile: 'sol_bois', solide: false, zone: 'Bureau du PDG' }, R: { tuile: 'sol_carrelage_cuisine', solide: false, zone: 'Cafétéria' },
  S: { tuile: 'sol_beton', solide: false, zone: 'Couloir de service' },
};

// open space : trois rangées de trois bureaux, chaises devant
const openSpace = [3.6, 7, 10.4].flatMap(y => [13, 16.5, 20].flatMap(x => [o('bureau', x, y, 0, 'basse'), o('chaise', x, y + .9, 90)]));
const objets = [
  // salle de réunion
  o('table_reunion', 6, 6, 90, 'basse'), ...[5, 6.2, 7.4].flatMap(y => [o('chaise', 4.9, y, 0), o('chaise', 7.1, y, 180)]),
  o('ecrans_securite', 6, 2.45, 0, 'basse'), o('plante', 2.5, 2.5), o('plante', 9.5, 9.5), o('armoire_classeur', 2.4, 9.2, 90, 'basse'),
  // hall
  o('canape', 2.5, 12.5, 90, 'basse'), o('table_basse', 3.6, 12.5, 90, 'basse'), o('plante', 2.5, 16.4), o('plante', 9.5, 16.4),
  o('pilier', 4, 15.3, 0, 'haute'), o('pilier', 7.8, 15.3, 0, 'haute'), o('poste_guichet', 7, 13.4, 0),
  // open space
  ...openSpace, o('armoire_classeur', 23.5, 2.3, 0, 'basse'), o('plante', 11.5, 2.5), o('serveur', 11.6, 8.7, 0, 'haute'), o('pilier', 18.2, 8.7, 0, 'haute'),
  // salle des serveurs
  ...[26, 27, 28, 29.3].map(x => o('serveur', x, 2.6, 0, 'haute')), ...[26.5, 27.5, 28.5].map(x => o('serveur', x, 5.7, 0, 'haute')),
  // bureau du PDG
  o('bureau', 27.5, 11.5, 0, 'basse'), o('chaise', 27.5, 10.7, 90), o('canape', 27.5, 15.6, 0, 'basse'), o('table_basse', 27.5, 14.4, 0, 'basse'),
  o('etagere', 29.7, 12.5, 90, 'haute'), o('plante', 25.5, 16.5), o('palette_billets', 26, 9.6, 0, 'basse'),
  // cafétéria
  o('plan_travail', 13, 14.35, 0, 'basse'), o('distributeur', 16.6, 14.45, 0, 'haute'), o('table_basse', 13, 16, 0, 'basse'), o('table_basse', 15.6, 16, 0, 'basse'), o('fontaine', 11.3, 16.6),
  // couloir de service
  o('palette_caisses', 20, 14.6, 0, 'haute'), o('caisse', 23.3, 14.5, 0, 'basse'), o('poubelle', 19.5, 16.5),
  // dehors
  o('voiture_civile', 32.3, 4, 90, 'haute'), o('voiture_civile', 32.3, 8.5, 90, 'haute'), o('fourgon_braqueurs', 32.2, 13.5, 90, 'haute'),
  o('voiture_police', 6, 21, 0, 'haute'), o('voiture_police', 14.5, 21, 6, 'haute'), o('fourgon_swat', 24, 21, 0, 'haute'),
  o('barriere', 11, 18.3, 0), o('barriere', 27, 18.3, 0), o('cone', 19, 18.5), o('cone', 19.7, 18.6),
  o('lampadaire', 1, 18.9), o('lampadaire', 16, 18.9), o('lampadaire', 29.5, 18.9),
];

const apparitions = {
  police: departPolice(3.5, 18.7),
  ennemis: [
    s('braqueur_pistolet', 9, 14.8, 180, { nom: 'Guetteur du hall' }),
    s('braqueur_pompe', 3.6, 4.5, 0, { nom: 'Gardien de la réunion' }),
    s('braqueur_fusil', 12, 5.6, 0, { nom: "Homme de main de l'open space", patrouille: [[12, 5.6], [23, 5.6], [23, 9.1], [12, 9.1]] }),
    s('tireur_ennemi', 22.3, 3.2, 180, { nom: 'Tireur près des serveurs' }),
    s('braqueur_pistolet', 14.5, 9, -90, { nom: 'Homme de main armé' }),
    s('mitrailleur', 27.5, 4.2, 180, { nom: 'Garde des serveurs' }),
    s('chef_gang', 26.5, 13.2, 180, { nom: 'Le Comptable' }),
    s('braqueur_pistolet', 15, 15.2, -90, { nom: 'Guetteur de la cafétéria' }),
  ],
  civils: [
    s('otage', 3, 7, 0, { nom: 'Employée' }), s('otage', 3.4, 8.3, 0, { nom: 'Employé' }),
    s('employe', 18.1, 11.6, -90, { nom: 'Assistante' }), s('employe', 12, 12.3, -90, { nom: 'Stagiaire' }),
    s('directeur', 12, 15.3, 0, { nom: 'Directrice informatique', code: true }),
    s('vigile', 7.5, 12.4, 90, { nom: 'Agent de sécurité' }),
  ],
};

ecrire('bureaux', {
  nom: 'Siège de Helios Conseil', largeur: 34, hauteur: 23,
  note: 'Généré par tools/cartes/bureaux.mjs. Coordonnées en tuiles (centre), rot en degrés.',
  grille: g.map(r => r.join('')), legende, objets, apparitions,
  objectifs: [{ type: 'sauver_otages', texte: 'Libérer les employés' }, { type: 'arreter', cible: 'chef_gang', texte: 'Arrêter le Comptable' }, { type: 'securiser', zone: 'Salle des serveurs', x: 27.5, y: 4.5, texte: 'Sécuriser la salle des serveurs' }],
});
