// Planche de contrôle des squelettes : un personnage dans plusieurs poses et animations, rendu logiciel en PNG.
// node tools/modeles3d/planche_poses.mjs [id] [sortie.png]   (id : chef, braqueur_pompe, otage…)
import fs from 'fs';
import { Resvg } from '@resvg/resvg-js';
import { construirePersonnage, POLICE, ENNEMIS, CIVILS } from './personnages.mjs';
import { triangles, svgDe, poser } from './rendu.mjs';

const id = process.argv[2] || 'chef', sortie = process.argv[3] || 'planche.png';
const s = [...POLICE, ...ENNEMIS, ...CIVILS].find(x => x.id === id);
// [clip, phase (0..1), azimut, élévation, légende]
const VUES = [
  ['repos', 0, 35, 10, 'repos'], ['repos', 0, 90, 5, 'repos (profil)'],
  ['marche', 0, 90, 5, 'marche 0'], ['marche', .25, 90, 5, 'marche 1/4'], ['marche', .5, 90, 5, 'marche 1/2'],
  ['course', .1, 90, 5, 'course'], ['course', .35, 90, 5, 'course'],
  ['viser', 0, 35, 10, 'viser'], ['viser', 0, 90, 5, 'viser (profil)'], ['marche_visee', .25, 60, 8, 'marche visée'],
  ['enfoncer', .5, 90, 5, 'enfoncer'], ['lancer', .4, 60, 8, 'lancer'], ['interagir', .3, 60, 8, 'interagir'],
  ['etourdi', .3, 35, 10, 'étourdi'], ['aterre', 1, 35, 40, 'à terre'], ['reddition', 1, 35, 10, 'reddition'], ['panique', .2, 35, 10, 'panique'],
];
const T = 230, cols = 6, cases = [];
for (const [nom, ph, az, el, leg] of VUES) {
  const { objet, clips } = construirePersonnage(s);
  const cl = clips.find(c => c.name === nom); if (!cl) continue;
  poser(objet, clips, nom, ph * cl.duration);
  const tris = triangles(objet, { az, el });
  // cadrage fixe (2,2 m de haut) pour comparer les poses entre elles
  const e = T / 2.3;
  cases.push(`<g><rect width="${T}" height="${T}" fill="#e9edf2"/><line x1="0" x2="${T}" y1="${T - 12}" y2="${T - 12}" stroke="#9aa"/>${svgDe(tris, T / 2, T - 12, e)}<text x="6" y="16" font-family="sans-serif" font-size="13" fill="#223">${leg}</text></g>`);
}
const lignes = Math.ceil(cases.length / cols);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * T}" height="${lignes * T}">${cases.map((c, i) => `<g transform="translate(${(i % cols) * T},${Math.floor(i / cols) * T})">${c}</g>`).join('')}</svg>`;
fs.writeFileSync(sortie, new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng());
console.log(sortie);
