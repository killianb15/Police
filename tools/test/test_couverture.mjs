// Couverture sans navigateur : abris, ordre « À couvert », barricades, ennemis qui se cachent.
// node --import ./tools/test/enregistrer.mjs tools/test/test_couverture.mjs
import fs from 'fs';
{ let g = 12345; Math.random = () => ((g = (g * 1103515245 + 12345) % 2147483648) / 2147483648); } // hasard reproductible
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
  bulle(u, t) { journal(`  « ${t} » — ${u.nom}`); if (t === 'Flash !' && process.env.TRACE) console.log(new Error().stack.split(String.fromCharCode(10)).slice(2, 7).join(' / ')); }, message(t, ty) { journal(`${ty === 'mauvais' ? '!!' : '--'} ${t}`); }, fin(r) { journal(`FIN : ${r.victoire ? 'VICTOIRE' : 'ÉCHEC'} (${r.raison}) score ${r.score}, ${r.etoiles} étoile(s)`); r.lignes.forEach(l => console.log('      ', l.join(' | '))); } };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
const carte = JSON.parse(fs.readFileSync('assets/cartes/banque/banque.json', 'utf8'));
Jeu.prototype.brancherControles = () => {};
const jeu = new Jeu(s3d, hud, index, carte);
const dO = Jeu.prototype.donnerOrdre; Jeu.prototype.donnerOrdre = function (u, o, acc) { if (process.env.TRACE) journal('    > ordre ' + u.nom + ' ' + o.type + (o.mode ? ' ' + o.mode : '')); return dO.call(this, u, o, acc); };
const lG = Jeu.prototype.lancerGrenade; Jeu.prototype.lancerGrenade = function (u, x, y) { journal('    > grenade de ' + u.nom + ' vers ' + x.toFixed(1) + ',' + y.toFixed(1)); return lG.call(this, u, x, y); };
await jeu.chargerCarte();
await jeu.demarrer(['chef', 'assaut', 'bouclier', 'technicien']);
jeu.pause = false;
let erreurs = 0;
const ok = (c, m) => { console.log((c ? '  ok  ' : '  ÉCHEC ') + m); if (!c) erreurs++; };
const avance = s => { for (let t = 0; t < s; t += .05) { T += .05; jeu.maj(.05); } };
const [chef, assaut, bouclier, tech] = jeu.police;
ok(jeu.monde.abris.length > 40, `${jeu.monde.abris.length} abris sur la carte (${jeu.monde.abris.filter(a => a.haute).length} hauts)`);
ok(bouclier.barricades === 2 && tech.barricades === 1, 'barricades : 2 pour le bouclier, 1 pour le technicien');

// barricade devant le bouclier
const nA = jeu.monde.abris.length;
const dirs = [[0, -1.6], [0, 1.6], [1.6, 0], [-1.6, 0]].map(([dx, dy]) => ({ x: bouclier.x + dx, y: bouclier.y + dy }));
const libre = dirs.find(q => { const e = jeu.empriseBarricade(bouclier, q.x, q.y); return jeu.monde.zoneLibre(e.x0 - .3, e.y0 - .3, e.x1 + .3, e.y1 + .3); });
const px = libre.x, py = libre.y;
ok(jeu.monde.pointLibre(px, py), `point libre choisi pour la barricade (${px.toFixed(1)}, ${py.toFixed(1)})`);
jeu.selectionner(bouclier); jeu.viserBarricade();
ok(jeu.modeVisee?.type === 'barricade', 'N : mode « où déployer la barricade »');
jeu.modeVisee = null; jeu.annulerTout(bouclier); bouclier.ordre = { type: 'barricade', x: px, y: py };
avance(4);
ok(bouclier.barricades === 1, 'barricade déployée (reste 1)');
ok(!jeu.monde.pointLibre(px, py), 'la barricade bloque le passage');
ok(jeu.monde.abris.length > nA, `elle crée ${jeu.monde.abris.length - nA} nouveaux abris`);
const f = jeu.monde.couverture(px + (px - bouclier.x) * 4, py + (py - bouclier.y) * 4, bouclier.x, bouclier.y);
ok(f < 1, `le bouclier, posté derrière, est protégé d'un tir venant d'en face (facteur ${f})`);

// un suspect hostile en vue : « À couvert » doit choisir un abri qui protège de lui
const e = jeu.ennemis[0];
Object.assign(e, { dejaVu: true, alerte: true, hostile: true, vuJusqua: jeu.t + 99 });
jeu.selectionner(assaut); jeu.ordreCouvert();
ok(!!assaut.abriVise, `À couvert : ${assaut.nom} court vers un abri (${assaut.abriVise?.x.toFixed(1)}, ${assaut.abriVise?.y.toFixed(1)})`);
if (assaut.abriVise) ok(jeu.monde.couverture(e.x, e.y, assaut.abriVise.x, assaut.abriVise.y) < 1 || !jeu.monde.ligneDeVue(e.x, e.y, assaut.abriVise.x, assaut.abriVise.y), 'cet abri le protège du suspect');

// à l'arrêt derrière un abri face à une menace : il s'accroupit
const a = jeu.chercherAbri(chef, 40, [e]).find(q => jeu.monde.ligneDeVue(e.x, e.y, q.x, q.y) && jeu.monde.couverture(e.x, e.y, q.x, q.y) < 1);
jeu.annulerTout(chef); chef.x = a.x; chef.y = a.y; chef.stop();
jeu.vision(); for (let k = 0; k < 30; k++) jeu.maj(.05);
ok(!!chef.abri && chef.accroupi > .8, `${chef.nom} accroupi derrière l'abri (abri ${chef.abri?.haute ? 'haut' : 'bas'}, accroupi ${chef.accroupi.toFixed(2)})`);

// blessures : jambe = plus lent, bras = moins précis, le médecin soigne
Object.assign(tech, { etat: 'actif', pv: tech.pvMax, blessures: { tete: 0, bras: 0, jambe: 0 } });
const v0 = jeu.facteurVitesse(tech), p0 = jeu.facteurPrecision(tech);
jeu.degats(tech, 10, e, 'jambe'); jeu.degats(tech, 10, e, 'bras');
ok(jeu.facteurVitesse(tech) < v0 && jeu.facteurPrecision(tech) < p0, `blessé : vitesse ×${jeu.facteurVitesse(tech).toFixed(2)}, précision ×${jeu.facteurPrecision(tech).toFixed(2)}`);
ok(jeu.cibleValide('soigner', tech), 'le médecin peut soigner ces blessures');

// les suspects se mettent aussi à l'abri pendant les fusillades
let abrites = 0;
for (const x of jeu.ennemis) x.tAbri = -99;
jeu.ordreCouvert = () => {};
for (const p of jeu.police) { jeu.annulerTout(p); }
for (let k = 0; k < 4; k++) {
  const cible = jeu.ennemis.find(x => x.etat === 'actif'); if (!cible) break;
  jeu.police.forEach(p => { if (p.etat === 'actif') { p.x = cible.x + 6; p.y = cible.y; } });
  avance(3);
}
abrites = jeu.ennemis.filter(x => x.tAbri > 0).length;
ok(abrites > 0, `${abrites} suspect(s) ont cherché un abri sous le feu`);
process.exit(erreurs ? 1 : 0);
