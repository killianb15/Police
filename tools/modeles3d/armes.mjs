// Armes et équipements en 3D. Repère de l'arme : canon vers +Z, haut = +Y.
// Armes longues : origine à la crosse (épaule). Armes de poing : origine à la poignée.
// "prise" = position du poignet droit, "avant" = poignet gauche (repère de l'arme).
import fs from 'fs';
import path from 'path';
import { THREE, MATIERES, classeurCouleurs, box, cyl, tore, cone, sph } from './lib.mjs';

// Modèles détaillés faits dans Blender (tools/blender/armes.py) : un fichier JSON par arme, triangles + une couleur par triangle.
// S'il manque, l'arme garde sa forme simple définie plus bas.
const DOSSIER_BLENDER = path.join(import.meta.dirname, 'armes_blender');
function geoBlender(id) {
  const f = path.join(DOSSIER_BLENDER, id + '.json'); if (!fs.existsSync(f)) return null;
  const d = JSON.parse(fs.readFileSync(f, 'utf8')), cols = d.palette.map(h => new THREE.Color(h)), mats = d.palette.map(h => MATIERES[matiereArme(h)] / 15);
  const g = new THREE.BufferGeometry(), a = new Float32Array(d.pos.length), m = new Float32Array(d.pos.length / 3);
  d.couleur.forEach((ci, t) => { const c = cols[ci]; for (let k = 0; k < 3; k++) { a.set([c.r, c.g, c.b], (t * 3 + k) * 3); m[t * 3 + k] = mats[ci]; } });
  g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('materiau', new THREE.BufferAttribute(m, 1));
  g.computeVertexNormals();
  return g;
}

// matière d'une couleur de la palette des armes (Blender ou formes simples)
const MATIERE_ARME = { '#2b2f36': 'metal', '#3d434d': 'metal', '#5a606a': 'metal', '#25282d': 'metal', '#1e2024': 'metal', '#050505': 'neutre', '#3a3f47': 'metal',
  '#17191d': 'polymere', '#0d0f12': 'polymere', '#1b1c1f': 'caoutchouc', '#101114': 'caoutchouc', '#1d1f24': 'polymere', '#222': 'polymere', '#2a2a2a': 'polymere',
  '#8b5a2b': 'bois', '#6b4220': 'bois', '#a8703a': 'bois', '#3a2a1a': 'bois', '#5c3a21': 'bois', '#d4af37': 'metal', '#a8842a': 'metal', '#c9a227': 'metal', '#c9a144': 'metal',
  '#4b5320': 'polymere', '#3a4119': 'polymere', '#b3261e': 'polymere', '#3a8fb7': 'neutre', '#cfe8ff': 'neutre', '#e0e0e0': 'metal', '#f4d35e': 'polymere', '#ffef8a': 'neutre', '#ff3030': 'neutre', '#ff2020': 'neutre', '#f2f2f2': 'neutre' };
export const matiereArme = h => MATIERE_ARME[h.toLowerCase()] || 'polymere';
export const classerArme = classeurCouleurs(Object.entries(MATIERE_ARME), 'polymere', .02);
const MET = '#2b2f36', MET2 = '#3d434d', DRK = '#17191d', WOOD = '#8b5a2b', GOLD = '#d4af37', GUN2 = '#3a3f47', OLIVE = '#4b5320';

export const ARMES3D = {
  carabine: {
    nom: 'Carabine', classe: 'longue', prise: [0, -.06, .2], avant: [0, -.05, .44],
    geo: () => [box(.05, .1, .2, DRK, [0, -.01, .08]), box(.055, .08, .3, MET2, [0, 0, .32]), box(.035, .1, .045, DRK, [0, -.08, .24], [-15, 0, 0]),
      box(.035, .14, .07, MET, [0, -.1, .38], [12, 0, 0]), box(.06, .065, .26, GUN2, [0, 0, .6]), cyl(.012, .012, .16, DRK, [0, 0, .81], [90, 0, 0], 6),
      box(.035, .05, .1, '#0d0f12', [0, .07, .32]), box(.02, .02, .005, '#4cc9f0', [0, .075, .371]), box(.01, .03, .01, MET, [0, .045, .7])],
  },
  pm: {
    nom: 'Pistolet-mitrailleur', classe: 'longue', prise: [0, -.06, .2], avant: [0, -.06, .36],
    geo: () => [box(.04, .06, .14, DRK, [0, -.01, .07]), box(.05, .07, .26, MET2, [0, 0, .27]), box(.035, .1, .045, DRK, [0, -.08, .22], [-15, 0, 0]),
      box(.032, .13, .05, MET, [0, -.1, .33], [18, 0, 0]), cyl(.012, .012, .08, DRK, [0, 0, .44], [90, 0, 0], 6), box(.03, .03, .06, '#0d0f12', [0, .05, .25])],
  },
  ak: {
    nom: "Fusil d'assaut", classe: 'longue', prise: [0, -.06, .21], avant: [0, -.05, .45],
    geo: () => [box(.05, .1, .22, WOOD, [0, -.02, .09]), box(.055, .08, .28, MET2, [0, 0, .33]), box(.035, .1, .045, WOOD, [0, -.08, .25], [-15, 0, 0]),
      box(.035, .1, .07, MET, [0, -.1, .38], [10, 0, 0]), box(.035, .1, .07, MET, [0, -.18, .41], [30, 0, 0]), box(.06, .065, .2, WOOD, [0, 0, .57]),
      box(.03, .03, .25, MET, [0, .05, .6]), cyl(.011, .011, .2, DRK, [0, 0, .76], [90, 0, 0], 6), box(.01, .04, .01, MET, [0, .04, .84])],
  },
  pompe: {
    nom: 'Fusil à pompe', classe: 'longue', prise: [0, -.06, .2], avant: [0, -.06, .5],
    geo: () => [box(.05, .1, .2, DRK, [0, -.02, .08]), box(.055, .09, .22, MET2, [0, 0, .3]), box(.035, .1, .045, DRK, [0, -.08, .22], [-15, 0, 0]),
      cyl(.016, .016, .5, MET, [0, .02, .65], [90, 0, 0], 6), cyl(.014, .014, .4, MET2, [0, -.025, .6], [90, 0, 0], 6), box(.065, .07, .16, '#1f2328', [0, -.02, .53])],
  },
  pompe_scie: {
    nom: 'Fusil à canon scié', classe: 'longue', prise: [0, -.06, .08], avant: [0, -.06, .34],
    geo: () => [box(.04, .09, .1, WOOD, [0, -.05, .05], [-30, 0, 0]), box(.05, .08, .16, MET2, [0, 0, .17]), cyl(.016, .016, .3, MET, [.017, .01, .4], [90, 0, 0], 6),
      cyl(.016, .016, .3, MET, [-.017, .01, .4], [90, 0, 0], 6), box(.06, .04, .14, WOOD, [0, -.03, .35])],
  },
  precision: {
    nom: 'Fusil de précision', classe: 'longue', prise: [0, -.06, .26], avant: [0, -.06, .46],
    geo: () => [box(.055, .12, .3, OLIVE, [0, -.02, .12]), box(.035, .1, .045, OLIVE, [0, -.09, .28], [-15, 0, 0]), box(.05, .08, .25, MET2, [0, 0, .38]),
      cyl(.022, .022, .26, '#0d0f12', [0, .075, .38], [90, 0, 0], 8), cyl(.03, .03, .05, '#0d0f12', [0, .075, .25], [90, 0, 0], 8), cyl(.032, .032, .06, '#0d0f12', [0, .075, .53], [90, 0, 0], 8),
      cyl(.013, .013, .5, MET, [0, 0, .75], [90, 0, 0], 6), box(.03, .03, .05, DRK, [0, 0, 1.02]), box(.012, .012, .2, MET, [.025, -.04, .66]), box(.012, .012, .2, MET, [-.025, -.04, .66])],
  },
  chasse: {
    nom: 'Fusil de chasse à lunette', classe: 'longue', prise: [0, -.06, .25], avant: [0, -.05, .45],
    geo: () => [box(.05, .11, .3, WOOD, [0, -.03, .12], [5, 0, 0]), box(.05, .07, .22, MET2, [0, 0, .37]), box(.06, .05, .22, WOOD, [0, -.03, .55]),
      cyl(.02, .02, .24, '#0d0f12', [0, .065, .37], [90, 0, 0], 8), cyl(.012, .012, .42, MET, [0, .01, .72], [90, 0, 0], 6)],
  },
  mitrailleuse: {
    nom: 'Mitrailleuse', classe: 'longue', prise: [0, -.07, .26], avant: [0, -.07, .48],
    geo: () => [box(.06, .12, .22, MET, [0, -.01, .09]), box(.08, .12, .36, MET2, [0, 0, .38]), box(.035, .1, .045, DRK, [0, -.1, .28], [-15, 0, 0]),
      box(.12, .14, .14, OLIVE, [.08, -.07, .38]), box(.04, .04, .16, MET, [0, .1, .38]), cyl(.03, .03, .3, MET, [0, 0, .7], [90, 0, 0], 8),
      cyl(.012, .012, .2, DRK, [0, 0, .95], [90, 0, 0], 6), box(.012, .012, .25, MET, [.03, -.05, .78]), box(.012, .012, .25, MET, [-.03, -.05, .78])],
  },
  pistolet: {
    nom: 'Pistolet', classe: 'poing', prise: [0, -.05, -.03], avant: [.02, -.06, -.02],
    geo: () => [box(.03, .035, .19, MET2, [0, .035, .07]), box(.028, .025, .16, MET, [0, .012, .06]), box(.028, .1, .045, MET, [0, -.04, 0], [-15, 0, 0])],
  },
  revolver_or: {
    nom: 'Revolver doré', classe: 'poing', prise: [0, -.05, -.03], avant: [.02, -.06, -.02],
    geo: () => [box(.03, .1, .05, '#5c3a21', [0, -.04, -.01], [-20, 0, 0]), box(.032, .04, .06, GOLD, [0, .02, .03]), cyl(.026, .026, .05, '#c9a227', [0, .02, .07], [90, 0, 0], 6),
      cyl(.011, .011, .17, GOLD, [0, .03, .18], [90, 0, 0], 6), box(.008, .015, .01, GOLD, [0, .045, .26])],
  },
  taser: {
    nom: 'Taser', classe: 'poing', prise: [0, -.05, -.03], avant: [.02, -.06, -.02],
    geo: () => [box(.035, .045, .16, '#f4d35e', [0, .03, .06]), box(.038, .05, .04, '#222', [0, .03, .15]), box(.028, .1, .045, '#1d1f24', [0, -.04, 0], [-15, 0, 0])],
  },
};

// Bouclier balistique (repère : face avant vers +Z, centre au milieu)
export const BOUCLIER3D = {
  nom: 'Bouclier balistique', main: [.06, -.06, -.1],
  geo: () => [box(.56, .95, .04, '#2c3440', [0, 0, 0]), box(.58, .03, .05, '#4ea8de', [0, .475, 0]), box(.58, .03, .05, '#4ea8de', [0, -.475, 0]),
    box(.03, .95, .05, '#4ea8de', [.29, 0, 0]), box(.03, .95, .05, '#4ea8de', [-.29, 0, 0]), box(.4, .07, .01, '#f1f3f5', [0, -.08, .025]),
    box(.04, .12, .06, '#111', [.06, -.05, -.05])],
  verre: () => [box(.3, .1, .02, '#8ecae6', [0, .3, .02])],
};

export const EQUIPEMENTS3D = {
  grenade_flash: { nom: 'Grenade flash', geo: () => [cyl(.03, .03, .1, '#9aa1aa', [0, .05, 0]), box(.062, .025, .062, '#f1f3f5', [0, .06, 0]), cyl(.02, .02, .025, '#495057', [0, .112, 0]), box(.01, .08, .015, '#6c757d', [.03, .08, 0], [0, 0, -15]), tore(.012, .003, '#adb5bd', [-.02, .13, 0], [90, 0, 0])] },
  grenade_fumee: { nom: 'Grenade fumigène', geo: () => [cyl(.03, .03, .11, '#6a994e', [0, .055, 0]), box(.062, .02, .062, '#f1f3f5', [0, .07, 0]), cyl(.02, .02, .025, '#495057', [0, .122, 0]), box(.01, .08, .015, '#6c757d', [.03, .085, 0], [0, 0, -15])] },
  trousse_medicale: { nom: 'Trousse médicale', geo: () => [box(.36, .22, .14, '#d62828', [0, .11, 0]), box(.05, .15, .01, '#fff', [0, .11, .071]), box(.15, .05, .01, '#fff', [0, .11, .071]), box(.14, .03, .03, '#1d1f24', [0, .24, 0])] },
  charge_breche: { nom: 'Charge de brèche', geo: () => [box(.34, .14, .06, '#d9d3b0', [0, .07, 0]), box(.12, .07, .04, '#222', [0, .1, .045]), box(.08, .03, .01, '#c1121f', [0, .1, .066]), cyl(.004, .004, .14, '#e63946', [.1, .14, .03], [0, 0, 60], 4)] },
  megaphone: { nom: 'Mégaphone', geo: () => [cone(.1, .26, '#f1f3f5', [0, .12, .1], [90, 0, 0], 10), cyl(.105, .105, .03, '#e63946', [0, .12, .23], [90, 0, 0], 10), box(.05, .12, .06, '#343a40', [0, .03, -.02], [-15, 0, 0])] },
  radio: { nom: 'Radio', geo: () => [box(.07, .2, .04, '#212529', [0, .1, 0]), box(.05, .05, .005, '#90e0ef', [0, .15, .022]), cyl(.007, .007, .14, '#343a40', [.02, .27, 0], [0, 0, 0], 5)] },
  menottes: { nom: 'Menottes', geo: () => [tore(.04, .008, '#adb5bd', [-.05, .01, 0], [90, 0, 0]), tore(.04, .008, '#adb5bd', [.05, .01, 0], [90, 0, 0]), box(.03, .012, .012, '#6c757d', [0, .01, 0])] },
};

// remplace la forme simple par le modèle Blender quand il existe
for (const [id, arme] of Object.entries(ARMES3D)) {
  const simple = arme.geo;
  arme.geo = () => { const g = geoBlender(id); return g ? [g] : simple(); };
}
