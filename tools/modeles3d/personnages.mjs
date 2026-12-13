// Personnages 3D low-poly avec squelette et animations.
// Repère : Y vers le haut, le personnage regarde vers +Z. Taille ~1,80 m.
import fs from 'fs';
import path from 'path';
import { THREE, box, cyl, ico, sph, cone, tore, Squelette, ik2, qe, clip, DEG, classeurCouleurs, fixerMateriau } from './lib.mjs';
import { ARMES3D, BOUCLIER3D, classerArme } from './armes.mjs';

// matière de chaque pièce du corps, d'après sa couleur (la plus proche dans la tenue du personnage)
function classeurPersonnage(s) {
  const civil = s.camp === 'civil', police = s.camp === 'police';
  const table = [
    [s.peau, 'peau'], [shade(s.peau, -5), 'peau'], [shade(s.peau, -12), 'peau'], [shade(s.peau, -18), 'peau'], [shade(s.peau, -20), 'peau'], [s.levres || shade(s.peau, -38), 'peau'],
    [s.cheveux, 'cheveux'], [s.barbe, 'cheveux'], [s.moustache, 'cheveux'], [shade(s.peau, -62), 'cheveux'], [shade(s.peau, -55), 'cheveux'],
    [s.tenue, 'tissu'], [s.manche, 'tissu'], [shade(s.tenue, -18), 'tissu'], [s.cravate, 'tissu'], [s.masque || '#1a1b1e', 'tissu'], ['#141518', 'tissu'],
    [s.pantalon, police ? 'tissu' : 'jean'],
    [s.gilet, 'sangle'], [s.gilet && shade(s.gilet, -15), 'sangle'], [s.gilet && shade(s.gilet, -18), 'sangle'], [s.gilet && shade(s.gilet, -22), 'sangle'], [s.gilet && shade(s.gilet, -35), 'sangle'],
    [s.gants, civil ? 'peau' : 'cuir'], [s.bottes, 'cuir'], [shade(s.bottes, -25), 'caoutchouc'],
    [s.casque, 'polymere'], ['#2b3446', 'polymere'], ['#1b1b1f', 'polymere'], ['#17181c', 'sangle'], ['#141518', 'polymere'], ['#1c1c1c', 'sangle'], ['#232427', 'sangle'], ['#3a3b40', 'sangle'],
    ['#f3efe6', 'neutre'], ['#0b0b0b', 'neutre'], [s.yeux || '#4a3020', 'neutre'], [s.lunettes, 'polymere'], ['#d9dee5', 'neutre'], ['#9aa1aa', 'metal'], ['#d4af37', 'metal'], ['#b8962e', 'metal'],
    ['#2f3640', 'polymere'], ['#d9dde3', 'sangle'], ['#7a5230', 'cuir'], ['#6b4423', 'cuir'], ['#111', 'polymere'], ['#b3261e', 'polymere'], ['#3b2f22', 'cuir'],
  ];
  const parCouleur = classeurCouleurs(table, 'tissu', .02);
  return (g, os) => os === 'arme' || os === 'bouclier_os' ? classerArme(g) : parCouleur(g);
}

const V = (...a) => new THREE.Vector3(...a);
function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(p < 0 ? v * (1 + p / 100) : v + (255 - v) * p / 100)));
  return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
}

// ---------- définitions (mêmes personnages que les sprites 2D) ----------
const NAVY = '#26324a', VEST = '#364258';
export const POLICE = [
  { id: 'chef', nom: "Chef d'équipe", arme: 'carabine', accent: '#f2c14e', tete: 'casque', sac: 'radio', peau: '#e0ac69', moustache: '#4a3626', yeux: '#4a6fa5' },
  { id: 'assaut', nom: 'Assaut', arme: 'pm', accent: '#e63946', tete: 'casque', extras: ['flash'], peau: '#8d5524', barbe: '#16110d' },
  { id: 'tireur_elite', nom: "Tireur d'élite", arme: 'precision', accent: '#52b788', tete: 'casquette_inv', tenue: '#3a4a3a', gilet: '#4b5d45', casque: '#3d4a32', pantalon: '#333d2e', peau: '#ffdbac', lunettes: '#2b2f2a', lunettesSoleil: true, cheveux: '#c9a25a' },
  { id: 'bouclier', nom: 'Bouclier', arme: 'pistolet', bouclier: true, accent: '#4ea8de', tete: 'casque_lourd', lourd: true, peau: '#c68642', barbe: '#1d1611', cheveux: '#1d1611' },
  { id: 'medecin', nom: 'Médecin', arme: 'pistolet', accent: '#ffffff', tete: 'casque_medic', sac: 'medic', peau: '#f1c27d', yeux: '#3f7d5a', levres: '#b55a50', cheveux: '#6b4226' },
  { id: 'technicien', nom: 'Démineur / Technicien', arme: 'pompe', accent: '#f4a261', tete: 'casque_lampe', sac: 'tech', peau: '#ffdbac', moustache: '#a0522d', cheveux: '#a0522d', yeux: '#5b8fb9' },
  { id: 'negociateur', nom: 'Négociateur', arme: 'pistolet', accent: '#9b5de5', tete: 'cheveux', cheveux: '#3b2415', tenue: '#3b3f4c', gilet: '#565b6b', peau: '#c68642', barbe: '#3b2415' },
  { id: 'maitre_chien', nom: 'Maître-chien (K9)', arme: 'pistolet', accent: '#2ec4b6', tete: 'casquette', extras: ['laisse'], peau: '#8d5524', cheveux: '#111' },
].map(s => Object.assign({ tenue: NAVY, gilet: VEST, pantalon: '#1f2a3c', camp: 'police', gants: '#22252b', bottes: '#1c1d21' }, s));

export const ENNEMIS = [
  { id: 'braqueur_pistolet', nom: 'Braqueur (pistolet)', arme: 'pistolet', tenue: '#5c636e', capuche: true, peau: '#e0ac69' },
  { id: 'braqueur_pompe', nom: 'Braqueur (fusil à pompe)', arme: 'pompe_scie', tenue: '#8a1c1c', peau: '#c68642' },
  { id: 'braqueur_fusil', nom: "Braqueur (fusil d'assaut)", arme: 'ak', tenue: '#55603a', peau: '#ffdbac' },
  { id: 'mitrailleur', nom: 'Lourd (mitrailleuse)', arme: 'mitrailleuse', tenue: '#2a2a2a', gilet: '#3a3a3a', accent: '#c1121f', lourd: true, tete: 'casque_cagoule', pantalon: '#1e1e1e', peau: '#8d5524' },
  { id: 'tireur_ennemi', nom: 'Tireur embusqué', arme: 'chasse', tenue: '#6b4f36', masque: '#3b2f22', peau: '#f1c27d' },
  { id: 'chef_gang', nom: 'Chef du gang', arme: 'revolver_or', tenue: '#5a1a2a', tete: 'chapeau', gants: '#e0ac69', pantalon: '#3a1019', cravate: '#d4af37', peau: '#e0ac69', moustache: '#222', lunettes: '#111', lunettesSoleil: true, cheveux: '#222' },
].map(s => Object.assign({ tete: 'cagoule', camp: 'ennemi', gants: '#1a1a1a', pantalon: '#2f3a52', bottes: '#1c1d21' }, s));

export const CIVILS = [
  { id: 'otage', nom: 'Otage (cliente)', tenue: '#d4a373', cheveux: '#e3c16f', peau: '#ffdbac', cheveuxLongs: true, pantalon: '#3d5a80', levres: '#b5524a', yeux: '#3d6e9c' },
  { id: 'employe', nom: 'Employé de banque', tenue: '#e8eef2', cravate: '#c1121f', cheveux: '#2b1d14', peau: '#8d5524', pantalon: '#2d3142', lunettes: '#1c1c1c' },
  { id: 'directeur', nom: 'Directeur de la banque', tenue: '#2d3142', cravate: '#4ea8de', cheveux: '#9a9a9a', peau: '#f1c27d', pantalon: '#2d3142', moustache: '#b0b0b0', lunettes: '#8a6d3b' },
  { id: 'vigile', nom: 'Agent de sécurité', tenue: '#3a3f44', tete: 'casquette', casque: '#222', accent: '#adb5bd', peau: '#c68642', pantalon: '#2a2e33', moustache: '#151515', cheveux: '#151515' },
].map(s => Object.assign({ tete: 'cheveux', camp: 'civil', bottes: '#2a2420' }, s, { gants: s.peau }));

// ---------- proportions ----------
const BRAS_A = .33, BRAS_B = .31;
const EPAULE = { G: V(.24, .22, 0), D: V(-.24, .22, 0) };

// ---------- construction du corps ----------
function tete(s) {
  const p = s.peau, ac = s.accent || '#888', out = [];
  const poils = s.cheveux || shade(p, -62);
  // crâne + mâchoire + menton + oreilles
  const visage = (col = p) => [
    ico(.115, col, [0, .14, -.005], [1, 1.08, 1.02], 2),
    box(.16, .075, .12, col, [0, .065, .035]), box(.09, .04, .05, col, [0, .045, .085]),
    box(.028, .055, .045, col, [.118, .13, -.005]), box(.028, .055, .045, col, [-.118, .13, -.005]),
    box(.012, .03, .02, shade(col, -20), [.131, .13, -.002]), box(.012, .03, .02, shade(col, -20), [-.131, .13, -.002]),
  ];
  const oeil = (x, iris = s.yeux || '#4a3020') => [
    box(.042, .026, .012, '#f3efe6', [x, .152, .114]),
    box(.02, .024, .008, iris, [x - Math.sign(x) * .003, .151, .121]),
    box(.008, .01, .004, '#0b0b0b', [x - Math.sign(x) * .003, .151, .1255]),
    box(.046, .008, .014, shade(p, -18), [x, .167, .115]), // paupière
  ];
  const yeux = () => [...oeil(.045), ...oeil(-.045)];
  const sourcils = (col = poils) => [box(.05, .014, .018, col, [.046, .182, .115], [0, 0, -7]), box(.05, .014, .018, col, [-.046, .182, .115], [0, 0, 7])];
  const nez = () => [box(.03, .055, .03, shade(p, -5), [0, .128, .128], [-14, 0, 0]), box(.042, .016, .03, shade(p, -12), [0, .102, .132])];
  const bouche = () => [box(.058, .012, .012, s.levres || shade(p, -38), [0, .081, .12]), box(.04, .009, .01, shade(p, -15), [0, .071, .119])];
  const pilosite = () => {
    const o = [];
    if (s.barbe) o.push(box(.17, .06, .11, s.barbe, [0, .06, .042]), box(.1, .05, .045, s.barbe, [0, .042, .094]),
      box(.03, .07, .07, s.barbe, [.1, .11, .02]), box(.03, .07, .07, s.barbe, [-.1, .11, .02]), box(.075, .02, .018, s.barbe, [0, .092, .125]));
    if (s.moustache) o.push(box(.08, .018, .02, s.moustache, [0, .093, .126]), box(.016, .03, .016, s.moustache, [.04, .08, .122]), box(.016, .03, .016, s.moustache, [-.04, .08, .122]));
    if (s.lunettes) {
      const c = s.lunettes, soleil = c !== '#1c1c1c' && s.lunettesSoleil !== false;
      for (const x of [.045, -.045]) {
        if (s.lunettesSoleil) o.push(box(.05, .034, .01, c, [x, .152, .128]));
        else o.push(box(.052, .007, .01, c, [x, .169, .128]), box(.052, .007, .01, c, [x, .135, .128]), box(.007, .04, .01, c, [x + .025, .152, .128]), box(.007, .04, .01, c, [x - .025, .152, .128]));
        o.push(box(.008, .008, .12, c, [Math.sign(x) * .114, .158, .07]));
      }
      o.push(box(.022, .007, .01, c, [0, .158, .128]));
    }
    return o;
  };
  const face = () => [...visage(), ...yeux(), ...sourcils(), ...nez(), ...bouche(), ...pilosite()];
  // casque relevé au-dessus des sourcils
  const casque = (col, r = .138, base = .195) => [
    sph(r, col, [0, base, -.005], [1, .82, 1.08], 10, 4, undefined, 0, Math.PI / 2),
    cyl(r * 1.02, r * 1.02, .03, shade(col, -15), [0, base + .005, -.005], null, 10, [1, 1, 1.08]),
    box(r * 1.7, .1, .06, col, [0, base - .04, -.115]),
    box(.03, .09, .08, col, [r * .9, base - .035, -.02]), box(.03, .09, .08, col, [-r * .9, base - .035, -.02]),
  ];
  const lunettesTactiques = (col = '#11151c') => [box(.2, .045, .03, col, [0, .265, .1], [-30, 0, 0]), box(.21, .012, .2, '#222', [0, .245, 0])];
  switch (s.tete) {
    case 'casque': out.push(...face(), ...casque(s.casque || '#2b3446'), ...lunettesTactiques(), box(.035, .02, .24, ac, [0, .31, -.01])); break;
    case 'casque_lourd': out.push(...face(), ...casque(s.casque || '#232a36', .152, .2), box(.25, .1, .025, '#1a2230', [0, .31, .11], [-55, 0, 0]), box(.035, .02, .28, ac, [0, .33, -.01])); break;
    case 'casque_medic': out.push(...face(), ...casque(s.casque || '#2b3446'), cyl(.06, .06, .012, '#fff', [0, .31, 0], null, 10), box(.025, .014, .09, '#e63946', [0, .318, 0]), box(.09, .014, .025, '#e63946', [0, .318, 0])); break;
    case 'casque_lampe': out.push(...face(), ...casque(s.casque || '#2b3446'), box(.035, .02, .24, ac, [0, .31, -.01]), box(.05, .05, .04, '#ffe066', [0, .26, .13]), box(.06, .06, .02, '#555', [0, .26, .11])); break;
    case 'casquette_inv': out.push(...face(), sph(.126, s.casque || '#3d4a32', [0, .19, -.005], [1.04, .85, 1.08], 10, 4, undefined, 0, Math.PI / 2), box(.14, .015, .1, shade(s.casque || '#3d4a32', -25), [0, .2, -.17]), box(.02, .02, .02, ac, [0, .3, 0])); break;
    case 'casquette': out.push(...face(), sph(.126, s.casque || '#1f2740', [0, .19, -.005], [1.04, .85, 1.08], 10, 4, undefined, 0, Math.PI / 2), box(.15, .015, .11, shade(s.casque || '#1f2740', -25), [0, .2, .16]), box(.04, .04, .01, ac, [0, .24, .135]), box(.2, .07, .06, s.cheveux || shade(p, -55), [0, .14, -.1])); break;
    case 'cheveux':
      out.push(...face(), sph(.126, s.cheveux, [0, .185, -.005], [1.06, .9, 1.1], 10, 4, undefined, 0, Math.PI / 2), box(.22, .11, .07, s.cheveux, [0, .13, -.09]),
        box(.025, .06, .07, s.cheveux, [.115, .17, -.03]), box(.025, .06, .07, s.cheveux, [-.115, .17, -.03]), box(.12, .03, .04, s.cheveux, [.03, .195, .1], [0, 0, -8]));
      if (s.cheveuxLongs) out.push(box(.25, .27, .08, s.cheveux, [0, .03, -.1]), box(.04, .2, .08, s.cheveux, [.12, .06, -.04]), box(.04, .2, .08, s.cheveux, [-.12, .06, -.04]));
      break;
    case 'cagoule': {
      const m = s.masque || '#1a1b1e';
      out.push(...visage(m), sph(.122, m, [0, .17, -.005], [1, 1, 1.06], 10, 4, undefined, 0, Math.PI / 2),
        box(.17, .05, .012, p, [0, .155, .113]), ...yeux(), box(.05, .012, .016, shade(p, -25), [.046, .175, .116]), box(.05, .012, .016, shade(p, -25), [-.046, .175, .116]),
        box(.07, .03, .012, p, [0, .082, .118]), box(.05, .01, .012, shade(p, -40), [0, .081, .122]),
        box(.025, .02, .02, m, [0, .3, 0]));
      break;
    }
    case 'casque_cagoule': out.push(...visage('#141518'), ...casque('#141518', .152, .2), box(.2, .04, .02, '#c1121f', [0, .15, .13]), box(.035, .02, .3, '#2a2b30', [0, .33, 0])); break;
    case 'chapeau': out.push(...face(), cyl(.21, .21, .015, '#1a1a1a', [0, .245, 0], null, 12), cyl(.115, .125, .12, '#2e2e2e', [0, .31, 0], null, 10), cyl(.127, .127, .025, '#8b0000', [0, .27, 0], null, 10), box(.2, .06, .06, s.cheveux || '#222', [0, .17, -.1])); break;
    default: out.push(...face());
  }
  return out;
}

function corps(sq, s) {
  const sc = s.lourd ? 1.15 : 1, manche = s.manche || s.tenue, pants = s.pantalon, ac = s.accent || '#888';
  sq.attacher('hanches', box(.34 * sc, .16, .22, pants, [0, .02, 0]), box(.3 * sc, .08, .19, pants, [0, -.08, 0]), box(.35 * sc, .04, .23, '#1b1b1f', [0, .08, 0]));
  sq.attacher('colonne', box(.32 * sc, .26, .2 * sc, s.tenue, [0, .1, 0]));
  sq.attacher('torse', box(.42 * sc, .3, .24 * sc, s.tenue, [0, .12, 0]), box(.5 * sc, .1, .22 * sc, s.tenue, [0, .22, 0]));
  if (s.gilet) {
    sq.attacher('torse', box(.46 * sc, .38, .29 * sc, s.gilet, [0, .07, 0]), box(.12, .03, .14, ac, [.2 * sc, .27, 0]), box(.12, .03, .14, ac, [-.2 * sc, .27, 0]),
      box(.08, .08, .05, shade(s.gilet, -18), [.1, -.02, .16 * sc]), box(.08, .08, .05, shade(s.gilet, -18), [-.1, -.02, .16 * sc]), box(.36, .05, .01, ac, [0, .15, -.15 * sc]));
    if (s.camp === 'police') sq.attacher('torse', box(.05, .09, .04, '#111', [.15, .14, .16 * sc]));
    if (s.lourd) sq.attacher('torse', box(.17, .07, .2, s.gilet, [.29, .25, 0], [0, 0, -15]), box(.17, .07, .2, s.gilet, [-.29, .25, 0], [0, 0, 15]), box(.2, .14, .05, s.gilet, [0, -.2, .16]));
  }
  // --- petits détails d'équipement ---
  if (s.camp === 'police' && s.gilet) {
    const zf = .147 * sc, zb = -.147 * sc;
    // bandes réfléchissantes « POLICE » (poitrine, dos) et porte-chargeurs à rabat
    sq.attacher('torse', box(.2, .034, .006, '#d9dee5', [-.02, .205, zf]), box(.3, .06, .006, '#d9dee5', [0, .02, zb]));
    for (const x of [-.155, -.085, -.015]) sq.attacher('torse', box(.06, .085, .04, shade(s.gilet, -22), [x, .09, zf + .018]), box(.062, .02, .044, shade(s.gilet, -35), [x, .135, zf + .018]));
    // sangles d'épaule et écusson tricolore sur le bras gauche
    sq.attacher('torse', box(.06, .02, .3 * sc, shade(s.gilet, -15), [.12, .265, 0]), box(.06, .02, .3 * sc, shade(s.gilet, -15), [-.12, .265, 0]));
    sq.attacher('bras_G', box(.012, .046, .017, '#1f4fa8', [.067 * sc, -.09, -.017]), box(.012, .046, .017, '#f2f2f2', [.067 * sc, -.09, 0]), box(.012, .046, .017, '#d4202c', [.067 * sc, -.09, .017]));
    // ceinture : poches latérales, menottes ; étui de pistolet sur la cuisse droite
    sq.attacher('hanches', box(.06, .07, .05, '#17181c', [.19 * sc, .05, .05]), box(.06, .07, .05, '#17181c', [-.19 * sc, .05, .05]), box(.1, .06, .05, '#17181c', [0, .05, -.13]),
      tore(.025, .006, '#9aa1aa', [.12 * sc, .06, -.1], [0, 90, 0]));
    sq.attacher('cuisse_D', box(.04, .16, .1, '#141518', [-.09 * sc, -.15, .01]), box(.03, .05, .04, '#2a2b30', [-.1 * sc, -.05, .03]), box(.1, .02, .14, '#141518', [-.04, -.22, .0]));
  }
  if (s.camp === 'ennemi') {
    sq.attacher('hanches', box(.07, .07, .05, '#1c1c1c', [.18 * sc, .05, .06])); // poche de ceinture
    if (s.id === 'braqueur_pistolet' || s.id === 'braqueur_fusil') // sac du butin dans le dos, sangle en travers
      sq.attacher('torse', box(.32, .17, .15, '#232427', [0, -.02, -.21]), box(.34, .03, .155, '#3a3b40', [0, .06, -.21]), box(.04, .5, .015, '#232427', [0, .08, .122], [0, 0, 38]));
    if (s.id === 'braqueur_pompe') { // cartouchière en travers de la poitrine
      sq.attacher('torse', box(.055, .56, .02, '#3b2f22', [0, .1, .126], [0, 0, 40]));
      const a = 40 * DEG;
      for (let t = -.22; t <= .221; t += .055) sq.attacher('torse', box(.022, .04, .022, '#b3261e', [-Math.sin(a) * t, .1 + Math.cos(a) * t, .14], [0, 0, 40]), box(.023, .012, .023, '#d4af37', [-Math.sin(a) * (t + .02), .1 + Math.cos(a) * (t + .02) , .14], [0, 0, 40]));
    }
    if (s.id === 'mitrailleur') // bande de munitions
      for (let t = -.2; t <= .21; t += .04) sq.attacher('torse', box(.03, .018, .03, '#b8962e', [t * .8, .12 - t * .55, .16 * sc], [0, 0, -34]));
    if (s.id === 'chef_gang') sq.attacher('torse', tore(.085, .009, '#d4af37', [0, .245, .07], [72, 0, 0], 14), box(.04, .03, .01, '#f2f2f2', [.13, .17, .124]));
  }
  if (s.id === 'employe') sq.attacher('torse', box(.045, .065, .006, '#f4f6f8', [.07, -.01, .125]), box(.008, .14, .004, '#c1121f', [.055, .09, .124], [0, 0, 18]));
  if (s.id === 'vigile') { sq.attacher('torse', box(.04, .05, .008, '#d4af37', [.11, .16, .124])); sq.attacher('hanches', box(.05, .09, .035, '#111', [-.18, .05, .06]), cyl(.004, .004, .08, '#111', [-.18, .13, .06], null, 4)); }
  if (s.cravate) sq.attacher('torse', box(.045, .24, .012, s.cravate, [0, .09, .123]), box(.14, .05, .015, '#fff', [0, .25, .115]));
  if (s.capuche) sq.attacher('torse', box(.26, .16, .12, shade(s.tenue, -18), [0, .28, -.13]));
  if (s.extras && s.extras.includes('flash')) sq.attacher('torse', cyl(.03, .03, .09, '#9aa1aa', [-.16, .0, .17], null, 6), cyl(.03, .03, .09, '#9aa1aa', [-.08, .0, .17], null, 6));
  if (s.extras && s.extras.includes('laisse')) sq.attacher('hanches', tore(.06, .012, '#6b4423', [.19, 0, 0], [0, 90, 0]));
  switch (s.sac) {
    case 'radio': sq.attacher('torse', box(.26, .32, .12, '#2f3640', [0, .08, -.19]), box(.08, .04, .01, ac, [0, .18, -.25]), cyl(.006, .006, .55, '#111', [.09, .45, -.2], null, 4)); break;
    case 'medic': sq.attacher('torse', box(.3, .34, .14, '#d9dde3', [0, .07, -.2]), box(.06, .18, .01, '#e63946', [0, .07, -.275]), box(.18, .06, .01, '#e63946', [0, .07, -.275])); break;
    case 'tech': sq.attacher('torse', box(.3, .32, .14, '#7a5230', [0, .07, -.2]), tore(.05, .012, '#f4a261', [.06, .13, -.275], [0, 0, 0]), box(.12, .03, .03, '#adb5bd', [-.06, -.02, -.28])); break;
  }
  sq.attacher('cou', cyl(.055, .06, .09, s.tete === 'cagoule' ? (s.masque || '#1a1b1e') : s.tete === 'casque_cagoule' ? '#141518' : s.peau, [0, .03, 0], null, 6));
  sq.attacher('tete', tete(s));
  // membres : segments arrondis (cylindres effilés) et rotules sphériques aux articulations, portées par l'os du dessous,
  // pour que coudes et genoux restent pleins quand ils plient
  const seg = (rh, rb, h, col, y) => cyl(rh, rb, h, col, [0, y, 0], null, 8);
  const rotule = (r, col, y = 0, ech = [1, 1, 1]) => sph(r, col, [0, y, 0], ech, 8, 6);
  const mains = s.camp === 'civil' ? s.peau : s.gants;
  for (const c of ['G', 'D']) {
    const x = c === 'G' ? 1 : -1;
    // épaule, bras, coude, avant-bras, poignet
    sq.attacher('bras_' + c, rotule(.078 * sc, s.gilet && s.lourd ? s.gilet : manche, -.01, [1, .9, 1]), seg(.064 * sc, .054 * sc, .29, manche, -.17));
    sq.attacher('avantbras_' + c, rotule(.054 * sc, manche), seg(.052 * sc, .043, .26, manche, -.13), seg(.05, .047, .06, mains, -.28));
    // main : paume, doigts repliés, pouce
    sq.attacher('main_' + c, box(.075, .085, .05, mains, [0, -.045, .005]), box(.07, .045, .045, shade(mains, -8), [0, -.1, .018], [25, 0, 0]), box(.026, .055, .03, mains, [x * .042, -.035, .025], [0, 0, x * -20]));
    // hanche, cuisse, genou, tibia, cheville
    sq.attacher('cuisse_' + c, rotule(.088 * sc, pants, -.01), seg(.085 * sc, .064 * sc, .4, pants, -.22));
    sq.attacher('tibia_' + c, rotule(.066 * sc, pants, 0, [1, 1, 1.05]), seg(.062 * sc, .05, .3, pants, -.15), seg(.066, .058, .16, s.bottes, -.34));
    if (s.camp === 'police') sq.attacher('tibia_' + c, box(.12, .11, .045, '#1b1b1f', [0, -.03, .075])); // genouillère
    // pied : semelle, empeigne, talon
    sq.attacher('pied_' + c, box(.12, .045, .28, shade(s.bottes, -25), [0, -.04, .055]), box(.11, .07, .22, s.bottes, [0, .0, .065]), box(.1, .06, .08, s.bottes, [0, .0, -.05]));
  }
}

// ---------- poses ----------
function classe(s) { if (s.bouclier) return 'bouclier'; if (!s.arme) return 'aucune'; return ARMES3D[s.arme].classe; }

// Position de l'arme (repère du torse) selon le mode.
function placementArme(cl, mode) {
  if (cl === 'longue') {
    if (mode === 'vise') return { p: [-.1, .19, .05], r: [0, 0, 0] };
    if (mode === 'bas') return { p: [-.1, .06, .1], r: [32, 18, 0] };
    if (mode === 'dos') return { p: [.0, .1, -.2], r: [0, 90, 38] };
    if (mode === 'cote') return { p: [-.3, -.18, .02], r: [80, 0, 0] };
  }
  if (cl === 'poing') {
    if (mode === 'vise') return { p: [-.04, .19, .52], r: [0, 0, 0] };
    if (mode === 'bas') return { p: [-.05, -.06, .34], r: [38, 0, 0] };
    if (mode === 'dos' || mode === 'cote') return { p: [-.26, -.42, .02], r: [90, 0, 0] };
  }
  if (cl === 'bouclier') {
    if (mode === 'vise') return { p: [-.33, .15, .46], r: [0, 0, 0] };
    if (mode === 'bas') return { p: [-.3, -.02, .36], r: [30, 0, 0] };
    return { p: [-.26, -.42, .02], r: [90, 0, 0] };
  }
  return null;
}
function versTorse(pl, local) { return V(...local).applyQuaternion(qe(...pl.r)).add(V(...pl.p)); }

function poseVide() { return { q: {}, p: {}, s: {} }; }
const setQ = (P, os, x = 0, y = 0, z = 0) => { P.q[os] = qe(x, y, z); };
function brasIK(P, cote, cible, pole) { const [q1, q2] = ik2(EPAULE[cote], cible, BRAS_A, BRAS_B, pole); P.q['bras_' + cote] = q1; P.q['avantbras_' + cote] = q2; }

// Haut du corps armé : place l'arme et les mains. libre = { D: true } pour garder un bras libre.
function hautArme(P, s, mode, opts = {}) {
  const cl = classe(s); const W = ARMES3D[s.arme];
  const pl = placementArme(cl, mode); if (!pl) return;
  if (opts.recul) { pl.p = [pl.p[0], pl.p[1] + .01 * opts.recul, pl.p[2] - .05 * opts.recul]; pl.r = [pl.r[0] - 6 * opts.recul, pl.r[1], pl.r[2]]; }
  P.p.arme = pl.p; P.q.arme = qe(...pl.r);
  const tD = versTorse(pl, W.prise);
  if (!(opts.libre && opts.libre.D) && mode !== 'dos' && mode !== 'cote') brasIK(P, 'D', tD, V(-1, -1, -.4).normalize());
  if (cl === 'bouclier') {
    const bp = mode === 'vise' ? { p: [.06, .08, .42], r: [0, -8, 0] } : mode === 'bas' ? { p: [.08, -.02, .38], r: [8, -8, 0] } : { p: [.1, .05, -.24], r: [0, 0, 0] };
    P.p.bouclier_os = bp.p; P.q.bouclier_os = qe(...bp.r);
    if (!(opts.libre && opts.libre.G) && mode !== 'dos' && mode !== 'cote') brasIK(P, 'G', versTorse(bp, BOUCLIER3D.main), V(1, -1, -.3).normalize());
  } else if (!(opts.libre && opts.libre.G) && mode !== 'dos' && mode !== 'cote') {
    const tG = cl === 'longue' ? versTorse(pl, W.avant) : versTorse(pl, W.avant);
    brasIK(P, 'G', tG, cl === 'longue' ? V(.5, -1, 0).normalize() : V(1, -1, -.4).normalize());
  }
}

// Jambes en cinématique inverse : on place les pieds au sol (repère du personnage, y = 0 au sol) et le bassin ;
// cuisses, tibias et chevilles suivent. pieds = { G: {x, y, z, tangage, lacet}, D: … } ; bassin = {x, y, z, lacet, roulis, tangage}
const HANCHE = { G: V(.1, -.04, 0), D: V(-.1, -.04, 0) }, CUISSE = .43, TIBIA = .42, CHEVILLE = .065, JAMBE = .846;
function jambesIK(P, pieds, bassin) {
  const bp = V(bassin.x || 0, bassin.y, bassin.z || 0), qb = qe(bassin.tangage || 0, bassin.lacet || 0, bassin.roulis || 0), inv = qb.clone().invert();
  P.p.hanches = bp.toArray(); P.q.hanches = qb;
  for (const c of ['G', 'D']) {
    const f = pieds[c], T = V(f.x, (f.y || 0) + CHEVILLE, f.z).sub(bp).applyQuaternion(inv);
    const [q1, q2] = ik2(HANCHE[c], T, CUISSE, TIBIA, V(c === 'G' ? .12 : -.12, -.1, 1).normalize());
    P.q['cuisse_' + c] = q1; P.q['tibia_' + c] = q2;
    // la cheville garde le pied à plat (ou le tangage voulu) quelle que soit la jambe
    P.q['pied_' + c] = qb.clone().multiply(q1).multiply(q2).invert().multiply(qe(f.tangage || 0, f.lacet || 0, 0));
  }
}
// hauteur de bassin maximale pour que les deux jambes atteignent leurs pieds (genoux légèrement fléchis)
function hauteurBassin(pieds, base, bx = 0, bz = 0) {
  let y = base;
  for (const c of ['G', 'D']) {
    const f = pieds[c], dx = f.x - (bx + HANCHE[c].x), dz = f.z - bz;
    y = Math.min(y, (f.y || 0) + CHEVILLE + Math.sqrt(Math.max(.01, JAMBE * JAMBE - dx * dx - dz * dz)) - HANCHE[c].y);
  }
  return y;
}
// trajectoire d'un pied sur un cycle (ph 0 = attaque du talon) : appui (le pied recule au sol, talon → plat → orteils), puis vol
function piedCycle(ph, o) {
  let z, y, tang;
  if (ph < o.appui) {
    const u = ph / o.appui; z = o.pas * (1 - 2 * u); y = 0;
    tang = u < .18 ? -o.talon * (1 - u / .18) : u > .7 ? o.orteils * (u - .7) / .3 : 0;
  } else {
    const u = (ph - o.appui) / (1 - o.appui); z = -o.pas + 2 * o.pas * lisse(u); y = o.lever * Math.sin(Math.PI * Math.min(1, u * 1.15));
    tang = o.orteils * (1 - lisse(u)) - o.talon * lisse(u);
  }
  // le pied pivote sur le talon ou les orteils : la cheville monte d'autant
  y += tang > 0 ? .19 * Math.sin(tang * DEG) : .09 * Math.sin(-tang * DEG);
  return { z, y, tangage: tang };
}
// cycle complet : pieds, bassin (montée/descente, rotation, bascule), et rotation compensée du buste
function cycleMarche(P, ph, o) {
  const pG = piedCycle(ph, o), pD = piedCycle((ph + .5) % 1, o);
  const pieds = { G: { x: o.ecart, ...pG, lacet: -4 }, D: { x: -o.ecart, ...pD, lacet: 4 } };
  const c = Math.cos(2 * Math.PI * ph), s2 = Math.sin(4 * Math.PI * ph);
  const lacet = -o.lacet * c, roulis = o.roulis * Math.sin(2 * Math.PI * ph);
  const bx = .012 * Math.sin(2 * Math.PI * ph);
  const y = hauteurBassin(pieds, o.base, bx) - o.rebond * (1 + s2) * .5;
  jambesIK(P, pieds, { x: bx, y, lacet, roulis, tangage: o.penche || 0 });
  return { lacet, c };
}
// bras ballants (sans arme) : opposés aux jambes, coudes fléchis d'autant plus que le bras part devant
function brasBallants(P, c, A, coude, ecart = 7) {
  setQ(P, 'bras_G', A * c, 0, ecart); setQ(P, 'bras_D', -A * c, 0, -ecart);
  setQ(P, 'avantbras_G', -coude - Math.max(0, -A * c) * .6); setQ(P, 'avantbras_D', -coude - Math.max(0, A * c) * .6);
  setQ(P, 'main_G', 0, 0, 0); setQ(P, 'main_D', 0, 0, 0);
}
// postures fixes
const POSTURE_REPOS = { G: { x: .14, z: .04, lacet: -8 }, D: { x: -.13, z: -.05, lacet: 12 } };
const POSTURE_VISEE = { G: { x: .16, z: .18, lacet: -10 }, D: { x: -.16, z: -.16, lacet: 30 } };
function jambes(P, ph, A, K, baisse = 1) {
  const f = Math.sin(2 * Math.PI * ph), c = Math.cos(2 * Math.PI * ph);
  setQ(P, 'cuisse_G', -A * f); setQ(P, 'tibia_G', K * Math.max(0, c) + 5);
  setQ(P, 'cuisse_D', A * f); setQ(P, 'tibia_D', K * Math.max(0, -c) + 5);
  setQ(P, 'pied_G', -A * f * .3); setQ(P, 'pied_D', A * f * .3);
  P.p.hanches = [0, .95 - baisse * (.85 * (1 - Math.cos(A * f * DEG)) * .8 + .012 * Math.abs(Math.sin(4 * Math.PI * ph))), 0];
}
function brasBalance(P, ph, A, coude) {
  const f = Math.sin(2 * Math.PI * ph);
  setQ(P, 'bras_G', A * f, 0, 7); setQ(P, 'bras_D', -A * f, 0, -7);
  setQ(P, 'avantbras_G', -coude - Math.max(0, A * f) * .5); setQ(P, 'avantbras_D', -coude - Math.max(0, -A * f) * .5);
}
function genoux(P) { // à genoux
  P.p.hanches = [0, .5, -.02]; setQ(P, 'cuisse_G', -5, 0, 3); setQ(P, 'cuisse_D', -5, 0, -3); setQ(P, 'tibia_G', 92); setQ(P, 'tibia_D', 92); setQ(P, 'pied_G', 70); setQ(P, 'pied_D', 70);
}
function accroupi(P) { // pieds à plat, pied gauche devant, talon droit levé
  jambesIK(P, { G: { x: .14, z: .2, lacet: -8 }, D: { x: -.13, z: -.12, y: .02, tangage: 30, lacet: 10 } }, { x: 0, y: .5, z: -.04, tangage: 4 });
}
const lisse = x => x * x * (3 - 2 * x);

// Interpolation entre poses clés [{t (0..1), P}]
function entre(cles) {
  return (ph) => {
    let i = 0; while (i < cles.length - 2 && ph > cles[i + 1].t) i++;
    const a = cles[i], b = cles[i + 1]; const k = lisse(Math.min(1, Math.max(0, (ph - a.t) / (b.t - a.t || 1))));
    const R = poseVide();
    for (const o of new Set([...Object.keys(a.P.q), ...Object.keys(b.P.q)])) R.q[o] = (a.P.q[o] || new THREE.Quaternion()).clone().slerp(b.P.q[o] || new THREE.Quaternion(), k);
    for (const o of new Set([...Object.keys(a.P.p), ...Object.keys(b.P.p)])) { const pa = a.P.p[o] || b.P.p[o], pb = b.P.p[o] || a.P.p[o]; R.p[o] = pa.map((v, j) => v + (pb[j] - v) * k); }
    for (const o of new Set([...Object.keys(a.P.s), ...Object.keys(b.P.s)])) { const sa = a.P.s[o] ?? 1, sb = b.P.s[o] ?? 1; R.s[o] = sa + (sb - sa) * k; }
    return R;
  };
}

// ---------- clips humains ----------
function clipsHumain(sq, s) {
  const cl = classe(s), arme = cl !== 'aucune';
  const out = [];
  const debout = (mode, opts) => { const P = poseVide(); P.p.hanches = [0, .95, 0]; if (arme) hautArme(P, s, mode, opts); else { setQ(P, 'bras_G', 0, 0, 7); setQ(P, 'bras_D', 0, 0, -7); setQ(P, 'avantbras_G', -12); setQ(P, 'avantbras_D', -12); } return P; };
  const S = (P, k) => { k = Math.max(k, .001); if (sq.os.arme) P.s.arme = k; if (sq.os.bouclier_os) P.s.bouclier_os = k; return P; };

  // repos : appui sur la jambe gauche (bassin décalé et incliné), respiration, regard qui balaie
  out.push(clip(sq, 'repos', 2, (ph) => {
    const w = Math.sin(2 * Math.PI * ph), P = debout('bas');
    const b = { x: .03, lacet: 4, roulis: -3 + .6 * w }; b.y = hauteurBassin(POSTURE_REPOS, .945, b.x) - .004 * (1 + w);
    jambesIK(P, POSTURE_REPOS, b);
    setQ(P, 'colonne', 1.2 * w, -4, 3); setQ(P, 'torse', .8 * w); setQ(P, 'tete', 2, 10 * Math.sin(2 * Math.PI * ph + 1), 0);
    if (!arme) { setQ(P, 'bras_G', 3 + w, 0, 8); setQ(P, 'bras_D', -2 - w, 0, -6); setQ(P, 'avantbras_G', -14); setQ(P, 'avantbras_D', -20); setQ(P, 'main_D', 0, 0, -10); }
    return P;
  }));
  // marche : talon-pointe, bassin qui tourne et bascule, buste qui compense, bras opposés aux jambes
  out.push(clip(sq, 'marche', 1, (ph) => {
    const P = debout('bas'); const { lacet, c } = cycleMarche(P, ph, { appui: .6, pas: .3, lever: .11, talon: 16, orteils: 24, base: .935, ecart: .095, lacet: 7, roulis: 3, rebond: .012 });
    setQ(P, 'colonne', 2, -lacet * 1.4, 0); setQ(P, 'tete', 0, lacet * .4, 0);
    if (!arme) brasBallants(P, c, 20, 14);
    return P;
  }));
  // course : phase de vol, buste penché, genoux hauts, bras qui pompent coudes à 90°
  out.push(clip(sq, 'course', .66, (ph) => {
    const P = debout('bas'); const { lacet, c } = cycleMarche(P, ph, { appui: .36, pas: .4, lever: .3, talon: 6, orteils: 38, base: .9, ecart: .08, lacet: 10, roulis: 2, rebond: .04, penche: 6 });
    setQ(P, 'colonne', 9, -lacet * 1.5, 0); setQ(P, 'tete', -10, lacet * .3, 0);
    if (!arme) brasBallants(P, c, 48, 82, 10);
    return P;
  }));
  if (arme) {
    // visée : jambe gauche devant, genoux fléchis, buste penché vers l'avant, arme dans l'axe
    const visee = (r = 0, souffle = 0) => {
      const P = debout('vise', { recul: r }); const b = { lacet: -10, roulis: 0, x: .01, z: .01 }; b.y = hauteurBassin(POSTURE_VISEE, .885, b.x, b.z);
      jambesIK(P, POSTURE_VISEE, b); setQ(P, 'colonne', 7 - 2.5 * r + .7 * souffle, 10, 0); setQ(P, 'torse', 2); setQ(P, 'tete', 4);
      return P;
    };
    out.push(clip(sq, 'viser', 1, (ph) => visee(0, Math.sin(2 * Math.PI * ph))));
    out.push(clip(sq, 'tir', .25, (ph) => visee(ph < .2 ? ph / .2 : Math.max(0, 1 - (ph - .2) / .6))));
    // marche tactique : pas courts et glissés, genoux fléchis, le buste reste stable pour garder l'arme dans l'axe
    out.push(clip(sq, 'marche_visee', 1, (ph) => {
      const P = debout('vise'); const { lacet } = cycleMarche(P, ph, { appui: .62, pas: .24, lever: .08, talon: 8, orteils: 14, base: .885, ecart: .11, lacet: 5, roulis: 2, rebond: .006, penche: 2 });
      setQ(P, 'colonne', 6, -lacet, 0);
      return P;
    }));
    out.push(clip(sq, 'enfoncer', .9, entre([
      { t: 0, P: debout('bas') },
      { t: .35, P: (() => { const P = debout('bas'); P.p.hanches = [0, .93, -.03]; setQ(P, 'cuisse_D', -88); setQ(P, 'tibia_D', 105); setQ(P, 'colonne', -6); setQ(P, 'cuisse_G', 0, 0, 0); setQ(P, 'tibia_G', 12); return P; })() },
      { t: .5, P: (() => { const P = debout('bas'); P.p.hanches = [0, .92, -.06]; setQ(P, 'cuisse_D', -82); setQ(P, 'tibia_D', 2); setQ(P, 'pied_D', -20); setQ(P, 'colonne', -16); setQ(P, 'tibia_G', 15); return P; })() },
      { t: 1, P: debout('bas') }])));
    out.push(clip(sq, 'lancer', .8, entre([
      { t: 0, P: debout('bas') },
      { t: .35, P: (() => { const P = debout('bas', { libre: { D: true } }); setQ(P, 'bras_D', 140, 0, -10); setQ(P, 'avantbras_D', -70); setQ(P, 'colonne', -6, -22, 0); setQ(P, 'cuisse_G', -18); setQ(P, 'cuisse_D', 14); return P; })() },
      { t: .55, P: (() => { const P = debout('bas', { libre: { D: true } }); setQ(P, 'bras_D', -110, 0, -5); setQ(P, 'avantbras_D', -5); setQ(P, 'colonne', 10, 20, 0); setQ(P, 'cuisse_G', -22); setQ(P, 'tibia_G', 15); setQ(P, 'cuisse_D', 16); return P; })() },
      { t: 1, P: debout('bas') }])));
    out.push(clip(sq, 'interagir', 1.2, (ph) => {
      const P = poseVide(); accroupi(P); hautArme(P, s, 'dos'); setQ(P, 'colonne', 22); setQ(P, 'torse', 8); setQ(P, 'tete', 12);
      const w = .04 * Math.sin(2 * Math.PI * ph);
      brasIK(P, 'D', V(-.12 + w, -.32, .4), V(-1, -.5, -.3).normalize()); brasIK(P, 'G', V(.12 - w, -.3, .42), V(1, -.5, -.3).normalize()); return P;
    }));
  } else {
    out.push(clip(sq, 'interagir', 1.2, (ph) => {
      const P = poseVide(); accroupi(P); setQ(P, 'colonne', 22); setQ(P, 'torse', 8); setQ(P, 'tete', 12); const w = .04 * Math.sin(2 * Math.PI * ph);
      brasIK(P, 'D', V(-.12 + w, -.32, .4), V(-1, -.5, -.3).normalize()); brasIK(P, 'G', V(.12 - w, -.3, .42), V(1, -.5, -.3).normalize()); return P;
    }));
  }
  // étourdi (flash, morsure, explosion)
  out.push(clip(sq, 'etourdi', 1.2, (ph) => {
    const P = poseVide(); P.p.hanches = [0, .9, -.03]; setQ(P, 'cuisse_G', -18, 0, 4); setQ(P, 'tibia_G', 30); setQ(P, 'cuisse_D', -8, 0, -4); setQ(P, 'tibia_D', 20);
    const sw = Math.sin(2 * Math.PI * ph); setQ(P, 'colonne', 14, 0, 9 * sw); setQ(P, 'tete', 18, 12 * sw, 0);
    if (arme) hautArme(P, s, 'cote');
    brasIK(P, 'D', V(-.06, .43, .2), V(-1, -1, .2).normalize()); brasIK(P, 'G', V(.06, .43, .2), V(1, -1, .2).normalize()); return P;
  }));
  // à terre (blessé ou mort) : chute en arrière, arme lâchée
  const allonge = (() => {
    const P = poseVide(); setQ(P, 'racine', -90, 0, 0); P.p.racine = [0, .14, 0]; P.p.hanches = [0, .95, 0];
    setQ(P, 'bras_G', -10, 0, 75); setQ(P, 'bras_D', 20, 0, -60); setQ(P, 'avantbras_G', -30); setQ(P, 'avantbras_D', -50);
    setQ(P, 'cuisse_G', -8, 0, 10); setQ(P, 'cuisse_D', -25, 0, -6); setQ(P, 'tibia_D', 35); setQ(P, 'tete', 0, 30, 0); setQ(P, 'pied_G', 30); setQ(P, 'pied_D', 30);
    return S(P, 0);
  })();
  const plie = (() => { const P = debout(arme ? 'bas' : undefined); jambesIK(P, { G: { x: .12, z: .12 }, D: { x: -.16, z: -.05, tangage: 20 } }, { y: .55, z: -.12, lacet: 18, roulis: 6, tangage: -8 }); setQ(P, 'colonne', -14, 10, 0); setQ(P, 'tete', -20, -15, 0); return P; })();
  out.push(clip(sq, 'aterre', 1.1, entre([{ t: 0, P: debout(arme ? 'bas' : undefined) }, { t: .35, P: plie }, { t: .45, P: S(Object.assign(poseVide(), plie, { s: {} }), 0) }, { t: .85, P: allonge }, { t: 1, P: allonge }])));

  // reddition / menottes / panique (ennemis et civils)
  const mainsTete = (P) => { brasIK(P, 'D', V(-.09, .5, .0), V(-1, .3, -.3).normalize()); brasIK(P, 'G', V(.09, .5, .0), V(1, .3, -.3).normalize()); };
  if (s.camp !== 'police') {
    const levees = (() => { const P = debout(); brasIK(P, 'D', V(-.28, .62, .1), V(-1, -.2, 0).normalize()); brasIK(P, 'G', V(.28, .62, .1), V(1, -.2, 0).normalize()); return S(P, 0); })();
    const aGenoux = (() => { const P = poseVide(); genoux(P); mainsTete(P); setQ(P, 'tete', 12); return S(P, 0); })();
    out.push(clip(sq, 'reddition', 1.4, entre([{ t: 0, P: debout(arme ? 'bas' : undefined) }, { t: .3, P: levees }, { t: .8, P: aGenoux }, { t: 1, P: aGenoux }])));
    const menotte = (() => { const P = poseVide(); genoux(P); setQ(P, 'colonne', 6); setQ(P, 'tete', 15); brasIK(P, 'D', V(-.07, -.1, -.24), V(-1, -.4, .2).normalize()); brasIK(P, 'G', V(.07, -.1, -.24), V(1, -.4, .2).normalize()); return S(P, 0); })();
    out.push(clip(sq, 'menotte', .8, entre([{ t: 0, P: aGenoux }, { t: .7, P: menotte }, { t: 1, P: menotte }])));
  }
  if (s.camp === 'civil') {
    out.push(clip(sq, 'panique', 1.2, (ph) => { const P = poseVide(); genoux(P); mainsTete(P); setQ(P, 'colonne', 10, 0, 3 * Math.sin(2 * Math.PI * ph * 2)); setQ(P, 'tete', 22, 6 * Math.sin(2 * Math.PI * ph), 0); return P; }));
  }
  return out;
}

// Pièces retravaillées dans Blender (tools/blender/persos.py) : arêtes chanfreinées et détails modélisés.
// Le fichier JSON donne, par os, des triangles dans le repère de l'os et une palette [couleur, matière|null].
const DOSSIER_BLENDER = path.join(import.meta.dirname, 'persos_blender');
function piecesBlender(sq, id) {
  const f = path.join(DOSSIER_BLENDER, id + '.json');
  if (!fs.existsSync(f)) return false;
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  sq.pieces = sq.pieces.filter(p => p.os === 'arme' || p.os === 'bouclier_os'); // l'arme et le bouclier ont leur propre modèle
  for (const [os, groupes] of Object.entries(d.os)) for (const [ci, pos] of Object.entries(groupes)) {
    const [hex, matiere] = d.palette[ci], c = new THREE.Color(hex);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const col = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) col.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    if (matiere) fixerMateriau(g, matiere);
    sq.attacher(os, g);
  }
  return true;
}

// squelette et pièces d'origine (sans passer par Blender) : sert aussi à l'export vers Blender
export function preparerPersonnage(s) {
  const sq = new Squelette(); sq.classer = classeurPersonnage(s);
  sq.ajouterOs('racine', null, 0, 0, 0);
  sq.ajouterOs('hanches', 'racine', 0, .95, 0);
  sq.ajouterOs('colonne', 'hanches', 0, .08, 0);
  sq.ajouterOs('torse', 'colonne', 0, .22, 0);
  sq.ajouterOs('cou', 'torse', 0, .27, 0);
  sq.ajouterOs('tete', 'cou', 0, .06, 0);
  for (const c of ['G', 'D']) {
    const x = c === 'G' ? 1 : -1;
    sq.ajouterOs('bras_' + c, 'torse', EPAULE[c].x, EPAULE[c].y, 0); sq.ajouterOs('avantbras_' + c, 'bras_' + c, 0, -BRAS_A, 0); sq.ajouterOs('main_' + c, 'avantbras_' + c, 0, -BRAS_B, 0);
    sq.ajouterOs('cuisse_' + c, 'hanches', x * .1, -.04, 0); sq.ajouterOs('tibia_' + c, 'cuisse_' + c, 0, -.43, 0); sq.ajouterOs('pied_' + c, 'tibia_' + c, 0, -.42, 0);
  }
  const cl = classe(s);
  if (cl !== 'aucune') { const pl = placementArme(cl, 'bas'); sq.ajouterOs('arme', 'torse', ...pl.p); sq.attacher('arme', ARMES3D[s.arme].geo()); }
  if (cl === 'bouclier') { sq.ajouterOs('bouclier_os', 'torse', .08, -.02, .38); sq.attacher('bouclier_os', BOUCLIER3D.geo(), BOUCLIER3D.verre()); }
  corps(sq, s);
  return { sq, cl };
}
export function construirePersonnage(s, { blender = true } = {}) {
  const { sq, cl } = preparerPersonnage(s);
  if (blender) piecesBlender(sq, s.id);
  const obj = sq.construire(s.id);
  obj.userData = { nom: s.nom, camp: s.camp, arme: s.arme || null, classe: cl };
  return { objet: obj, clips: clipsHumain(sq, s) };
}

// ---------- chien K9 ----------
export function construireChien() {
  const coat = '#c08a4a', fonce = '#8a5f30', selle = '#3b2a1a', ac = '#2ec4b6';
  const sq = new Squelette(); sq.classer = classeurCouleurs([[coat, 'cheveux'], [fonce, 'cheveux'], [selle, 'cuir'], [ac, 'sangle']], 'cheveux', .03);
  sq.ajouterOs('racine', null, 0, 0, 0);
  sq.ajouterOs('corps', 'racine', 0, .52, 0);
  sq.ajouterOs('cou', 'corps', 0, .07, .28);
  sq.ajouterOs('tete', 'cou', 0, .13, .07);
  sq.ajouterOs('machoire', 'tete', 0, -.05, .08);
  sq.ajouterOs('queue', 'corps', 0, .06, -.31);
  const pattes = { AG: [.1, -.06, .22], AD: [-.1, -.06, .22], PG: [.1, -.05, -.22], PD: [-.1, -.05, -.22] };
  for (const [k, p] of Object.entries(pattes)) { sq.ajouterOs('haut_' + k, 'corps', ...p); sq.ajouterOs('bas_' + k, 'haut_' + k, 0, -.24, 0); }
  sq.attacher('corps', box(.25, .25, .6, coat, [0, 0, -.02]), box(.27, .28, .2, coat, [0, -.01, .2]), box(.26, .06, .42, selle, [0, .13, -.06]),
    box(.29, .21, .24, '#1b1b1f', [0, .02, .1]), box(.3, .045, .25, ac, [0, .1, .1]), box(.05, .04, .01, '#f1f3f5', [.1, .03, .225]));
  sq.attacher('cou', box(.14, .2, .14, coat, [0, .07, .02], [-25, 0, 0]), tore(.07, .012, '#2b2b2b', [0, .02, .02], [65, 0, 0]));
  sq.attacher('tete', box(.17, .15, .19, coat, [0, 0, .03]), box(.1, .07, .15, fonce, [0, -.03, .17]), box(.05, .04, .03, '#111', [0, -.005, .25]),
    cone(.035, .1, fonce, [.055, .11, -.01], [-10, 0, 10], 4), cone(.035, .1, fonce, [-.055, .11, -.01], [-10, 0, -10], 4),
    box(.025, .02, .02, '#111', [.05, .03, .12]), box(.025, .02, .02, '#111', [-.05, .03, .12]));
  sq.attacher('machoire', box(.08, .03, .12, fonce, [0, 0, .06]), box(.06, .015, .01, '#fff', [0, .015, .11]));
  sq.attacher('queue', cyl(.022, .035, .3, coat, [0, .05, -.13], [-65, 0, 0], 5));
  for (const k of Object.keys(pattes)) {
    sq.attacher('haut_' + k, box(.08, .25, .1, coat, [0, -.11, 0]));
    sq.attacher('bas_' + k, box(.065, .23, .07, coat, [0, -.11, 0]), box(.08, .045, .1, fonce, [0, -.215, .02]));
  }
  const obj = sq.construire('chien_k9'); obj.userData = { nom: 'Chien K9', camp: 'police' };
  const pattesQ = (P, ph, A, K, deph) => {
    for (const [k, o] of Object.entries(deph)) { const f = Math.sin(2 * Math.PI * (ph + o)), c = Math.cos(2 * Math.PI * (ph + o)); setQ(P, 'haut_' + k, -A * f); setQ(P, 'bas_' + k, (k[0] === 'A' ? -1 : 1) * K * Math.max(0, c)); }
  };
  const clips = [
    clip(sq, 'repos', 2, (ph) => { const P = poseVide(); setQ(P, 'queue', 0, 25 * Math.sin(2 * Math.PI * ph * 3), 0); setQ(P, 'tete', 4 * Math.sin(2 * Math.PI * ph), 10 * Math.sin(2 * Math.PI * ph), 0); P.p.corps = [0, .52 + .006 * Math.sin(2 * Math.PI * ph * 2), 0]; return P; }),
    clip(sq, 'marche', .8, (ph) => { const P = poseVide(); pattesQ(P, ph, 24, 30, { AG: 0, PD: 0, AD: .5, PG: .5 }); setQ(P, 'queue', 10, 12 * Math.sin(2 * Math.PI * ph), 0); P.p.corps = [0, .52 + .01 * Math.cos(4 * Math.PI * ph), 0]; return P; }),
    clip(sq, 'course', .45, (ph) => { const P = poseVide(); pattesQ(P, ph, 42, 50, { AG: 0, AD: .1, PG: .5, PD: .6 }); setQ(P, 'corps', 7 * Math.sin(2 * Math.PI * ph)); setQ(P, 'queue', -15); setQ(P, 'tete', -8 * Math.sin(2 * Math.PI * ph)); P.p.corps = [0, .5 + .04 * Math.sin(2 * Math.PI * ph), 0]; return P; }),
    clip(sq, 'attaque', .8, entre([
      { t: 0, P: poseVide() },
      { t: .3, P: (() => { const P = poseVide(); P.p.corps = [0, .58, .25]; setQ(P, 'corps', -12); setQ(P, 'haut_PG', 40); setQ(P, 'haut_PD', 40); setQ(P, 'haut_AG', -50); setQ(P, 'haut_AD', -50); setQ(P, 'tete', -15); setQ(P, 'machoire', 40); setQ(P, 'queue', -30); return P; })() },
      { t: .6, P: (() => { const P = poseVide(); P.p.corps = [0, .5, .15]; setQ(P, 'corps', 5); setQ(P, 'tete', 10, 15, 0); setQ(P, 'machoire', 10); return P; })() },
      { t: 1, P: poseVide() }])),
    clip(sq, 'aterre', 1, entre([{ t: 0, P: poseVide() }, { t: .7, P: (() => { const P = poseVide(); setQ(P, 'racine', 0, 0, 88); P.p.racine = [.0, .15, 0]; P.p.corps = [0, .52, 0]; setQ(P, 'tete', 0, 0, -20); setQ(P, 'haut_AG', -20); setQ(P, 'haut_AD', -30); setQ(P, 'haut_PG', 20); setQ(P, 'haut_PD', 30); return P; })() }, { t: 1, P: (() => { const P = poseVide(); setQ(P, 'racine', 0, 0, 88); P.p.racine = [.0, .15, 0]; P.p.corps = [0, .52, 0]; setQ(P, 'tete', 0, 0, -20); setQ(P, 'haut_AG', -20); setQ(P, 'haut_AD', -30); setQ(P, 'haut_PG', 20); setQ(P, 'haut_PD', 30); return P; })() }])),
  ];
  return { objet: obj, clips };
}
