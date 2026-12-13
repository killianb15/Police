// Toutes les missions sans navigateur : chaque carte est chargée par le vrai moteur et une équipe automatique
// (portes ouvertes, règles d'engagement « libre ») fonce sur les suspects jusqu'à la fin.
// node --import ./tools/test/enregistrer.mjs tools/test/test_missions.mjs [mission ...]
import fs from 'fs';
globalThis.ProgressEvent = class extends Event { constructor(t, o) { super(t); Object.assign(this, o); } };
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
const { Jeu } = await import('../../jeu/jeu.js');
const { M } = await import('../../jeu/config.js');

const lire = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const cache = new Map();
const charger = f => { if (!cache.has(f)) cache.set(f, new Promise((ok, ko) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(lire(f), '', ok, ko))); return cache.get(f); };
const scene = new THREE.Scene();
const s3d = {
  scene, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) }, cam: { dist: 20 },
  charger, async instancier(f) { const g = await charger(f); return { objet: SkeletonUtils.clone(g.scene), animations: g.animations }; },
  async chargerCarte(f) { const g = await charger(f); scene.add(g.scene); return g.scene; },
  anneau: () => new THREE.Object3D(), ligne: () => ({}), majLigne() {}, centrerSur() {}, marqueur() {}, deplacerCamera() {},
  tir() {}, sang() {}, impact() {}, lancerRayon: () => null, impactSurface() {}, impactChair() {}, flaque() {}, goutte() {}, barricade() {}, majAbris() {}, flashbang() { journal('  [effet] flash'); }, explosion() { journal('  [effet] explosion'); }, eclats() { journal('  [effet] verre brisé'); },
  rendre() {}, versEcran: () => ({ x: 0, y: 0, devant: true }), basculerCoupe: () => true,
};
let T = 0; const journal = t => { if (process.env.BAVARD) console.log(`[${T.toFixed(1).padStart(5)}s] ${t}`); };
const hud = { initEquipe() {}, maj() {}, majEtiquettes() {}, fermerMenu() {}, infobulle() {}, menu() {},
  bulle(u, t) { journal(`  « ${t} » — ${u.nom}`); if (t === 'Flash !' && process.env.TRACE) console.log(new Error().stack.split(String.fromCharCode(10)).slice(2, 7).join(' / ')); }, message(t, ty) { journal(`${ty === 'mauvais' ? '!!' : '--'} ${t}`); }, fin(r) { finale = r; journal(`FIN : ${r.victoire ? 'VICTOIRE' : 'ÉCHEC'} (${r.raison}) score ${r.score}, ${r.etoiles} étoile(s)`); r.lignes.forEach(l => console.log('      ', l.join(' | '))); } };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
const { MISSIONS } = await import('../../jeu/missions.js');
Jeu.prototype.brancherControles = () => {};
let finale = null, erreurs = 0;
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(MISSIONS)) {
  const mis = MISSIONS[id];
  const carte = JSON.parse(fs.readFileSync(mis.donnees, 'utf8'));
  scene.clear(); finale = null; T = 0;
  const jeu = new Jeu(s3d, hud, index, carte, mis);
  await jeu.chargerCarte();
  await jeu.demarrer(['chef', 'assaut', 'bouclier', 'medecin']);
  for (const p of jeu.monde.portes.values()) { p.ouverte = true; p.verrouillee = false; }
  for (const p of jeu.police) p.roe = 'libre';
  jeu.pause = false; jeu.vitesse = +(process.env.VITESSE || 1);
  const zones = new Set([...jeu.ennemis, ...jeu.civils].map(u => jeu.monde.zone(u.x, u.y)));
  let t = 0, abris = 0;
  while (!jeu.fini && t < 600) {
    if (Math.round(t * 20) % 40 === 0) {
      const vise = jeu.ennemis.filter(e => e.etat === 'actif' || e.etat === 'reddition').sort((a, b) => a.dist(jeu.police[0]) - b.dist(jeu.police[0]))[0];
      for (const p of jeu.police) {
        if (p.etat !== 'actif' || p.action) continue;
        const r = jeu.ennemis.find(e => e.etat === 'reddition' && p.dist(e) < 8) || (vise?.etat === 'reddition' ? vise : null);
        if (r && jeu.cibleValide('menotter', r)) { if (p.ordre?.type !== 'menotter') jeu.donnerOrdre(p, { type: 'menotter', cible: r }); continue; }
        const blesse = p.spec.soin && jeu.police.find(q => q.etat === 'aterre');
        if (blesse) { if (p.ordre?.type !== 'soigner') jeu.donnerOrdre(p, { type: 'soigner', cible: blesse }); continue; }
        if (vise && !p.cible && !p.chemin.length) { jeu.selection = [p]; jeu.ordreDeplacer(vise.x, vise.y, false); }
      }
      const civ = jeu.civils.find(c => jeu.cibleValide('securiser', c) && jeu.police.some(p => p.dist(c) < 6));
      if (civ) { const p = jeu.police.filter(p => p.etat === 'actif').sort((a, b) => a.dist(civ) - b.dist(civ))[0]; if (p && p.ordre?.type !== 'securiser') jeu.donnerOrdre(p, { type: 'securiser', cible: civ }); }
    }
    T = t; jeu.maj(.05); t += .05;
    abris = Math.max(abris, [...jeu.police, ...jeu.ennemis].filter(u => u.abri).length);
  }
  const etat = l => l.map(u => u.etat).reduce((m, e) => ({ ...m, [e]: (m[e] || 0) + 1 }), {});
  console.log(`== ${id} : ${finale ? (finale.victoire ? 'VICTOIRE' : 'échec') + ' — ' + finale.raison : 'pas finie en 600 s'} (${t.toFixed(0)} s)`);
  console.log(`   suspects ${JSON.stringify(etat(jeu.ennemis))} · civils ${JSON.stringify(etat(jeu.civils))} · police ${JSON.stringify(etat(jeu.police))} · jusqu'à ${abris} personnages à couvert en même temps`);
  console.log(`   zones peuplées : ${[...zones].join(', ')}`);
  const B = jeu.police.reduce((m, p) => { for (const k in p.bilan) m[k] = (m[k] || 0) + p.bilan[k]; return m; }, {});
  console.log(`   bilan de l'équipe : ${B.tirs} tirs, ${B.touches} touchés (${Math.round(100 * B.touches / Math.max(1, B.tirs))} %), ${B.abattus} abattus, ${B.arretes} arrêtés`);
  const morts = jeu.ennemis.filter(e => e.etat === 'mort').length, menottes = jeu.ennemis.filter(e => e.etat === 'menotte').length;
  if (B.arretes !== menottes || B.abattus > morts) { console.log(`   ÉCHEC bilan incohérent (morts ${morts}, menottés ${menottes})`); erreurs++; }
  if (!finale) erreurs++;
}
process.exit(erreurs ? 1 : 0);
