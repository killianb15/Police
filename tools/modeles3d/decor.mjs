// Objets, véhicules et carte de la banque en 3D (low-poly).
// Repère des objets : même orientation que les sprites 2D (x 2D -> X, y 2D -> Z). Origine au sol, au centre.
import fs from 'fs';
import path from 'path';
import { THREE, plan, box, cyl, ico, sph, cone, tore, prisme, maillage, fusion, colorerParFace, matCouleurs, matVerre, fixerMateriau, classeurCouleurs, MATIERES, PX, M, DEG } from './lib.mjs';

const k = PX; // mètres par pixel 2D
const WOOD = '#94673f', WOOD_D = '#6e4a30', METAL = '#adb5bd', DARK = '#212529';

// Chaque objet : [nom, () => ({ o: [géométries opaques], v: [verre] })]
export const OBJETS3D = {
  bureau: ['Bureau', () => {
    const w = 96 * k, d = 56 * k, o = [box(w, .05, d, WOOD, [0, .73, 0]), box(.05, .7, d - .06, WOOD_D, [-w / 2 + .05, .35, 0]), box(.05, .7, d - .06, WOOD_D, [w / 2 - .05, .35, 0]), box(w - .1, .5, .03, WOOD_D, [0, .45, -d / 2 + .05]),
      box(.55, .34, .04, '#1b1d21', [0, 1.0, -d / 2 + .15]), box(.5, .29, .01, '#4cc9f0', [0, 1.0, -d / 2 + .175]), box(.06, .2, .06, '#343a40', [0, .85, -d / 2 + .12]),
      box(.45, .02, .15, '#d0d4d9', [0, .765, -.02]), box(.22, .01, .3, '#fff', [-.6, .76, 0], [0, 10, 0]), cyl(.04, .04, .1, '#e63946', [.65, .8, -.15]), box(.2, .06, .18, '#333', [.55, .78, .15])];
    return { o };
  }],
  chaise: ['Chaise de bureau', () => ({ o: [cyl(.25, .25, .08, '#2b2d42', [0, .48, 0], null, 10), box(.06, .55, .44, '#1d1e2c', [-.24, .78, 0], [0, 0, -8]), cyl(.03, .03, .4, '#555', [0, .24, 0], null, 6),
    ...[0, 72, 144, 216, 288].map(a => box(.3, .03, .04, '#333', [Math.cos(a * DEG) * .15, .04, Math.sin(a * DEG) * .15], [0, -a, 0])), box(.25, .04, .05, '#1d1e2c', [0, .64, .22]), box(.25, .04, .05, '#1d1e2c', [0, .64, -.22])] })],
  plante: ['Plante', () => {
    const o = [cyl(.22, .17, .42, '#a0522d', [0, .21, 0], null, 8), cyl(.2, .2, .02, '#5a3a22', [0, .41, 0], null, 8)];
    const cols = ['#2d6a4f', '#40916c', '#52b788'];
    for (let i = 0; i < 9; i++) { const a = i * 40 * DEG; o.push(box(.1, .5, .02, cols[i % 3], [Math.cos(a) * .15, .7, Math.sin(a) * .15], [Math.sin(a) * 35, -i * 40, -Math.cos(a) * 35])); }
    o.push(ico(.15, '#2d6a4f', [0, .75, 0], [1, 1.4, 1], 0)); return { o };
  }],
  canape: ['Canapé', () => { const w = 112 * k, d = 48 * k; return { o: [box(w, .42, d, '#56456a', [0, .21, 0]), box(w, .45, .22, '#6d597a', [0, .62, -d / 2 + .11]), box(.25, .25, d, '#6d597a', [-w / 2 + .125, .55, 0]), box(.25, .25, d, '#6d597a', [w / 2 - .125, .55, 0]), box(w / 2 - .27, .1, d - .25, '#8a7090', [-w / 4 + .06, .47, .1]), box(w / 2 - .27, .1, d - .25, '#8a7090', [w / 4 - .06, .47, .1])] }; }],
  banc: ["Banc d'attente", () => { const w = 128 * k, d = 36 * k; return { o: [box(w, .06, d, '#343a40', [0, .4, 0]), box(.06, .4, d - .1, METAL, [-w / 2 + .15, .2, 0]), box(.06, .4, d - .1, METAL, [w / 2 - .15, .2, 0]), ...[0, 1, 2].map(i => box(w / 3 - .06, .08, d - .1, '#6c757d', [-w / 3 + i * w / 3, .47, 0]))] }; }],
  distributeur: ['Distributeur de billets', () => { const w = 48 * k, d = 40 * k; return { o: [box(w, 1.55, d, '#adb5bd', [0, .775, 0]), box(w + .02, .2, d + .02, '#2a9d8f', [0, 1.6, 0]), box(.36, .26, .02, '#4cc9f0', [0, 1.2, -d / 2 - .005], [-12, 0, 0]), box(.3, .12, .14, '#8d99ae', [0, .95, -d / 2 - .05], [20, 0, 0]), box(.2, .02, .02, '#212529', [0, .75, -d / 2 - .01])] }; }],
  pilier: ['Pilier', () => ({ o: [cyl(.42, .42, 2.8, '#e9e4d8', [0, 1.4, 0], null, 8), box(.95, .15, .95, '#d8d2c4', [0, .075, 0]), box(.95, .15, .95, '#d8d2c4', [0, 2.75, 0])] })],
  cordon: ["Cordon de file d'attente", () => {
    const w = 112 * k, o = [];
    for (const x of [-w / 2, w / 2]) o.push(cyl(.025, .025, .95, '#c9a227', [x, .47, 0], null, 6), cyl(.15, .15, .03, '#c9a227', [x, .015, 0], null, 8), sph(.04, '#fff3b0', [x, .97, 0]));
    for (let i = 0; i < 8; i++) { const t0 = i / 8, t1 = (i + 1) / 8, x0 = -w / 2 + w * t0, x1 = -w / 2 + w * t1, y0 = .9 - .25 * Math.sin(Math.PI * t0), y1 = .9 - .25 * Math.sin(Math.PI * t1); o.push(box(Math.hypot(x1 - x0, y1 - y0) + .01, .03, .03, '#9d0208', [(x0 + x1) / 2, (y0 + y1) / 2, 0], [0, 0, Math.atan2(y1 - y0, x1 - x0) / DEG])); }
    return { o };
  }],
  fontaine: ['Fontaine à eau', () => ({ o: [box(.32, 1.0, .32, '#e9ecef', [0, .5, 0]), box(.2, .02, .1, '#adb5bd', [0, .7, .16])], v: [cyl(.13, .13, .42, '#8ecae6', [0, 1.22, 0], null, 8)] })],
  casiers_coffre: ['Coffres individuels', () => { const w = 64 * k, d = 24 * k, o = [box(w, 2.2, d, '#8d939b', [0, 1.1, 0])]; for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) o.push(box(w / 4 - .03, .24, .02, '#b0b6bf', [-w / 2 + w / 8 + c * w / 4, .2 + r * .27, d / 2 + .005]), box(.02, .02, .02, '#495057', [-w / 2 + w / 8 + c * w / 4 + .08, .2 + r * .27, d / 2 + .02])); return { o }; }],
  palette_billets: ['Palette de billets', () => { const w = 64 * k, o = [box(w, .14, w, '#a0743f', [0, .07, 0])]; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let h = 0; h < 3; h++) o.push(box(.33, .2, .33, '#4f772d', [-.4 + c * .4, .25 + h * .21, -.4 + r * .4]), box(.335, .05, .335, '#f1faee', [-.4 + c * .4, .25 + h * .21, -.4 + r * .4])); return { o }; }],
  lingots: ["Lingots d'or", () => { const o = []; const bar = (x, y, z, ry) => prisme([[-.13, 0], [.13, 0], [.1, .07], [-.1, .07]], .09, '#e9c46a', [x, y, z], [0, ry, 0]); [[-.2, 0, -.1], [.05, 0, -.1], [-.2, 0, .1], [.05, 0, .1], [-.08, .07, 0], [.3, 0, 0]].forEach(([x, y, z], i) => o.push(bar(x, y, z, i * 7))); return { o }; }],
  sac_argent: ["Sac d'argent", () => ({ o: [ico(.25, '#c2a878', [0, .24, 0], [1, .95, 1], 1), cyl(.06, .1, .1, '#8d7a56', [0, .5, 0], null, 6), cyl(.08, .05, .06, '#8d7a56', [0, .58, 0], null, 6), box(.14, .14, .01, '#2d6a4f', [0, .26, .245])] })],
  chariot: ['Chariot à billets', () => { const w = 48 * k, d = 32 * k; return { o: [box(w, .05, d, '#6c757d', [0, .3, 0]), box(w, .05, d, '#6c757d', [0, .75, 0]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [box(.03, .75, .03, '#495057', [a * (w / 2 - .03), .4, b * (d / 2 - .03)]), cyl(.05, .05, .03, '#111', [a * (w / 2 - .05), .05, b * (d / 2 - .05)], [90, 0, 0], 6)]),
    box(.25, .14, .18, '#4f772d', [-.15, .85, 0]), box(.25, .14, .18, '#4f772d', [.15, .85, 0]), box(.25, .14, .18, '#4f772d', [0, .99, 0]), box(.04, .3, d, '#343a40', [w / 2 + .02, .95, 0])] }; }],
  etagere: ['Bibliothèque', () => { const w = 96 * k, d = 28 * k, o = [box(w, 2, .04, '#5c3d2e', [0, 1, -d / 2 + .02]), box(.04, 2, d, '#5c3d2e', [-w / 2, 1, 0]), box(.04, 2, d, '#5c3d2e', [w / 2, 1, 0])]; const cols = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#6d597a']; for (let s = 0; s < 5; s++) { o.push(box(w, .03, d, '#5c3d2e', [0, .02 + s * .45, 0])); let x = -w / 2 + .05, i = s; while (x < w / 2 - .1) { const bw = .04 + (i * 7 % 5) * .01, bh = .28 + (i * 3 % 4) * .03; o.push(box(bw, bh, d - .08, cols[i % 6], [x + bw / 2, .04 + s * .45 + bh / 2, .02])); x += bw + .01; i++; } } return { o }; }],
  armoire_classeur: ['Armoire à dossiers', () => { const w = 40 * k, d = 28 * k; return { o: [box(w, 1.3, d, '#8d99ae', [0, .65, 0]), ...[0, 1, 2, 3].flatMap(i => [box(w - .04, .02, .01, '#6c7a8f', [0, .3 + i * .32, d / 2 + .005]), box(.12, .03, .03, '#495057', [0, .18 + i * .32, d / 2 + .015])])] }; }],
  ecrans_securite: ['Poste de vidéosurveillance', () => { const w = 128 * k, d = 48 * k, o = [box(w, .05, d, '#495057', [0, .74, 0]), box(w - .1, .7, .04, '#343a40', [0, .37, -d / 2 + .05])]; for (let i = 0; i < 4; i++) { const x = -w / 2 + w / 8 + i * w / 4; o.push(box(.5, .32, .04, '#111', [x, 1.02, -d / 2 + .12]), box(.46, .28, .01, i % 2 ? '#4cc9f0' : '#90e0ef', [x, 1.02, -d / 2 + .145]), box(.05, .15, .05, '#333', [x, .83, -d / 2 + .1])); } o.push(box(.6, .02, .18, '#ced4da', [0, .77, .05])); return { o }; }],
  serveur: ['Baie serveur', () => { const w = 40 * k, d = 56 * k, o = [box(w, 2, d, '#212529', [0, 1, 0])]; for (let i = 0; i < 8; i++) o.push(box(w - .06, .18, .01, '#343a40', [0, .2 + i * .22, d / 2 + .005]), box(.02, .02, .02, i % 3 ? '#52b788' : '#e63946', [-.25, .2 + i * .22, d / 2 + .015]), box(.02, .02, .02, '#52b788', [-.2, .2 + i * .22, d / 2 + .015])); return { o }; }],
  vestiaires: ['Casiers vestiaires', () => { const w = 96 * k, d = 28 * k, o = [box(w, 1.9, d, '#5c677d', [0, .95, 0])]; for (let i = 0; i < 6; i++) { const x = -w / 2 + w / 12 + i * w / 6; o.push(box(w / 6 - .03, 1.8, .01, '#6c7a94', [x, .95, -d / 2 - .005]), box(.12, .02, .01, '#46506a', [x, 1.65, -d / 2 - .012]), box(.12, .02, .01, '#46506a', [x, 1.6, -d / 2 - .012]), box(.03, .08, .02, '#adb5bd', [x + .1, 1.0, -d / 2 - .015])); } return { o }; }],
  camera: ['Caméra de surveillance', () => ({ o: [box(.06, .25, .06, '#e9ecef', [0, 2.55, 0]), box(.12, .1, .26, '#e9ecef', [0, 2.4, .08], [-20, 0, 0]), cyl(.04, .04, .03, '#212529', [0, 2.36, .21], [70, 0, 0], 8), box(.02, .02, .02, '#e63946', [.04, 2.45, .15])] })],
  extincteur: ['Extincteur', () => ({ o: [cyl(.09, .09, .55, '#d62828', [0, .28, 0], null, 8), cyl(.04, .05, .08, '#222', [0, .59, 0], null, 6), box(.15, .03, .03, '#222', [.06, .6, 0])] })],
  poubelle: ['Poubelle', () => ({ o: [cyl(.23, .2, .7, '#495057', [0, .35, 0], null, 8), cyl(.24, .24, .04, '#343a40', [0, .71, 0], null, 8)] })],
  tapis: ["Tapis d'entrée", () => { const w = 120 * k, d = 60 * k; return { o: [box(w, .02, d, '#7b2d26', [0, .01, 0]), box(w - .2, .025, .04, '#c9a227', [0, .012, d / 2 - .12]), box(w - .2, .025, .04, '#c9a227', [0, .012, -d / 2 + .12]), box(.04, .025, d - .2, '#c9a227', [w / 2 - .12, .012, 0]), box(.04, .025, d - .2, '#c9a227', [-w / 2 + .12, .012, 0])] }; }],
  table_basse: ['Table basse', () => { const w = 64 * k, d = 40 * k; return { o: [box(w, .05, d, '#b08d6a', [0, .43, 0]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(.05, .42, .05, '#9c7b5b', [a * (w / 2 - .06), .21, b * (d / 2 - .06)])), box(.25, .015, .18, '#457b9d', [-.2, .465, 0], [0, 10, 0]), box(.22, .015, .16, '#e9c46a', [.2, .465, .02], [0, -6, 0])] }; }],
  poste_guichet: ['Poste de guichetier', () => ({ o: [box(.4, .28, .04, '#1b1d21', [0, 1.32, -.12]), box(.36, .24, .01, '#4cc9f0', [0, 1.32, -.095]), box(.05, .12, .05, '#343a40', [0, 1.17, -.14]), box(.4, .02, .14, '#ced4da', [0, 1.12, .05]), box(.12, .14, .16, '#adb5bd', [.32, 1.17, .02])] })],
  barriere: ['Barrière de police', () => { const w = 128 * k, o = [box(.06, .95, .5, '#6c757d', [-w / 2 + .1, .47, 0]), box(.06, .95, .5, '#6c757d', [w / 2 - .1, .47, 0])]; for (let i = 0; i < 8; i++) o.push(box(w / 8, .16, .04, i % 2 ? '#d62828' : '#f1f3f5', [-w / 2 + w / 16 + i * w / 8, .85, 0])); return { o }; }],
  lampadaire: ['Lampadaire', () => ({ o: [cyl(.08, .11, 4.6, '#495057', [0, 2.3, 0], null, 8), box(.06, .06, .8, '#495057', [0, 4.55, -.35]), box(.32, .12, .5, '#343a40', [0, 4.5, -.75]), box(.26, .02, .42, '#fff3b0', [0, 4.43, -.75])] })],
  cone: ['Cône de signalisation', () => ({ o: [box(.38, .04, .38, '#f77f00', [0, .02, 0]), cone(.15, .55, '#f77f00', [0, .31, 0], null, 8), cyl(.12, .135, .08, '#ffffff', [0, .3, 0], null, 8)] })],
  // ---------- entrepôt du port ----------
  caisse: ['Caisse en bois', () => { const c = .9, o = [box(c, c, c, '#a47a4b', [0, c / 2, 0])]; for (const y of [.12, c - .12]) for (const z of [-1, 1]) o.push(box(c + .02, .1, .03, '#7d5a35', [0, y, z * (c / 2 + .005)]), box(.03, .1, c + .02, '#7d5a35', [z * (c / 2 + .005), y, 0])); o.push(box(c * 1.2, .03, .1, '#7d5a35', [0, c / 2, c / 2 + .01], [0, 0, 42])); return { o }; }],
  palette_caisses: ['Palette de caisses', () => {
    const o = [box(1.2, .14, 1.2, '#b08d5a', [0, .07, 0])];
    const cols = ['#a47a4b', '#8f6a40', '#b38655'];
    [[-.3, .44, -.3], [.3, .44, -.3], [-.3, .44, .3], [.3, .44, .3], [-.3, 1.04, -.3], [.3, 1.04, .3], [-.3, 1.04, .3]].forEach(([x, y, z], i) => o.push(box(.58, .58, .58, cols[i % 3], [x, y, z]), box(.6, .05, .6, '#6e5232', [x, y + .27, z])));
    o.push(box(1.22, .04, .02, '#2d6a4f', [0, .9, .61]), box(.02, .04, 1.22, '#2d6a4f', [.61, .9, 0]));
    return { o };
  }],
  rayonnage: ['Rayonnage industriel', () => {
    const w = 2.5, d = .95, h = 2.6, o = [];
    for (const x of [-w / 2, 0, w / 2]) for (const z of [-d / 2, d / 2]) o.push(box(.07, h, .07, '#2f5d9e', [x, h / 2, z]));
    for (const y of [.15, 1.0, 1.85]) for (const z of [-d / 2, d / 2]) o.push(box(w + .07, .1, .06, '#e76f1a', [0, y, z]));
    for (const y of [.2, 1.05, 1.9]) o.push(box(w, .03, d, '#8a8f96', [0, y, 0]));
    const cols = ['#a47a4b', '#c9b48a', '#8f6a40', '#5c7d9e', '#b38655'];
    let i = 0; for (const y of [.22, 1.07, 1.92]) for (let x = -w / 2 + .35; x < w / 2 - .2; x += .62) { if ((i * 7) % 5 === 3) { i++; continue; } const hh = .35 + (i % 3) * .12; o.push(box(.52, hh, d - .15, cols[i % 5], [x, y + hh / 2, 0])); i++; }
    return { o };
  }],
  table_labo: ['Table de laboratoire', () => {
    const w = 1.9, d = .85, o = [box(w, .05, d, '#c9ced4', [0, .9, 0]), box(w - .1, .03, d - .1, '#9aa1a9', [0, .3, 0])], v = [];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.push(box(.05, .9, .05, '#8a9199', [a * (w / 2 - .05), .45, b * (d / 2 - .05)]));
    o.push(box(.4, .02, .3, '#e9ecef', [-.5, .935, .1]), cyl(.12, .12, .06, '#495057', [.55, .955, -.1], null, 10), box(.3, .12, .22, '#2b2d42', [.1, .98, -.2]), box(.5, .05, .35, '#f1faee', [-.45, .3, 0]), cyl(.18, .18, .45, '#1f6f8b', [.5, .53, .1], null, 10));
    for (const [x, z, r, h] of [[-.75, -.2, .07, .26], [-.6, -.25, .05, .2], [.2, .2, .08, .22], [.35, .22, .05, .3], [.8, .25, .06, .18]]) v.push(cyl(r, r * .7, h, '#9be3c9', [x, .925 + h / 2, z], null, 8));
    return { o, v };
  }],
  futs: ['Fûts', () => ({ o: [[-.32, -.2, '#1f5fa8'], [.32, -.2, '#1f5fa8'], [0, .35, '#e9b824']].flatMap(([x, z, c]) => [cyl(.3, .3, .9, c, [x, .45, z], null, 12), cyl(.31, .31, .04, '#333', [x, .3, z], null, 12), cyl(.31, .31, .04, '#333', [x, .62, z], null, 12), cyl(.29, .29, .02, '#555', [x, .91, z], null, 12)]) })],
  chariot_elevateur: ['Chariot élévateur', () => {
    const o = [box(1.5, .7, 1.05, '#e9b824', [-.1, .55, 0]), box(.5, .55, .95, '#3d3d3d', [-.65, .55, 0]), box(.05, 1.25, .05, '#222', [.35, 1.55, .45]), box(.05, 1.25, .05, '#222', [.35, 1.55, -.45]), box(.05, 1.25, .05, '#222', [-.55, 1.55, .45]), box(.05, 1.25, .05, '#222', [-.55, 1.55, -.45]), box(1, .05, 1.05, '#e9b824', [-.1, 2.2, 0]), box(.4, .35, .5, '#2b2d42', [-.25, 1.05, 0]),
      box(.1, 2.2, .1, '#333', [.75, 1.1, .3]), box(.1, 2.2, .1, '#333', [.75, 1.1, -.3]), box(.08, .5, .8, '#333', [.82, .45, 0]), box(1.1, .05, .12, '#555', [1.35, .12, .25]), box(1.1, .05, .12, '#555', [1.35, .12, -.25])];
    for (const [x, z, r] of [[.45, .55, .28], [.45, -.55, .28], [-.55, .5, .22], [-.55, -.5, .22]]) o.push(cyl(r, r, .2, '#111', [x, r, z], [90, 0, 0], 10));
    return { o };
  }],
  // ---------- clinique, bureaux, villa ----------
  lit_hopital: ["Lit d'hôpital", () => {
    const L = 2.05, W = .95, o = [box(L, .1, W, '#adb5bd', [0, .55, 0]), box(L - .1, .16, W - .08, '#f1f3f5', [0, .68, 0]), box(.5, .1, W - .3, '#ffffff', [-L / 2 + .35, .8, 0]),
      box(1.2, .06, W - .04, '#7fb7be', [.3, .78, 0]), box(.05, .55, W, '#ced4da', [-L / 2, .85, 0]), box(.05, .4, W, '#ced4da', [L / 2, .75, 0])];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.push(box(.05, .5, .05, '#868e96', [x * (L / 2 - .08), .27, z * (W / 2 - .08)]), cyl(.05, .05, .04, '#212529', [x * (L / 2 - .08), .05, z * (W / 2 - .08)], [90, 0, 0], 8));
    o.push(cyl(.015, .015, 1.6, '#adb5bd', [L / 2 - .1, .8, W / 2 + .1], null, 6), box(.14, .22, .05, '#e9f5f9', [L / 2 - .1, 1.5, W / 2 + .1]));
    return { o };
  }],
  table_reunion: ['Table de réunion', () => {
    const L = 3.4, W = 1.3, o = [box(L, .06, W, '#5e4632', [0, .74, 0]), box(.12, .7, .6, '#3d2d20', [-L / 2 + .5, .36, 0]), box(.12, .7, .6, '#3d2d20', [L / 2 - .5, .36, 0])];
    for (const x of [-1.1, 0, 1.1]) o.push(box(.3, .01, .22, '#f8f9fa', [x, .775, .3]), box(.3, .01, .22, '#f8f9fa', [x + .2, .775, -.3]));
    o.push(box(.35, .02, .25, '#343a40', [.4, .785, 0]), cyl(.05, .05, .12, '#fff', [-.6, .83, .1], null, 8));
    return { o };
  }],
  arbre: ['Arbre', () => ({ o: [cyl(.13, .18, 1.7, '#6b4a2f', [0, .85, 0], null, 7), ico(1.05, '#3f7d3a', [0, 2.3, 0], [1, .85, 1], 1), ico(.75, '#4f9447', [.35, 2.75, .2], [1, .8, 1], 1), ico(.6, '#356b31', [-.4, 2.0, -.3], null, 1)] })],
  haie: ['Haie', () => { const o = [box(2.4, 1.05, .7, '#3d6e35', [0, .52, 0])]; for (let i = 0; i < 6; i++) o.push(ico(.32, i % 2 ? '#4a8240' : '#36622f', [-1 + i * .4, 1.02, (i % 3 - 1) * .12], [1.1, .6, 1], 0)); return { o }; }],
  voiture_civile: ['Voiture civile', () => {
    const L = 3.6, W = 1.65, o = [box(L, .55, W, '#7a1f2b', [0, .5, 0]), box(L * .52, .45, W - .1, '#7a1f2b', [-.15, 1.0, 0]), box(L + .02, .12, W + .02, '#3a3a3a', [0, .27, 0])], v = [box(L * .5, .36, W - .06, '#9ec5d6', [-.15, 1.02, 0])];
    for (const [x, z] of [[1.15, .78], [1.15, -.78], [-1.15, .78], [-1.15, -.78]]) o.push(cyl(.32, .32, .22, '#111', [x, .32, z], [90, 0, 0], 12));
    o.push(box(.05, .12, .3, '#fff3b0', [L / 2, .62, .55]), box(.05, .12, .3, '#fff3b0', [L / 2, .62, -.55]), box(.05, .1, .3, '#c1121f', [-L / 2, .62, .55]), box(.05, .1, .3, '#c1121f', [-L / 2, .62, -.55]));
    return { o, v };
  }],
  plan_travail: ['Plan de travail', () => {
    const L = 2.4, W = .65, o = [box(L, .86, W, '#e9ecef', [0, .43, 0]), box(L + .02, .05, W + .03, '#495057', [0, .885, 0]), box(.6, .02, .4, '#adb5bd', [-.5, .915, 0]), cyl(.02, .02, .3, '#adb5bd', [-.5, 1.05, -.2], null, 6)];
    for (let i = 0; i < 4; i++) o.push(box(.02, .7, .01, '#ced4da', [-L / 2 + .3 + i * .6, .45, W / 2 + .005]));
    o.push(box(.55, .02, .5, '#212529', [.6, .915, 0]));
    return { o };
  }],
  lit: ['Lit double', () => ({ o: [box(1.65, .4, 2.1, '#6e4a30', [0, .2, 0]), box(1.55, .22, 2.0, '#f1f3f5', [0, .5, .02]), box(1.6, .08, 1.3, '#5c6f94', [0, .64, .35]), box(.6, .14, .4, '#fff', [-.4, .66, -.72]), box(.6, .14, .4, '#fff', [.4, .66, -.72]), box(1.65, .9, .08, '#5a3a22', [0, .45, -1.05])] })],
  conteneur_rouge: ['Conteneur rouge', () => conteneur('#a83a2c', '#8a2e22')],
  conteneur_bleu: ['Conteneur bleu', () => conteneur('#2f5d9e', '#244a80')],
  voiture_police: ['Voiture de police', () => {
    const L = 220 * k, W = 100 * k, o = [], v = [];
    o.push(box(L, .55, W, '#f1f3f5', [0, .62, 0]), box(L * .45, .3, W + .01, '#1d3557', [0, .6, 0]), box(L - .1, .12, W - .1, '#1d1f24', [0, .3, 0]));
    for (const [x, z] of [[L * .32, W / 2 - .12], [L * .32, -W / 2 + .12], [-L * .3, W / 2 - .12], [-L * .3, -W / 2 + .12]]) o.push(cyl(.33, .33, .24, '#111', [x, .33, z], [90, 0, 0], 10), cyl(.18, .18, .25, '#adb5bd', [x, .33, z], [90, 0, 0], 8));
    o.push(box(L * .42, .08, W - .2, '#f1f3f5', [-.15, 1.35, 0]), box(.2, .1, .9, '#222', [-.15, 1.45, 0]), box(.18, .1, .4, '#e63946', [-.15, 1.47, .22]), box(.18, .1, .4, '#3a86ff', [-.15, 1.47, -.22]));
    v.push(prisme([[-L * .26, 0], [L * .28, 0], [L * .13, .45], [-L * .2, .45]], W - .22, '#2b3a4a', [-.1, .89, 0]));
    o.push(box(.04, .12, .3, '#fff3b0', [L / 2, .7, .6]), box(.04, .12, .3, '#fff3b0', [L / 2, .7, -.6]), box(.04, .1, .3, '#e63946', [-L / 2, .72, .6]), box(.04, .1, .3, '#e63946', [-L / 2, .72, -.6]), box(.12, .06, .08, '#adb5bd', [L * .12, 1.0, W / 2 + .03]), box(.12, .06, .08, '#adb5bd', [L * .12, 1.0, -W / 2 - .03]));
    return { o, v };
  }],
  fourgon_swat: ["Fourgon d'intervention", () => {
    const L = 300 * k, W = 120 * k, o = [], v = [];
    o.push(box(L, 2.0, W, '#22262e', [0, 1.35, 0]), box(L - .1, .15, W - .1, '#111', [0, .3, 0]), box(L, .1, W + .01, '#4ea8de', [0, 1.1, 0]));
    for (const [x, z] of [[L * .33, W / 2 - .15], [L * .33, -W / 2 + .15], [-L * .3, W / 2 - .15], [-L * .3, -W / 2 + .15]]) o.push(cyl(.4, .4, .3, '#111', [x, .4, z], [90, 0, 0], 10));
    o.push(box(.2, .12, 1.2, '#222', [L * .35, 2.42, 0]), box(.18, .1, .55, '#e63946', [L * .35, 2.45, .3]), box(.18, .1, .55, '#3a86ff', [L * .35, 2.45, -.3]), box(.8, .06, .7, '#2c313b', [-.5, 2.38, 0]), box(.04, .15, .4, '#fff3b0', [L / 2, 1.0, .8]), box(.04, .15, .4, '#fff3b0', [L / 2, 1.0, -.8]));
    v.push(box(.05, .6, W - .3, '#3b4a5c', [L / 2 + .01, 1.85, 0]), box(.9, .45, .02, '#3b4a5c', [L * .33, 1.85, W / 2 + .01]), box(.9, .45, .02, '#3b4a5c', [L * .33, 1.85, -W / 2 - .01]));
    return { o, v };
  }],
  fourgon_braqueurs: ['Fourgon des braqueurs', () => {
    const L = 280 * k, W = 116 * k, o = [], v = [];
    o.push(box(L, 1.85, W, '#dee2e6', [0, 1.3, 0]), box(L - .1, .15, W - .1, '#111', [0, .3, 0]), box(.6, .5, .02, '#b5bcc4', [-.6, 1.4, W / 2 + .005]));
    for (const [x, z] of [[L * .33, W / 2 - .15], [L * .33, -W / 2 + .15], [-L * .3, W / 2 - .15], [-L * .3, -W / 2 + .15]]) o.push(cyl(.38, .38, .28, '#111', [x, .38, z], [90, 0, 0], 10));
    o.push(box(.04, .12, .35, '#fff3b0', [L / 2, .9, .75]), box(.04, .12, .35, '#fff3b0', [L / 2, .9, -.75]));
    v.push(box(.05, .55, W - .3, '#2b3a4a', [L / 2 + .01, 1.75, 0]), box(.8, .45, .02, '#2b3a4a', [L * .33, 1.75, W / 2 + .01]), box(.8, .45, .02, '#2b3a4a', [L * .33, 1.75, -W / 2 - .01]));
    return { o, v };
  }],
};

// Véhicules modélisés dans Blender (tools/blender/vehicules.py) : ils remplacent les formes simples ci-dessus quand le fichier existe.
const DOSSIER_VEHICULES = path.join(import.meta.dirname, 'vehicules_blender');
function geoVehicule(id) {
  const f = path.join(DOSSIER_VEHICULES, id + '.json'); if (!fs.existsSync(f)) return null;
  const d = JSON.parse(fs.readFileSync(f, 'utf8')), o = [];
  d.palette.forEach(([hex, matiere], ci) => {
    const pos = []; d.couleur.forEach((c, t) => { if (c === ci) for (let k = 0; k < 9; k++) pos.push(d.pos[t * 9 + k]); });
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(), c = new THREE.Color(hex), col = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) col.set([c.r, c.g, c.b], i);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    o.push(fixerMateriau(g, MATIERES[matiere] ?? 0));
  });
  return { o };
}
for (const id of ['voiture_police', 'fourgon_swat', 'fourgon_braqueurs', 'voiture_civile']) {
  const ancien = OBJETS3D[id]?.[1]; if (!ancien) continue;
  OBJETS3D[id][1] = () => geoVehicule(id) || ancien();
}

// ---------- abords de la carte (décor hors jeu) ----------
// Prolonge rues et trottoirs au-delà des bords, puis remplit le reste selon le lieu : immeubles (ville),
// hangars et conteneurs (zone industrielle), maisons et jardins (villa). Ni les balles ni les clics ne les touchent ;
// jeu/scene3d.js dessine les fenêtres des façades et efface les bâtiments qui cachent la vue.
const MARGE_ABORDS = 30;              // tuiles autour de la carte
const ROUTES = new Set(['=', '-']);
function hasard(graine) { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const THEMES = {
  ville: { sol: '#8e9298', facades: ['#8d8a83', '#a39e93', '#6f7378', '#b8ae9c', '#7d6f64', '#5d6470', '#9b8f80', '#6b5d52'], h: [7, 26], lot: [4, 8], toit: '#33363b' },
  industrie: { sol: '#5f6266', facades: ['#7b8189', '#8a7f6e', '#5e6b73', '#6d7a6a', '#8c8f93'], h: [6, 10], lot: [6, 11], toit: '#4a4e54' },
  villa: { sol: '#4f7a3e', facades: ['#e8dcc6', '#d9c7a8', '#cdbfa8', '#e3d5bf', '#bfae95'], h: [3.2, 5.5], lot: [5, 7], toit: '#8a3b2a' },
};
function construireAbords(carte) {
  const G = carte.grille, L = carte.largeur, H = carte.hauteur, E = MARGE_ABORDS;
  const theme = carte.id === 'entrepot' ? 'industrie' : carte.id === 'villa' ? 'villa' : 'ville', T = THEMES[theme];
  const alea = hasard([...(carte.id || 'banque')].reduce((h, c) => h * 31 + c.charCodeAt(0), 7));
  const at = (x, y) => G[Math.max(0, Math.min(H - 1, y))][Math.max(0, Math.min(L - 1, x))];
  // longueur de la suite de routes qui contient (x, y) le long d'un bord : courte = rue qui traverse le bord, longue = rue le long du bord
  const suite = (x, y, dx, dy) => { let n = 1; for (const s of [-1, 1]) { let i = 1; while (ROUTES.has(at(x + s * dx * i, y + s * dy * i)) && x + s * dx * i >= 0 && x + s * dx * i < L && y + s * dy * i >= 0 && y + s * dy * i < H) { n++; i++; } } return n; };
  // type de chaque case hors carte : 'r' route (avec '-' = marquage), 't' trottoir, 'g' terrain du lieu (+ couleur prolongée)
  const cases = new Map();
  const cle = (x, y) => x + ',' + y;
  for (let y = -E; y < H + E; y++) for (let x = -E; x < L + E; x++) {
    if (x >= 0 && x < L && y >= 0 && y < H) continue;
    const dehorsX = x < 0 || x >= L, dehorsY = y < 0 || y >= H;
    const cx = Math.max(0, Math.min(L - 1, x)), cy = Math.max(0, Math.min(H - 1, y));
    let c = null, type = 'g';
    if (dehorsX && !dehorsY) { c = G[y][cx]; if (ROUTES.has(c) && suite(cx, y, 0, 1) <= 6) type = 'r'; }
    else if (dehorsY && !dehorsX) { c = G[cy][x]; if (ROUTES.has(c) && suite(x, cy, 1, 0) <= 6) type = 'r'; }
    if (type === 'g') { // rue le long du bord : un trottoir de deux cases au-delà
      const bx = dehorsX ? cx : x, by = dehorsY ? cy : y, d = Math.max(dehorsX ? (x < 0 ? -x : x - L + 1) : 0, dehorsY ? (y < 0 ? -y : y - H + 1) : 0);
      const bord = G[Math.max(0, Math.min(H - 1, by))][Math.max(0, Math.min(L - 1, bx))];
      if (ROUTES.has(bord) && d <= 2) type = 't';
      else if (theme === 'ville' && d <= 2) type = 't';
      c = SOLS[bord] && !ROUTES.has(bord) && d <= 3 ? bord : null;
    }
    cases.set(cle(x, y), { type, c });
  }
  // routes : un croisement relie deux rues prolongées (coins) — sinon, les rues s'arrêtent au bout de la marge
  const sol = [], deco = [], immeubles = [], lampes = [];
  const q = (x, y, col, h = 0) => sol.push(plan(M, M, col, [x * M + M / 2, h, y * M + M / 2]));
  for (const [k, v] of cases) {
    const [x, y] = k.split(',').map(Number);
    if (v.type === 'r') {
      q(x, y, '#3a3d42', -.12);
      if (v.c === '-' && (x + y) % 2 === 0) { const horiz = x < 0 || x >= L; deco.push(box(horiz ? M * .55 : .1, .01, horiz ? .1 : M * .55, '#e9ecef', [x * M + M / 2, -.105, y * M + M / 2])); }
    } else if (v.type === 't') q(x, y, (x + y) % 2 ? '#bfc3c7' : '#b5b9bd', 0);
    else q(x, y, v.c ? SOLS[v.c][(x + y) % 2] : T.sol, 0);
    // bordure entre trottoir (ou terrain) et chaussée
    if (v.type !== 'r') for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = cases.get(cle(x + dx, y + dy)); if (!n || n.type !== 'r') continue;
      deco.push(box(dx ? .14 : M, .14, dx ? M : .14, '#9da2a7', [x * M + M / 2 + dx * (M / 2 - .07), -.05, y * M + M / 2 + dy * (M / 2 - .07)]));
    }
  }
  // grand sol sombre sous tout (au-delà de la marge, plus de vide)
  sol.push(plan((L + 2 * E) * M * 3, (H + 2 * E) * M * 3, shadeHex(T.sol, -45), [L * M / 2, -.2, H * M / 2]));
  // lots constructibles : cases de terrain à plus de deux cases de la carte et d'une rue
  const libre = (x, y) => { const v = cases.get(cle(x, y)); if (!v || v.type !== 'g') return false; return x < -2 || x >= L + 2 || y < -2 || y >= H + 2; };
  const pris = new Set();
  const lot = (x0, y0, w, d) => { for (let y = y0 - 1; y < y0 + d + 1; y++) for (let x = x0 - 1; x < x0 + w + 1; x++) { if (y >= y0 && y < y0 + d && x >= x0 && x < x0 + w && !libre(x, y)) return false; if (pris.has(cle(x, y))) return false; } return true; };
  const objet = (id, p, rot = 0, ech = 1) => { const { o } = OBJETS3D[id][1](); for (const g of o) { const c = g.clone(); c.scale(ech, ech, ech); c.rotateY(rot * DEG); c.translate(...p); deco.push(fixerMateriau(c, classerDecor(id)(g))); } };
  let n = 0;
  for (let y = -E; y < H + E; y++) for (let x = -E; x < L + E; x++) {
    if (!libre(x, y) || pris.has(cle(x, y))) continue;
    const w = T.lot[0] + Math.floor(alea() * (T.lot[1] - T.lot[0] + 1)), d = T.lot[0] + Math.floor(alea() * (T.lot[1] - T.lot[0] + 1));
    if (!lot(x, y, w, d)) continue;
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) pris.add(cle(i, j));
    // plus haut en s'éloignant de la carte (les bâtiments proches cachent moins la vue)
    const dist = Math.max(-x - w, x - L, -y - d, y - H, 0) * M;
    let h = Math.min(T.h[1], T.h[0] + alea() * (T.h[1] - T.h[0]) * Math.min(1, .3 + dist / 25));
    if (dist < 8) h = Math.min(h, T.h[0] + 3); // en bordure : bas, la vue sur la carte reste dégagée
    const bx = (x + w / 2) * M, bz = (y + d / 2) * M, bw = w * M - .6, bd = d * M - .6;
    immeubles.push(batiment(theme, T, bx, bz, bw, bd, h, alea, n++));
  }
  // lampadaires et arbres le long des trottoirs prolongés, quelques voitures garées
  let kL = 0, kV = 0;
  for (const [k, v] of cases) {
    if (v.type !== 't') continue;
    const [x, y] = k.split(',').map(Number);
    const vers = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => cases.get(cle(x + dx, y + dy))?.type === 'r'); if (!vers) continue;
    const le = vers[0] ? y : x; if (((le % 7) + 7) % 7) continue;
    const px = x * M + M / 2, pz = y * M + M / 2;
    if (kL++ % 2 === 0) { const rot = Math.atan2(-vers[0], -vers[1]) / DEG; objet('lampadaire', [px, 0, pz], rot); const a = rot * DEG; lampes.push([px - Math.sin(a) * .75, 4.4, pz - Math.cos(a) * .75]); }
    else if (theme !== 'industrie') objet('arbre', [px, 0, pz], alea() * 360, .7);
    // voiture garée sur la rue, le long du trottoir
    if (alea() < .28 && kV < 6) {
      const rx = x + vers[0], ry = y + vers[1]; if (cases.get(cle(rx + vers[0], ry + vers[1]))?.type !== 'r') continue;
      kV++; objet('voiture_civile', [rx * M + M / 2 + vers[0] * .2, -.12, ry * M + M / 2 + vers[1] * .2], vers[0] ? 90 : 0);
    }
  }
  // détails du lieu sur le terrain libre restant
  for (let y = -E; y < H + E; y += 3) for (let x = -E; x < L + E; x += 3) {
    if (!libre(x, y) || pris.has(cle(x, y)) || alea() > .5) continue;
    const p = [x * M + M / 2 + (alea() - .5), 0, y * M + M / 2 + (alea() - .5)];
    if (theme === 'villa') objet(alea() < .6 ? 'arbre' : 'haie', p, alea() * 360, .8 + alea() * .5);
    else if (theme === 'industrie') objet(alea() < .5 ? 'conteneur_rouge' : alea() < .5 ? 'conteneur_bleu' : 'futs', p, alea() < .5 ? 0 : 90);
    else if (alea() < .35) objet(alea() < .7 ? 'arbre' : 'poubelle', p, alea() * 360, .8);
  }
  const grp = new THREE.Group(); grp.name = 'abords';
  const mSol = new THREE.Mesh(fusion(sol.map(g => fixerMateriau(g, 'beton'))), matCouleurs()); mSol.name = 'abords_sol'; mSol.receiveShadow = true;
  const mDeco = new THREE.Mesh(fusion(deco.map(g => fixerMateriau(g, 'beton'))), matCouleurs()); mDeco.name = 'abords_deco';
  grp.add(mSol, mDeco, ...immeubles);
  grp.userData = { decoratif: true, theme, lampes };
  return grp;
}
function shadeHex(hex, p) { const c = new THREE.Color(hex); c.multiplyScalar(1 + p / 100); return '#' + c.getHexString(); }
// un bâtiment : volume (façades à fenêtres, dessinées par le jeu) + toit et ses détails
function batiment(theme, T, x, z, w, d, h, alea, n) {
  const col = T.facades[Math.floor(alea() * T.facades.length)], corps = [], toit = [];
  corps.push(fixerMateriau(box(w, h, d, col, [x, h / 2, z]), theme === 'industrie' ? 'metal' : 'platre'));
  if (theme === 'villa') { // toit à deux pans, cheminée
    const pente = Math.min(w, d) * .35, long = w >= d;
    const pr = prisme([[-(long ? d : w) / 2 - .3, 0], [(long ? d : w) / 2 + .3, 0], [0, pente]], (long ? w : d) + .5, T.toit, [x, h, z], [0, long ? 90 : 0, 0]);
    toit.push(fixerMateriau(pr, 'beton'), fixerMateriau(box(.5, 1.2, .5, '#7a6a5a', [x + w * .25, h + pente * .6, z]), 'beton'));
  } else {
    toit.push(fixerMateriau(box(w + .3, .35, d + .3, T.toit, [x, h + .17, z]), 'beton')); // acrotère
    toit.push(fixerMateriau(box(w - .4, .1, d - .4, shadeHex(T.toit, 15), [x, h + .3, z]), 'beton'));
    const nb = 1 + Math.floor(alea() * 3);
    for (let i = 0; i < nb; i++) { // climatiseurs, cage d'ascenseur, château d'eau
      const ax = x + (alea() - .5) * (w - 2), az = z + (alea() - .5) * (d - 2);
      if (theme === 'ville' && i === 0 && h > 14) toit.push(fixerMateriau(cyl(.9, .9, 2, '#6b5a4a', [ax, h + 1.5, az], null, 10), 'bois'));
      else toit.push(fixerMateriau(box(1.2 + alea(), .9, 1 + alea(), '#9aa0a6', [ax, h + .75, az]), 'metal'));
    }
    if (theme === 'industrie') for (let i = -w / 2 + .6; i < w / 2; i += 1.2) toit.push(fixerMateriau(box(.12, h - .2, .1, shadeHex(col, -18), [x + i, h / 2, z + d / 2 + .04]), 'metal'), fixerMateriau(box(.12, h - .2, .1, shadeHex(col, -18), [x + i, h / 2, z - d / 2 - .04]), 'metal'));
  }
  if (theme === 'ville') toit.push(fixerMateriau(box(w + .08, .5, d + .08, shadeHex(col, -30), [x, .25, z]), 'beton')); // soubassement
  const m = new THREE.Mesh(fusion(corps), matCouleurs()); m.name = 'immeuble_' + n; m.material.name = 'facade';
  const t = new THREE.Mesh(fusion(toit), matCouleurs()); t.name = 'immeuble_' + n + '_toit';
  m.add(t); m.userData = { immeuble: true, h, theme, centre: [x, z], rayon: Math.hypot(w, d) / 2 };
  m.castShadow = false;
  return m;
}

function conteneur(c, f) {
  const L = 6.06, W = 2.44, H = 2.59, o = [box(L, H, W, c, [0, H / 2, 0])];
  for (let x = -L / 2 + .25; x < L / 2 - .1; x += .3) for (const z of [-1, 1]) o.push(box(.12, H - .25, .04, f, [x, H / 2, z * (W / 2 + .01)]));
  for (const x of [-L / 2, L / 2]) o.push(box(.04, H - .1, W - .1, f, [x + Math.sign(x) * .01, H / 2, 0]), box(.06, H - .2, .05, '#bbb', [x + Math.sign(x) * .03, H / 2, .3]), box(.06, H - .2, .05, '#bbb', [x + Math.sign(x) * .03, H / 2, -.3]));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) o.push(box(.18, .18, .18, '#6b6b6b', [x * (L / 2 - .09), H - .09, z * (W / 2 - .09)]), box(.18, .18, .18, '#6b6b6b', [x * (L / 2 - .09), .09, z * (W / 2 - .09)]));
  return { o };
}

// matière des pièces d'un objet : couleurs typiques d'abord (bois, métal, écrans…), sinon la matière dominante de l'objet
const DEFAUT_DECOR = [[/bureau|table|banc|caisse$|palette|poste_guichet|armoire/, 'bois'], [/canape|tapis|chaise/, 'tapisserie'], [/pilier|barriere|cone/, 'beton'],
  [/voiture|fourgon|conteneur|futs|chariot_elevateur|extincteur/, 'peinture'], [/sac_argent/, 'tissu'], [/palette_caisses/, 'carton'],
  [/distributeur|chariot|etagere|serveur|casiers|vestiaires|rayonnage|lampadaire|poubelle|ecrans|camera|lingots|cordon|fontaine/, 'metal'], [/plante/, 'polymere']];
const COULEURS_DECOR = [[WOOD, 'bois'], [WOOD_D, 'bois'], ['#a0743f', 'bois'], ['#8b5e3c', 'bois'], ['#5b4130', 'bois'], ['#8d6b4f', 'bois'], ['#a0522d', 'platre'], [METAL, 'metal'], ['#6c757d', 'metal'], ['#495057', 'metal'],
  ['#4cc9f0', 'neutre'], ['#a8dadc', 'neutre'], ['#8ecae6', 'neutre'], ['#fff', 'neutre'], ['#111', 'caoutchouc'], ['#1b1d21', 'polymere'], ['#2d6a4f', 'polymere'], ['#40916c', 'polymere'], ['#52b788', 'polymere'],
  ['#e9c46a', 'metal'], ['#c9a227', 'metal'], ['#4f772d', 'carton'], ['#f1faee', 'carton'], ['#5a3a22', 'beton'], ['#9d0208', 'tissu']];
export function classerDecor(id) { const d = DEFAUT_DECOR.find(([r]) => r.test(id))?.[1] || 'polymere'; return classeurCouleurs(COULEURS_DECOR, d, .004); }
export function construireObjet(id) { const [nom, fn] = OBJETS3D[id]; const { o, v = [] } = fn(); const g = maillage(id, o, v, classerDecor(id)); g.userData = { nom }; return g; }

// ---------- carte de la banque ----------
const SOLS = { '.': ['#bfc3c7', '#b5b9bd'], '=': ['#3a3d42', '#3a3d42'], '-': ['#3a3d42', '#3a3d42'], M: ['#ece7db', '#ddd6c6'], C: ['#3d5a80', '#38537a'], O: ['#a8774d', '#9c6a42'], T: ['#e3e8ec', '#d5dce2'], S: ['#9aa0a6', '#949aa0'], V: ['#7d8590', '#87909b'], H: ['#8f9296', '#898c90'], L: ['#dde8e4', '#d0ddd8'], Q: ['#6f7275', '#6a6d70'],
  J: ['#5f8f45', '#598a40'], Y: ['#b9ad94', '#b1a58b'], P: ['#c9a273', '#bf976a'], N: ['#6c737c', '#676e77'], A: ['#d8e6e1', '#cfdeda'], R: ['#efe9dc', '#d6cfbf'], U: ['#3fa7d6', '#3aa0cf'] };
const MUR_HAUT = '#3d434e', MUR_COTE = '#d9d4c7', H = 2.8, EP = 26 * k, B0 = 19 * k;
const WALLISH = new Set(['W', 'G', 'D', 'E', 'X', 'B']), CONNECT = new Set(['W', 'G', 'D', 'E', 'X', 'B', 'K', 'g']);

export function construireCarte(carte, { abords = true } = {}) {
  const G = carte.grille, MW = carte.largeur, MH = carte.hauteur;
  const at = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? '#' : G[y][x];
  const racine = new THREE.Group(); racine.name = carte.id || 'banque';
  const sol = [], murs = [], verre = [], deco = [];
  const quad = (x0, z0, w, d, col, y = 0) => plan(w, d, col, [x0 + w / 2, y, z0 + d / 2]);
  const solDe = (c, x, y) => { const s = SOLS[c]; return s ? s[(x + y) % 2] : null; };
  const quadFloor = (x, y, q) => { const dy = q < 2 ? -1 : 1, dx = q % 2 ? 1 : -1; for (const [ax, ay] of [[0, dy], [dx, 0], [dx, dy]]) { const c = at(x + ax, y + ay); if (SOLS[c]) return c; } return 'S'; };
  const hauteurSol = c => (c === '=' || c === '-') ? -.12 : 0;
  // sols
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const c = at(x, y);
    if (SOLS[c]) {
      sol.push(quad(x * M, y * M, M, M, solDe(c, x, y), hauteurSol(c)));
      if (c === '-') sol.push(box(M * .55, .01, .1, '#e9ecef', [x * M + M * .4, -.105, y * M + .05]));
      if (c === '.' && (at(x, y + 1) === '=')) sol.push(box(M, .14, .14, '#9da2a7', [x * M + M / 2, -.05, y * M + M - .07]));
    } else for (let q = 0; q < 4; q++) { const f = quadFloor(x, y, q); sol.push(quad(x * M + (q % 2) * M / 2, y * M + (q >> 1) * M / 2, M / 2, M / 2, solDe(f, x, y))); }
  }
  // murs (bande centrale + bras vers les voisins)
  const bande = (x, y, m, y0 = 0, y1 = H) => {
    const ox = x * M, oz = y * M, parts = [[B0, B0, EP, EP]];
    if (m & 1) parts.push([B0, 0, EP, B0]); if (m & 4) parts.push([B0, B0 + EP, EP, M - B0 - EP]);
    if (m & 8) parts.push([0, B0, B0, EP]); if (m & 2) parts.push([B0 + EP, B0, M - B0 - EP, EP]);
    return parts.map(([px, pz, w, d]) => colorerParFace(box(w, y1 - y0, d, MUR_COTE, [ox + px + w / 2, (y0 + y1) / 2, oz + pz + d / 2]), MUR_HAUT, MUR_COTE));
  };
  const portes = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const c = at(x, y);
    const masque = () => (CONNECT.has(at(x, y - 1)) ? 1 : 0) | (CONNECT.has(at(x + 1, y)) ? 2 : 0) | (CONNECT.has(at(x, y + 1)) ? 4 : 0) | (CONNECT.has(at(x - 1, y)) ? 8 : 0);
    if (c === 'W') { murs.push(...bande(x, y, masque())); continue; }
    if (!'GDEXBKg'.includes(c)) continue;
    const set = (c === 'K' || c === 'g') ? CONNECT : WALLISH;
    const horiz = set.has(at(x - 1, y)) || set.has(at(x + 1, y));
    const mh = horiz ? 10 : 5; // bras E+O ou N+S
    const cx = x * M + M / 2, cz = y * M + M / 2;
    // repère local de l'ouverture : axe "long" = X si horizontal, Z sinon
    const rot = horiz ? 0 : 90;
    const loc = (g) => { g.rotateY(rot * DEG); g.translate(cx, 0, cz); return g; };
    if (c === 'G') {
      murs.push(...bande(x, y, mh, 0, .9), ...bande(x, y, mh, 2.2, H));
      verre.push(loc(box(M, 1.3, .03, '#a8dadc', [0, 1.55, 0])));
      continue;
    }
    if (c === 'K') { // comptoir des guichets
      deco.push(loc(box(M, 1.1, 22 * k, '#5b4130', [0, .55, 0])), loc(box(M + .002, .05, 22 * k + .06, '#8d6b4f', [0, 1.12, 0])));
      verre.push(loc(box(M, .9, .02, '#a8dadc', [0, 1.6, -.1])));
      continue;
    }
    // portes : linteau + montants, battant séparé (nœud animable)
    const montant = 7 * k;
    if (c !== 'g') {
      murs.push(...bande(x, y, mh, 2.2, H));
      for (const s of [-1, 1]) murs.push(colorerParFace(loc(box(montant, 2.2, EP, MUR_COTE, [s * (M / 2 - montant / 2), 1.1, 0])), MUR_HAUT, MUR_COTE));
    } else {
      for (const s of [-1, 1]) deco.push(loc(box(montant, 1.1, 22 * k, '#5b4130', [s * (M / 2 - montant / 2), .55, 0])));
    }
    const largeur = M - 2 * montant;
    const pivot = new THREE.Group(); pivot.name = `porte_${x}_${y}`;
    // charnière à gauche de l'ouverture (côté -X local)
    const ch = new THREE.Vector3(-largeur / 2, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot * DEG);
    pivot.position.set(cx + ch.x, 0, cz + ch.z); pivot.rotation.y = rot * DEG;
    let o = [], v = [];
    if (c === 'D') o = [box(largeur, 2.12, .05, '#8b5e3c', [largeur / 2, 1.06, 0]), box(.04, .04, .1, '#e9c46a', [largeur - .1, 1.0, 0])];
    if (c === 'B') o = [box(largeur, 2.12, .06, '#6c757d', [largeur / 2, 1.06, 0]), box(largeur * .7, .05, .1, '#adb5bd', [largeur / 2, 1.0, 0])];
    if (c === 'E') { o = [box(largeur, .08, .06, '#adb5bd', [largeur / 2, 2.1, 0]), box(largeur, .08, .06, '#adb5bd', [largeur / 2, .04, 0]), box(.05, 2.12, .06, '#adb5bd', [.025, 1.06, 0]), box(.05, 2.12, .06, '#adb5bd', [largeur - .025, 1.06, 0]), box(.04, .4, .08, '#6c757d', [largeur - .12, 1.05, 0])]; v = [box(largeur - .1, 1.98, .02, '#8ecae6', [largeur / 2, 1.07, 0])]; }
    if (c === 'X') o = [box(largeur, 2.12, .3, '#6c757d', [largeur / 2, 1.06, 0]), box(largeur - .12, 2.0, .32, '#868e96', [largeur / 2, 1.06, 0]), cyl(.32, .32, .1, '#495057', [largeur / 2, 1.1, .2], [90, 0, 0], 12), box(.6, .06, .06, '#ced4da', [largeur / 2, 1.1, .27]), box(.06, .6, .06, '#ced4da', [largeur / 2, 1.1, .27]), cyl(.06, .06, .12, '#212529', [largeur / 2, 1.1, .3], [90, 0, 0], 8)];
    if (c === 'g') o = [box(largeur, .9, .05, '#8d6b4f', [largeur / 2, .55, 0])];
    const gm = maillage(pivot.name + '_battant', o, v, classeurCouleurs([['#e9c46a', 'metal'], ['#adb5bd', 'metal']], c === 'D' || c === 'g' ? 'bois' : 'metal', .004)); gm.children.forEach(ch => ch.name = pivot.name + (ch.material.name === 'verre' ? '_verre' : '_battant'));
    for (const ch of [...gm.children]) pivot.add(ch);
    pivot.userData = { type: { D: 'porte', E: 'entree_vitree', X: 'porte_coffre', B: 'porte_service', g: 'portillon' }[c], tuile: [x, y], horizontale: horiz, verrouillee: c === 'E' || c === 'X' || c === 'B', ouverture: 'rotation.y vers ±1.6 rad' };
    portes.push(pivot);
  }
  const matiereDe = { sols: 'neutre', murs: 'platre', mobilier_fixe: 'bois', vitres: 'neutre' }; // les sols ont déjà leur motif dans le jeu
  const mk = (nom, geoms, mat) => { geoms.flat().forEach(g => fixerMateriau(g, matiereDe[nom])); const m = geoms.length ? new THREE.Mesh(fusion(geoms), mat) : new THREE.Group(); m.name = nom; return m; };
  racine.add(mk('sols', sol, matCouleurs()), mk('murs', murs, matCouleurs()), mk('mobilier_fixe', deco, matCouleurs()), mk('vitres', verre, matVerre()));
  const gp = new THREE.Group(); gp.name = 'portes'; portes.forEach(p => gp.add(p)); racine.add(gp);
  // objets placés
  const go = new THREE.Group(); go.name = 'objets';
  carte.objets.forEach((ob, i) => {
    const o = construireObjet(ob.type); o.name = `objet_${i}_${ob.type}`;
    o.position.set(ob.x * M, 0, ob.y * M); o.rotation.y = -(ob.rot || 0) * DEG;
    o.userData = { type: ob.type, couverture: ob.couverture || null };
    go.add(o);
  });
  racine.add(go);
  if (abords) racine.add(construireAbords(carte)); // pas dans les miniatures (mini-carte, menu)
  racine.userData = { metresParTuile: M, largeur: MW, hauteur: MH, note: 'Tuile (x, y) du fichier .json de la carte -> position 3D (x*1.25, 0, y*1.25). Portes : nœuds "porte_X_Y" pivotant sur Y.' };
  return racine;
}
