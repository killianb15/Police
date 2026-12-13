// Génère assets/cartes/clinique/clinique.json : la clinique Saint-Roch de nuit (mission « Opération Blouse Blanche »).
// node tools/cartes/clinique.mjs  puis  node tools/modeles3d/cartes.mjs clinique
import { grille, LEGENDE_BASE, o, s, departPolice, ecrire } from './outils.mjs';

const { g, rect, pt, pts } = grille(32, 22);
// rue en bas
rect(0, 18, 31, 19, '='); rect(0, 20, 31, 20, '-'); rect(0, 21, 31, 21, '=');
// bâtiment : rangée de salles en haut, couloir, rangée de salles en bas
rect(1, 1, 30, 15, 'W');
rect(2, 2, 8, 5, 'A');    // salle de soins
rect(10, 2, 16, 5, 'T');  // bloc opératoire
rect(18, 2, 23, 5, 'L');  // pharmacie
rect(25, 2, 29, 5, 'O');  // bureau médical
rect(2, 7, 29, 8, 'S');   // couloir
rect(2, 10, 15, 14, 'M'); // accueil
rect(17, 10, 22, 14, 'P'); // salle du personnel
rect(24, 10, 29, 14, 'H'); // réserve
// portes
pts([[5, 6], [13, 6], [27, 6], [6, 9], [12, 9], [19, 9], [26, 9], [16, 12]], 'D');
pt(20, 6, 'X');  // porte blindée de la pharmacie
pt(8, 15, 'E');  // entrée vitrée (verrouillée)
pt(30, 12, 'B'); // livraisons de la réserve (verrouillée)
pt(1, 8, 'B');   // issue de secours ouest (verrouillée)
// comptoir d'accueil
rect(9, 11, 11, 11, 'K');
// fenêtres
for (const x of [3, 4, 11, 12, 19, 20, 26, 27]) pt(x, 15, 'G');
for (const x of [4, 5, 12, 13, 27, 28]) pt(x, 1, 'G');
for (const y of [3, 4]) pt(30, y, 'G');

const legende = {
  ...LEGENDE_BASE,
  A: { tuile: 'sol_clinique', solide: false, zone: 'Salle de soins' }, T: { tuile: 'sol_carrelage', solide: false, zone: 'Bloc opératoire' },
  L: { tuile: 'sol_labo', solide: false, zone: 'Pharmacie' }, O: { tuile: 'sol_bois', solide: false, zone: 'Bureau médical' },
  S: { tuile: 'sol_beton', solide: false, zone: 'Couloir' }, M: { tuile: 'sol_marbre', solide: false, zone: 'Accueil' },
  P: { tuile: 'sol_parquet', solide: false, zone: 'Salle du personnel' }, H: { tuile: 'sol_beton', solide: false, zone: 'Réserve' },
};

const objets = [
  // salle de soins
  o('lit_hopital', 3.4, 2.7, 0, 'basse'), o('lit_hopital', 7.2, 2.7, 0, 'basse'), o('armoire_classeur', 8.5, 5.45, 0, 'basse'), o('chariot', 3.3, 5.3, 0, 'basse'),
  // bloc opératoire
  o('lit_hopital', 13.5, 3.6, 0, 'basse'), o('table_labo', 11.2, 2.5, 0, 'basse'), o('serveur', 16.5, 2.6, 0, 'haute'), o('chariot', 15.6, 5.3, 0, 'basse'),
  // pharmacie
  o('etagere', 19.3, 2.3, 0, 'haute'), o('etagere', 22.6, 2.3, 0, 'haute'), o('etagere', 23.7, 4.3, 90, 'haute'), o('caisse', 18.6, 4.9, 0, 'basse'), o('table_labo', 21, 4.3, 0, 'basse'),
  // bureau médical
  o('bureau', 27.5, 3.2, 0, 'basse'), o('chaise', 27.5, 2.4, 90), o('etagere', 29.6, 4, 90, 'haute'), o('plante', 25.5, 2.5),
  // couloir
  o('plante', 2.5, 7.35), o('extincteur', 10, 7.15), o('extincteur', 23.5, 8.85), o('chariot', 8.5, 8.6, 0, 'basse'), o('armoire_classeur', 16.5, 7.3, 0, 'basse'), o('lit_hopital', 24, 7.5, 0, 'basse'),
  // accueil : comptoir, salle d'attente
  o('banc', 4, 12.6, 0, 'basse'), o('banc', 4, 13.9, 0, 'basse'), o('table_basse', 6.5, 13.2, 0, 'basse'), o('plante', 2.5, 10.5), o('plante', 15.5, 14.5),
  o('distributeur', 14.5, 10.4, 0, 'haute'), o('fontaine', 15.6, 10.3), o('pilier', 12.5, 13.2, 0, 'haute'), o('poste_guichet', 10, 11.4, 0),
  // salle du personnel
  o('table_basse', 19.5, 12, 0, 'basse'), o('canape', 19.5, 13.8, 0, 'basse'), o('vestiaires', 21.8, 10.3, 0, 'haute'), o('fontaine', 17.3, 10.3), o('plan_travail', 22.7, 13, 90, 'basse'),
  // réserve
  o('palette_caisses', 25, 11, 0, 'haute'), o('caisse', 25, 12.6, 0, 'basse'), o('futs', 29, 14, 0, 'basse'), o('etagere', 29.7, 11, 90, 'haute'), o('palette_caisses', 27.5, 13.9, 0, 'haute'),
  // dehors
  o('voiture_police', 5, 19, 0, 'haute'), o('voiture_police', 24, 19.2, -8, 'haute'), o('fourgon_swat', 15.5, 19.1, 0, 'haute'), o('voiture_civile', 21, 16.9, 0, 'haute'),
  o('fourgon_braqueurs', 28, 20.6, 0, 'haute'), o('barriere', 3, 16.35, 0), o('barriere', 26, 16.35, 0), o('cone', 13, 16.5), o('cone', 13.7, 16.6),
  o('lampadaire', 1.2, 16.9), o('lampadaire', 14.5, 16.9), o('lampadaire', 29.5, 16.9),
];

const apparitions = {
  police: departPolice(7, 16.6),
  ennemis: [
    s('braqueur_pistolet', 7.5, 11.2, 90, { nom: "Guetteur de l'accueil" }),
    s('braqueur_fusil', 4, 7.5, 0, { nom: 'Homme de main au fusil', patrouille: [[3, 7.5], [28.5, 7.5]] }),
    s('braqueur_pompe', 11.6, 4.5, 0, { nom: 'Gardien du bloc' }),
    s('tireur_ennemi', 21.5, 11.6, 180, { nom: 'Tireur du personnel' }),
    s('mitrailleur', 21.5, 3.2, 90, { nom: 'Garde de la pharmacie' }),
    s('chef_gang', 26, 4.6, 0, { nom: 'Le Toubib' }),
    s('braqueur_pistolet', 27, 12, 180, { nom: 'Guetteur de la réserve' }),
  ],
  civils: [
    s('otage', 3.5, 11.3, 90, { nom: 'Patiente' }), s('otage', 4.7, 11.4, 90, { nom: 'Patient' }),
    s('employe', 5, 4.3, -90, { nom: 'Infirmière' }),
    s('otage', 12.5, 5.3, -90, { nom: 'Chirurgien' }),
    s('directeur', 18, 11, 0, { nom: 'Médecin-chef', code: true }),
    s('vigile', 10.5, 10.4, 90, { nom: "Agent d'accueil" }),
  ],
};

ecrire('clinique', {
  nom: 'Clinique Saint-Roch', largeur: 32, hauteur: 22,
  note: 'Généré par tools/cartes/clinique.mjs. Coordonnées en tuiles (centre), rot en degrés.',
  grille: g.map(r => r.join('')), legende, objets, apparitions,
  objectifs: [{ type: 'sauver_otages', texte: 'Libérer le personnel et les patients' }, { type: 'arreter', cible: 'chef_gang', texte: 'Arrêter le Toubib' }, { type: 'securiser', zone: 'Pharmacie', x: 21, y: 3.5, texte: 'Sécuriser la pharmacie' }],
});
