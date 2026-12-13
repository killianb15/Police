'use strict';
// Générateur des assets SVG du jeu (vue de haut).
// Usage : node tools/generate_assets.js
// Convention : tous les personnages regardent vers la DROITE (+x) = angle 0.
// Dans le jeu : rotation du sprite = Math.atan2(dy, dx).

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets');

const files = {};      // chemin relatif -> contenu svg
const symbols = {};    // id -> {w,h,body}  (réutilisé pour composer la carte)
const manifest = { convention: "Sprites orientés vers la droite (+x). Rotation = atan2(dy,dx). Tuiles 64x64 px.", personnages: {}, armes: {}, tuiles: {}, objets: {}, effets: {}, ui: {} };

function wrap(w, h, b) { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${b}</svg>`; }
function save(rel, w, h, b) { files[rel] = wrap(w, h, b); }

// ---------- primitives ----------
const r2 = v => Math.round(v * 100) / 100;
const OL = 'stroke="#0b0e14" stroke-opacity=".6" stroke-width="1.4" stroke-linejoin="round"';
const E = (cx, cy, rx, ry, f, x = '') => `<ellipse cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(rx)}" ry="${r2(ry)}" fill="${f}" ${x}/>`;
const C = (cx, cy, r, f, x = '') => `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${f}" ${x}/>`;
const R = (x, y, w, h, f, rx = 0, e = '') => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${rx}" fill="${f}" ${e}/>`;
const P = (d, f, e = '') => `<path d="${d}" fill="${f}" ${e}/>`;
const G = (t, b) => `<g transform="${t}">${b}</g>`;
const LN = (x1, y1, x2, y2, col, w, e = '') => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${e}/>`;
const TXT = (x, y, s, size, fill, e = '') => `<text x="${x}" y="${y}" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="middle" ${e}>${s}</text>`;
const pts = a => a.map(p => p.map(r2).join(',')).join(' ');
function limb(a, col, w = 6) {
  return `<polyline points="${pts(a)}" fill="none" stroke="#0b0e14" stroke-opacity=".6" stroke-width="${w + 2.6}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<polyline points="${pts(a)}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}
function shade(hex, p) {
  const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(p < 0 ? v * (1 + p / 100) : v + (255 - v) * p / 100)));
  return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
}
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function star(cx, cy, n, ro, ri, rot = 0) {
  const a = []; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro; const t = rot + Math.PI * i / n; a.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); }
  return a.map(p => p.map(r2).join(',')).join(' ');
}

// ---------- armes tenues (vue de haut) ----------
const MET = '#2b2f36', MET2 = '#3d434d', DRK = '#17191d', WOOD = '#8b5a2b', GOLD = '#d4af37', GUN2 = '#3a3f47';
function wTop(t, x, y) {
  let g = '', tip = x;
  switch (t) {
    case 'pistolet': g = R(x, y - 1.8, 10, 3.6, MET, 1, OL) + R(x + 2, y - .8, 6, 1.6, '#4a505a'); tip = x + 10; break;
    case 'revolver_or': g = R(x, y - 2, 6, 4, GOLD, 1, OL) + C(x + 5, y, 2.6, '#b8962e', OL) + R(x + 7, y - 1, 6, 2, GOLD, .5, OL); tip = x + 13; break;
    case 'pm': g = R(x - 6, y - 1.4, 6, 2.8, DRK, 1, OL) + R(x, y - 2.5, 15, 5, MET, 1.5, OL) + R(x + 15, y - 1, 5, 2, DRK, 0, OL) + R(x + 4, y - 1, 5, 2, '#0d0f12'); tip = x + 20; break;
    case 'carabine': g = R(x - 5, y - 2.4, 7, 4.8, DRK, 1.5, OL) + R(x + 2, y - 2.5, 16, 5, MET, 1, OL) + R(x + 18, y - 2.1, 8, 4.2, GUN2, 1, OL) + R(x + 26, y - .9, 4.5, 1.8, DRK, 0, OL) + R(x + 7, y - 1.3, 5, 2.6, '#0d0f12', .5); tip = x + 30.5; break;
    case 'ak': g = R(x - 5, y - 2.4, 8, 4.8, WOOD, 1.5, OL) + R(x + 3, y - 2.3, 14, 4.6, MET, 1, OL) + R(x + 17, y - 2.2, 8, 4.4, WOOD, 1, OL) + R(x + 25, y - .8, 6, 1.6, DRK, 0, OL); tip = x + 31; break;
    case 'pompe': g = R(x - 5, y - 2.5, 8, 5, DRK, 1.5, OL) + R(x + 3, y - 2.5, 10, 5, MET, 1, OL) + R(x + 13, y - 2, 16, 4, MET2, 1, OL) + R(x + 16, y - 2.9, 7, 5.8, '#1f2328', 1.5, OL); tip = x + 29; break;
    case 'pompe_scie': g = R(x - 3, y - 2, 5, 4, WOOD, 1.5, OL) + R(x + 2, y - 2.6, 8, 5.2, MET, 1, OL) + R(x + 10, y - 2.6, 10, 2.5, MET2, .5, OL) + R(x + 10, y + .1, 10, 2.5, MET2, .5, OL); tip = x + 20; break;
    case 'precision': g = R(x - 6, y - 3, 10, 6, '#4b5320', 2, OL) + R(x + 4, y - 2.2, 14, 4.4, MET, 1, OL) + R(x + 18, y - 1, 14, 2, MET2, 0, OL) + R(x + 31, y - 1.6, 3, 3.2, DRK, .5, OL) + R(x + 6, y - 1.7, 12, 3.4, '#0d0f12', 1.5, OL); tip = x + 34; break;
    case 'chasse': g = R(x - 6, y - 2.6, 11, 5.2, WOOD, 2, OL) + R(x + 5, y - 2, 12, 4, MET, 1, OL) + R(x + 17, y - 1, 15, 2, MET2, 0, OL) + R(x + 6, y - 1.6, 11, 3.2, '#0d0f12', 1.5, OL); tip = x + 32; break;
    case 'mitrailleuse': g = R(x - 5, y - 3, 8, 6, DRK, 1.5, OL) + R(x + 3, y - 3.5, 18, 7, MET, 1.5, OL) + R(x + 8, y + 3.2, 8, 6, '#4b5320', 1, OL) + R(x + 21, y - 2.2, 9, 4.4, MET2, 1, OL) + R(x + 30, y - 1, 2.5, 2, DRK); tip = x + 32.5; break;
  }
  return { g, tip };
}
function muzzle(x, y, big) { const s = big ? 1.3 : 1; return `<polygon points="${star(x + 5 * s, y, 7, 7 * s, 2.6 * s)}" fill="#ffb703" opacity=".95"/>` + C(x + 4 * s, y, 2.6 * s, '#fff8dc'); }
// position de l'arme longue : x0, main arrière (g), main avant (f)
const LONG = { pm: { x: 35, g: 3, f: 11 }, carabine: { x: 33, g: 6, f: 21 }, ak: { x: 33, g: 6, f: 21 }, pompe: { x: 33, g: 4, f: 19 }, pompe_scie: { x: 35, g: 2, f: 12 }, precision: { x: 29, g: 6, f: 17 }, chasse: { x: 30, g: 5, f: 18 }, mitrailleuse: { x: 31, g: 6, f: 18 } };

// ---------- têtes ----------
function tete(s, hx, hy) {
  const ac = s.accent || '#888';
  const goggles = (r) => P(`M${hx + r * .45} ${hy - r * .75} A${r - .8} ${r - .8} 0 0 1 ${hx + r * .45} ${hy + r * .75}`, 'none', `stroke="#11151c" stroke-width="2.6" stroke-linecap="round"`);
  const hl = (r) => C(hx - r * .3, hy - r * .35, r * .35, '#fff', 'opacity=".14"');
  const casque = (r, col) => C(hx, hy, r, col, OL) + R(hx - r + .6, hy - 1.2, (r - .6) * 2, 2.4, ac, 0, 'opacity=".9"') + goggles(r) + hl(r);
  switch (s.tete) {
    case 'casque': return casque(7.5, s.casque || '#2b3446');
    case 'casque_lourd': return C(hx, hy, 8.6, s.casque || '#232a36', OL) + R(hx - 7.6, hy - 1.4, 15.2, 2.8, ac) + P(`M${hx + 4} ${hy - 7} A8 8 0 0 1 ${hx + 4} ${hy + 7}`, 'none', 'stroke="#0d1016" stroke-width="3.6"') + hl(8.6);
    case 'casque_medic': return C(hx, hy, 7.5, s.casque || '#2b3446', OL) + goggles(7.5) + C(hx - 1, hy, 3.8, '#fff') + R(hx - 1.9, hy - 2.8, 1.8, 5.6, '#e63946') + R(hx - 3.8, hy - .9, 5.6, 1.8, '#e63946') + hl(7.5);
    case 'casque_lampe': return casque(7.5, s.casque || '#2b3446') + R(hx + 5.6, hy - 1.8, 3, 3.6, '#ffe066', 1, OL);
    case 'casquette_inv': return C(hx, hy, 7, s.casque || '#3d4a32', OL) + E(hx - 7.4, hy, 3, 5, shade(s.casque || '#3d4a32', -25), OL) + C(hx, hy, 1.2, ac) + E(hx + 6.4, hy, 1.4, 3, s.peau) + hl(7);
    case 'casquette': return E(hx + 7.2, hy, 3.6, 5.6, shade(s.casque || '#1f2740', -25), OL) + C(hx, hy, 7, s.casque || '#1f2740', OL) + C(hx + 3, hy, 1.7, ac) + hl(7);
    case 'cheveux': {
      let o = E(hx + 1, hy - 6.6, 1.6, 1.3, s.peau) + E(hx + 1, hy + 6.6, 1.6, 1.3, s.peau);
      if (s.cheveuxLongs) o += E(hx - 4, hy, 6.5, 7.5, s.cheveux, OL);
      o += E(hx + 2.5, hy, 5.6, 5.8, s.peau, OL) + E(hx - 1.2, hy, 6.4, 6.8, s.cheveux, OL) + E(hx + 7.6, hy, 1.2, 1.5, shade(s.peau, -15));
      return o + hl(6.5);
    }
    case 'cagoule': {
      const m = s.masque || '#1a1b1e';
      return C(hx, hy, 7.2, m, OL) + R(hx + 4.2, hy - 3.9, 2.6, 7.8, s.peau, 1.2) + C(hx + 5.6, hy - 2, .9, '#111') + C(hx + 5.6, hy + 2, .9, '#111') + C(hx - 2, hy - 2, 2.4, '#fff', 'opacity=".07"');
    }
    case 'casque_cagoule': return C(hx, hy, 8.6, '#141518', OL) + R(hx + 5, hy - 4.2, 2.2, 8.4, '#c1121f', 1) + R(hx - 7.6, hy - 1.2, 11, 2.4, '#2a2b30') + hl(8.6);
    case 'chapeau': return C(hx, hy, 10.5, '#1a1a1a', OL) + C(hx - .5, hy, 6.4, '#2e2e2e', OL) + C(hx - .5, hy, 6.4, 'none', 'stroke="#8b0000" stroke-width="1.6"') + E(hx - 1.5, hy, 2.5, 4, '#fff', 'opacity=".08"');
  }
  return C(hx, hy, 7, s.peau, OL);
}

// ---------- sacs / équipements dorsaux ----------
function sac(s) {
  switch (s.sac) {
    case 'radio': return LN(17, 26, 5, 13, '#111', 1.3) + C(5, 13, 1.4, '#111') + R(14.5, 24, 9.5, 16, '#2f3640', 2, OL) + R(16.5, 27, 5, 3, s.accent);
    case 'medic': return R(13.5, 23, 10.5, 18, '#d9dde3', 2.5, OL) + R(17.6, 28.4, 2.4, 7.2, '#e63946') + R(15.2, 30.8, 7.2, 2.4, '#e63946');
    case 'tech': return R(13.5, 23, 10.5, 18, '#7a5230', 2.5, OL) + C(18.5, 28, 2.6, 'none', 'stroke="#f4a261" stroke-width="1.4"') + R(15.5, 34, 6.5, 2, '#adb5bd', .8) + R(16, 37, 5, 1.6, '#e63946', .5);
  }
  return '';
}
const grenade = (x, y) => C(x, y, 2.3, '#9aa1aa', OL) + R(x - .7, y - 3.3, 1.4, 1.4, '#495057');

// ---------- personnage ----------
function bras(s, pose, fi) {
  const sleeve = s.manche || s.tenue, glove = s.gants || '#22252b';
  let under = '', over = '';
  const hand = (x, y) => C(x, y, 3.1, glove, OL);
  let rec = 0, flash = false;
  if (pose === 'tir') { rec = fi === 0 ? -2.5 : -1; flash = fi === 0; }
  const w = s.arme;
  if (pose === 'reddition' || pose === 'panique') {
    over += limb([[30, 45], [37.5, 44.5], [34, 37.5]], sleeve, 5.5) + hand(34, 37.5);
    over += limb([[30, 19], [37.5, 19.5], [34, 26.5]], sleeve, 5.5) + hand(34, 26.5);
    return { under, over };
  }
  if (!w) {
    const sw = pose === 'marche' ? [-4, 0, 4, 0][fi] : 0;
    under += E(31 + sw, 17.6, 5.4, 3.3, sleeve, OL) + C(36 + sw, 17.6, 2.6, glove, OL);
    under += E(31 - sw, 46.4, 5.4, 3.3, sleeve, OL) + C(36 - sw, 46.4, 2.6, glove, OL);
    return { under, over };
  }
  if (w === 'bouclier') {
    const px = 49 + rec;
    under += limb([[30, 19], [38, 20], [41, 25]], sleeve) + hand(41, 25);
    under += P('M43 11 Q53 31 43 51 L38 51 Q48 31 38 11 Z', '#2c3440', OL) + P('M43 11 Q53 31 43 51', 'none', `stroke="${s.accent}" stroke-width="1.6"`) + P('M41 18 Q46 31 41 44', 'none', 'stroke="#8ecae6" stroke-width="1.6" opacity=".7"');
    const wt = wTop('pistolet', px, 50);
    under += limb([[30, 45], [40, 49], [px + 1, 50]], sleeve) + wt.g + hand(px + 1, 50);
    if (flash) under += muzzle(wt.tip, 50);
    return { under, over };
  }
  if (w === 'pistolet' || w === 'revolver_or') {
    const px = 45 + rec, y = 33;
    const wt = wTop(w, px, y);
    under += limb([[30, 45], [38, 43], [px + 1, 34.6]], sleeve) + limb([[30, 19], [38, 21], [px + 1, 31.4]], sleeve);
    under += wt.g + hand(px + 1, 34.4) + hand(px + 1, 31.6);
    if (flash) under += muzzle(wt.tip, y);
    return { under, over };
  }
  const L = LONG[w]; const x0 = L.x + rec, y = 36;
  const gx = x0 + L.g, fx = x0 + L.f;
  const wt = wTop(w, x0, y);
  under += limb([[30, 45], [(30 + gx) / 2 + 2, 46], [gx, 37.6]], sleeve);
  under += limb([[30, 19], [(30 + fx) / 2, 22], [fx, 35]], sleeve);
  under += wt.g + hand(gx, 37.6) + hand(fx, 35);
  if (flash) under += muzzle(wt.tip, y, w === 'precision' || w === 'mitrailleuse');
  return { under, over };
}

function personne(s, pose, fi) {
  const hv = s.lourd; const tw = hv ? 11 : 9.5, th = hv ? 16 : 14;
  let o = '';
  if (pose === 'reddition' && s.arme) { const w = s.arme === 'bouclier' ? 'pistolet' : s.arme; o += G('translate(44 54) rotate(20)', wTop(w, 0, 0).g); }
  o += E(32, 34, tw + 5, th + 3, '#000', 'opacity=".2"');
  let fa = 1, fb = -1, sway = 0, breath = 0;
  if (pose === 'marche') { const q = [[6, -5], [1, 0], [-5, 6], [0, 1]];[fa, fb] = q[fi]; sway = [0, -2, 0, 2][fi]; }
  if (pose === 'repos' && fi === 1) breath = .7;
  if (pose === 'reddition' || pose === 'panique') { fa = -2; fb = -2; }
  const boot = s.bottes || '#1c1d21';
  o += E(29 + fa, 25.5, 5.8, 3.3, boot, OL) + E(29 + fb, 38.5, 5.8, 3.3, boot, OL);
  let b = sac(s);
  if (s.capuche) b += E(22.5, 32, 5.5, 8, shade(s.tenue, -18), OL);
  b += E(30, 32, tw + breath * .3, th + breath, s.tenue, OL);
  if (s.gilet) {
    const d = hv ? 2 : 0;
    b += R(22.5 - d / 2, 21 - d, 15 + d, 22 + d * 2, s.gilet, 6, OL);
    b += R(26, 17.6 - d, 6, 3.6, s.accent, 1.2, OL) + R(26, 42.8 + d, 6, 3.6, s.accent, 1.2, OL);
  } else {
    b += E(29, 32, tw - 3, th - 4, '#fff', 'opacity=".08"');
    if (s.cravate) b += R(35, 30.5, 3, 3, s.cravate, .5);
  }
  if (s.extras && s.extras.includes('flash')) b += grenade(25, 25.5) + grenade(25, 38.5);
  if (s.extras && s.extras.includes('laisse')) b += C(24, 43, 2.6, 'none', 'stroke="#6b4423" stroke-width="1.5"');
  const a = bras(s, pose, fi);
  b += a.under + tete(s, 31, 32) + a.over;
  o += sway ? G(`rotate(${sway} 30 32)`, b) : b;
  return o;
}

function personneAterre(s) {
  const pants = s.pantalon || shade(s.tenue, -20), boot = s.bottes || '#1c1d21', sleeve = s.manche || s.tenue, glove = s.gants || '#22252b';
  let o = E(32, 33, 28, 15, '#000', 'opacity=".16"');
  if (s.arme) { const w = s.arme === 'bouclier' ? 'pistolet' : s.arme; o += G('translate(40 55) rotate(-15)', wTop(w, 0, 0).g); }
  if (s.arme === 'bouclier') o += G('translate(48 10) rotate(80)', P('M0 -12 Q6 0 0 12 L-4 12 Q2 0 -4 -12 Z', '#2c3440', OL));
  o += R(35, 25.5, 18, 6, pants, 3, OL) + R(35, 33, 18, 6, pants, 3, OL);
  o += E(55, 28.5, 3.4, 3.6, boot, OL) + E(55, 36, 3.4, 3.6, boot, OL);
  o += limb([[24, 22], [18, 13], [12, 10]], sleeve, 5.5) + C(12, 10, 2.8, glove, OL);
  o += limb([[24, 42], [30, 51], [35, 56]], sleeve, 5.5) + C(35, 56, 2.8, glove, OL);
  o += E(27, 32, 11, 10.5, s.tenue, OL);
  if (s.gilet) o += R(19, 24.5, 16, 15, s.gilet, 4, OL) + R(20, 21.5, 6, 3.2, s.accent, 1, OL) + R(20, 39.5, 6, 3.2, s.accent, 1, OL);
  o += G('rotate(180 12 32)', tete(s, 12, 32));
  return o;
}

// ---------- chien K9 ----------
function chien(pose, fi) {
  const coat = '#c08a4a', saddle = '#3b2a1a', ac = '#2ec4b6';
  let o = '';
  if (pose === 'aterre') {
    o += E(32, 35, 26, 13, '#000', 'opacity=".16"');
    o += LN(18, 44, 12, 54, coat, 3.4) + LN(24, 45, 22, 56, coat, 3.4) + LN(38, 44, 40, 55, coat, 3.4) + LN(44, 43, 48, 53, coat, 3.4);
    o += P('M14 34 Q6 40 3 46', 'none', `stroke="${coat}" stroke-width="3.2" stroke-linecap="round"`);
    o += E(30, 36, 16, 9, coat, OL) + E(28, 33, 10, 5, saddle) + R(33, 27, 5, 18, '#1b1b1f', 1.5) + R(34, 28, 3, 16, ac);
    o += G('rotate(20 48 34)', E(48, 34, 6, 5.5, coat, OL) + E(55, 34, 4, 3, shade(coat, -35), OL) + C(58.5, 34, 1.3, '#111'));
    return o;
  }
  let a = 0, lunge = 0, wag = 0;
  if (pose === 'marche') a = [4, 0, -4, 0][fi];
  if (pose === 'repos') wag = fi ? 3 : -3;
  if (pose === 'attaque') { lunge = fi === 0 ? 4 : 2; a = 3; }
  o += E(32, 33, 23, 11, '#000', 'opacity=".18"');
  const leg = (x, y) => E(x, y, 3.4, 2.4, shade(coat, -20), OL);
  o += leg(42 + a + lunge, 25.5) + leg(42 - a + lunge, 38.5) + leg(19 - a, 26) + leg(19 + a, 38);
  o += P(`M15 32 Q9 ${32 + wag} 4 ${29 + wag * 1.5}`, 'none', `stroke="${coat}" stroke-width="3.4" stroke-linecap="round"`);
  o += E(30 + lunge / 2, 32, 15, 7.5, coat, OL) + E(27 + lunge / 2, 32, 9, 5, saddle);
  o += R(33 + lunge / 2, 24.8, 5, 14.4, '#1b1b1f', 1.5, OL) + R(34 + lunge / 2, 26, 3, 12, ac);
  const hx = 46 + lunge;
  o += P(`M${hx - 2} 27.5 L${hx + 1} 23.5 L${hx + 2} 28.5 Z`, '#5a3d22', OL) + P(`M${hx - 2} 36.5 L${hx + 1} 40.5 L${hx + 2} 35.5 Z`, '#5a3d22', OL);
  o += E(hx, 32, 6, 5.5, coat, OL);
  if (pose === 'attaque') {
    o += P(`M${hx + 3} 29 L${hx + 12} 27 L${hx + 10} 31 Z`, shade(coat, -35), OL) + P(`M${hx + 3} 35 L${hx + 12} 37 L${hx + 10} 33 Z`, shade(coat, -35), OL);
    o += R(hx + 8, 30.6, 1.4, 1.2, '#fff') + R(hx + 8, 32.2, 1.4, 1.2, '#fff') + C(hx + 11.5, 27.6, 1.2, '#111');
  } else {
    o += E(hx + 7, 32, 4, 3, shade(coat, -35), OL) + C(hx + 10.5, 32, 1.4, '#111');
  }
  o += C(hx + 2, 29.6, .9, '#111') + C(hx + 2, 34.4, .9, '#111');
  return o;
}

// ---------- définitions des personnages ----------
const NAVY = '#26324a', VEST = '#364258';
const POLICE = [
  { id: 'chef', nom: "Chef d'équipe", role: "Coordonne l'équipe, radio longue portée, bonus de moral et de précision aux alliés proches.", arme: 'carabine', armeNom: 'Carabine', accent: '#f2c14e', tete: 'casque', sac: 'radio', peau: '#e0ac69' },
  { id: 'assaut', nom: 'Assaut', role: 'Entrée dynamique, rapide au corps à corps, porte des grenades flash.', arme: 'pm', armeNom: 'Pistolet-mitrailleur', accent: '#e63946', tete: 'casque', extras: ['flash'], peau: '#8d5524' },
  { id: 'tireur_elite', nom: "Tireur d'élite", role: 'Couverture longue distance, précision élevée, lent à viser.', arme: 'precision', armeNom: 'Fusil de précision', accent: '#52b788', tete: 'casquette_inv', tenue: '#3a4a3a', gilet: '#4b5d45', casque: '#3d4a32', peau: '#ffdbac' },
  { id: 'bouclier', nom: 'Bouclier', role: "Avance en tête sous le feu, protège l'équipe derrière lui.", arme: 'bouclier', armeNom: 'Bouclier balistique + pistolet', accent: '#4ea8de', tete: 'casque_lourd', lourd: true, peau: '#c68642' },
  { id: 'medecin', nom: 'Médecin', role: "Soigne et stabilise les blessés (policiers et otages).", arme: 'pistolet', armeNom: 'Pistolet + sac médical', accent: '#ffffff', tete: 'casque_medic', sac: 'medic', peau: '#f1c27d' },
  { id: 'technicien', nom: 'Démineur / Technicien', role: 'Ouvre les portes (charges, fusil à pompe), désamorce les pièges et pirate les systèmes.', arme: 'pompe', armeNom: 'Fusil à pompe', accent: '#f4a261', tete: 'casque_lampe', sac: 'tech', peau: '#ffdbac' },
  { id: 'negociateur', nom: 'Négociateur', role: 'Obtient la reddition des suspects et calme les otages.', arme: 'pistolet', armeNom: 'Pistolet', accent: '#9b5de5', tete: 'cheveux', cheveux: '#3b2415', tenue: '#3b3f4c', gilet: '#565b6b', peau: '#c68642' },
  { id: 'maitre_chien', nom: 'Maître-chien (K9)', role: 'Envoie le chien pour repérer et immobiliser les suspects.', arme: 'pistolet', armeNom: 'Pistolet + chien', accent: '#2ec4b6', tete: 'casquette', extras: ['laisse'], peau: '#8d5524' },
].map(s => Object.assign({ tenue: NAVY, gilet: VEST, camp: 'police' }, s));

const ENNEMIS = [
  { id: 'braqueur_pistolet', nom: 'Braqueur (pistolet)', role: 'Rapide, peu protégé.', arme: 'pistolet', armeNom: 'Pistolet', tenue: '#5c636e', capuche: true, accent: '#5c636e', peau: '#e0ac69' },
  { id: 'braqueur_pompe', nom: 'Braqueur (fusil à pompe)', role: 'Dangereux à courte portée.', arme: 'pompe_scie', armeNom: 'Fusil à canon scié', tenue: '#8a1c1c', accent: '#8a1c1c', peau: '#c68642' },
  { id: 'braqueur_fusil', nom: "Braqueur (fusil d'assaut)", role: 'Polyvalent, tient les couloirs.', arme: 'ak', armeNom: "Fusil d'assaut", tenue: '#55603a', accent: '#55603a', peau: '#ffdbac' },
  { id: 'mitrailleur', nom: 'Lourd (mitrailleuse)', role: 'Blindé, tir de suppression. Lent.', arme: 'mitrailleuse', armeNom: 'Mitrailleuse', tenue: '#2a2a2a', gilet: '#3a3a3a', accent: '#c1121f', lourd: true, tete: 'casque_cagoule', peau: '#8d5524' },
  { id: 'tireur_ennemi', nom: 'Tireur embusqué', role: 'Surveille de loin avec une lunette.', arme: 'chasse', armeNom: 'Fusil de chasse à lunette', tenue: '#6b4f36', masque: '#3b2f22', accent: '#6b4f36', peau: '#f1c27d' },
  { id: 'chef_gang', nom: 'Chef du gang', role: "Cible prioritaire. S'il se rend, les autres hésitent.", arme: 'revolver_or', armeNom: 'Revolver doré', tenue: '#5a1a2a', tete: 'chapeau', accent: '#d4af37', gants: '#e0ac69', peau: '#e0ac69' },
].map(s => Object.assign({ tete: 'cagoule', camp: 'ennemi', gants: '#1a1a1a' }, s));

const CIVILS = [
  { id: 'otage', nom: 'Otage (client)', tenue: '#d4a373', cheveux: '#e3c16f', peau: '#ffdbac', cheveuxLongs: true },
  { id: 'employe', nom: 'Employé de banque', tenue: '#e8eef2', cravate: '#c1121f', cheveux: '#2b1d14', peau: '#8d5524' },
  { id: 'directeur', nom: 'Directeur de la banque', tenue: '#2d3142', cravate: '#4ea8de', cheveux: '#9a9a9a', peau: '#f1c27d' },
  { id: 'vigile', nom: 'Agent de sécurité', tenue: '#3a3f44', tete: 'casquette', casque: '#222', accent: '#adb5bd', peau: '#c68642' },
].map(s => Object.assign({ tete: 'cheveux', camp: 'civil', role: 'Civil à protéger.' }, s, { gants: s.peau, bottes: '#2a2420' }));

const ANIMS_POLICE = [['repos', 2], ['marche', 4], ['tir', 2], ['aterre', 1]];
const ANIMS_ENNEMI = [['repos', 2], ['marche', 4], ['tir', 2], ['reddition', 1], ['aterre', 1]];
const ANIMS_CIVIL = [['repos', 2], ['marche', 4], ['panique', 1], ['aterre', 1]];
const ANIMS_CHIEN = [['repos', 2], ['marche', 4], ['attaque', 2], ['aterre', 1]];

function exportPerso(dir, id, info, anims, draw) {
  const frames = [];
  for (const [pose, n] of anims) for (let i = 0; i < n; i++) {
    const name = `${pose}_${i + 1}`; const body = draw(pose, i);
    save(`${dir}/${id}/${name}.svg`, 64, 64, body); frames.push({ name, body });
  }
  // planche (spritesheet) horizontale
  const sheet = frames.map((f, i) => `<svg x="${i * 64}" y="0" width="64" height="64" viewBox="0 0 64 64">${f.body}</svg>`).join('');
  save(`${dir}/${id}/planche.svg`, frames.length * 64, 64, sheet);
  manifest.personnages[id] = Object.assign({}, info, {
    dossier: `assets/${dir}/${id}/`, taille: 64, planche: `assets/${dir}/${id}/planche.svg`,
    animations: Object.fromEntries(anims.map(([p, n]) => [p, Array.from({ length: n }, (_, i) => `${p}_${i + 1}`)])),
    ordrePlanche: frames.map(f => f.name),
  });
}
const pub = s => ({ nom: s.nom, role: s.role, arme: s.armeNom || null, camp: s.camp, accent: s.accent || null });
for (const s of POLICE) exportPerso('personnages/police', s.id, pub(s), ANIMS_POLICE, (p, i) => p === 'aterre' ? personneAterre(s) : personne(s, p, i));
exportPerso('personnages/police', 'chien_k9', { nom: 'Chien K9', role: 'Chien du maître-chien : piste, mord et immobilise.', arme: 'Crocs', camp: 'police', accent: '#2ec4b6' }, ANIMS_CHIEN, (p, i) => chien(p, i));
for (const s of ENNEMIS) exportPerso('personnages/ennemis', s.id, pub(s), ANIMS_ENNEMI, (p, i) => p === 'aterre' ? personneAterre(s) : personne(s, p, i));
for (const s of CIVILS) exportPerso('personnages/civils', s.id, pub(s), ANIMS_CIVIL, (p, i) => p === 'aterre' ? personneAterre(s) : personne(s, p, i));

// ---------- icônes d'armes (vue de profil, pour l'interface) ----------
const W_ICONS = {
  pistolet: ['Pistolet', 128, 48, () =>
    R(30, 10, 58, 13, MET2, 2, OL) + Array.from({ length: 5 }, (_, i) => R(34 + i * 3, 12.5, 1.2, 8, '#22262c')).join('') + R(88, 13, 4, 6, MET, 1, OL) + R(34, 21, 50, 7, MET, 1.5, OL) +
    P('M36 26 L54 26 L50 44 Q49 46 46 46 L33 46 Q30 46 31 43 Z', MET, OL) + P('M54 28 L54 33 Q56 37 66 37 L70 28', 'none', `stroke="${MET}" stroke-width="3" stroke-linejoin="round"`) + R(58, 27, 2, 6, '#111') + R(32, 7, 4, 4, MET) + R(84, 7, 3, 4, MET)],
  revolver_or: ['Revolver doré', 128, 48, () =>
    P('M28 22 L44 22 L42 44 Q38 47 30 46 L26 40 Z', '#5c3a21', OL) + R(40, 12, 26, 14, '#c9a227', 4, OL) + LN(46, 15, 60, 15, '#9c7a1c', 1.4) + LN(46, 19, 60, 19, '#9c7a1c', 1.4) + LN(46, 23, 60, 23, '#9c7a1c', 1.4) +
    R(64, 14, 44, 8, GOLD, 2, OL) + R(104, 10, 3, 5, GOLD) + P('M38 12 L32 6 L36 5 L42 12 Z', GOLD, OL) + P('M48 26 Q50 34 60 32 L60 26', 'none', `stroke="${GOLD}" stroke-width="2.6"`)],
  pm: ['Pistolet-mitrailleur', 128, 48, () =>
    R(8, 14, 24, 4, MET, 1, OL) + R(8, 14, 4, 14, MET, 1, OL) + R(8, 24, 24, 4, MET, 1, OL) + R(30, 12, 52, 13, MET2, 2, OL) + R(82, 15, 20, 6, MET, 1, OL) + R(102, 16.5, 8, 3, DRK) +
    P('M60 24 L70 24 L76 43 L66 45 Z', MET, OL) + P('M40 24 L50 24 L46 40 L36 40 Z', DRK, OL) + R(36, 6, 10, 6, MET, 1, OL) + R(84, 21, 12, 7, DRK, 2, OL)],
  carabine: ['Carabine', 128, 48, () =>
    P('M4 18 L26 15 L26 30 L10 35 L4 33 Z', DRK, OL) + R(26, 14, 40, 12, MET2, 1.5, OL) + P('M50 25 L60 25 L58 42 L48 42 Z', MET, OL) + P('M34 25 L42 25 L38 38 L30 38 Z', DRK, OL) +
    R(66, 15, 32, 10, GUN2, 2, OL) + R(98, 18, 24, 3.5, DRK, 0, OL) + R(92, 9, 3, 6, MET) + R(38, 6, 18, 8, '#0d0f12', 2, OL) + C(40, 10, 2, '#4cc9f0')],
  precision: ["Fusil de précision", 128, 48, () =>
    P('M2 18 L30 16 L32 30 L16 35 L2 35 Z', '#4b5320', OL) + R(30, 15, 34, 10, MET2, 1.5, OL) + R(46, 25, 8, 8, MET, 1, OL) + C(52, 28, 2.4, MET, OL) +
    R(64, 17, 52, 4, MET, 1, OL) + R(114, 15, 9, 8, DRK, 1, OL) + R(36, 5, 36, 7, '#0d0f12', 3, OL) + R(32, 3, 6, 11, '#0d0f12', 2) + R(70, 2, 8, 13, '#0d0f12', 2) +
    LN(80, 21, 74, 40, MET, 2) + LN(82, 21, 88, 40, MET, 2)],
  pompe: ['Fusil à pompe', 128, 48, () =>
    P('M4 20 L30 17 L30 29 L8 35 L4 33 Z', DRK, OL) + R(30, 14, 28, 13, MET2, 2, OL) + R(58, 14, 62, 5, MET, 1, OL) + R(58, 20, 48, 5, MET2, 1, OL) + R(70, 18, 24, 10, '#1f2328', 3, OL) +
    LN(74, 20, 74, 26, '#444', 1) + LN(80, 20, 80, 26, '#444', 1) + LN(86, 20, 86, 26, '#444', 1) + P('M34 26 L44 26 L40 38 L32 38 Z', DRK, OL)],
  taser: ['Taser', 96, 48, () =>
    P('M26 24 L40 24 L36 42 L22 42 Z', '#1d1f24', OL) + R(22, 10, 46, 15, '#f4d35e', 4, OL) + R(66, 11, 12, 13, '#222', 2, OL) + R(28, 13, 14, 4, '#1d1f24', 1) + C(74, 14.5, 1.2, '#4cc9f0') + C(74, 20.5, 1.2, '#4cc9f0')],
  ak: ["Fusil d'assaut (braqueurs)", 128, 48, () =>
    P('M2 20 L28 16 L28 28 L8 34 L2 32 Z', WOOD, OL) + R(28, 14, 42, 11, MET2, 1.5, OL) + P('M54 24 L64 24 Q68 35 76 43 L66 46 Q58 36 54 24 Z', MET, OL) + P('M34 24 L42 24 L38 37 L30 37 Z', WOOD, OL) +
    R(70, 15, 22, 9, WOOD, 2, OL) + R(70, 11, 30, 3, MET, 1, OL) + R(92, 17, 28, 3.2, DRK, 0, OL) + R(112, 11, 3, 6, MET)],
  pompe_scie: ['Fusil à canon scié', 112, 48, () =>
    P('M10 22 L36 16 L36 28 L22 38 L12 36 Z', WOOD, OL) + R(36, 13, 20, 14, MET2, 2, OL) + R(56, 13, 42, 5, MET, 1, OL) + R(56, 18, 42, 5, MET, 1, OL) + R(58, 21, 24, 8, WOOD, 3, OL)],
  mitrailleuse: ['Mitrailleuse', 128, 48, () =>
    R(2, 16, 26, 14, MET, 3, OL) + R(28, 12, 46, 15, MET2, 2, OL) + R(42, 27, 20, 16, '#4b5320', 2, OL) + P('M36 12 Q50 2 64 12', 'none', `stroke="${MET}" stroke-width="3"`) +
    R(74, 14, 28, 10, MET, 2, OL) + [80, 86, 92, 98].map(x => C(x, 19, 1.6, '#111')).join('') + R(102, 17.5, 22, 3.5, DRK) + LN(96, 24, 90, 42, MET, 2) + LN(98, 24, 104, 42, MET, 2)],
  chasse: ['Fusil de chasse à lunette', 128, 48, () =>
    P('M2 22 Q14 16 34 17 L34 28 Q20 30 12 36 L2 36 Z', WOOD, OL) + R(34, 16, 26, 9, MET2, 1.5, OL) + R(60, 18, 60, 3.6, MET, 1, OL) + R(56, 21, 26, 6, WOOD, 2, OL) +
    R(38, 7, 30, 6, '#0d0f12', 3, OL) + C(44, 27, 2.2, MET)],
  bouclier: ['Bouclier balistique', 64, 96, () =>
    R(4, 4, 56, 88, '#2c3440', 8, OL) + R(6, 6, 52, 84, 'none', 7, 'stroke="#4ea8de" stroke-width="2"') + R(14, 14, 36, 12, '#8ecae6', 3, OL) + LN(16, 16, 22, 24, '#fff', 1.2, 'opacity=".6"') + TXT(32, 56, 'POLICE', 11, '#ffffff')],
  grenade_flash: ['Grenade flash', 48, 48, () =>
    R(16, 14, 16, 28, '#9aa1aa', 3, OL) + R(16, 22, 16, 6, '#f1f3f5') + R(18, 8, 12, 7, '#495057', 1, OL) + P('M30 10 L36 14 L34 30', 'none', 'stroke="#6c757d" stroke-width="2.4"') + C(34, 7, 3.6, 'none', 'stroke="#adb5bd" stroke-width="1.6"') + [20, 24, 28].map(x => C(x, 36, 1.2, '#495057')).join('')],
  grenade_fumee: ['Grenade fumigène', 48, 48, () =>
    R(16, 14, 16, 28, '#6a994e', 3, OL) + R(16, 24, 16, 5, '#f1f3f5') + R(18, 8, 12, 7, '#495057', 1, OL) + P('M30 10 L36 14 L34 30', 'none', 'stroke="#6c757d" stroke-width="2.4"') + C(34, 7, 3.6, 'none', 'stroke="#adb5bd" stroke-width="1.6"')],
  trousse_medicale: ['Trousse médicale', 64, 48, () =>
    P('M24 12 L24 7 L40 7 L40 12', 'none', 'stroke="#1d1f24" stroke-width="3"') + R(6, 11, 52, 32, '#d62828', 5, OL) + R(28.5, 17, 7, 20, '#fff', 1) + R(22, 23.5, 20, 7, '#fff', 1)],
  charge_breche: ['Charge de brèche', 64, 48, () =>
    R(6, 16, 52, 22, '#d9d3b0', 3, OL) + R(6, 22, 52, 3, '#b5ae86') + R(20, 6, 22, 13, '#222', 2, OL) + R(23, 9, 16, 6, '#c1121f', 1) + P('M42 12 Q52 4 56 16', 'none', 'stroke="#e63946" stroke-width="1.6"') + P('M20 12 Q10 4 8 16', 'none', 'stroke="#4ea8de" stroke-width="1.6"')],
  megaphone: ['Mégaphone', 64, 48, () =>
    P('M14 18 L44 8 L44 40 L14 30 Z', '#f1f3f5', OL) + R(40, 6, 8, 36, '#e63946', 3, OL) + R(6, 18, 10, 12, '#495057', 2, OL) + P('M22 30 L26 44 L32 44 L30 32', '#343a40', OL)],
  radio: ['Radio', 48, 64, () =>
    R(15, 2, 4, 18, '#343a40', 1.5, OL) + R(12, 16, 24, 44, '#212529', 4, OL) + R(16, 22, 16, 9, '#90e0ef', 1.5) + [0, 1, 2].map(r => [0, 1, 2].map(c => C(18 + c * 6, 38 + r * 6, 1.6, '#6c757d')).join('')).join('') + R(36, 26, 3, 10, '#f2c14e', 1)],
  menottes: ['Menottes', 64, 48, () =>
    C(19, 26, 10, 'none', 'stroke="#adb5bd" stroke-width="4"') + C(45, 26, 10, 'none', 'stroke="#adb5bd" stroke-width="4"') + C(19, 26, 10, 'none', 'stroke="#0b0e14" stroke-opacity=".4" stroke-width="1"') + R(27, 23, 10, 6, '#6c757d', 2, OL)],
};
for (const [id, [nom, w, h, fn]] of Object.entries(W_ICONS)) { save(`armes/${id}.svg`, w, h, fn()); manifest.armes[id] = { nom, fichier: `assets/armes/${id}.svg`, w, h }; }

// ---------- tuiles (64x64) ----------
function speckle(seed, n, col, op, maxr = 1.2) { const rr = rng(seed); let o = ''; for (let i = 0; i < n; i++) o += C(rr() * 64, rr() * 64, .4 + rr() * maxr, col, `opacity="${op}"`); return o; }
const FLOORS = {
  marbre: ['Sol en marbre (hall)', () => R(0, 0, 64, 64, '#e9e4d8') + R(0, 0, 32, 32, '#e2dccd') + R(32, 32, 32, 32, '#e2dccd') + P('M0 12 Q18 20 30 8 T64 18', 'none', 'stroke="#cfc6b4" stroke-width="1"') + P('M6 64 Q20 44 40 50 T64 40', 'none', 'stroke="#d3cab8" stroke-width=".8"') + R(0, 0, 64, 64, 'none', 0, 'stroke="#cbc3b2" stroke-width="1"') + LN(32, 0, 32, 64, '#d6cfbf', .8) + LN(0, 32, 64, 32, '#d6cfbf', .8)],
  moquette: ['Moquette (zone guichets)', () => R(0, 0, 64, 64, '#3d5a80') + Array.from({ length: 16 }, (_, i) => C(4 + (i % 4) * 16 + ((i >> 2) % 2) * 8, 4 + (i >> 2) * 16, 1.4, '#35506f')).join('') + speckle(11, 40, '#4c6a92', .5, .6)],
  bois: ['Parquet (bureaux)', () => { let o = R(0, 0, 64, 64, '#a47148'); for (let i = 0; i < 6; i++) { const y = i * 64 / 6; o += R(0, y, 64, 64 / 6, i % 2 ? '#9c6a42' : '#a8774d') + LN(0, y, 64, y, '#7d5232', .8); const j = (i * 23) % 64; o += LN(j, y, j, y + 64 / 6, '#7d5232', .8); } return o; }],
  carrelage: ['Carrelage (salle de sécurité)', () => { let o = R(0, 0, 64, 64, '#e3e8ec'); for (let i = 0; i <= 4; i++) o += LN(i * 16, 0, i * 16, 64, '#c3ccd4', 1) + LN(0, i * 16, 64, i * 16, '#c3ccd4', 1); return o; }],
  beton: ['Béton (couloir de service)', () => R(0, 0, 64, 64, '#9aa0a6') + speckle(3, 60, '#7d838a', .6) + speckle(5, 30, '#b5bac0', .6) + LN(0, 0, 64, 0, '#8a9096', 1)],
  coffre: ['Sol de la salle forte (métal strié)', () => { let o = R(0, 0, 64, 64, '#7d8590'); for (let y = 0; y < 64; y += 8) for (let x = (y / 8) % 2 * 8; x < 64; x += 16) o += G(`rotate(45 ${x + 4} ${y + 4})`, R(x + 1, y + 3, 6, 2, '#9aa3ad', 1)); return o + R(0, 0, 64, 64, 'none', 0, 'stroke="#6a717b" stroke-width="1"'); }],
  trottoir: ['Trottoir', () => R(0, 0, 64, 64, '#bfc3c7') + LN(32, 0, 32, 64, '#a9aeb3', 1) + LN(0, 32, 64, 32, '#a9aeb3', 1) + LN(0, 0, 64, 0, '#a9aeb3', 1) + LN(0, 0, 0, 64, '#a9aeb3', 1) + speckle(7, 25, '#9da2a7', .5, .7)],
  asphalte: ['Asphalte', () => R(0, 0, 64, 64, '#3a3d42') + speckle(9, 70, '#50545a', .7, .8) + speckle(13, 30, '#2a2c30', .7, .8)],
  asphalte_ligne: ['Asphalte avec ligne', () => R(0, 0, 64, 64, '#3a3d42') + speckle(9, 70, '#50545a', .7, .8) + R(6, 0, 34, 3, '#e9ecef', 1)],
};
for (const [id, [nom, fn]] of Object.entries(FLOORS)) { const b = fn(); symbols['sol_' + id] = { w: 64, h: 64, body: b }; save(`tuiles/sols/${id}.svg`, 64, 64, b); manifest.tuiles['sol_' + id] = { nom, fichier: `assets/tuiles/sols/${id}.svg` }; }

// Murs : auto-tuiles selon les voisins (N=1, E=2, S=4, O=8)
const WB = 19, WT = 26; // bande du mur : de 19 à 45 px
function murParts(m) {
  const p = [[WB, WB, WT, WT]];
  if (m & 1) p.push([WB, 0, WT, WB + 1]); if (m & 4) p.push([WB, WB + WT - 1, WT, 64 - WB - WT + 1]);
  if (m & 8) p.push([0, WB, WB + 1, WT]); if (m & 2) p.push([WB + WT - 1, WB, 64 - WB - WT + 1, WT]);
  return p;
}
// version plus simple et robuste : intérieur = mêmes rects insérés selon l'axe
function murBody2(m) {
  const p = murParts(m), ins = 3.2;
  let o = p.map(([x, y, w, h]) => R(x + 3, y + 3, w, h, '#000', 0, 'opacity=".22"')).join('');
  o += p.map(([x, y, w, h]) => R(x, y, w, h, '#2f343d')).join('');
  o += p.map(([x, y, w, h]) => {
    if (w === WT && h === WT) return R(x + ins, y + ins, w - 2 * ins, h - 2 * ins, '#555c6a');
    if (w === WT) return R(x + ins, y, w - 2 * ins, h, '#555c6a');       // bras vertical
    return R(x, y + ins, w, h - 2 * ins, '#555c6a');                     // bras horizontal
  }).join('');
  o += p.map(([x, y, w, h]) => (w === WT && h === WT) ? '' : (w === WT ? LN(x + WT / 2, y, x + WT / 2, y + h, '#626a79', 1) : LN(x, y + WT / 2, x + w, y + WT / 2, '#626a79', 1))).join('');
  return o;
}
for (let m = 0; m < 16; m++) { const b = murBody2(m); symbols['mur_' + m] = { w: 64, h: 64, body: b }; save(`tuiles/murs/mur_${m}.svg`, 64, 64, b); }
manifest.tuiles.murs = { nom: 'Murs auto-tuiles', fichiers: 'assets/tuiles/murs/mur_0..15.svg', regle: 'index = N*1 + E*2 + S*4 + O*8 (voisins mur/porte/fenêtre)' };

const frame = () => { const ins = 3.2; return R(0, WB, 7, WT, '#2f343d') + R(0, WB + ins, 7, WT - 2 * ins, '#555c6a') + R(57, WB, 7, WT, '#2f343d') + R(57, WB + ins, 7, WT - 2 * ins, '#555c6a'); };
const STRUCT = {
  porte_fermee: ['Porte (fermée)', () => frame() + R(7, 29, 50, 6, '#8b5e3c', 1, OL) + C(50, 32, 1.6, '#e9c46a')],
  porte_ouverte: ['Porte (ouverte)', () => frame() + P('M7 32 A50 50 0 0 1 57 32', 'none', 'stroke="#ffffff" stroke-opacity=".25" stroke-width="1" stroke-dasharray="3 3"') + R(4, -18, 6, 50, '#8b5e3c', 1, OL)],
  porte_service: ['Porte de service (métal)', () => frame() + R(7, 28.5, 50, 7, '#6c757d', 1, OL) + R(14, 30.5, 36, 2.4, '#adb5bd', 1)],
  entree_vitree: ['Entrée vitrée (double porte)', () => frame() + R(7, 29, 25, 6, '#8ecae6', 1, OL + ' fill-opacity=".8"') + R(32, 29, 25, 6, '#8ecae6', 1, OL + ' fill-opacity=".8"') + R(26, 30.4, 4, 3.2, '#adb5bd') + R(34, 30.4, 4, 3.2, '#adb5bd')],
  entree_vitree_ouverte: ['Entrée vitrée (ouverte)', () => frame() + R(4, 34, 6, 24, '#8ecae6', 1, OL + ' fill-opacity=".8"') + R(54, 34, 6, 24, '#8ecae6', 1, OL + ' fill-opacity=".8"')],
  fenetre: ['Fenêtre', () => R(0, WB, 64, WT, '#2f343d') + R(0, WB + 3, 64, WT - 6, '#555c6a') + R(0, 27, 64, 10, '#a8dadc', 0, 'opacity=".9"') + R(31, 27, 2, 10, '#555c6a') + LN(8, 35, 16, 29, '#fff', 1.2, 'opacity=".7"') + LN(42, 35, 50, 29, '#fff', 1.2, 'opacity=".7"')],
  fenetre_brisee: ['Fenêtre brisée', () => R(0, WB, 64, WT, '#2f343d') + R(0, WB + 3, 64, WT - 6, '#555c6a') + R(31, 27, 2, 10, '#555c6a') + P('M0 27 L10 27 L6 31 L14 37 L0 37 Z', '#a8dadc', 'opacity=".9"') + P('M50 27 L64 27 L64 37 L56 37 L60 32 Z', '#a8dadc', 'opacity=".9"') + speckle(21, 14, '#a8dadc', .9, 1.2).replace(/cy="(\d+(\.\d+)?)"/g, (m, v) => `cy="${r2(40 + v / 5)}"`)],
  porte_coffre: ['Porte de la salle forte (fermée)', () => frame() + R(5, 15, 54, 34, '#6c757d', 5, OL) + R(9, 19, 46, 26, '#868e96', 4) + C(32, 32, 10, '#495057', OL) + LN(32, 23, 32, 41, '#ced4da', 2.4) + LN(23, 32, 41, 32, '#ced4da', 2.4) + LN(25.6, 25.6, 38.4, 38.4, '#ced4da', 2) + LN(38.4, 25.6, 25.6, 38.4, '#ced4da', 2) + C(32, 32, 3, '#212529')],
  porte_coffre_ouverte: ['Porte de la salle forte (ouverte)', () => frame() + G('rotate(-80 7 32)', R(5, 15, 54, 34, '#6c757d', 5, OL) + C(32, 32, 10, '#495057', OL) + C(32, 32, 3, '#212529'))],
  guichet: ['Comptoir des guichets (vitre blindée)', () => R(0, 21, 64, 22, '#5b4130', 0, OL) + R(0, 23, 64, 9, '#8d6b4f') + R(0, 19, 64, 3, '#a8dadc', 0, 'opacity=".85"') + LN(0, 41, 64, 41, '#3e2c20', 1.5) + R(26, 19, 12, 3, '#5b4130')],
  portillon: ['Portillon du comptoir', () => R(0, 21, 6, 22, '#5b4130', 1, OL) + R(58, 21, 6, 22, '#5b4130', 1, OL) + R(6, 30, 40, 4, '#8d6b4f', 1, OL) + P('M6 32 A40 40 0 0 1 46 32', 'none', 'stroke="#fff" stroke-opacity=".25" stroke-dasharray="3 3"')],
};
for (const [id, [nom, fn]] of Object.entries(STRUCT)) { const b = fn(); symbols[id] = { w: 64, h: 64, body: b }; save(`tuiles/structure/${id}.svg`, 64, 64, b); manifest.tuiles[id] = { nom, fichier: `assets/tuiles/structure/${id}.svg`, note: 'Dessinée horizontale ; tourner de 90° pour un mur vertical.' }; }

// ---------- objets / décor ----------
const OBJ = {
  bureau: ['Bureau', 96, 56, () => R(0, 0, 96, 56, '#6e4a30', 4, OL) + R(3, 3, 90, 50, '#94673f', 3) + R(38, 6, 24, 5, '#1b1d21', 1, OL) + R(47, 11, 6, 4, '#343a40') + R(36, 22, 28, 8, '#d0d4d9', 1.5, OL) + G('rotate(-8 18 22)', R(10, 12, 16, 20, '#fff', 1, OL)) + C(80, 14, 3.6, '#e63946', OL) + R(70, 32, 12, 10, '#333', 2, OL) + C(70, 40, 3, '#adb5bd')],
  chaise: ['Chaise de bureau', 36, 36, () => R(12, 4, 12, 4, '#1d1e2c', 2) + R(12, 28, 12, 4, '#1d1e2c', 2) + C(18, 18, 11, '#2b2d42', OL) + R(4, 8, 7, 20, '#1d1e2c', 3, OL) + C(19, 18, 6, '#3a3d56')],
  plante: ['Plante', 48, 48, () => { let o = C(24, 24, 12, '#a0522d', OL) + C(24, 24, 9.5, '#5a3a22'); const cols = ['#2d6a4f', '#40916c', '#52b788']; for (let i = 0; i < 9; i++) { const a = i * 40; o += G(`rotate(${a} 24 24)`, E(24, 11, 4.6, 11, cols[i % 3], OL)); } return o + C(24, 24, 3, '#2d6a4f'); }],
  canape: ['Canapé', 112, 48, () => R(0, 0, 112, 48, '#56456a', 6, OL) + R(0, 0, 112, 13, '#6d597a', 5, OL) + R(0, 0, 14, 48, '#6d597a', 5, OL) + R(98, 0, 14, 48, '#6d597a', 5, OL) + R(15, 14, 41, 31, '#8a7090', 4, OL) + R(56, 14, 41, 31, '#8a7090', 4, OL)],
  banc: ["Banc d'attente", 128, 36, () => R(0, 0, 128, 36, '#343a40', 4, OL) + [0, 1, 2].map(i => R(4 + i * 41, 4, 38, 28, '#6c757d', 4, OL)).join('')],
  distributeur: ['Distributeur de billets', 48, 40, () => R(0, 6, 48, 34, '#adb5bd', 3, OL) + R(0, 0, 48, 10, '#2a9d8f', 2, OL) + R(10, 2, 28, 5, '#4cc9f0', 1) + R(6, 16, 36, 18, '#8d99ae', 2) + R(14, 20, 20, 3, '#212529')],
  pilier: ['Pilier', 48, 48, () => C(26, 26, 22, '#000', 'opacity=".2"') + C(24, 24, 22, '#d8d2c4', OL) + C(24, 24, 17, '#e9e4d8') + C(24, 24, 17, 'none', 'stroke="#cbc3b2" stroke-width="1.4"') + C(19, 19, 6, '#fff', 'opacity=".35"')],
  cordon: ["Cordon de file d'attente", 128, 20, () => P('M8 10 Q64 22 120 10', 'none', 'stroke="#9d0208" stroke-width="3.4"') + C(8, 10, 6, '#c9a227', OL) + C(120, 10, 6, '#c9a227', OL) + C(8, 10, 2, '#fff3b0') + C(120, 10, 2, '#fff3b0')],
  fontaine: ["Fontaine à eau", 32, 32, () => R(2, 2, 28, 28, '#e9ecef', 4, OL) + C(16, 16, 9, '#8ecae6', OL) + C(13, 13, 3, '#fff', 'opacity=".6"')],
  casiers_coffre: ['Coffres individuels', 64, 24, () => R(0, 0, 64, 24, '#8d939b', 1, OL) + Array.from({ length: 16 }, (_, i) => R(2 + (i % 8) * 7.6, 2 + (i >> 3) * 10.5, 6.8, 9.6, '#b0b6bf', 1) + C(5.4 + (i % 8) * 7.6, 7 + (i >> 3) * 10.5, .9, '#495057')).join('')],
  palette_billets: ['Palette de billets', 64, 64, () => { let o = R(0, 0, 64, 64, '#a0743f', 2, OL); for (let i = 1; i < 5; i++) o += LN(0, i * 12.8, 64, i * 12.8, '#7f5a2f', 1.2); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o += R(5 + c * 19, 5 + r * 19, 16, 16, '#4f772d', 1.5, OL) + R(5 + c * 19, 11.5 + r * 19, 16, 3, '#f1faee'); return o; }],
  lingots: ["Lingots d'or", 48, 32, () => { let o = ''; [[4, 4], [24, 4], [4, 18], [24, 18], [14, 11]].forEach(([x, y]) => { o += P(`M${x} ${y + 10} L${x + 3} ${y} L${x + 17} ${y} L${x + 20} ${y + 10} Z`, '#e9c46a', 'stroke="#9c6f00" stroke-width="1.2" stroke-linejoin="round"') + R(x + 5, y + 2, 10, 3, '#fff3b0', 1); }); return o; }],
  sac_argent: ["Sac d'argent", 28, 28, () => C(14, 16, 11.5, '#c2a878', OL) + C(14, 4.6, 3.6, '#8d7a56', OL) + TXT(14, 21, '$', 13, '#2d6a4f')],
  chariot: ['Chariot à billets', 48, 32, () => R(2, 2, 44, 28, '#6c757d', 3, OL) + R(5, 5, 38, 22, '#495057', 2) + R(8, 8, 12, 8, '#4f772d', 1, OL) + R(22, 8, 12, 8, '#4f772d', 1, OL) + R(14, 17, 12, 8, '#4f772d', 1, OL) + R(44, 6, 4, 20, '#343a40', 2)],
  etagere: ['Bibliothèque', 96, 28, () => { let o = R(0, 0, 96, 28, '#5c3d2e', 2, OL); const cols = ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#6d597a']; let x = 4; let i = 0; while (x < 90) { const w = 4 + (i * 7) % 5; o += R(x, 4, w, 20, cols[i % 6], .5); x += w + 1; i++; } return o; }],
  armoire_classeur: ['Armoire à dossiers', 40, 28, () => R(0, 0, 40, 28, '#8d99ae', 2, OL) + LN(0, 9.3, 40, 9.3, '#6c7a8f', 1) + LN(0, 18.6, 40, 18.6, '#6c7a8f', 1) + R(16, 3.5, 8, 2, '#495057') + R(16, 13, 8, 2, '#495057') + R(16, 22, 8, 2, '#495057')],
  ecrans_securite: ['Poste de vidéosurveillance', 128, 48, () => R(0, 0, 128, 48, '#495057', 3, OL) + [0, 1, 2, 3].map(i => R(6 + i * 30, 4, 26, 8, '#111', 1, OL) + R(8 + i * 30, 10, 22, 2, '#4cc9f0')).join('') + R(46, 26, 36, 9, '#ced4da', 1.5, OL) + C(96, 32, 4, '#212529')],
  serveur: ['Baie serveur', 40, 56, () => R(0, 0, 40, 56, '#212529', 3, OL) + Array.from({ length: 6 }, (_, i) => R(4, 4 + i * 8.4, 32, 6.4, '#343a40', 1) + C(9, 7.2 + i * 8.4, 1.3, i % 3 ? '#52b788' : '#e63946') + C(14, 7.2 + i * 8.4, 1.3, '#52b788')).join('')],
  vestiaires: ['Casiers vestiaires', 96, 28, () => R(0, 0, 96, 28, '#5c677d', 2, OL) + [1, 2, 3, 4, 5].map(i => LN(i * 16, 0, i * 16, 28, '#46506a', 1.2)).join('') + [0, 1, 2, 3, 4, 5].map(i => R(4 + i * 16, 22, 8, 2, '#8d99ae')).join('')],
  camera: ['Caméra de surveillance', 24, 24, () => C(12, 12, 8.5, '#e9ecef', OL) + C(12, 12, 4.6, '#212529') + C(13.6, 10.4, 1.4, '#e63946')],
  extincteur: ['Extincteur', 16, 16, () => C(8, 8, 6, '#d62828', OL) + C(8, 8, 2, '#222')],
  poubelle: ['Poubelle', 28, 28, () => C(14, 14, 12, '#495057', OL) + C(14, 14, 9, '#343a40') + R(9, 12, 10, 4, '#6c757d', 1)],
  tapis: ["Tapis d'entrée", 120, 60, () => R(0, 0, 120, 60, '#7b2d26', 4, OL) + R(6, 6, 108, 48, 'none', 2, 'stroke="#c9a227" stroke-width="2"') + TXT(60, 36, 'BANQUE', 13, '#c9a227', 'opacity=".8"')],
  table_basse: ['Table basse', 64, 40, () => R(0, 0, 64, 40, '#9c7b5b', 4, OL) + R(3, 3, 58, 34, '#b08d6a', 3) + G('rotate(10 22 20)', R(12, 12, 16, 12, '#457b9d', 1)) + G('rotate(-6 42 20)', R(34, 14, 14, 10, '#e9c46a', 1))],
  poste_guichet: ['Poste de guichetier', 40, 24, () => R(10, 1, 20, 5, '#1b1d21', 1, OL) + R(17, 6, 6, 3, '#343a40') + R(8, 11, 24, 7, '#ced4da', 1.5, OL) + R(33, 12, 6, 8, '#adb5bd', 1, OL)],
  barriere: ['Barrière de police', 128, 24, () => R(4, 0, 6, 24, '#6c757d', 1, OL) + R(118, 0, 6, 24, '#6c757d', 1, OL) + R(0, 8, 128, 8, '#f1f3f5', 2, OL) + Array.from({ length: 8 }, (_, i) => P(`M${6 + i * 16} 16 L${14 + i * 16} 8 L${20 + i * 16} 8 L${12 + i * 16} 16 Z`, '#d62828')).join('')],
  lampadaire: ['Lampadaire', 40, 40, () => C(20, 20, 19, '#ffe8a3', 'opacity=".22"') + C(20, 20, 7, '#495057', OL) + C(20, 20, 4, '#fff3b0')],
  cone: ['Cône de signalisation', 20, 20, () => R(1, 1, 18, 18, '#f77f00', 2, OL) + C(10, 10, 6.4, '#fff') + C(10, 10, 4, '#f77f00') + C(10, 10, 1.5, '#ffb703')],
  voiture_police: ['Voiture de police', 220, 100, () =>
    R(8, 10, 212, 90, '#000', 22, 'opacity=".25"') + R(4, 4, 212, 92, '#f1f3f5', 22, OL) + R(4, 40, 212, 20, '#1d3557') +
    P('M128 14 L150 10 L150 90 L128 86 Z', '#2b3a4a', OL) + R(78, 12, 50, 76, '#e9ecef', 4, OL) + R(98, 20, 10, 30, '#e63946', 2, OL) + R(98, 50, 10, 30, '#3a86ff', 2, OL) +
    P('M58 16 L78 14 L78 86 L58 84 Z', '#2b3a4a', OL) + R(140, 0, 8, 6, '#adb5bd', 1, OL) + R(140, 94, 8, 6, '#adb5bd', 1, OL) + R(208, 14, 6, 14, '#fff3b0', 2) + R(208, 72, 6, 14, '#fff3b0', 2) + R(6, 14, 4, 12, '#e63946', 1) + R(6, 74, 4, 12, '#e63946', 1) +
    TXT(186, 55, 'POLICE', 13, '#fff', 'transform="rotate(90 186 50)"')],
  fourgon_swat: ['Fourgon d\'intervention', 300, 120, () =>
    R(8, 10, 292, 110, '#000', 14, 'opacity=".25"') + R(4, 4, 292, 112, '#22262e', 14, OL) + P('M240 10 L262 8 L262 112 L240 110 Z', '#3b4a5c', OL) + R(262, 8, 30, 104, '#2c313b', 10, OL) +
    R(20, 16, 210, 88, '#2c313b', 6, OL) + R(40, 30, 40, 26, '#22262e', 3, OL) + R(110, 30, 40, 26, '#22262e', 3, OL) + R(222, 30, 10, 28, '#e63946', 2) + R(222, 62, 10, 28, '#3a86ff', 2) +
    TXT(130, 90, 'POLICE', 18, '#f1f3f5') + R(20, 60, 210, 4, '#4ea8de') + R(4, 10, 6, 100, '#495057', 2)],
  fourgon_braqueurs: ['Fourgon des braqueurs', 280, 116, () =>
    R(8, 10, 272, 106, '#000', 14, 'opacity=".25"') + R(4, 4, 272, 108, '#dee2e6', 14, OL) + P('M216 10 L240 8 L240 108 L216 106 Z', '#2b3a4a', OL) + R(240, 8, 32, 100, '#e9ecef', 10, OL) +
    R(16, 14, 196, 88, '#ced4da', 6, OL) + C(70, 40, 10, '#b5bcc4', 'opacity=".7"') + C(150, 76, 14, '#b5bcc4', 'opacity=".6"') + R(4, 20, 6, 30, '#6c757d', 1) + R(4, 66, 6, 30, '#6c757d', 1)],
};
for (const [id, [nom, w, h, fn]] of Object.entries(OBJ)) { const b = fn(); symbols[id] = { w, h, body: b }; save(`objets/${id}.svg`, w, h, b); manifest.objets[id] = { nom, fichier: `assets/objets/${id}.svg`, w, h }; }

// ---------- effets ----------
function eff(id, nom, w, h, frames) {
  frames.forEach((b, i) => save(`effets/${id}${frames.length > 1 ? '_' + (i + 1) : ''}.svg`, w, h, b));
  manifest.effets[id] = { nom, w, h, images: frames.map((_, i) => `assets/effets/${id}${frames.length > 1 ? '_' + (i + 1) : ''}.svg`) };
}
eff('flash_tir', 'Flash de tir', 32, 32, [0, 1, 2].map(i => `<polygon points="${star(14, 16, 6 + i, 14 - i * 2, 4, i * .3)}" fill="#ffb703"/><polygon points="${star(13, 16, 5, 8 - i, 3)}" fill="#ffe066"/>` + C(11, 16, 3.5, '#fff8dc')));
eff('traceur', 'Traceur de balle', 64, 6, [R(0, 2, 64, 2, '#ffd166', 1, 'opacity=".7"') + R(40, 1.5, 24, 3, '#fff8dc', 1.5)]);
eff('impact_balle', 'Impact de balle', 16, 16, [C(8, 8, 2.6, '#111') + LN(8, 8, 2, 4, '#333', .8) + LN(8, 8, 14, 5, '#333', .8) + LN(8, 8, 9, 15, '#333', .8)]);
eff('douille', 'Douille', 10, 4, [R(0, 0, 10, 4, '#d4a017', 1.5, OL) + R(0, 0, 2.5, 4, '#b8860b')]);
eff('sang_eclabousse', 'Éclaboussure de sang', 48, 48, [(() => { const rr = rng(77); let o = C(24, 24, 9, '#8b0000', 'opacity=".85"'); for (let i = 0; i < 14; i++) { const a = rr() * 6.28, d = 8 + rr() * 14; o += C(24 + Math.cos(a) * d, 24 + Math.sin(a) * d, 1 + rr() * 3, '#8b0000', 'opacity=".85"'); } return o; })()]);
eff('flaque_sang', 'Flaque de sang', 64, 64, [P('M32 10 Q46 8 50 20 Q60 28 52 40 Q50 54 36 54 Q22 58 16 46 Q6 36 14 24 Q18 12 32 10 Z', '#7a0000', 'opacity=".85"') + E(28, 26, 8, 5, '#a4161a', 'opacity=".5"')]);
eff('fumee', 'Nuage de fumée (grenade)', 128, 128, [1, 2, 3].map(k => { const rr = rng(40 + k); let o = ''; for (let i = 0; i < 6 + k * 4; i++) { const a = rr() * 6.28, d = rr() * 16 * k; o += C(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 10 + k * 6 + rr() * 8, i % 2 ? '#ced4da' : '#adb5bd', `opacity="${.55 - k * .05}"`); } return o; }));
eff('flashbang', 'Explosion de grenade flash', 128, 128, [
  C(64, 64, 18, '#fff') + `<polygon points="${star(64, 64, 10, 40, 14)}" fill="#fff8dc" opacity=".9"/>`,
  C(64, 64, 44, '#fff', 'opacity=".85"') + `<polygon points="${star(64, 64, 12, 62, 30, .2)}" fill="#fffbe6" opacity=".8"/>`,
  C(64, 64, 58, '#fff', 'opacity=".35"') + C(64, 64, 58, 'none', 'stroke="#fff" stroke-width="4" opacity=".6"')]);
eff('explosion', 'Explosion (charge)', 128, 128, [
  C(64, 64, 16, '#fff3b0') + `<polygon points="${star(64, 64, 9, 32, 14)}" fill="#ffb703"/>`,
  `<polygon points="${star(64, 64, 11, 54, 30, .3)}" fill="#fb8500"/>` + C(64, 64, 28, '#ffb703') + C(64, 64, 14, '#fff3b0'),
  `<polygon points="${star(64, 64, 11, 60, 40, .1)}" fill="#d00000" opacity=".9"/>` + C(64, 64, 38, '#fb8500') + C(64, 64, 20, '#ffb703'),
  (() => { const rr = rng(9); let o = ''; for (let i = 0; i < 12; i++) { const a = rr() * 6.28, d = rr() * 34; o += C(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 12 + rr() * 12, i % 2 ? '#495057' : '#6c757d', 'opacity=".7"'); } return o + C(64, 64, 12, '#fb8500', 'opacity=".6"'); })()]);
eff('grenade_au_sol', 'Grenade lancée (au sol)', 16, 16, [C(8, 8, 5, '#9aa1aa', OL) + R(6.5, 1.5, 3, 3, '#495057')]);
eff('trace_explosion', 'Trace noire au sol', 96, 96, [(() => { const rr = rng(5); let o = C(48, 48, 30, '#111', 'opacity=".45"'); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; o += LN(48, 48, 48 + Math.cos(a) * (36 + rr() * 10), 48 + Math.sin(a) * (36 + rr() * 10), '#111', 3, 'opacity=".35"'); } return o; })()]);

// ---------- interface ----------
const UI_BG = (inner, col = '#1b263b', border = '#415a77') => R(2, 2, 60, 60, col, 12, `stroke="${border}" stroke-width="3"`) + inner;
const GLYPH = {
  etoile: `<polygon points="${star(32, 33, 5, 20, 8.5, -Math.PI / 2)}" fill="#fff"/>`,
  eclair: P('M36 8 L18 36 L30 36 L26 56 L46 26 L34 26 Z', '#fff'),
  viseur: C(32, 32, 16, 'none', 'stroke="#fff" stroke-width="4"') + LN(32, 8, 32, 22, '#fff', 4) + LN(32, 42, 32, 56, '#fff', 4) + LN(8, 32, 22, 32, '#fff', 4) + LN(42, 32, 56, 32, '#fff', 4) + C(32, 32, 3, '#fff'),
  bouclier: P('M32 8 L52 16 Q52 42 32 56 Q12 42 12 16 Z', '#fff'),
  croix: R(26, 12, 12, 40, '#fff', 2) + R(12, 26, 40, 12, '#fff', 2),
  cle: G('rotate(45 32 32)', R(28, 20, 8, 34, '#fff', 3) + C(32, 16, 11, '#fff')) + G('rotate(45 32 32)', R(28.5, 4, 7, 12, '#1b263b')),
  bulle: R(10, 12, 44, 30, '#fff', 10) + P('M20 40 L16 54 L32 42 Z', '#fff') + C(22, 27, 3, '#1b263b') + C(32, 27, 3, '#1b263b') + C(42, 27, 3, '#1b263b'),
  patte: E(32, 40, 11, 9, '#fff') + E(18, 28, 4.5, 6, '#fff') + E(27, 19, 4.5, 6, '#fff') + E(37, 19, 4.5, 6, '#fff') + E(46, 28, 4.5, 6, '#fff'),
};
const SPEC = { chef: 'etoile', assaut: 'eclair', tireur_elite: 'viseur', bouclier: 'bouclier', medecin: 'croix', technicien: 'cle', negociateur: 'bulle', maitre_chien: 'patte' };
for (const s of POLICE) {
  const inner = GLYPH[SPEC[s.id]].replace(/#1b263b/g, s.accent === '#ffffff' ? '#e63946' : shade(s.accent, -55));
  const glyph = s.accent === '#ffffff' ? inner.replace(/fill="#fff"/g, 'fill="#e63946"') : inner;
  const b = C(32, 32, 29, s.accent === '#ffffff' ? '#f1f3f5' : s.accent, `stroke="${shade(s.accent === '#ffffff' ? '#adb5bd' : s.accent, -40)}" stroke-width="3"`) + G('translate(32 32) scale(.72) translate(-32 -32)', glyph);
  save(`ui/specialites/${s.id}.svg`, 64, 64, b); manifest.ui['specialite_' + s.id] = { nom: s.nom, fichier: `assets/ui/specialites/${s.id}.svg` };
}
const W = '#fff';
const ORDERS = {
  deplacer: ['Se déplacer', P('M10 28 L36 28 L36 18 L54 32 L36 46 L36 36 L10 36 Z', W)],
  sprint: ['Courir', P('M12 16 L28 32 L12 48 L12 40 L20 32 L12 24 Z', W) + P('M30 16 L46 32 L30 48 L30 40 L38 32 L30 24 Z', W) + R(48, 16, 5, 32, W, 1)],
  tenir_position: ['Tenir la position', `<polygon points="${star(32, 32, 8, 23, 23, Math.PI / 8)}" fill="#e63946"/>` + R(18, 28, 28, 8, W, 2)],
  couvrir: ['Couvrir une zone', P('M6 32 Q32 8 58 32 Q32 56 6 32 Z', W) + C(32, 32, 9, '#1b263b') + C(32, 32, 4, W)],
  regrouper: ['Regrouper', [0, 90, 180, 270].map(a => G(`rotate(${a} 32 32)`, P('M32 26 L40 16 L35 16 L35 7 L29 7 L29 16 L24 16 Z', W))).join('') + C(32, 32, 4, W)],
  enfoncer_porte: ['Enfoncer la porte', R(20, 10, 22, 44, W, 2) + C(36, 33, 2, '#1b263b') + `<polygon points="${star(46, 20, 7, 12, 5)}" fill="#ffb703"/>`],
  charge_explosive: ['Poser une charge', R(12, 24, 40, 18, W, 3) + R(22, 16, 20, 10, '#e63946', 2) + P('M44 20 Q54 10 58 18', 'none', 'stroke="#fff" stroke-width="2.4"')],
  lancer_flash: ['Lancer une grenade flash', R(22, 22, 14, 26, W, 3) + R(24, 16, 10, 6, '#adb5bd') + `<polygon points="${star(46, 18, 8, 12, 4)}" fill="#ffe066"/>`],
  lancer_fumee: ['Lancer un fumigène', R(16, 26, 14, 24, '#95d5b2', 3) + R(18, 20, 10, 6, '#adb5bd') + C(40, 22, 8, '#ced4da') + C(48, 16, 6, '#ced4da') + C(50, 28, 7, '#ced4da')],
  arreter: ['Arrêter / menotter', C(22, 34, 10, 'none', 'stroke="#fff" stroke-width="5"') + C(42, 34, 10, 'none', 'stroke="#fff" stroke-width="5"') + R(28, 18, 8, 6, W, 2)],
  soigner: ['Soigner', R(27, 12, 10, 40, '#e63946', 2) + R(12, 27, 40, 10, '#e63946', 2)],
  negocier: ['Négocier / sommer de se rendre', P('M10 26 L28 18 L28 46 L10 38 Z', W) + R(28, 14, 6, 36, W, 2) + P('M40 22 Q48 32 40 42', 'none', 'stroke="#fff" stroke-width="3"') + P('M46 16 Q58 32 46 48', 'none', 'stroke="#fff" stroke-width="3"')],
  envoyer_chien: ['Envoyer le chien', G('translate(-8 0) scale(.8) translate(8 8)', GLYPH.patte) + P('M42 26 L56 32 L42 38 Z', W)],
  suivre: ["Suivre l'unité", E(22, 40, 6, 9, W) + E(40, 26, 6, 9, W) + C(22, 28, 3, W) + C(40, 14, 3, W)],
  fouiller: ['Fouiller / sécuriser la pièce', C(28, 28, 13, 'none', 'stroke="#fff" stroke-width="5"') + LN(38, 38, 52, 52, W, 7)],
  go: ['GO ! (exécuter le plan)', P('M20 12 L52 32 L20 52 Z', '#52b788'), '#14281d', '#2d6a4f'],
  annuler: ["Annuler l'ordre", LN(16, 16, 48, 48, '#e63946', 7) + LN(48, 16, 16, 48, '#e63946', 7)],
};
for (const [id, [nom, g, bg, bd]] of Object.entries(ORDERS)) { save(`ui/ordres/${id}.svg`, 64, 64, UI_BG(g, bg, bd)); manifest.ui['ordre_' + id] = { nom, fichier: `assets/ui/ordres/${id}.svg` }; }
const MARK = {
  selection: ['Cercle de sélection', 64, 64, C(32, 32, 27, 'none', 'stroke="#52b788" stroke-width="3" stroke-dasharray="10 5"') + C(32, 32, 30, 'none', 'stroke="#52b788" stroke-width="1" opacity=".5"')],
  point_passage: ['Point de passage', 32, 32, C(16, 16, 11, '#4ea8de', 'opacity=".25"') + `<polygon points="16,6 26,16 16,26 6,16" fill="#4ea8de" stroke="#fff" stroke-width="2"/>`],
  cible: ['Cible', 48, 48, C(24, 24, 18, 'none', 'stroke="#e63946" stroke-width="3"') + LN(24, 2, 24, 14, '#e63946', 3) + LN(24, 34, 24, 46, '#e63946', 3) + LN(2, 24, 14, 24, '#e63946', 3) + LN(34, 24, 46, 24, '#e63946', 3)],
  objectif: ['Objectif', 64, 64, C(32, 32, 28, '#f2c14e', 'opacity=".18"') + C(32, 32, 28, 'none', 'stroke="#f2c14e" stroke-width="2.5" stroke-dasharray="6 4"') + `<polygon points="${star(32, 32, 5, 14, 6, -Math.PI / 2)}" fill="#f2c14e"/>`],
  alerte: ['Alerte (ennemi repéré)', 32, 32, `<polygon points="16,3 30,28 2,28" fill="#ffb703" stroke="#0b0e14" stroke-width="1.5" stroke-linejoin="round"/>` + R(14.5, 11, 3, 9, '#111', 1) + C(16, 24, 1.8, '#111')],
};
for (const [id, [nom, w, h, b]] of Object.entries(MARK)) { save(`ui/marqueurs/${id}.svg`, w, h, b); manifest.ui['marqueur_' + id] = { nom, fichier: `assets/ui/marqueurs/${id}.svg`, w, h }; }

// ---------- carte : la banque ----------
const GRID = [
  '................................',
  '.WWWWWWWWWWWWWWWWWWWWWBWWWWWWWW.',
  '.WCCCCCCCCCCCCCCCCCCWSSWVVVVVVW.',
  '.WCCCCCCCCCCCCCCCCCCWSSWVVVVVVW.',
  '.WCCCCCCCCCCCCCCCCCCDSSXVVVVVVW.',
  '.WCCCCCCCCCCCCCCCCCCWSSWVVVVVVW.',
  '.WCCCCCCCCCCCCCCCCCCWSSWVVVVVVW.',
  '.WKKKKKKKKKKKKKKKKgKWSSWWWWWWWW.',
  '.WMMMMMMMMMMMMMMMMMMWSSWOOOOOOW.',
  '.WMMMMMMMMMMMMMMMMMMWSSDOOOOOOW.',
  '.GMMMMMMMMMMMMMMMMMMWSSWOOOOOOW.',
  '.GMMMMMMMMMMMMMMMMMMWSSWWWWWWWW.',
  '.GMMMMMMMMMMMMMMMMMMDSSWTTTTTTW.',
  '.WMMMMMMMMMMMMMMMMMMWSSDTTTTTTW.',
  '.WMMMMMMMMMMMMMMMMMMWSSWTTTTTTW.',
  '.WGGGGWWWEEWWGGGGGWWWWWWWWWWWWW.',
  '................................',
  '................................',
  '================================',
  '================================',
  '--------------------------------',
  '================================',
];
const TS = 64, MW = GRID[0].length, MH = GRID.length;
GRID.forEach((r, i) => { if (r.length !== MW) throw new Error('ligne ' + i + ' longueur ' + r.length); });
const FLOOR_OF = { '.': 'trottoir', '=': 'asphalte', '-': 'asphalte_ligne', M: 'marbre', C: 'moquette', O: 'bois', T: 'carrelage', S: 'beton', V: 'coffre' };
const STRUCT_OF = { D: 'porte_fermee', E: 'entree_vitree', G: 'fenetre', X: 'porte_coffre', B: 'porte_service', K: 'guichet', g: 'portillon' };
const WALLISH = new Set(['W', 'G', 'D', 'E', 'X', 'B']);
const WALL_CONNECT = new Set(['W', 'G', 'D', 'E', 'X', 'B', 'K', 'g']);
const at = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? '#' : GRID[y][x];
const OBJETS = [
  // zone des guichets
  ...[4.5, 8.5, 12.5, 16.5].flatMap(x => [{ type: 'chaise', x, y: 6.4, rot: 90 }, { type: 'poste_guichet', x, y: 7.45, rot: 0 }]),
  { type: 'armoire_classeur', x: 3.1, y: 2.25 }, { type: 'armoire_classeur', x: 3.8, y: 2.25 }, { type: 'armoire_classeur', x: 4.5, y: 2.25 },
  { type: 'chariot', x: 10, y: 3.6 }, { type: 'sac_argent', x: 10.9, y: 3.1 }, { type: 'sac_argent', x: 11.2, y: 3.8 },
  { type: 'bureau', x: 15, y: 3.4 }, { type: 'chaise', x: 15, y: 4.25, rot: -90 }, { type: 'plante', x: 19.4, y: 2.6 },
  // hall
  { type: 'plante', x: 2.6, y: 8.7 }, { type: 'plante', x: 19.4, y: 8.7 }, { type: 'plante', x: 2.6, y: 14.4 }, { type: 'plante', x: 19.4, y: 14.4 },
  { type: 'pilier', x: 6.5, y: 11.5 }, { type: 'pilier', x: 14.5, y: 11.5 },
  { type: 'banc', x: 2.55, y: 11.5, rot: 90 },
  { type: 'cordon', x: 8.5, y: 9.1 }, { type: 'cordon', x: 11.5, y: 9.1 },
  { type: 'distributeur', x: 4.6, y: 14.6 }, { type: 'distributeur', x: 5.5, y: 14.6 },
  { type: 'tapis', x: 10, y: 14.3 },
  { type: 'canape', x: 17, y: 14.5, rot: 180 }, { type: 'table_basse', x: 17, y: 13.4 },
  { type: 'fontaine', x: 19.55, y: 11.2 },
  // couloir
  { type: 'extincteur', x: 21.25, y: 7.5 }, { type: 'poubelle', x: 22.6, y: 14.6 },
  // salle forte
  ...[24.5, 25.5, 26.5, 27.5, 28.5, 29.5].map(x => ({ type: 'casiers_coffre', x, y: 2.2 })),
  ...[3.5, 4.5, 5.5].map(y => ({ type: 'casiers_coffre', x: 29.8, y, rot: 90 })),
  { type: 'palette_billets', x: 26, y: 4.3 }, { type: 'palette_billets', x: 27.4, y: 5.3 }, { type: 'lingots', x: 25, y: 5.5 },
  { type: 'sac_argent', x: 28.3, y: 3.8 }, { type: 'sac_argent', x: 28.7, y: 4.4 }, { type: 'chariot', x: 25, y: 3.4, rot: 90 },
  // bureau du directeur
  { type: 'bureau', x: 27, y: 9.0 }, { type: 'chaise', x: 27, y: 9.85, rot: -90 }, { type: 'etagere', x: 29.75, y: 9.2, rot: 90 }, { type: 'plante', x: 24.5, y: 8.5 }, { type: 'armoire_classeur', x: 24.4, y: 10.6 },
  // salle de sécurité
  { type: 'ecrans_securite', x: 27, y: 12.4 }, { type: 'chaise', x: 27, y: 13.2, rot: -90 }, { type: 'serveur', x: 29.6, y: 13.7 }, { type: 'vestiaires', x: 25.3, y: 14.75 },
  // caméras
  { type: 'camera', x: 2.35, y: 2.35 }, { type: 'camera', x: 19.65, y: 8.35 }, { type: 'camera', x: 21.35, y: 2.35 }, { type: 'camera', x: 24.35, y: 2.65 }, { type: 'camera', x: 2.35, y: 14.0 },
  // extérieur
  { type: 'voiture_police', x: 5, y: 19.0 }, { type: 'voiture_police', x: 13, y: 19.1, rot: 8 }, { type: 'fourgon_swat', x: 23.5, y: 19.0 }, { type: 'fourgon_braqueurs', x: 29.2, y: 21.0, rot: 180 },
  { type: 'barriere', x: 7.5, y: 16.75 }, { type: 'barriere', x: 12.5, y: 16.75 }, { type: 'cone', x: 16.6, y: 17.6 }, { type: 'cone', x: 17.4, y: 17.6 },
  { type: 'lampadaire', x: 1.5, y: 17.5 }, { type: 'lampadaire', x: 15.5, y: 17.5 }, { type: 'lampadaire', x: 29.5, y: 17.5 },
  { type: 'poubelle', x: 5.5, y: .5 }, { type: 'poubelle', x: 6.1, y: .5 },
];
const SPAWNS = {
  police: [[8, 17.5], [9, 17.5], [10, 17.5], [11, 17.5], [8.5, 18.3], [9.5, 18.3], [10.5, 18.3], [11.5, 18.3]].map(([x, y], i) => ({ id: POLICE[i].id, x, y, rot: -90 })),
  ennemis: [
    { id: 'braqueur_pistolet', x: 10, y: 11, rot: 90 }, { id: 'braqueur_pompe', x: 6, y: 4.6, rot: 90 }, { id: 'braqueur_fusil', x: 21.5, y: 9.5, rot: 90 },
    { id: 'mitrailleur', x: 26.5, y: 3.4, rot: 180 }, { id: 'tireur_ennemi', x: 26, y: 13.4, rot: 180 }, { id: 'chef_gang', x: 27, y: 9.85, rot: 180 },
  ],
  civils: [{ id: 'otage', x: 4, y: 9.5, rot: 0 }, { id: 'otage', x: 16, y: 10, rot: 180 }, { id: 'employe', x: 8.5, y: 4.5, rot: 90 }, { id: 'directeur', x: 25.2, y: 9.2, rot: 0 }, { id: 'vigile', x: 12, y: 12.8, rot: -90 }],
};

function quadFloor(x, y, q) { // q: 0 haut-gauche,1 haut-droite,2 bas-gauche,3 bas-droite
  const dy = q < 2 ? -1 : 1, dx = q % 2 ? 1 : -1;
  for (const [ax, ay] of [[0, dy], [dx, 0], [dx, dy]]) { const c = at(x + ax, y + ay); if (FLOOR_OF[c]) return FLOOR_OF[c]; }
  return 'beton';
}
function buildMap(withObjects, withDoors = true) {
  const DOORS = new Set(['D', 'E', 'X', 'B', 'g']);
  const used = new Set(); let o = '';
  const use = (id, x, y, w, h, t = '') => { used.add(id); return `<use href="#${id}" x="${r2(x)}" y="${r2(y)}" width="${w}" height="${h}" ${t}/>`; };
  // sols
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const c = at(x, y);
    if (FLOOR_OF[c]) o += use('sol_' + FLOOR_OF[c], x * TS, y * TS, TS, TS);
    else for (let q = 0; q < 4; q++) { const f = quadFloor(x, y, q); used.add('sol_' + f); o += `<svg x="${x * TS + (q % 2) * 32}" y="${y * TS + (q >> 1) * 32}" width="32" height="32" viewBox="${(q % 2) * 32} ${(q >> 1) * 32} 32 32"><use href="#sol_${f}" width="64" height="64"/></svg>`; }
  }
  // murs et structures
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const c = at(x, y);
    if (c === 'W') { const m = (WALL_CONNECT.has(at(x, y - 1)) ? 1 : 0) | (WALL_CONNECT.has(at(x + 1, y)) ? 2 : 0) | (WALL_CONNECT.has(at(x, y + 1)) ? 4 : 0) | (WALL_CONNECT.has(at(x - 1, y)) ? 8 : 0); o += use('mur_' + m, x * TS, y * TS, TS, TS); }
    else if (STRUCT_OF[c] && (withDoors || !DOORS.has(c))) {
      const set = (c === 'K' || c === 'g') ? WALL_CONNECT : WALLISH;
      const horiz = set.has(at(x - 1, y)) || set.has(at(x + 1, y));
      o += use(STRUCT_OF[c], x * TS, y * TS, TS, TS, horiz ? '' : `transform="rotate(90 ${x * TS + 32} ${y * TS + 32})"`);
    }
  }
  if (withObjects) for (const ob of OBJETS) {
    const s = symbols[ob.type]; const cx = ob.x * TS, cy = ob.y * TS;
    o += `<g transform="translate(${r2(cx)} ${r2(cy)}) rotate(${ob.rot || 0}) translate(${-s.w / 2} ${-s.h / 2})">${use(ob.type, 0, 0, s.w, s.h)}</g>`;
  }
  const defs = [...used].map(id => `<symbol id="${id}" viewBox="0 0 ${symbols[id].w} ${symbols[id].h}">${symbols[id].body}</symbol>`).join('');
  return `<defs>${defs}</defs>` + o;
}
save('cartes/banque/banque_complete.svg', MW * TS, MH * TS, buildMap(true));
save('cartes/banque/banque_base.svg', MW * TS, MH * TS, buildMap(false));
save('cartes/banque/banque_sans_portes.svg', MW * TS, MH * TS, buildMap(true, false));
const LEGENDE = {
  '.': { tuile: 'sol_trottoir', solide: false }, '=': { tuile: 'sol_asphalte', solide: false }, '-': { tuile: 'sol_asphalte_ligne', solide: false },
  M: { tuile: 'sol_marbre', solide: false, zone: 'Hall' }, C: { tuile: 'sol_moquette', solide: false, zone: 'Guichets' }, O: { tuile: 'sol_bois', solide: false, zone: 'Bureau du directeur' },
  T: { tuile: 'sol_carrelage', solide: false, zone: 'Salle de sécurité' }, S: { tuile: 'sol_beton', solide: false, zone: 'Couloir de service' }, V: { tuile: 'sol_coffre', solide: false, zone: 'Salle forte' },
  W: { tuile: 'mur_*', solide: true, bloqueVue: true }, G: { tuile: 'fenetre', solide: true, bloqueVue: false, cassable: true },
  D: { tuile: 'porte_fermee', porte: true }, E: { tuile: 'entree_vitree', porte: true, bloqueVue: false }, X: { tuile: 'porte_coffre', porte: true, verrouillee: true },
  B: { tuile: 'porte_service', porte: true, verrouillee: true }, K: { tuile: 'guichet', solide: true, bloqueVue: false, couverture: 'haute' }, g: { tuile: 'portillon', porte: true, bloqueVue: false },
};
const COUVERTURE = { bureau: 'basse', canape: 'basse', banc: 'basse', pilier: 'haute', distributeur: 'haute', palette_billets: 'basse', ecrans_securite: 'basse', serveur: 'haute', etagere: 'haute', vestiaires: 'haute', voiture_police: 'haute', fourgon_swat: 'haute', fourgon_braqueurs: 'haute', armoire_classeur: 'basse', chariot: 'basse', table_basse: 'basse' };
const carte = {
  nom: 'Braquage à la Banque Centrale', tailleTuile: TS, largeur: MW, hauteur: MH,
  note: 'Coordonnées des objets et apparitions en tuiles (centre). rot en degrés (0 = vers la droite).',
  grille: GRID, legende: LEGENDE,
  objets: OBJETS.map(o => Object.assign({ rot: 0 }, o, COUVERTURE[o.type] ? { couverture: COUVERTURE[o.type] } : {})),
  apparitions: SPAWNS,
  objectifs: [
    { type: 'sauver_otages', texte: 'Libérer tous les otages' },
    { type: 'arreter', cible: 'chef_gang', texte: 'Arrêter le chef du gang (vivant de préférence)' },
    { type: 'securiser', zone: 'Salle forte', x: 27, y: 4, texte: "Sécuriser la salle forte" },
  ],
};
files['cartes/banque/banque.json'] = JSON.stringify(carte, null, 2);
manifest.cartes = { banque: { nom: carte.nom, complete: 'assets/cartes/banque/banque_complete.svg', base: 'assets/cartes/banque/banque_base.svg', donnees: 'assets/cartes/banque/banque.json', largeurPx: MW * TS, hauteurPx: MH * TS } };

// ---------- écriture ----------
fs.rmSync(OUT, { recursive: true, force: true });
for (const [rel, content] of Object.entries(files)) { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, content); }
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
// données pour le jeu (chargeables même en file://)
fs.writeFileSync(path.join(OUT, 'donnees.js'), '// Généré par tools/generate_assets.js\nwindow.DONNEES = ' + JSON.stringify({ carte, manifest }) + ';\n');

// ---------- page d'aperçu autonome ----------
const svgOnly = Object.fromEntries(Object.entries(files).filter(([k]) => k.endsWith('.svg') && !k.endsWith('planche.svg') && !k.includes('sans_portes')));
const tpl = fs.readFileSync(path.join(__dirname, 'apercu_template.html'), 'utf8');
const data = { files: svgOnly, manifest, spawns: SPAWNS, police: POLICE.map(s => s.id), ennemis: ENNEMIS.map(s => s.id), civils: CIVILS.map(s => s.id) };
fs.writeFileSync(path.join(ROOT, 'apercu.html'), tpl.replace('/*__DATA__*/null', JSON.stringify(data).replace(/</g, '\\u003c')));
console.log(`${Object.keys(files).length} fichiers générés dans assets/ + apercu.html`);
