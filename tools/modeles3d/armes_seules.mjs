// Reconstruit seulement les armes 3D (assets3d/armes/*.glb, leurs miniatures et leur entrée dans index.json).
// Les personnages portent leur arme dans leur propre modèle : relancer aussi persos.mjs après un changement d'arme.
// Usage : node tools/modeles3d/armes_seules.mjs
import fs from 'fs';
import path from 'path';
import { exporterGLB, maillage } from './lib.mjs';
import { ARMES3D } from './armes.mjs';
import { triangles, svgDe } from './rendu.mjs';

const RACINE = path.join(import.meta.dirname, '..', '..');
const OUT = path.join(RACINE, 'assets3d');
const rel = f => path.relative(RACINE, f).split(path.sep).join('/');
let Resvg = null;
try { Resvg = (await import('@resvg/resvg-js')).Resvg; } catch { console.log('(miniatures PNG ignorées)'); }
const index = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
for (const [id, a] of Object.entries(ARMES3D)) {
  const fab = () => { const g = maillage(id, a.geo()); g.userData = { nom: a.nom, classe: a.classe, prise: a.prise, avant: a.avant }; return g; };
  const f = path.join(OUT, 'armes', id + '.glb'); await exporterGLB(fab(), f);
  const png = path.join(OUT, 'miniatures', 'armes', id + '.png');
  if (Resvg) {
    const tris = triangles(fab(), { az: 90, el: 10 }), T = 256;
    const xs = tris.flatMap(x => x.pts.map(p => p[0])), ys = tris.flatMap(x => x.pts.map(p => p[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), e = (T * .86) / Math.max(x1 - x0, y1 - y0);
    fs.writeFileSync(png, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}">${svgDe(tris, T / 2 - (x0 + x1) / 2 * e, T / 2 - (y0 + y1) / 2 * e, e)}</svg>`).render().asPng());
  }
  index.armes[id] = { ...(index.armes[id] || {}), nom: a.nom, fichier: rel(f), miniature: rel(png) };
  console.log('arme', id);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2));
await import('./optimiser.mjs');
