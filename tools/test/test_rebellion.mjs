// Un suspect qui s'est rendu mais n'est pas menotté : surveillé, il reste calme ; laissé seul, il s'agite puis reprend son arme.
// node --import ./tools/test/enregistrer.mjs tools/test/test_rebellion.mjs
import fs from 'fs';
globalThis.ProgressEvent = class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
const { Jeu } = await import('../../jeu/jeu.js');
const { MISSIONS } = await import('../../jeu/missions.js');

const lire = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const charger = f => new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(lire(f), '', ok, ko));
const scene = new THREE.Scene(), nul = () => {};
const s3d = { scene, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) }, cam: { dist: 20 }, charger,
  async instancier(f) { const g = await charger(f); return { objet: SkeletonUtils.clone(g.scene), animations: g.animations }; },
  async chargerCarte(f) { const g = await charger(f); scene.add(g.scene); return g.scene; },
  anneau: () => new THREE.Object3D(), ligne: () => ({}), majLigne: nul, centrerSur: nul, marqueur: nul, deplacerCamera: nul, tir: nul, sang: nul, impact: nul,
  lancerRayon: () => null, impactSurface: nul, impactChair: nul, flaque: nul, goutte: nul, barricade: nul, majAbris: nul, flashbang: nul, explosion: nul, eclats: nul,
  rendre: nul, versEcran: () => ({ x: 0, y: 0, devant: true }), basculerCoupe: () => true };
const messages = [];
const hud = { initEquipe: nul, maj: nul, majEtiquettes: nul, fermerMenu: nul, infobulle: nul, menu: nul, bulle: nul, fin: nul, message: t => messages.push(t) };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
Jeu.prototype.brancherControles = () => {};
const mis = MISSIONS.banque, carte = JSON.parse(fs.readFileSync(mis.donnees, 'utf8'));
const jeu = new Jeu(s3d, hud, index, carte, mis);
await jeu.chargerCarte(); await jeu.demarrer(['chef', 'assaut', 'bouclier', 'medecin']); jeu.pause = false;
let ok = true; const verif = (c, t) => { console.log(`${c ? 'ok ' : 'ÉCHEC'} ${t}`); if (!c) ok = false; };
const avancer = s => { for (let t = 0; t < s; t += .05) jeu.maj(.05); };

const e = jeu.ennemis[0], p = jeu.police[0];
for (const q of jeu.police) { q.x = 1; q.y = 1; q.stop?.(); } // équipe loin
for (const o of jeu.ennemis) if (o !== e) o.etat = 'menotte';
jeu.seRendre(e);
// 1) surveillé de près : reste à genoux
p.x = e.x + 1; p.y = e.y; p.voit = { has: u => u === e, add: nul, clear: nul, [Symbol.iterator]: function* () {} };
avancer(30);
verif(e.etat === 'reddition' && !e.agite, `surveillé 30 s : reste rendu (${e.etat}, agitation ${e.agitation?.toFixed(1)})`);
// 2) plus personne : s'agite puis se rebelle
p.voit = new Set(); p.x = 1; p.y = 1;
let agite = false; for (let t = 0; t < 40 && e.etat === 'reddition'; t += .05) { jeu.maj(.05); agite ||= e.agite; }
verif(agite, 'sans surveillance : il s\'agite d\'abord (avertissement)');
verif(e.etat === 'actif' && e.rebelle, `puis reprend son arme (${e.etat})`);
verif(messages.some(m => m.includes('a repris son arme')), 'message « a repris son arme » affiché');
process.exit(ok ? 0 : 1);
