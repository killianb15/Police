import fs from 'fs';
globalThis.ProgressEvent = class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
const { Jeu } = await import('../../jeu/jeu.js');
const lire = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const cache = new Map(); const charger = f => { if (!cache.has(f)) cache.set(f, new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(lire(f), '', ok, ko))); return cache.get(f); };
const scene = new THREE.Scene(); const nul = () => {};
const s3d = { scene, canvas: {}, cam: { dist: 20 }, charger, async instancier(f) { const g = await charger(f); return { objet: SkeletonUtils.clone(g.scene), animations: g.animations }; }, async chargerCarte(f) { const g = await charger(f); scene.add(g.scene); return g.scene; }, anneau: () => new THREE.Object3D(), ligne: () => ({}), majLigne: nul, centrerSur: nul, marqueur: nul, tir: nul, sang: nul, impact: nul, flashbang: nul, explosion: nul, eclats: nul, rendre: nul, versEcran: () => ({}) };
const hud = { initEquipe: nul, maj: nul, majEtiquettes: nul, bulle: nul, message: t => console.log('MSG', t), fin: nul };
Jeu.prototype.brancherControles = nul;
const jeu = new Jeu(s3d, hud, JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8')), JSON.parse(fs.readFileSync('assets/cartes/banque/banque.json', 'utf8')));
await jeu.chargerCarte(); await jeu.demarrer(['chef', 'assaut', 'bouclier', 'technicien']); jeu.pause = false;
jeu.selection = [...jeu.police];
const p = jeu.monde.portes.get('9_15');
console.log('actions', jeu.actionsPour({ porte: p }).map(a => a.texte + (a.off ? ' [' + a.off + ']' : '')));
jeu.actionsPour({ porte: p }).find(a => a.texte.startsWith('Enfoncer')).fn();
for (let i = 0; i < 120; i++) {
  jeu.maj(.05);
  if (i % 10 === 0) for (const u of jeu.police) console.log(i, u.id, u.x.toFixed(2), u.y.toFixed(2), JSON.stringify(u.ordre && { ...u.ordre, porte: undefined }), u.action && u.action.texte, u.chemin.length, u.anim);
}
console.log('porte', p.ouverte, p.detruite);
