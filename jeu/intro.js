// Arrivée sur les lieux : le fourgon d'intervention arrive sirène hurlante, freine, l'équipe en descend
// et court à ses positions de départ. Bandes noires, carton-titre, messages radio. Espace, Échap ou clic : passer.
import * as THREE from 'three';
import { M } from './config.js';

const ease = k => 1 - (1 - k) ** 3; // arrivée qui ralentit (freinage)
const lisse = k => k * k * (3 - 2 * k);
const ROUTE = new Set(['=', '-']);
const angleVers = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; }; // plus court chemin

export class Intro {
  constructor(jeu) {
    this.jeu = jeu; this.t = 0; this.fini = false;
    const s3d = jeu.s3d, monde = jeu.monde;
    this.unites = [...jeu.police, ...(jeu.chien ? [jeu.chien] : [])];
    this.cibles = this.unites.map(u => ({ x: u.x, y: u.y, angle: u.angle }));
    this.camFin = { x: s3d.cam.x, z: s3d.cam.z, dist: s3d.cam.dist, cap: s3d.cam.cap, inclinaison: s3d.cam.inclinaison };
    // le fourgon garé dans la rue (nœud de la carte), sinon un simple travelling
    this.van = null;
    s3d.carte?.getObjectByName('objets')?.children.forEach(o => { if (!this.van && o.userData?.type === 'fourgon_swat') this.van = o; });
    if (this.van) this.preparerFourgon(monde);
    this.dureeRoute = this.van ? 3.6 : 0;
    // rue visible pendant l'arrivée (sinon le fourgon roulerait dans le noir)
    const B = s3d.brouillard;
    for (let y = 0; y < monde.H; y++) for (let x = 0; x < monde.L; x++) if ('.=-'.includes(monde.grille[y][x])) {
      const i = y * monde.L + x; jeu.explore[i] = 1; if (B) B.cible[i] = 1;
    }
    // l'équipe attend dans le fourgon
    for (const u of this.unites) { u.racine.visible = false; u.stop(); u.descendue = false; }
    this.creerDom();
    this.passer = e => { if (e.type === 'keydown' && !['Space', 'Escape', 'Enter'].includes(e.code)) return; e.preventDefault?.(); this.terminer(); };
    addEventListener('keydown', this.passer, true); s3d.canvas.addEventListener('pointerdown', this.passer);
    // plan d'ouverture : caméra basse devant la place d'arrivée, le fourgon fonce vers elle
    const C = s3d.cam; C.suivre = null;
    if (this.van) {
      this.capFace = Math.atan2(this.av.x, this.av.z); // caméra du côté où va le fourgon, regard vers lui
      const c = this.depart;
      Object.assign(C, { x: c.x, z: c.z, dist: 13, cap: this.capFace, inclinaison: 19 * Math.PI / 180 }); // caméra à ~4 m : au-dessus des toits des véhicules garés
    } else Object.assign(C, { x: this.camFin.x, z: this.camFin.z + 4, dist: this.camFin.dist * .7, inclinaison: 30 * Math.PI / 180 });
    Object.assign(C.lisse, { x: C.x, z: C.z, dist: C.dist, cap: C.cap, inclinaison: C.inclinaison });
    const S = jeu.sons; S.demarrer?.(); S.ctx?.resume?.();
    if (this.van) { this.couperSirene = S.sirene?.(this.van.position, this.dureeRoute + 1); S.moteur?.(this.van.position, this.dureeRoute + .4); }
    this.radios = [
      [.4, 'Central à Alpha : ' + (jeu.mis.radio || (jeu.mis.texte || '').split(/(?<=\.) /)[0] || 'suspects armés sur place, prudence.')],
      [this.dureeRoute + .5, 'Alpha à Central : sur place, on se déploie.'],
      [this.dureeRoute + 2.6, 'Périmètre bouclé. Équipe en position, à vos ordres.'],
    ];
    this.promesse = new Promise(r => { this.resoudre = r; });
  }

  // trajet : le fourgon arrive par l'arrière, sur une voie libre, et se range à sa place
  preparerFourgon(monde) {
    const v = this.van; this.posFin = v.position.clone(); this.quatFin = v.quaternion.clone();
    const av = new THREE.Vector3(1, 0, 0).applyQuaternion(v.quaternion).setY(0).normalize(); // l'avant du fourgon
    const lat = new THREE.Vector3(-av.z, 0, av.x);
    // trajet : au plus 24 m, sans partir hors de la carte (sinon le plan d'ouverture filme le vide)
    const bord = (p, d) => { const x = p.x - d * av.x, z = p.z - d * av.z; return x > 2 && z > 2 && x < monde.L * M - 2 && z < monde.H * M - 2; };
    let long = 24; while (long > 12 && !bord(v.position, long)) long -= 1;
    this.long = long;
    const autres = (this.jeu.carte.objets || []).filter(o => /voiture|fourgon|camion/.test(o.type) && o.type !== 'fourgon_swat');
    const fin = this.posFin;
    const voieLibre = dec => {
      const y0 = fin.clone().addScaledVector(lat, dec);
      const tx = Math.floor(y0.x / M), ty = Math.floor(y0.z / M);
      if (dec && !ROUTE.has(monde.grille[ty]?.[Math.min(monde.L - 1, Math.max(0, tx))])) return false;
      return !autres.some(o => {
        const p = new THREE.Vector3(o.x * M, 0, o.y * M).sub(y0), le = p.dot(av), la = p.dot(lat);
        return le < 1 && le > -long && Math.abs(la) < 2.1; // véhicule sur le trajet (derrière la place d'arrivée)
      });
    };
    this.decalage = [0, 2.3, -2.3, 4.2, -4.2].find(voieLibre) ?? 2.3;
    this.av = av; this.lat = lat; this.depart = fin.clone().addScaledVector(av, -long).addScaledVector(lat, this.decalage);
    // côté de la portière (trottoir) : la caméra s'y place pour voir l'équipe descendre
    this.cotePorte = -Math.sign(this.decalage || 1);
    const dirPorte = av.clone().addScaledVector(lat, this.cotePorte * .55).normalize(); // trois quarts avant, côté portière, au-dessus de la chaussée
    this.capPorte = Math.atan2(dirPorte.x, dirPorte.z);
    this.porteVue = fin.clone().addScaledVector(lat, this.cotePorte * 1.6).addScaledVector(av, -.6);
    v.position.copy(this.depart);
    this.tFumee = 0;
  }

  creerDom() {
    const mis = this.jeu.mis, z = document.querySelector('#mission');
    z.classList.add('cinematique'); document.body.classList.add('en-cinematique');
    this.dom = document.createElement('div'); this.dom.className = 'intro';
    this.dom.innerHTML = `<div class="bande haut"></div><div class="bande bas"></div>
      <div class="carton"><div class="lieu">${mis.lieu || ''}</div><div class="op">${mis.titre}</div><div class="radio"></div></div>
      <div class="passer">Espace : passer</div>`;
    z.appendChild(this.dom);
    requestAnimationFrame(() => this.dom.classList.add('ouvert'));
  }

  maj(dt) {
    if (this.fini) return;
    this.t += dt; const t = this.t, jeu = this.jeu, s3d = jeu.s3d, C = s3d.cam;
    // messages radio
    for (const r of this.radios) if (!r.dit && t >= r[0]) { r.dit = true; jeu.sons.radio?.(); this.ecrireRadio(r[1]); }
    // fourgon
    if (this.van) {
      const k = Math.min(1, t / this.dureeRoute), e = ease(k), v = this.van;
      const glisse = lisse(Math.max(0, (k - .55) / .45)); // se range sur la fin du trajet
      v.position.copy(this.depart).addScaledVector(this.av, this.long * e).addScaledVector(this.lat, -this.decalage * glisse);
      // cap : suit le léger braquage quand il se range ; assiette : le nez plonge au freinage
      const braq = -Math.sin(Math.PI * glisse) * Math.sign(this.decalage) * .16;
      const freinage = k < 1 ? Math.max(0, (k - .5) * 2) * (1 - k) * 4 : Math.max(0, .35 - (t - this.dureeRoute) * 1.5);
      v.quaternion.copy(this.quatFin).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), braq))
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.035 * freinage));
      // gaz d'échappement en roulant
      if (k < 1 && (this.tFumee -= dt) <= 0) { this.tFumee = .12; s3d.fumee?.(v.position.clone().addScaledVector(this.av, -3.1).setY(.35), '#8a8f96', 1, .9, .3, .15); }
      if (k < 1) { // la caméra recule devant le fourgon, puis pivote vers le côté de la portière
        const b = lisse(Math.max(0, (k - .45) / .55));
        const cible = v.position.clone().lerp(this.porteVue, b);
        C.x = cible.x; C.z = cible.z;
        C.cap = this.capFace + angleVers(this.capFace, this.capPorte) * b;
        C.dist = 13 - 2 * b; C.inclinaison = (19 + 13 * b) * Math.PI / 180;
      }
      if (k >= 1 && !this.arrive) {
        this.arrive = true; this.couperSirene?.(1.2); jeu.sons.freinage?.(this.posFin);
        jeu.sons.portiere?.(this.posFin, .5);
        // l'équipe descend par la porte latérale, côté trottoir, l'un après l'autre
        const porte = this.posFin.clone().addScaledVector(this.av, -.8).addScaledVector(this.lat, this.cotePorte * 1.7);
        this.unites.forEach((u, i) => { u.tDescente = this.dureeRoute + .7 + i * .28; u.porte = porte; });
      }
    } else if (!this.arrive) { this.arrive = true; this.unites.forEach((u, i) => { u.tDescente = .6 + i * .2; u.porte = null; }); }
    // équipe : descend puis court à sa place
    let enPlace = 0;
    this.unites.forEach((u, i) => {
      const c = this.cibles[i];
      if (u.tDescente == null || t < u.tDescente) return;
      if (!u.descendue) {
        u.descendue = true; u.racine.visible = true;
        const p = u.porte ? jeu.monde.plusProcheLibre(u.porte.x / M, u.porte.z / M, 2) : null;
        if (p) { u.x = p.x; u.y = p.y; if (!u.allerVers(jeu.monde, c.x, c.y, true)) { u.x = c.x; u.y = c.y; } }
        else { u.x = c.x; u.y = c.y; }
      }
      if (u.chemin.length) {
        u.avancer(jeu.monde, dt, (u.camp === 'chien' ? 3.2 : 2.7) * (u.spec?.vitesse || 1));
        if (u.cibleAngleMouvement != null) u.cibleAngle = u.cibleAngleMouvement;
        u.jouer('course');
      } else { u.cibleAngle = c.angle; u.jouer(u.camp === 'chien' ? 'repos' : 'viser'); enPlace++; }
      u.tourner(dt, 10); u.majVisuel(dt);
    });
    // caméra : reste sur la portière pendant la descente, puis grue vers la vue tactique de départ
    const deb = this.van ? this.dureeRoute : 0, F = this.camFin;
    if (t > deb) {
      const k = lisse(Math.min(1, Math.max(0, (t - deb - (this.van ? 1.3 : 0)) / 2.6)));
      const x0 = this.van ? this.porteVue.x : F.x, z0 = this.van ? this.porteVue.z : F.z + 4;
      const cap0 = this.van ? this.capPorte : F.cap, d0 = this.van ? 11 : F.dist * .7, i0 = (this.van ? 32 : 30) * Math.PI / 180;
      C.x = x0 + (F.x - x0) * k; C.z = z0 + (F.z - z0) * k;
      C.cap = cap0 + angleVers(cap0, F.cap) * k; C.dist = d0 + (F.dist - d0) * k; C.inclinaison = i0 + (F.inclinaison - i0) * k;
      if (k > .3) this.dom?.classList.add('titre-parti');
    }
    if (enPlace === this.unites.length && t > deb + (this.van ? 4.1 : 2.8)) this.terminer();
    if (t > 14) this.terminer();
  }

  ecrireRadio(texte) {
    const r = this.dom?.querySelector('.radio'); if (!r) return;
    const l = document.createElement('div'); l.textContent = texte; r.appendChild(l);
    while (r.children.length > 2) r.firstChild.remove();
  }

  terminer() {
    if (this.fini) return; this.fini = true;
    const jeu = this.jeu, s3d = jeu.s3d;
    removeEventListener('keydown', this.passer, true); s3d.canvas.removeEventListener('pointerdown', this.passer);
    this.couperSirene?.(.4);
    if (this.van) { this.van.position.copy(this.posFin); this.van.quaternion.copy(this.quatFin); }
    this.unites.forEach((u, i) => { const c = this.cibles[i]; u.stop(); u.x = c.x; u.y = c.y; u.angle = u.cibleAngle = c.angle; u.racine.visible = true; u.mixer.stopAllAction(); u.anim = null; u.jouer(u.camp === 'chien' ? 'repos' : 'viser'); u.majVisuel(0); });
    Object.assign(s3d.cam, { x: this.camFin.x, z: this.camFin.z, dist: this.camFin.dist, cap: this.camFin.cap, inclinaison: this.camFin.inclinaison });
    document.querySelector('#mission')?.classList.remove('cinematique'); document.body.classList.remove('en-cinematique');
    if (this.dom) { this.dom.classList.remove('ouvert'); this.dom.classList.add('ferme'); setTimeout(() => this.dom.remove(), 700); }
    this.resoudre();
  }
}
