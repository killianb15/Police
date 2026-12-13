// Test du monde logique sous Node : emprises des objets depuis banque.glb, chemins vers les portes.
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.ProgressEvent = class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
const THREE = await import('./modeles3d/node_modules/three/build/three.module.js');
const { GLTFLoader } = await import('./modeles3d/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('./modeles3d/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js');
const { Monde } = await import('../jeu/monde.js');
const { emprisesDepuisScene } = await import('../jeu/emprises.js');
const carte = JSON.parse(fs.readFileSync('assets/cartes/banque/banque.json', 'utf8'));
const b = fs.readFileSync(process.env.CARTE || 'assets3d/cartes/banque.glb');
const g = await new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, ko));
const em = emprisesDepuisScene(THREE, g.scene, 1.25);
const m = new Monde(carte, em);
console.log('emprises', em.length, 'bloquantes', em.filter(e => e.bloque).length, 'portes', m.portes.size);
// carte ASCII de navigation
let txt = '';
for (let j = 0; j < m.NH; j++) { for (let i = 0; i < m.NW; i++) txt += m.caseLibre(i, j) ? '.' : (m.bloqueObjets[j * m.NW + i] ? 'o' : '#'); txt += '\n'; }
console.log(txt);
const dep = { x: 9, y: 17.5 };
for (const p of m.portes.values()) {
  const cotes = m.cotesPorte(p).map(c => !!m.chemin(dep.x, dep.y, c.x, c.y));
  console.log(p.id, p.type, p.horizontale ? 'H' : 'V', 'accessible depuis le départ :', cotes);
}
for (const p of m.portes.values()) p.ouverte = true;
const t0 = performance.now(); let n = 0;
for (const e of carte.apparitions.ennemis) { const c = m.chemin(dep.x, dep.y, e.x, e.y); n++; console.log('->', e.id, c ? c.length + ' pts' : 'AUCUN'); }
console.log('temps moyen A*', ((performance.now() - t0) / n).toFixed(2), 'ms');
console.log('vue hall->couloir porte fermée ?', m.ligneDeVue(10, 11, 21, 12.5));
if (process.env.EMPRISES) fs.writeFileSync(process.env.EMPRISES, JSON.stringify(em.map(e => ({ ...e, x0: +e.x0.toFixed(2), y0: +e.y0.toFixed(2), x1: +e.x1.toFixed(2), y1: +e.y1.toFixed(2), hauteur: +(e.hauteur ?? 0).toFixed(2) }))));
