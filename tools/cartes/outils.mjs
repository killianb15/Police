// Outils communs aux générateurs de cartes (grille de caractères, objets, apparitions, écriture du .json).
import fs from 'fs';
import path from 'path';

export function grille(L, H, fond = '.') {
  const g = Array.from({ length: H }, () => Array(L).fill(fond));
  return {
    g, L, H,
    rect: (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = c; },
    pt: (x, y, c) => { g[y][x] = c; },
    pts: (liste, c) => liste.forEach(([x, y]) => { g[y][x] = c; }),
  };
}
// légende commune : sols extérieurs, murs, ouvertures. Les sols intérieurs (avec leur zone) sont ajoutés par chaque carte.
export const LEGENDE_BASE = {
  '.': { tuile: 'sol_trottoir', solide: false }, '=': { tuile: 'sol_asphalte', solide: false }, '-': { tuile: 'sol_asphalte_ligne', solide: false },
  J: { tuile: 'sol_herbe', solide: false }, Y: { tuile: 'sol_gravier', solide: false }, U: { tuile: 'piscine', solide: true, bloqueVue: false },
  W: { tuile: 'mur_*', solide: true, bloqueVue: true }, G: { tuile: 'fenetre', solide: true, bloqueVue: false, cassable: true },
  D: { tuile: 'porte_fermee', porte: true }, E: { tuile: 'entree_vitree', porte: true, bloqueVue: false },
  X: { tuile: 'porte_blindee', porte: true, verrouillee: true }, B: { tuile: 'porte_service', porte: true, verrouillee: true },
  K: { tuile: 'comptoir', solide: true, bloqueVue: false, couverture: 'haute' },
};
export const o = (type, x, y, rot = 0, couverture) => ({ type, x, y, rot, ...(couverture ? { couverture } : {}) });
export const s = (id, x, y, rot, extra = {}) => ({ id, x, y, rot, ...extra });
export const SPECIALITES = ['chef', 'assaut', 'tireur_elite', 'bouclier', 'medecin', 'technicien', 'negociateur', 'maitre_chien'];
// 8 places de départ de la police (les 4 premières servent), en deux rangées
export const departPolice = (x, y, rot = -90) => SPECIALITES.map((id, k) => s(id, x + (k % 4), y + (k >> 2) * .7, rot));

export function ecrire(id, carte) {
  const out = path.join(import.meta.dirname, '..', '..', 'assets', 'cartes', id, id + '.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ id, tailleTuile: 64, ...carte }, null, 2));
  console.log(carte.grille.join('\n'));
}
