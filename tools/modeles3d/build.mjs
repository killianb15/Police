// Génère tous les modèles 3D : node build.mjs (depuis tools/modeles3d)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { THREE, exporterGLB, maillage } from './lib.mjs';
import { construirePersonnage, construireChien, POLICE, ENNEMIS, CIVILS } from './personnages.mjs';
import { ARMES3D, BOUCLIER3D, EQUIPEMENTS3D } from './armes.mjs';
import { OBJETS3D, construireObjet, construireCarte } from './decor.mjs';
import { triangles, svgDe, poser } from './rendu.mjs';
import { portraitSVG } from './portraits.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.join(ICI, '..', '..');
const OUT = path.join(RACINE, 'assets3d');
let Resvg = null;
try { Resvg = (await import('@resvg/resvg-js')).Resvg; } catch { console.log('(miniatures PNG ignorées : npm install @resvg/resvg-js pour les générer)'); }

fs.rmSync(OUT, { recursive: true, force: true });
const index = { convention: 'Y vers le haut, unités en mètres. Personnages orientés vers +Z. 1 tuile de la carte 2D = 1,25 m.', personnages: {}, armes: {}, equipements: {}, objets: {}, cartes: {} };
let total = 0;

function miniature(objet, fichier, { anim, clips, t = 0, taille = 256, az = 35, el = 30 } = {}) {
  if (!Resvg) return;
  if (anim) poser(objet, clips, anim, t);
  const tris = triangles(objet, { az, el });
  if (!tris.length) return;
  const xs = tris.flatMap(x => x.pts.map(p => p[0])), ys = tris.flatMap(x => x.pts.map(p => p[1]));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const e = (taille * .86) / Math.max(x1 - x0, y1 - y0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}">${svgDe(tris, taille / 2 - (x0 + x1) / 2 * e, taille / 2 - (y0 + y1) / 2 * e, e)}</svg>`;
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, new Resvg(svg).render().asPng());
}
const rel = f => path.relative(RACINE, f).split(path.sep).join('/');

// Personnages
const groupes = [['police', [...POLICE.map(s => ({ s })), { chien: true }]], ['ennemis', ENNEMIS.map(s => ({ s }))], ['civils', CIVILS.map(s => ({ s }))]];
for (const [camp, liste] of groupes) for (const it of liste) {
  const { objet, clips } = it.chien ? construireChien() : construirePersonnage(it.s);
  const id = it.chien ? 'chien_k9' : it.s.id;
  const f = path.join(OUT, 'personnages', camp, id + '.glb');
  total += await exporterGLB(objet, f, clips);
  const png = path.join(OUT, 'miniatures', 'personnages', id + '.png');
  miniature((it.chien ? construireChien() : construirePersonnage(it.s)).objet, png, { el: 20 });
  const portrait = path.join(OUT, 'portraits', id + '.png');
  if (Resvg) { fs.mkdirSync(path.dirname(portrait), { recursive: true }); fs.writeFileSync(portrait, new Resvg(portraitSVG(id)).render().asPng()); }
  index.personnages[id] = { nom: objet.userData.nom, camp, arme: objet.userData.arme || null, fichier: rel(f), miniature: rel(png), portrait: rel(portrait), animations: clips.map(c => ({ nom: c.name, duree: +c.duration.toFixed(2) })) };
}
// Armes et équipements
for (const [id, a] of Object.entries(ARMES3D)) {
  const f = path.join(OUT, 'armes', id + '.glb'); const g = maillage(id, a.geo()); g.userData = { nom: a.nom, classe: a.classe, prise: a.prise, avant: a.avant };
  total += await exporterGLB(g, f); const png = path.join(OUT, 'miniatures', 'armes', id + '.png'); miniature(maillage(id, a.geo()), png, { az: 90, el: 10 });
  index.armes[id] = { nom: a.nom, fichier: rel(f), miniature: rel(png) };
}
{ const f = path.join(OUT, 'armes', 'bouclier.glb'); total += await exporterGLB(maillage('bouclier', BOUCLIER3D.geo(), BOUCLIER3D.verre()), f); const png = path.join(OUT, 'miniatures', 'armes', 'bouclier.png'); miniature(maillage('bouclier', BOUCLIER3D.geo(), BOUCLIER3D.verre()), png, { az: 20, el: 10 }); index.armes.bouclier = { nom: BOUCLIER3D.nom, fichier: rel(f), miniature: rel(png) }; }
for (const [id, a] of Object.entries(EQUIPEMENTS3D)) {
  const f = path.join(OUT, 'equipements', id + '.glb'); total += await exporterGLB(maillage(id, a.geo()), f);
  const png = path.join(OUT, 'miniatures', 'equipements', id + '.png'); miniature(maillage(id, a.geo()), png, { az: 35, el: 30 });
  index.equipements[id] = { nom: a.nom, fichier: rel(f), miniature: rel(png) };
}
// Objets et véhicules
for (const id of Object.keys(OBJETS3D)) {
  const dossier = id.startsWith('voiture') || id.startsWith('fourgon') ? 'vehicules' : 'objets';
  const f = path.join(OUT, dossier, id + '.glb'); total += await exporterGLB(construireObjet(id), f);
  const png = path.join(OUT, 'miniatures', dossier, id + '.png'); miniature(construireObjet(id), png, { az: 35, el: 35 });
  index.objets[id] = { nom: OBJETS3D[id][0], categorie: dossier, fichier: rel(f), miniature: rel(png) };
}
// Cartes : chaque dossier de assets/cartes/ contenant <nom>.json
for (const id of fs.readdirSync(path.join(RACINE, 'assets', 'cartes'))) {
  const src = path.join(RACINE, 'assets', 'cartes', id, id + '.json'); if (!fs.existsSync(src)) continue;
  const carte = JSON.parse(fs.readFileSync(src, 'utf8')); carte.id ??= id;
  const f = path.join(OUT, 'cartes', id + '.glb');
  total += await exporterGLB(construireCarte(carte), f);
  const png = path.join(OUT, 'miniatures', 'cartes', id + '.png'); miniature(construireCarte(carte, { abords: false }), png, { taille: 1024, az: 0, el: 62 });
  index.cartes[id] = { nom: carte.nom, fichier: rel(f), miniature: rel(png), donnees: rel(src), metresParTuile: 1.25 };
}
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2));
const n = Object.keys(index.personnages).length + Object.keys(index.armes).length + Object.keys(index.equipements).length + Object.keys(index.objets).length + Object.keys(index.cartes).length;
console.log(`${n} modèles GLB (${(total / 1024 / 1024).toFixed(2)} Mo) dans assets3d/`);
// étapes suivantes : compression des GLB, puis portraits WebGL (si Firefox est installé)
await import('./optimiser.mjs');
if (!process.env.SANS_PORTRAITS_WEBGL) {
  const { spawnSync } = await import('child_process');
  const r = spawnSync(process.execPath, ['tools/web/portraits_webgl.mjs'], { cwd: path.join(import.meta.dirname, '..', '..'), stdio: 'inherit' });
  if (r.status !== 0) console.log('Portraits WebGL ignorés (Firefox introuvable ?) : les portraits du moteur logiciel sont gardés.');
}
