// Effets visuels sans navigateur : vraie carte, faux canvas 2D, rendu factice. Vérifie qu'aucun effet ne plante
// et que les décals, douilles et barricades sont bien créés puis nettoyés.
// node --import ./tools/test/enregistrer.mjs tools/test/test_effets.mjs
import fs from 'fs';
globalThis.ProgressEvent = class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
const ctx2d = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const { Scene3D, V3 } = await import('../../jeu/scene3d.js');

const b = fs.readFileSync('assets3d/cartes/banque.glb');
const g = await new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, ko));

// Scene3D sans WebGL : on reprend le constructeur à la main
const s = Object.create(Scene3D.prototype);
Object.assign(s, {
  scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { render() {} },
  cam: { x: 10, z: 10, dist: 25, inclinaison: 1, lisse: { x: 10, z: 10, dist: 25 } },
  coupe: new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.75), coupeActive: true, rc: new THREE.Raycaster(),
  effets: [], decals: {}, douilles: [], secousse: 0, iLum: 0,
});
s.lumieres = [new THREE.PointLight()];
s.creerRessources();
s.charger = async () => g;
s.couper = () => {};
await s.chargerCarte('');
let erreurs = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok  ' : '  ÉCHEC ') + msg); if (!cond) erreurs++; };

ok(s.cibles.length >= 4, `cibles des balles : ${s.cibles.map(c => c.name).join(', ')}`);
// tirs dans toute la banque : chaque rayon doit renvoyer un point, une normale et une matière
const t0 = performance.now(); let touches = 0; const matieres = {};
for (let i = 0; i < 200; i++) {
  const dep = V3(2 + Math.random() * 30, 2 + Math.random() * 16, 1.2), arr = dep.clone().add(new THREE.Vector3((Math.random() - .5) * 30, -Math.random() * 1.5, (Math.random() - .5) * 30));
  const h = s.lancerRayon(dep, arr);
  if (h) { touches++; matieres[h.matiere] = (matieres[h.matiere] || 0) + 1; s.impactSurface(h.point, h.normal, h.matiere); }
  s.tir(dep, h?.point || arr, i % 2 === 0, ['pistolet', 'pompe', 'precision', 'pm'][i % 4]);
}
ok(touches > 50, `${touches}/200 balles perdues touchent le décor (${((performance.now() - t0) / 200).toFixed(2)} ms par tir) : ${JSON.stringify(matieres)}`);
for (let i = 0; i < 30; i++) s.impactChair(V3(10, 8, 1.2), new THREE.Vector3(1, 0, .3).normalize(), i % 2 ? 1 : 1.6);
s.flaque(10, 8); s.goutte(10, 8); s.sang(11, 8);
s.explosion(V3(12, 10)); s.flashbang(V3(14, 10));
const bar = s.barricade(9, 9, true);
ok(s.cibles.includes(bar), 'la barricade arrête les balles');
s.majAbris([{ x: 5, y: 5, haute: true }, { x: 6, y: 5, haute: false, pris: true }]); s.majAbris([]);
ok(s.poolAbris.length === 2 && s.poolAbris.every(m => !m.visible), 'repères d\'abri affichés puis masqués');
const n0 = s.effets.length;
for (let k = 0; k < 600; k++) s.rendre(1 / 60);
ok(n0 > 100 && s.effets.length === 0, `${n0} effets animés, tous terminés après 10 s`);
const decals = Object.values(s.decals).reduce((t, L) => t + L.length, 0);
ok(decals > 0 && decals <= 600, `${decals} décals au sol et aux murs (plafonnés)`);
ok(s.douilles.length > 0 && s.douilles.length <= 70 && s.douilles.every(d => d.position.y < .05), `${s.douilles.length} douilles retombées au sol`);
ok(s.secousse < .01, 'la secousse de caméra s\'amortit');
process.exit(erreurs ? 1 : 0);
