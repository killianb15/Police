// Une unité sur la carte (policier, chien, suspect, civil) : position, déplacement, animations.
import * as THREE from 'three';
import { M } from './config.js';

const UNE_FOIS = new Set(['aterre', 'enfoncer', 'lancer', 'menotte', 'reddition']);
const A_GENOUX = new Set(['panique', 'menotte', 'reddition']); // poses déjà agenouillées
const Q = new THREE.Quaternion(), AXE_X = new THREE.Vector3(1, 0, 0), AXE_Y = new THREE.Vector3(0, 1, 0);
const tourner = (os, angle) => { Q.setFromAxisAngle(AXE_X, angle); os.quaternion.premultiply(Q); };
let compteur = 0;

export class Unite {
  constructor({ id, camp, nom, x, y, rot = 0, modele, animations, pv = 100 }) {
    this.uid = ++compteur;
    this.id = id; this.camp = camp; this.nom = nom;
    this.x = x; this.y = y;
    this.angle = rot * Math.PI / 180; this.cibleAngle = this.angle;
    this.pv = this.pvMax = pv;
    this.chemin = []; this.course = false; this.vitesse = 1.35;
    this.etat = 'actif'; this.etourdi = 0;
    this.ordre = null; this.action = null;
    this.vu = camp === 'police' || camp === 'chien';
    // 3D
    this.racine = new THREE.Group(); this.racine.position.set(x * M, 0, y * M);
    this.modele = modele; this.racine.add(modele);
    this.mixer = new THREE.AnimationMixer(modele);
    this.clips = {}; for (const c of animations) this.clips[c.name] = this.mixer.clipAction(c);
    this.anim = null; this.majRotation();
    this.os = {}; modele.traverse(o => { if (o.isBone) this.os[o.name] = o; });
    this.accroupi = 0; this.cibleAccroupi = 0; // 0 debout → 1 accroupi derrière un abri
    this.recul = 0; this.reculDir = 0;         // à-coup quand une balle le touche
    this.blessures = { tete: 0, bras: 0, jambe: 0 };
  }
  // touché : le buste part en arrière, un peu sur le côté
  encaisser(force = 1) { this.recul = Math.min(1, this.recul + force * .7); this.reculDir = (Math.random() - .5) * .9; }
  get enMouvement() { return this.chemin.length > 0; }
  dist(o) { return Math.hypot(o.x - this.x, o.y - this.y); }
  angleVers(o) { return Math.atan2(o.y - this.y, o.x - this.x); }

  jouer(nom, vitesseAnim = 1) {
    if (!this.clips[nom]) nom = this.clips.repos ? 'repos' : Object.keys(this.clips)[0];
    const a = this.clips[nom];
    a.timeScale = vitesseAnim;
    if (this.anim === nom) return;
    const ancien = this.anim && this.clips[this.anim];
    a.reset();
    if (UNE_FOIS.has(nom)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    // déjà à genoux (otage paniqué) : on saute le moment où il s'agenouille, sinon il se relève puis se rassoit
    if (nom === 'reddition' && A_GENOUX.has(this.anim)) a.time = a.getClip().duration - .01;
    a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (ancien) ancien.crossFadeTo(a, .18, false);
    this.anim = nom;
  }
  // relance une animation jouée une seule fois (ex. coup de pied répété)
  rejouer(nom) { if (this.anim === nom) { this.clips[nom].reset().play(); } else this.jouer(nom); }

  allerVers(monde, x, y, course = false) {
    const c = monde.chemin(this.x, this.y, x, y);
    if (!c) return false;
    this.chemin = c; this.course = course; this.destination = { x, y }; this.tBloque = 0; this.suivi = null;
    return true;
  }
  stop() { this.chemin = []; }

  // déplacement le long du chemin ; renvoie false si le chemin est bloqué
  avancer(monde, dt, vitesse) {
    if (!this.chemin.length) return true;
    const p = this.chemin[0];
    const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy);
    const pas = vitesse * dt;
    // détection de blocage (coincé contre un autre personnage)
    if (this.suivi === p && d > this.dPrec - pas * .25) this.tBloque = (this.tBloque || 0) + dt; else this.tBloque = 0;
    this.suivi = p; this.dPrec = d;
    if (this.tBloque > 1.2) {
      const fin = this.chemin[this.chemin.length - 1];
      this.tBloque = 0; this.suivi = null; this.nbBlocages = (this.nbBlocages || 0) + 1;
      if (Math.hypot(fin.x - this.x, fin.y - this.y) < 1.4 || this.nbBlocages > 3) { this.chemin = []; this.nbBlocages = 0; return true; }
      const c = monde.chemin(this.x, this.y, fin.x, fin.y); if (c) this.chemin = c;
      return true;
    }
    if (d <= pas) { this.x = p.x; this.y = p.y; this.chemin.shift(); if (!this.chemin.length) this.nbBlocages = 0; }
    else {
      const nx = this.x + dx / d * pas, ny = this.y + dy / d * pas;
      if (!monde.pointLibre(nx, ny) && monde.pointLibre(this.x, this.y)) {
        // un obstacle est apparu (porte fermée) : on recalcule
        const fin = this.chemin[this.chemin.length - 1];
        const c = monde.chemin(this.x, this.y, fin.x, fin.y);
        if (!c) { this.chemin = []; return false; }
        this.chemin = c; return true;
      }
      this.x = nx; this.y = ny;
    }
    if (d > .05) this.cibleAngleMouvement = Math.atan2(dy, dx);
    return true;
  }
  tourner(dt, vitesse = 9) {
    let d = this.cibleAngle - this.angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const pas = vitesse * dt;
    this.angle += Math.abs(d) <= pas ? d : Math.sign(d) * pas;
  }
  majRotation() {
    // en marche, les jambes suivent le déplacement et le buste pivote vers la cible (au plus ~75°) :
    // sinon il marchait de côté ou à reculons avec une animation de marche vers l'avant
    let corps = this.angle, torsion = 0;
    if (this.chemin.length && this.cibleAngleMouvement != null && this.camp !== 'chien') {
      let d = this.angle - this.cibleAngleMouvement; d = Math.atan2(Math.sin(d), Math.cos(d));
      torsion = Math.max(-1.3, Math.min(1.3, d)); corps = this.angle - torsion;
    }
    this.torsion = (this.torsion || 0) + (torsion - (this.torsion || 0)) * .25; // lissé : pas d'à-coup du bassin
    corps = this.angle - this.torsion;
    this.modele.rotation.y = Math.atan2(Math.cos(corps), Math.sin(corps));
  }
  majVisuel(dt) {
    this.racine.position.set(this.x * M, 0, this.y * M);
    this.majRotation();
    // on retire les retouches de l'image précédente : si aucune animation ne réécrit un os,
    // elles s'additionneraient d'image en image (le personnage finissait par basculer, regard en l'air)
    if (this.retouches) { for (const [os, q, p] of this.retouches) { os.quaternion.copy(q); if (p) os.position.copy(p); } this.retouches.length = 0; }
    this.mixer.update(dt);
    this.poseProcedurale(dt);
  }
  // mémorise un os avant de le retoucher
  noter(os, pos = false) {
    if (!os) return;
    (this.retouches ||= []);
    if (!this.retouches.some(r => r[0] === os)) this.retouches.push([os, os.quaternion.clone(), pos ? os.position.clone() : null]);
  }
  // retouches par-dessus l'animation : accroupi (genoux pliés, bassin bas) et recul à l'impact
  poseProcedurale(dt) {
    const o = this.os; if (!o.hanches) return;
    this.accroupi += (this.cibleAccroupi - this.accroupi) * Math.min(1, dt * 8);
    this.recul = Math.max(0, this.recul - dt * 5);
    const a = this.accroupi;
    if (a > .01 && o.cuisse_G && o.tibia_G) {
      this.noter(o.hanches, true); this.noter(o.colonne); this.noter(o.torse);
      for (const c of ['G', 'D']) { this.noter(o['cuisse_' + c]); this.noter(o['tibia_' + c]); this.noter(o['pied_' + c]); }
      const t = .95 * a;
      o.hanches.position.y -= .85 * (1 - Math.cos(t));
      for (const c of ['G', 'D']) {
        tourner(o['cuisse_' + c], -t); tourner(o['tibia_' + c], 2 * t); if (o['pied_' + c]) tourner(o['pied_' + c], -t);
      }
      if (o.colonne) tourner(o.colonne, .3 * a);
      if (o.torse) tourner(o.torse, -.18 * a);
    }
    if (Math.abs(this.torsion || 0) > .01 && o.colonne) {
      // torsion du buste vers la cible (rotation autour de la verticale : moitié colonne, moitié torse)
      this.noter(o.colonne); this.noter(o.torse);
      Q.setFromAxisAngle(AXE_Y, -this.torsion * .5); o.colonne.quaternion.premultiply(Q);
      if (o.torse) o.torse.quaternion.premultiply(Q);
    }
    if (this.recul > .01 && o.torse) {
      // à-coup bref : le buste encaisse (≈ 15° au plus), la tête reste vers l'avant au lieu de partir vers le ciel
      this.noter(o.torse); this.noter(o.tete);
      const r = this.recul * this.recul;
      tourner(o.torse, -.26 * r); Q.setFromAxisAngle(AXE_Y, this.reculDir * r); o.torse.quaternion.premultiply(Q);
      if (o.tete) tourner(o.tete, .12 * r);
    }
  }
  // bouche du canon, en coordonnées monde
  bouche(cible) {
    const p = new THREE.Vector3();
    if (this.os.arme) { this.os.arme.getWorldPosition(p); } else p.set(this.x * M, 1.3, this.y * M);
    const d = new THREE.Vector3(Math.cos(this.angle), 0, Math.sin(this.angle));
    p.addScaledVector(d, .45);
    if (p.y < .9) p.y = 1.3;
    return p;
  }
  poitrine() { return new THREE.Vector3(this.x * M, this.camp === 'chien' ? .5 : (this.etat === 'aterre' || this.etat === 'mort' ? .25 : 1.25 - .35 * this.accroupi), this.y * M); }
  // point touché selon la zone (tete, torse, bras, jambe), en coordonnées monde
  pointTouche(zone) {
    if (this.camp === 'chien' || this.etat === 'aterre' || this.etat === 'mort') return this.poitrine();
    const h = { tete: 1.62, torse: 1.25, bras: 1.2, jambe: .55 }[zone] - (zone === 'jambe' ? .2 : .36) * this.accroupi;
    const lat = zone === 'bras' ? (Math.random() < .5 ? -.24 : .24) : (Math.random() - .5) * .12;
    return new THREE.Vector3((this.x + Math.sin(this.angle) * lat / M) * M, h, (this.y - Math.cos(this.angle) * lat / M) * M);
  }
}
