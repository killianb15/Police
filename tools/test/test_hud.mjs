// Teste l'interface (HUD) dans un DOM simulé avec la vraie logique de jeu ; le rendu WebGL est remplacé.
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('./node_modules/jsdom');
const html = fs.readFileSync('mission.html', 'utf8').replace(/<script type="module">[\s\S]*?<\/script>/, '');
const dom = new JSDOM(html, { pretendToBeVisual: true });
const w = dom.window;
for (const k of ['document', 'HTMLElement', 'Node', 'getComputedStyle', 'innerWidth', 'innerHeight']) globalThis[k] = w[k];
globalThis.addEventListener = w.addEventListener.bind(w);
globalThis.ProgressEvent = class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
// faux contexte 2D (jsdom n'en a pas) : compte les dessins de la mini-carte
let dessins = 0;
w.HTMLCanvasElement.prototype.getContext = function () { return new Proxy({}, { get: (o, k) => k in o ? o[k] : () => { dessins++; }, set: (o, k, v) => { o[k] = v; return true; } }); };
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
const { Jeu } = await import('../../jeu/jeu.js');
const { Hud } = await import('../../jeu/hud.js');
const lire = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const cache = new Map(); const charger = f => { if (!cache.has(f)) cache.set(f, new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(lire(f), '', ok, ko))); return cache.get(f); };
const scene = new THREE.Scene(); const nul = () => {};
const canvas = document.createElement('canvas'); document.querySelector('#mission').prepend(canvas);
const s3d = { scene, canvas, cam: { dist: 20 }, charger, async instancier(f) { const g = await charger(f); return { objet: SkeletonUtils.clone(g.scene), animations: g.animations }; }, async chargerCarte(f) { const g = await charger(f); scene.add(g.scene); return g.scene; },
  anneau: () => new THREE.Object3D(), ligne: () => ({}), majLigne: nul, centrerSur: nul, marqueur: nul, tir: nul, lancerRayon: () => null, impactSurface: nul, impactChair: nul, flaque: nul, goutte: nul, barricade: nul, majAbris: nul, sang: nul, impact: nul, flashbang: nul, explosion: nul, eclats: nul, rendre: nul, deplacerCamera: nul, zoomer: nul,
  versSol: () => ({ x: 10, y: 13 }), versEcran: (x, y) => ({ x: x * 30, y: y * 30, devant: true }), basculerCoupe: () => true };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
const carte = JSON.parse(fs.readFileSync('assets/cartes/banque/banque.json', 'utf8'));
const hud = new Hud(index); const jeu = new Jeu(s3d, hud, index, carte); hud.jeu = jeu;
let lance = null; hud.briefing(ids => { lance = ids; });
const cartesChoix = document.querySelectorAll('.choix-carte');
console.log('briefing : cartes', cartesChoix.length, '| bouton actif avant chargement ?', !document.querySelector('#lancer').disabled);
await jeu.chargerCarte(); hud.prete();
// on remplace le technicien par le médecin
[...cartesChoix].find(c => c.dataset.id === 'technicien').click();
console.log('compte après retrait', document.querySelector('#compte').textContent, '| bouton', document.querySelector('#lancer').disabled ? 'désactivé' : 'actif');
[...cartesChoix].find(c => c.dataset.id === 'medecin').click();
document.querySelector('#lancer').click();
console.log('équipe lancée', lance, '| modal caché', document.querySelector('#modal').hidden);
await jeu.demarrer(lance);
for (let i = 0; i < 5; i++) jeu.maj(.016);
console.log('cartes équipe', document.querySelectorAll('#equipe .carte').length, '| portraits', [...document.querySelectorAll('#equipe img')].slice(0, 4).map(i => i.getAttribute('src')).join(', '));
console.log('carte 1 :', document.querySelector('#equipe .carte').textContent.replace(/\s+/g, ' ').trim());
console.log('pause visible', !document.querySelector('#pause').hidden, '| objectifs :', document.querySelector('#objectifs').textContent.replace(/\s+/g, ' '));
console.log('barre :', document.querySelector('#barre').textContent.replace(/\s+/g, ' ').trim());
// règles d'engagement depuis la carte
document.querySelectorAll('#equipe .carte')[1].querySelector('[data-roe=libre]').click();
console.log('ROE assaut', jeu.police[1].roe);
// sélection au clavier + menu contextuel de porte
w.dispatchEvent(new w.KeyboardEvent('keydown', { code: 'Tab', key: 'Tab' }));
console.log('sélection après Tab', jeu.selection.length);
const p = jeu.monde.portes.get('9_15');
hud.menu(100, 100, 'Entrée vitrée', jeu.actionsPour({ porte: p }));
console.log('menu :', [...document.querySelectorAll('#menu button')].map(b => b.textContent + (b.disabled ? ' (grisé)' : '')).join(' | '));
[...document.querySelectorAll('#menu button')].find(b => b.textContent.startsWith('Enfoncer')).click();
console.log('menu fermé', document.querySelector('#menu').hidden, '| ordre assaut', jeu.police.find(u => u.ordre?.type === 'porte')?.nom);
w.dispatchEvent(new w.KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
for (let i = 0; i < 200; i++) jeu.maj(.05);
console.log('après 10 s : porte détruite', p.detruite, '| étiquettes', document.querySelectorAll('.etiq').length, '| messages', [...document.querySelectorAll('.msg')].map(m => m.textContent).join(' / '));
console.log('statuts', [...document.querySelectorAll('.statut')].map(s => s.textContent).join(' | '));
// grenade via G puis clic
w.dispatchEvent(new w.KeyboardEvent('keydown', { code: 'KeyG', key: 'g' }));
console.log('mode visée', !!jeu.modeVisee);
canvas.dispatchEvent(new w.MouseEvent('mousedown', { button: 0, clientX: 300, clientY: 390, bubbles: true }));
console.log('ordre flash', jeu.police.find(u => u.ordre?.type === 'flash')?.nom);
// clic droit sur le sol
jeu.selectionner(jeu.police[0]);
canvas.dispatchEvent(new w.MouseEvent('mousedown', { button: 2, clientX: 5, clientY: 5, bubbles: true, shiftKey: true }));
console.log('clic droit : chef court ?', jeu.police[0].course, jeu.police[0].chemin.length > 0);
// écran de fin
jeu.terminer(true, 'Test.');
console.log('mini-carte :', dessins > 100 ? `dessinée (${dessins} appels)` : 'ÉCHEC rien dessiné', '| boussole', document.querySelector('#minicarte .nord') ? 'oui' : 'non');
console.log('bilan par agent :', document.querySelectorAll('.bilan tr').length - 1, 'agents');
console.log('fin :', document.querySelector('.fin-boite h1').textContent, '| étoiles', document.querySelectorAll('.etoiles .on').length, '| lignes', document.querySelectorAll('.fin-boite tr').length);
process.exit(0);
