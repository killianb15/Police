// Simulation sans navigateur : vraie carte, vrais modèles, faux rendu. node --import ./tools/test/enregistrer.mjs tools/test/simulation.mjs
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
let T = 0; const journal = t => console.log(`[${T.toFixed(1).padStart(5)}s] ${t}`);
const hud = { initEquipe() {}, maj() {}, majEtiquettes() {}, fermerMenu() {}, infobulle() {}, menu() {},
  bulle(u, t) { journal(`  « ${t} » — ${u.nom}`); if (t === 'Flash !' && process.env.TRACE) console.log(new Error().stack.split(String.fromCharCode(10)).slice(2, 7).join(' / ')); }, message(t, ty) { journal(`${ty === 'mauvais' ? '!!' : '--'} ${t}`); }, fin(r) { journal(`FIN : ${r.victoire ? 'VICTOIRE' : 'ÉCHEC'} (${r.raison}) score ${r.score}, ${r.etoiles} étoile(s)`); r.lignes.forEach(l => console.log('      ', l.join(' | '))); } };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
const carte = JSON.parse(fs.readFileSync('assets/cartes/banque/banque.json', 'utf8'));
Jeu.prototype.brancherControles = () => {};
const jeu = new Jeu(s3d, hud, index, carte);
const dO = Jeu.prototype.donnerOrdre; Jeu.prototype.donnerOrdre = function (u, o, acc) { if (process.env.TRACE) journal('    > ordre ' + u.nom + ' ' + o.type + (o.mode ? ' ' + o.mode : '')); return dO.call(this, u, o, acc); };
const lG = Jeu.prototype.lancerGrenade; Jeu.prototype.lancerGrenade = function (u, x, y) { journal('    > grenade de ' + u.nom + ' vers ' + x.toFixed(1) + ',' + y.toFixed(1)); return lG.call(this, u, x, y); };
await jeu.chargerCarte();
const equipe = (process.argv[2] || 'chef,assaut,bouclier,technicien').split(',');
// MODS=1 : simule des agents de campagne (niveau, traits)
const MODS = process.env.MODS ? equipe.map((id, k) => ({ id, uid: k + 1, nom: 'Agent ' + (k + 1), niveau: 3, traits: ['Courageux'], precision: 1.1, pvBonus: 15, vitesse: 1.05, sommation: .05 })) : null;
await jeu.demarrer(equipe, MODS);
if (MODS) console.log('mods :', jeu.police.map(p => `${p.nom} pv${p.pvMax} prec${p.arme.precision.toFixed(2)}`).join(' / '));
jeu.pause = false;
const [chef, b, c, d] = jeu.police;
const tous = () => { jeu.selection = jeu.police.filter(p => p.etat === 'actif'); };
const porte = (x, y) => jeu.monde.portes.get(`${x}_${y}`);
const pas = async (sec) => { const n = Math.round(sec / .05); for (let i = 0; i < n && !jeu.fini; i++) { jeu.maj(.05); T = jeu.t; await new Promise(r => setImmediate(r)); } };
const attendre = async (cond, max = 30) => { const t0 = jeu.t; while (!cond() && jeu.t - t0 < max && !jeu.fini) await pas(.25); return cond(); };
const etat = () => console.log('       police:', jeu.police.map(p => `${p.id}(${p.x.toFixed(1)},${p.y.toFixed(1)}) ${Math.ceil(p.pv)}pv ${p.etat} [${p.ordre?.type || ""}${p.action ? " act:" + p.action.texte + " " + (p.action.t||0).toFixed(1) : ""} ch${p.chemin.length}]`).join('  '), '\n       suspects:', jeu.ennemis.map(e => `${e.id}:${e.etat}${e.etourdi > 0 ? '*' : ''}${e.alerte ? '!' : ''}`).join(' '), '\n       civils:', jeu.civils.map(c => `${c.id}:${c.etat}`).join(' '));

// Tactique automatique : un "joueur" simple qui enchaîne les ordres.
jeu.police.forEach(p => p.roe = process.argv[3] || 'riposte');
async function auto() {
  // 1. entrée vitrée enfoncée par l'assaut, flash dans le hall
  tous();
  journal('ORDRE : enfoncer l\'entrée vitrée'); jeu.actionsPour({ porte: porte(9, 15) }).find(a => a.texte.startsWith('Enfoncer')).fn();
  await attendre(() => porte(9, 15).detruite, 20);
  journal('ORDRE : flash dans le hall'); const lan = jeu.police.find(p => p.flash > 0); jeu.annulerOrdre(lan); lan.ordre = { type: 'flash', x: 10, y: 11.5 };
  await pas(3);
  journal('ORDRE : entrer dans le hall'); tous(); jeu.ordreDeplacer(10, 13, false);
  await pas(6); etat();
  for (let tour = 0; tour < 150 && !jeu.fini; tour++) {
    // menotter / sécuriser tout ce qui est visible et prêt
    const atteignable = (u, o) => !!jeu.monde.chemin(u.x, u.y, o.x, o.y);
    for (const e of jeu.ennemis) if (jeu.cibleValide('menotter', e) && e.racine.visible && jeu.police.some(p => p.etat === 'actif' && atteignable(p, e)) && !jeu.police.some(p => p.ordre?.cible === e)) {
      const u = jeu.police.filter(p => p.etat === 'actif' && !p.ordre && !p.action).sort((a, b) => a.dist(e) - b.dist(e))[0];
      if (u) { journal(`ORDRE : ${u.nom} menotte ${e.nom}`); jeu.donnerOrdre(u, { type: 'menotter', cible: e }); }
    }
    for (const c of jeu.civils) if (jeu.cibleValide('securiser', c) && c.racine.visible && jeu.police.some(p => p.etat === 'actif' && atteignable(p, c)) && !jeu.police.some(p => p.ordre?.cible === c)) {
      const u = jeu.police.filter(p => p.etat === 'actif' && !p.ordre && !p.action).sort((a, b) => a.dist(c) - b.dist(c))[0];
      if (u) { journal(`ORDRE : ${u.nom} sécurise ${c.nom}`); jeu.donnerOrdre(u, { type: 'securiser', cible: c }); }
    }
    // étapes : guichets, couloir, bureaux, coffre
    const etapes = [
      [jeu.ennemis[1], porte(18, 7), 'ouvrir', { x: 12, y: 5 }],
      [jeu.ennemis[2], porte(20, 12), 'flash', { x: 21.5, y: 11 }],
      [jeu.ennemis[5], porte(23, 9), 'flash', { x: 25, y: 9.5 }],
      [jeu.ennemis[4], porte(23, 13), 'flash', { x: 25, y: 13.5 }],
      [jeu.ennemis[3], porte(23, 4), jeu.codeCoffre ? 'ouvrir' : 'charge', { x: 25, y: 4.5 }],
    ];
    const libres = jeu.police.filter(p => p.etat === 'actif');
    if (libres.every(p => !p.ordre && !p.action && !p.chemin.length)) {
      const et = etapes.find(([e]) => e.etat === 'actif' || e.etat === 'reddition');
      if (et) {
        const [e, p, mode, apres] = et;
        tous();
        if (!p.ouverte && !p.detruite) {
          const m = mode === 'charge' && !jeu.police.some(u => u.charges > 0 && u.etat === 'actif') ? 'enfoncer' : (mode === 'flash' && !jeu.police.some(u => u.flash > 0 && u.etat === 'actif')) ? 'enfoncer' : mode;
          const act = jeu.actionsPour({ porte: p }).find(a => !a.off && ({ ouvrir: /Ouvrir/, flash: /flash/, charge: /Charge/, enfoncer: /Enfoncer/ })[m].test(a.texte));
          journal(`ORDRE : ${p.id} -> ${act ? act.texte : 'aucune action possible'} (cible ${e.nom})`);
          if (act) act.fn(); else jeu.ordreDeplacer(apres.x, apres.y);
        } else { journal(`ORDRE : entrer vers (${apres.x},${apres.y})`); jeu.ordreDeplacer(apres.x, apres.y); }
      }
    }
    await pas(2);
    if (tour % 4 === 3) etat();
  }
}
const t0 = performance.now();
await auto();
etat();
console.log('durée simulée', jeu.t.toFixed(1), 's, calcul', ((performance.now() - t0) / 1000).toFixed(1), 's');
