// Reconstruit seulement les cartes 3D (assets3d/cartes/*.glb) et leur entrée dans assets3d/index.json,
// sans toucher aux personnages, armes, objets ni portraits. Usage : node tools/modeles3d/cartes.mjs [id ...]
// (build.mjs, lui, efface et régénère tout assets3d/.)
import fs from 'fs';
import path from 'path';
import { exporterGLB } from './lib.mjs';
import { construireCarte } from './decor.mjs';
import { triangles, svgDe } from './rendu.mjs';

const RACINE = path.join(import.meta.dirname, '..', '..');
const OUT = path.join(RACINE, 'assets3d');
const rel = f => path.relative(RACINE, f).split(path.sep).join('/');
let Resvg = null;
try { Resvg = (await import('@resvg/resvg-js')).Resvg; } catch { console.log('(miniatures PNG ignorées)'); }

const index = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
const voulues = process.argv.slice(2);
for (const id of fs.readdirSync(path.join(RACINE, 'assets', 'cartes'))) {
  if (voulues.length && !voulues.includes(id)) continue;
  const src = path.join(RACINE, 'assets', 'cartes', id, id + '.json'); if (!fs.existsSync(src)) continue;
  const carte = JSON.parse(fs.readFileSync(src, 'utf8')); carte.id ??= id;
  const f = path.join(OUT, 'cartes', id + '.glb');
  await exporterGLB(construireCarte(carte), f);
  const png = path.join(OUT, 'miniatures', 'cartes', id + '.png');
  if (Resvg) {
    const tris = triangles(construireCarte(carte, { abords: false }), { az: 0, el: 62 }), T = 1024;
    const xs = tris.flatMap(x => x.pts.map(p => p[0])), ys = tris.flatMap(x => x.pts.map(p => p[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), e = (T * .86) / Math.max(x1 - x0, y1 - y0);
    fs.mkdirSync(path.dirname(png), { recursive: true });
    fs.writeFileSync(png, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}">${svgDe(tris, T / 2 - (x0 + x1) / 2 * e, T / 2 - (y0 + y1) / 2 * e, e)}</svg>`).render().asPng());
  }
  index.cartes[id] = { nom: carte.nom, fichier: rel(f), miniature: rel(png), donnees: rel(src), metresParTuile: 1.25 };
  console.log('carte', id, '->', rel(f));
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2));
await import('./optimiser.mjs'); // compresse les nouveaux GLB (les autres sont déjà compressés et sautés)
