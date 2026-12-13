// Reconstruit seulement les personnages 3D (assets3d/personnages/**.glb, leurs miniatures et leur entrée dans index.json),
// sans toucher aux portraits, armes, objets ni cartes. Usage : node tools/modeles3d/persos.mjs
import fs from 'fs';
import path from 'path';
import { exporterGLB } from './lib.mjs';
import { construirePersonnage, construireChien, POLICE, ENNEMIS, CIVILS } from './personnages.mjs';
import { triangles, svgDe } from './rendu.mjs';

const RACINE = path.join(import.meta.dirname, '..', '..');
const OUT = path.join(RACINE, 'assets3d');
const rel = f => path.relative(RACINE, f).split(path.sep).join('/');
let Resvg = null;
try { Resvg = (await import('@resvg/resvg-js')).Resvg; } catch { console.log('(miniatures PNG ignorées)'); }
const index = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
const groupes = [['police', [...POLICE.map(s => ({ s })), { chien: true }]], ['ennemis', ENNEMIS.map(s => ({ s }))], ['civils', CIVILS.map(s => ({ s }))]];
for (const [camp, liste] of groupes) for (const it of liste) {
  const fab = () => it.chien ? construireChien() : construirePersonnage(it.s);
  const { objet, clips } = fab(), id = it.chien ? 'chien_k9' : it.s.id;
  const f = path.join(OUT, 'personnages', camp, id + '.glb');
  await exporterGLB(objet, f, clips);
  const png = path.join(OUT, 'miniatures', 'personnages', id + '.png');
  if (Resvg) {
    const tris = triangles(fab().objet, { az: 35, el: 20 }), T = 256;
    const xs = tris.flatMap(x => x.pts.map(p => p[0])), ys = tris.flatMap(x => x.pts.map(p => p[1]));
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), e = (T * .86) / Math.max(x1 - x0, y1 - y0);
    fs.writeFileSync(png, new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${T}" height="${T}">${svgDe(tris, T / 2 - (x0 + x1) / 2 * e, T / 2 - (y0 + y1) / 2 * e, e)}</svg>`).render().asPng());
  }
  const ancien = index.personnages[id] || {};
  index.personnages[id] = { ...ancien, nom: objet.userData.nom, camp, arme: objet.userData.arme || null, fichier: rel(f), miniature: rel(png), animations: clips.map(c => ({ nom: c.name, duree: +c.duration.toFixed(2) })) };
  console.log('personnage', id);
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2));
await import('./optimiser.mjs');
