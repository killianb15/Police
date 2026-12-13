// Cœur du jeu : unités, IA, combat, portes, ordres, objectifs et score.
import * as THREE from 'three';
import { Monde } from './monde.js';
import { emprisesDepuisScene } from './emprises.js';
import { Unite } from './unites.js';
import { V3 } from './scene3d.js';
import { ARMES, EQUIPE, ENNEMIS, CIVILS, VITESSE, M } from './config.js';
import { MISSIONS } from './missions.js';
import { Sons } from './sons.js';
import { Intro } from './intro.js';
import { lireOptions } from './options.js';
const $menuFerme = () => { const m = typeof document !== 'undefined' && document.querySelector('#menu'); return !m || m.hidden; };

const alea = (a, b) => a + Math.random() * (b - a);
const choix = l => l[Math.floor(Math.random() * l.length)];
const ecartAngle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Jeu {
  constructor(s3d, hud, index, carte, mission = MISSIONS[carte.id || 'banque']) {
    Object.assign(this, { s3d, hud, index, carte, mis: mission });
    this.unites = []; this.police = []; this.ennemis = []; this.civils = []; this.chien = null;
    this.selection = []; this.grenades = []; this.charges = [];
    this.t = 0; this.pause = true; this.fini = false; this.demarre = false;
    this.tVision = 0; this.tFin = 0; this.dernierContact = -99;
    this.codeCoffre = false; this.objCoffre = false;
    this.stats = { civilsMorts: 0 };
    this.touches = new Set(); this.modeVisee = null;
    this.tops = 0; this.enchainer = false; // scènes : nombre de « top » donnés, ordre en cours d'ajout à la suite
    this.sons = new Sons();
    this.sons.ecouteur = () => ({ x: s3d.cam.lisse.x, z: s3d.cam.lisse.z, dist: s3d.cam.lisse.dist, cap: s3d.cam.lisse.cap });
  }

  // ---------- chargement ----------
  async chargerCarte() {
    const c = await this.s3d.chargerCarte(this.index.cartes[this.mis.carte].fichier);
    this.monde = new Monde(this.carte, emprisesDepuisScene(THREE, c, M));
    this.s3d.bornes = { x: this.carte.largeur * M + 2, z: this.carte.hauteur * M + 4 };
    const pivots = c.getObjectByName('portes');
    for (const p of this.monde.portes.values()) {
      p.pivot = pivots.getObjectByName(p.id); p.base = p.pivot.rotation.y; p.cibleRot = p.base; p.vitesseRot = 2;
    }
    for (const [x, y] of this.mis.storesFermes || []) { const b = this.monde.fenetres.get(`${x}_${y}`); if (b) b.store = true; }
    this.s3d.creerStores?.(this.monde.baies);
    this.s3d.activerBrouillard?.(this.monde.L, this.monde.H, this.monde.grille, this.carte.legende);
    this.postes = (this.mis.postesTir || []).map(p => ({ ...(this.monde.plusProcheLibre(p.x, p.y, 2) || p), nom: p.nom }));
    for (const p of this.postes) p.marque = this.s3d.posteTir?.(p.x, p.y);
    this.champ = new Uint8Array(this.monde.L * this.monde.H); this.explore = new Uint8Array(this.monde.L * this.monde.H);
    // précharge les modèles
    await Promise.all([...Object.values(this.index.personnages), this.index.equipements.grenade_flash, this.index.equipements.charge_breche].map(i => this.s3d.charger(i.fichier)));
  }
  async creer(id, camp, s, extra = {}) {
    const info = this.index.personnages[id];
    const { objet, animations } = await this.s3d.instancier(info.fichier);
    const u = new Unite({ id, camp, nom: extra.nom || info.nom, x: s.x, y: s.y, rot: s.rot || 0, modele: objet, animations, pv: extra.pv || 100 });
    Object.assign(u, extra);
    if (info.arme && ARMES[info.arme]) u.arme = { id: info.arme, ...ARMES[info.arme] };
    u.tirCD = 0;
    this.s3d.scene.add(u.racine); this.unites.push(u);
    return u;
  }
  // reglages.ennemis : { pv, precision, reaction } multiplicateurs (difficulté de la campagne)
  async demarrer(equipeIds, mods = null, reglages = {}) {
    this.mods = mods; const fe = { pv: 1, precision: 1, reaction: 1, ...reglages.ennemis };
    const sp = this.carte.apparitions;
    for (let k = 0; k < equipeIds.length; k++) {
      const id = equipeIds[k], m = mods?.[k];
      // en campagne : niveau et traits de l'agent modifient ses statistiques
      const spec = m ? { ...EQUIPE[id], vitesse: (EQUIPE[id].vitesse || 1) * m.vitesse, sommation: (EQUIPE[id].sommation || 0) + m.sommation, flash: EQUIPE[id].flash + (m.flashBonus || 0) } : EQUIPE[id];
      const u = await this.creer(id, 'police', sp.police[k], { nom: m ? m.nom : spec.nom, spec, pv: (spec.pv || 100) + (m ? m.pvBonus : 0), niveau: m?.niveau, traits: m?.traits });
      if (m && u.arme) u.arme.precision = Math.min(.98, u.arme.precision * m.precision);
      Object.assign(u, { bilan: { tirs: 0, touches: 0, abattus: 0, arretes: 0, soins: 0, degats: 0 }, file: [], roe: 'riposte', flash: spec.flash, charges: spec.charges, barricades: spec.barricades || 0, sommationCD: 0, voit: new Set(), touche: k + 1 });
      u.anneau = this.s3d.anneau(spec.accent); u.anneau.visible = false; u.racine.add(u.anneau);
      u.ligne = this.s3d.ligne(spec.accent);
      this.police.push(u);
      if (spec.chien) {
        this.chien = await this.creer('chien_k9', 'chien', { x: u.x + .7, y: u.y + .6, rot: -90 }, { nom: 'Rex', pv: 80, maitre: u, cd: 0, attaque: 0, tRepath: 0 });
      }
    }
    for (const [i, s] of sp.ennemis.entries()) {
      const pat = s.patrouille || this.mis.patrouilles?.[i];
      const spec = { ...ENNEMIS[s.id], reaction: ENNEMIS[s.id].reaction * fe.reaction, ...(pat ? { patrouille: pat } : {}), ...(s.chef ? { chef: true } : {}) };
      const e = await this.creer(s.id, 'ennemi', s, { nom: s.nom || spec.nom, spec, pv: Math.round(spec.pv * fe.pv), alerte: false, reaction: null, hostile: false, poste: { x: s.x, y: s.y }, attente: alea(1, 6) });
      if (e.arme) e.arme.precision = Math.min(.95, e.arme.precision * fe.precision);
      e.racine.visible = false; this.ennemis.push(e);
    }
    for (const s of sp.civils) {
      const c = await this.creer(s.id, 'civil', s, { nom: s.nom || CIVILS[s.id].nom, spec: { ...CIVILS[s.id], ...(s.code ? { code: true } : {}) } });
      c.etat = 'otage'; c.racine.visible = false; this.civils.push(c);
    }
    this.hud.initEquipe(this.police, this.chien);
    this.s3d.centrerSur(this.mis.camera.x, this.mis.camera.y + 1.6); this.s3d.cam.dist = this.mis.camera.dist;
    this.selectionner(this.police[0]);
    this.vision();
    this.demarre = true; this.pause = true;
    // arrivée sur les lieux (cinématique), seulement dans le vrai jeu (pas dans les tests sans rendu)
    if (this.s3d.renderer && typeof document !== 'undefined' && lireOptions().intro !== false) {
      try { this.intro = new Intro(this); await this.intro.promesse; } catch (e) { console.error(e); this.intro?.terminer?.(); }
      this.intro = null; this.vision();
    }
    this.message("La mission commence en pause : donnez vos premiers ordres puis appuyez sur Espace.", 'info');
    this.brancherControles();
  }

  // ---------- boucle ----------
  maj(dtReel) {
    // vitesse du jeu (ralenti ×0,5 à accéléré ×3) : la simulation avance par pas de 50 ms au plus
    const dt = this.demarre && !this.pause ? Math.min(dtReel, .05) * (this.vitesse || 1) : 0;
    if (this.intro) { // cinématique d'arrivée : la simulation attend
      this.intro.maj(Math.min(dtReel, .05)); this.s3d.fondreBrouillard?.(dtReel); this.hud.majEtiquettes(this); this.hud.maj(this);
      this.s3d.rendre(0, dtReel); return;
    }
    if (this.demarre) {
      this.deplacerCamera(dtReel);
      for (let reste = dt; reste > 1e-6; reste -= .05) this.simuler(Math.min(.05, reste));
      for (const u of this.unites) { this.choisirAnim(u); u.majVisuel(dt); }
      this.majPortes(dt);
      this.majGrenades(dt);
      this.majLignes();
      this.s3d.fondreBrouillard?.(dtReel);
      this.s3d.majStores?.(this.monde.baies, dtReel);
      this.hud.majEtiquettes(this);
      this.hud.maj(this);
    }
    this.s3d.rendre(dt, dtReel);
  }
  simuler(dt) {
    this.t += dt;
    if ((this.tVision -= dt) <= 0) { this.tVision = .2; this.vision(); }
    for (const u of this.police) this.majPolice(u, dt);
    if (this.chien) this.majChien(this.chien, dt);
    for (const e of this.ennemis) this.majEnnemi(e, dt);
    for (const c of this.civils) this.majCivil(c, dt);
    this.majCharges(dt);
    for (const u of this.unites) this.saigner(u);
    this.separer(dt);
    if ((this.tFin -= dt) <= 0) { this.tFin = .4; this.verifierFin(); }
  }

  // ---------- perception ----------
  vision() {
    const yeux = this.police.filter(p => p.etat === 'actif');
    if (this.champ) {
      this.monde.champVision(yeux.map(p => ({ x: p.x, y: p.y, portee: this.porteeVue(p) })), 24, this.champ);
      for (let i = 0; i < this.champ.length; i++) if (this.champ[i]) this.explore[i] = 1; else if (this.explore[i]) this.champ[i] = 2;
      this.s3d.majBrouillard?.(this.champ);
    }
    for (const p of this.police) p.voit.clear();
    for (const o of [...this.ennemis, ...this.civils]) {
      if (o.etat === 'sorti') continue;
      let vu = false;
      for (const p of yeux) {
        const d = p.dist(o);
        if (d < this.porteeVue(p) && (d < 1.3 || this.monde.ligneDeVue(p.x, p.y, o.x, o.y))) { vu = true; p.voit.add(o); }
      }
      if (vu) {
        if (!o.dejaVu && o.camp === 'ennemi' && o.etat === 'actif') this.message(`Suspect repéré : ${o.nom}.`, 'alerte');
        if (!o.dejaVu && o.camp === 'civil') this.message(`${o.nom} repéré${o.id === 'otage' ? 'e' : ''}.`, 'info');
        o.dejaVu = true; o.vuJusqua = this.t + 1;
        if (o.camp === 'ennemi' && o.etat === 'actif') this.dernierContact = this.t;
      }
      o.racine.visible = !!o.dejaVu && (o.camp === 'civil' || o.etat !== 'actif' || this.t < o.vuJusqua);
    }
    for (const u of [...this.police, ...this.ennemis]) this.majAbri(u);
    for (const e of this.ennemis) {
      e.visibles = [];
      if (e.etat !== 'actif' || e.etourdi > 0) continue;
      for (const p of yeux) {
        const d = e.dist(p);
        if (d > (e.alerte ? 20 : 11)) continue; // au calme, ils surveillent surtout leur zone
        if (!(e.alerte || d < 2.2 || ecartAngle(e.angle, e.angleVers(p)) < 1.05)) continue;
        if (this.monde.ligneDeVue(e.x, e.y, p.x, p.y)) e.visibles.push(p);
      }
    }
  }
  alerter(e) {
    if (e.alerte) return;
    e.alerte = true; e.alerteDepuis = this.t;
    if (e.spec.executeur && !this.avertiOtages && this.civils.some(c => (c.etat === 'otage' || c.etat === 'soumis') && e.dist(c) < 5)) {
      this.avertiOtages = true;
      this.message(`On entend ${e.nom.toLowerCase()} menacer un otage : faites vite !`, 'alerte');
    }
  }
  bruit(x, y, rayon, source) {
    for (const e of this.ennemis) {
      if (e.etat !== 'actif' || Math.hypot(e.x - x, e.y - y) > rayon) continue;
      this.alerter(e);
      if (source) e.dernierePos = { x: source.x, y: source.y }; else if (!e.dernierePos) e.dernierePos = { x, y };
    }
  }

  // ---------- policiers ----------
  majPolice(u, dt) {
    if (u.etat === 'aterre') { u.stop(); return; }
    u.tirCD -= dt; u.sommationCD -= dt;
    if (u.etourdi > 0) { u.etourdi -= dt; u.stop(); u.action = null; u.cible = null; return; }
    if (u.action) {
      u.action.t = (u.action.t || 0) + dt;
      if (u.action.regard) u.cibleAngle = u.angleVers(u.action.regard);
      if (u.action.t >= u.action.duree) { const a = u.action; u.action = null; a.fin && a.fin(); }
    } else if (u.ordre) this.executerOrdre(u, dt);
    if (!u.action && u.chemin.length) {
      const v = (u.course ? VITESSE.course : VITESSE.marche) * (u.spec.vitesse || 1) * this.facteurVitesse(u);
      if (!u.avancer(this.monde, dt, v)) { this.message(`${u.nom} : le passage est bloqué.`, 'info'); u.ordre = null; }
    }
    if (!u.ordre && !u.action && !u.chemin.length && u.file.length) this.etapeSuivante(u);
    const poste = !u.chemin.length && this.postes?.find(p => Math.hypot(p.x - u.x, p.y - u.y) < .75) || null;
    if (poste !== u.posteTir) { if (u.posteTir?.marque) this.s3d.marquerPoste?.(u.posteTir.marque, false); if (poste?.marque) this.s3d.marquerPoste?.(poste.marque, true); }
    if (poste && !u.posteTir) this.hud.bulle(u, u.spec.role === "Tireur d'élite" ? 'En position, je couvre.' : 'En position.', this.t);
    u.posteTir = poste;
    u.cible = this.choisirCible(u);
    if (u.cible && !u.action && !u.course) {
      u.cibleAngle = u.angleVers(u.cible);
      if (ecartAngle(u.angle, u.cibleAngle) < .2) this.tirer(u, u.cible);
    } else if (u.chemin.length && u.cibleAngleMouvement != null) u.cibleAngle = u.cibleAngleMouvement;
    u.tourner(dt);
    this.sommationsAuto(u);
    // sous le feu, sans ordre et à découvert : il cherche un abri tout proche
    if (!u.ordre && !u.action && !u.chemin.length && !u.file.length && !u.posteTir && !u.abri
      && this.t - Math.max(u.tTouche ?? -9, u.tVise ?? -9) < 1 && this.t - (u.tAutoAbri ?? -99) > 6) {
      u.tAutoAbri = this.t;
      if (this.allerAbri(u, 2.5)) this.hud.bulle(u, choix(['Je me mets à couvert !', 'À couvert !', 'Contact ! Je me planque !']), this.t);
    }
  }
  // poste de tir : le tireur d'élite y gagne beaucoup de portée, les autres un peu
  portee(u) { return u.arme.portee + (u.posteTir ? (u.arme.id === 'precision' ? 10 : 4) : 0); }
  porteeVue(u) { return u.posteTir ? 32 : 24; }
  choisirCible(u) {
    const ok = e => e.camp === 'ennemi' && e.etat === 'actif' && u.voit.has(e) && u.dist(e) <= this.portee(u);
    if (u.cibleDesignee) {
      const c = u.cibleDesignee;
      if (c.etat !== 'actif') u.cibleDesignee = null; else if (ok(c)) return c;
    }
    if (u.roe === 'retenue') return null;
    let best = null, bd = Infinity;
    for (const e of this.ennemis) {
      if (!ok(e) || e.etourdi > 0) continue;
      if (u.roe === 'riposte' && !e.hostile) continue;
      const d = u.dist(e); if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  sommationsAuto(u) {
    if (u.sommationCD > 0 || u.action || u.etourdi > 0 || this.t - (this.tSommation ?? -9) < 1.5) return;
    const vus = [...u.voit];
    const susp = vus.filter(o => o.camp === 'ennemi' && o.etat === 'actif' && u.dist(o) < 10 && this.t - (o.derniereSommation ?? -9) > 3);
    const civ = vus.filter(o => o.camp === 'civil' && o.etat === 'otage' && u.dist(o) < 10 && this.t - (o.derniereSommation ?? -9) > 3);
    if (!susp.length && !civ.length) return;
    this.sommation(u, susp, civ, 0);
  }
  sommation(u, susp, civ, bonus) {
    u.sommationCD = 3.5; this.tSommation = this.t;
    this.hud.bulle(u, susp.length ? choix(['Police ! Lâchez votre arme !', 'Police ! À terre, tout de suite !', 'Police ! Les mains en l\'air !']) : choix(['Police ! Restez à terre !', 'Police ! On vient vous chercher !']), this.t);
    for (const e of susp) { e.derniereSommation = this.t; e.reponse = { t: .6, bonus: (u.spec.sommation || 0) + bonus - .03 * Math.max(0, u.dist(e) - 4) }; }
    for (const c of civ) { c.derniereSommation = this.t; c.reponse = { t: .8 }; }
  }
  badgeChef(c) {
    if (c.spec.chef && !this.codeCoffre) { this.codeCoffre = true; this.message(this.mis.codeChef, 'bon'); }
  }
  repondreSommation(e, bonus) {
    if (e.etat !== 'actif') return;
    const voyeurs = this.police.filter(p => p.voit.has(e)).length;
    let p = e.spec.moral + bonus + (e.etourdi > 0 ? .4 : 0) + (e.pv < e.pvMax * .5 ? .2 : 0) + .04 * Math.max(0, voyeurs - 1) - (e.aTire ? .1 : 0) - (e.rebelle ? .15 : 0); // un rebelle se laisse moins prendre deux fois
    if (this.chien && this.chien.etat === 'actif' && this.chien.dist(e) < 4) p += .1;
    p = Math.max(.03, Math.min(.95, p));
    if (Math.random() < p) this.seRendre(e);
    else {
      this.alerter(e);
      if (e.etourdi <= 0) this.hud.bulle(e, choix(['Jamais !', 'Reculez ou je tire !', "Vous ne m'aurez pas !", 'Dégagez !']), this.t);
      if (e.reaction == null) e.reaction = e.spec.reaction * .8;
    }
  }
  seRendre(e) {
    e.etat = 'reddition'; e.stop(); e.cible = null; e.reponse = null;
    this.hud.bulle(e, choix(['Ne tirez pas ! Je me rends !', "D'accord, d'accord ! Je me rends !", 'Je lâche mon arme !']), this.t);
    this.message(`${e.nom} se rend. Menottez-le !`, 'bon');
    for (const p of this.police) if (p.cibleDesignee === e) p.cibleDesignee = null;
    e.agitation = 0; e.agite = false;
  }
  // Un suspect qui s'est rendu mais n'est pas menotté reste dangereux : s'il n'est plus surveillé
  // (aucun policier proche ne le voit), il s'agite, puis reprend son arme. Le surveiller le calme peu à peu.
  majReddition(e, dt) {
    const garde = this.police.some(p => p.etat === 'actif' && p.voit.has(e) && p.dist(e) < 5);
    const seuil = 10 + 12 * e.spec.moral - (e.rebelle ? 3 : 0); // secondes sans surveillance avant de tenter quelque chose
    if (garde) { e.agitation = Math.max(0, (e.agitation || 0) - dt * .6); if (e.agite && e.agitation < seuil * .4) e.agite = false; return; }
    e.agitation = (e.agitation || 0) + dt;
    if (!e.agite && e.agitation > seuil * .6) {
      e.agite = true;
      this.hud.bulle(e, choix(['Ils me surveillent plus…', 'Mon arme est juste là…', "Faut que je me tire d'ici…"]), this.t);
      if (!e.averti) { e.averti = true; this.message(`${e.nom} s'agite : il n'est pas menotté et personne ne le surveille !`, 'alerte'); }
    }
    if (e.agitation > seuil && Math.random() < dt * .5) this.seRebeller(e);
  }
  seRebeller(e) {
    e.etat = 'actif'; e.rebelle = true; e.agite = false; e.agitation = 0; e.averti = false;
    e.alerte = false; this.alerter(e); e.reaction = e.spec.reaction * .5; e.tirCD = 0;
    this.hud.bulle(e, choix(["Vous croyiez m'avoir ?!", 'Je retournerai pas en taule !', 'Surprise, les flics !']), this.t);
    this.message(`${e.nom} a repris son arme !`, 'mauvais');
    this.bruit(e.x, e.y, 6, null);
  }

  // ---------- combat ----------
  facteurVitesse(u) { return Math.max(.55, 1 - .18 * (u.blessures?.jambe || 0)); }
  facteurPrecision(u) { return Math.max(.6, 1 - .12 * (u.blessures?.bras || 0)); }
  // zone touchée : derrière un abri, les jambes sont cachées
  zoneTouchee(abrite) {
    const r = Math.random();
    if (abrite) return r < .2 ? 'tete' : r < .75 ? 'torse' : 'bras';
    return r < .1 ? 'tete' : r < .6 ? 'torse' : r < .8 ? 'bras' : 'jambe';
  }
  tirer(u, cible, force = false) {
    if (u.tirCD > 0 || !u.arme) return;
    const a = u.arme, d = u.dist(cible), portee = this.portee(u);
    if (d > portee && !force) return;
    u.rafale = (u.rafale || 0) + 1;
    u.tirCD = a.cadence * alea(.9, 1.15);
    if (a.rafale && u.rafale % a.rafale === 0) u.tirCD += a.cadence * 3 + (u.camp === 'ennemi' ? .35 : .15);
    u.dernierTir = this.t;
    let p = a.precision * (d < portee * .4 ? 1 : 1 - .5 * (d - portee * .4) / (portee * .6));
    if (u.posteTir) p = Math.min(.99, p * 1.12);
    if (cible.posteTir) p *= .5; // à couvert sur un poste de tir
    if (u.chemin.length) p *= u.course ? .3 : .72;
    if (cible.chemin && cible.chemin.length && cible.course) p *= .8;
    p *= this.facteurPrecision(u);
    const couv = this.monde.couverture(u.x, u.y, cible.x, cible.y);
    const abrite = couv < 1 && cible.accroupi > .5; // accroupi derrière l'abri : on ne voit que la tête et les épaules
    p *= couv * (abrite ? .65 : 1);
    if (u.accroupi > .5) p *= .92; // tire en se découvrant à peine
    if (cible.etourdi > 0) p = Math.min(.98, p * 1.15);
    if (u.camp === 'ennemi') p *= .82;
    const touche = force || Math.random() < p;
    if (u.bilan) { u.bilan.tirs++; if (touche) u.bilan.touches++; }
    const depart = u.bouche();
    let arrivee;
    if (touche) {
      const zone = u.execution ? 'tete' : this.zoneTouchee(abrite);
      arrivee = cible.pointTouche(zone);
      this.degats(cible, u.execution ? 999 : a.degats * alea(.8, 1.2), u, zone, arrivee.clone().sub(depart).normalize());
    } else {
      // la balle passe à côté et continue jusqu'au décor (mur, meuble, sol, l'abri de la cible…)
      const vise = cible.poitrine(), dir = vise.clone().sub(depart).normalize();
      const ecart = vise.add(new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(alea(-.6, .6)));
      ecart.y = Math.max(.15, ecart.y + alea(-.7, .35));
      const d2 = ecart.sub(depart).normalize(), loin = depart.clone().addScaledVector(d2, depart.distanceTo(vise) + 14);
      const h = this.s3d.lancerRayon(depart, loin);
      if (h) { arrivee = h.point; this.s3d.impactSurface(h.point, h.normal, h.matiere); this.sons.impact(h.matiere, h.point); } else arrivee = loin;
      this.balleePerdue(u, cible, arrivee, a);
      if (cible.camp !== 'civil') { cible.tVise = this.t; if (Math.random() < .5) this.sons.passage(cible.poitrine()); }
    }
    this.briserSurTrajet(u, depart, arrivee);
    this.s3d.tir(depart, arrivee, u.camp === 'police', a.id);
    this.sons.tir(a.id, depart, u.camp);
    this.bruit(u.x, u.y, a.bruit, u.camp === 'police' ? u : null);
    if (u.camp === 'ennemi' && (cible.camp === 'police' || cible.camp === 'chien')) { u.aTire = true; u.hostile = true; }
  }
  balleePerdue(u, cible, arrivee, a) {
    const bx = arrivee.x / M, by = arrivee.z / M;
    for (const c of this.civils) {
      if (c === cible || c.etat === 'mort' || c.etat === 'sorti') continue;
      const dx = bx - u.x, dy = by - u.y, L2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((c.x - u.x) * dx + (c.y - u.y) * dy) / L2));
      const d = Math.hypot(u.x + dx * t - c.x, u.y + dy * t - c.y);
      if (d < .4 && t > .1 && Math.random() < .3 && this.monde.ligneDeVue(u.x, u.y, c.x, c.y)) { this.degats(c, a.degats * .8, u, this.zoneTouchee(false)); return; }
    }
  }
  // zone : partie du corps touchée par une balle (null pour une explosion, une morsure) ; dir : sens de la balle (Vector3)
  degats(c, n, source, zone = null, dir = null) {
    if (c.etat === 'mort' || c.etat === 'aterre' || c.etat === 'sorti') return;
    dir ||= source ? new THREE.Vector3(c.x - source.x, 0, c.y - source.y).normalize() : new THREE.Vector3(Math.random() - .5, 0, Math.random() - .5).normalize();
    let bloque = false;
    if (zone) n *= { tete: c.camp === 'police' ? 1.3 : 1.7, torse: 1, bras: .65, jambe: .7 }[zone];
    if (c.camp === 'police') {
      n *= .8;
      if (c.spec.bouclier && source && zone && ecartAngle(c.angle, c.angleVers(source)) < 1.1 && !c.action) {
        // la balle s'écrase sur le bouclier balistique
        const pos = c.poitrine().addScaledVector(dir, -.45);
        this.s3d.impactSurface(pos, dir.clone().negate(), 'metal'); this.sons.impact('metal', pos);
        n *= .1; zone = null; bloque = true;
      }
    }
    c.pv -= n; c.dernierDegat = performance.now(); c.tTouche = this.t;
    if (c.bilan) c.bilan.degats += Math.round(n);
    if (bloque) c.encaisser(.25);
    else if (zone) {
      const pos = c.pointTouche(zone);
      this.s3d.impactChair(pos, dir, n > 40 ? 1.6 : 1); this.sons.impact('chair', pos);
      this.s3d.blessure?.(c, pos, dir, n > 40 ? 1.6 : 1);
      c.encaisser(n > 40 ? 1.3 : .8);
      if (c.pv > 0 && zone !== 'torse') {
        c.blessures[zone]++;
        if (c.camp === 'police' && this.t - (c.tMsgBlessure ?? -9) > 3) {
          c.tMsgBlessure = this.t;
          this.message(`${c.nom} touché ${{ jambe: 'à la jambe : il se déplace moins vite', bras: 'au bras : il vise moins bien', tete: 'à la tête : le casque a tenu' }[zone]}.`, 'alerte');
        }
      }
    } else { this.s3d.goutte(c.x, c.y); c.encaisser(.6); }
    if (c.pv <= 0) { this.s3d.flaque(c.x, c.y, c.camp === 'chien' ? .5 : .75 + Math.random() * .35); this.sons.chute(V3(c.x, c.y)); }
    if (c.camp === 'police') {
      if (c.pv <= 0) {
        c.pv = 0; c.etat = 'aterre'; c.ordre = null; c.file = []; c.action = null; c.stop(); c.cible = null;
        this.message(`${c.nom} est à terre !${this.police.some(p => p.spec.soin && p.etat === 'actif') ? ' Le médecin peut le relever.' : ''}`, 'mauvais');
      }
    } else if (c.camp === 'ennemi') {
      this.alerter(c);
      if (source) c.dernierePos = { x: source.x, y: source.y };
      if (c.pv <= 0) {
        c.pv = 0; c.etat = 'mort'; c.stop(); c.reponse = null;
        if (source?.bilan) source.bilan.abattus++; else if (source?.maitre?.bilan) source.maitre.bilan.abattus++;
        this.message(`${c.nom} neutralisé.`, 'info'); this.badgeChef(c);
        for (const p of this.police) if (p.cibleDesignee === c) p.cibleDesignee = null;
      } else if (c.etat === 'actif' && c.pv < c.pvMax * .4 && Math.random() < .3) this.seRendre(c);
    } else if (c.camp === 'civil') {
      if (c.pv <= 0) {
        c.pv = 0; c.etat = 'mort'; c.stop(); c.racine.visible = true; c.dejaVu = true;
        this.stats.civilsMorts++;
        this.message(`${c.nom} a été tué${c.id === 'otage' ? 'e' : ''} !`, 'mauvais');
      } else if (c.etat === 'otage') c.etat = 'soumis';
    } else if (c.camp === 'chien' && c.pv <= 0) {
      c.pv = 0; c.etat = 'aterre'; c.stop(); this.message('Rex est blessé et hors de combat.', 'mauvais');
    }
  }

  // un blessé qui se déplace laisse une traînée de gouttes
  saigner(u) {
    if (u.etat === 'sorti' || u.pv >= u.pvMax * .5 || u.pv <= 0) return;
    const p = u.dernierSang ||= { x: u.x, y: u.y };
    if (Math.hypot(u.x - p.x, u.y - p.y) > (u.pv < u.pvMax * .25 ? .35 : .7)) { u.dernierSang = { x: u.x, y: u.y }; if (u.racine.visible) this.s3d.goutte(u.x, u.y); }
  }

  // ---------- couverture ----------
  // suspects armés vus récemment : ceux dont un policier doit se protéger
  menaces(u) {
    if (u.camp === 'ennemi') return u.cible ? [u.cible] : u.alerte && u.dernierePos ? [u.dernierePos] : [];
    return this.ennemis.filter(e => e.etat === 'actif' && e.dejaVu && (e.alerte || e.hostile) && this.t - (e.vuJusqua ?? -99) < 6);
  }
  // à l'arrêt, un objet le protège-t-il de la menace la plus proche ? (il s'accroupit alors derrière)
  majAbri(u) {
    u.abri = null;
    if (u.etat !== 'actif' || u.chemin.length || u.etourdi > 0) return;
    const ms = this.menaces(u); if (!ms.length) return;
    let m0 = ms[0]; for (const m of ms) if (Math.hypot(m.x - u.x, m.y - u.y) < Math.hypot(m0.x - u.x, m0.y - u.y)) m0 = m;
    const f = this.monde.couverture(m0.x, m0.y, u.x, u.y);
    if (f < 1) u.abri = { f, haute: f <= .4 };
  }
  abriLibre(a, u) {
    const camp = u.camp === 'ennemi' ? this.ennemis : this.police;
    if (camp.some(o => o !== u && o.abriVise === a && o.etat === 'actif')) return false;
    return !this.unites.some(o => o !== u && o.etat !== 'mort' && o.etat !== 'sorti' && o.racine.visible !== false && Math.hypot(o.x - a.x, o.y - a.y) < .5);
  }
  // abris classés du meilleur au moins bon : protégés des menaces, d'où l'on peut riposter, pas trop loin
  chercherAbri(u, rayon = 6, menaces = this.menaces(u), centre = u) {
    if (!menaces.length) menaces = [{ x: u.x + Math.cos(u.angle) * 8, y: u.y + Math.sin(u.angle) * 8 }]; // rien de connu : on se protège devant soi
    const L = [];
    for (const a of this.monde.abris) {
      const d = Math.hypot(a.x - centre.x, a.y - centre.y); if (d > rayon || !this.abriLibre(a, u)) continue;
      let prot = 0, vue = 0, trop = false;
      for (const m of menaces) {
        const lv = this.monde.ligneDeVue(m.x, m.y, a.x, a.y);
        prot += lv ? 1 - this.monde.couverture(m.x, m.y, a.x, a.y) : .5;
        if (lv) vue++;
        if (Math.hypot(m.x - a.x, m.y - a.y) < 2) trop = true;
      }
      prot /= menaces.length;
      if (prot < .3) continue;
      L.push({ a, s: prot * 4 + (vue ? .6 : 0) - Math.hypot(a.x - u.x, a.y - u.y) * .3 - (trop ? 2.5 : 0) });
    }
    return L.sort((p, q) => q.s - p.s).map(p => p.a);
  }
  allerAbri(u, rayon = 6) {
    for (const a of this.chercherAbri(u, rayon).slice(0, 4)) {
      u.ordre = { type: 'aller' };
      if (u.allerVers(this.monde, a.x, a.y, Math.hypot(a.x - u.x, a.y - u.y) > 1.5)) { u.abriVise = a; this.s3d.marqueur(a.x, a.y, '#6fdc8c'); return true; }
      u.ordre = null;
    }
    return false;
  }
  ordreCouvert() {
    const sel = this.selectionActive(); if (!sel.length) return;
    let n = 0;
    for (const u of sel) {
      if (this.enchainer) { this.ajouterEtape(u, { type: 'couvert' }); n++; continue; }
      this.annulerTout(u);
      if (this.allerAbri(u)) { n++; this.hud.bulle(u, choix(['À couvert !', 'Je me mets à l\'abri.', 'Je me planque !']), this.t); }
    }
    if (this.enchainer) return this.message('Étape ajoutée : se mettre à couvert.', 'info');
    if (n < sel.length) this.message(n ? 'Certains équipiers n\'ont pas trouvé d\'abri à portée.' : 'Aucun abri à portée (bureau, comptoir, véhicule, pilier…). Déployez une barricade (N).', 'info');
  }
  // abri le plus proche d'un point (pour « coller » un ordre de déplacement à un abri)
  abriProche(x, y, rayon, u) {
    let best = null, bd = rayon;
    for (const a of this.monde.abris) { const d = Math.hypot(a.x - x, a.y - y); if (d < bd && this.abriLibre(a, u)) { bd = d; best = a; } }
    return best;
  }
  viserBarricade() {
    const u = this.selectionActive().find(u => u.barricades > 0);
    if (!u) { this.message(this.police.some(p => p.barricades > 0) ? 'Sélectionnez un équipier qui porte une barricade (le bouclier, le technicien).' : 'Plus de barricade disponible.', 'info'); return; }
    this.modeVisee = { lanceur: u, type: 'barricade' };
    this.message(`${u.nom} : cliquez où déployer la barricade (elle protège du côté opposé à l'équipier). Échap pour annuler.`, 'info');
  }
  // panneau orienté face à la direction de l'équipier : horizontal si l'on vient du nord ou du sud
  empriseBarricade(u, x, y) {
    const horiz = Math.abs(y - u.y) >= Math.abs(x - u.x);
    return horiz ? { x0: x - .46, x1: x + .46, y0: y - .18, y1: y + .18, horiz } : { x0: x - .18, x1: x + .18, y0: y - .46, y1: y + .46, horiz };
  }
  deployerBarricade(u, x, y) {
    if (u.barricades <= 0) return;
    const e = this.empriseBarricade(u, x, y);
    const gene = this.unites.some(o => o.etat !== 'sorti' && o.x > e.x0 - .3 && o.x < e.x1 + .3 && o.y > e.y0 - .3 && o.y < e.y1 + .3);
    if (!this.monde.zoneLibre(e.x0, e.y0, e.x1, e.y1) || gene) { this.message('Pas assez de place pour la barricade ici.', 'info'); return; }
    u.barricades--;
    this.s3d.barricade(x, y, e.horiz);
    this.monde.ajouterEmprise({ type: 'barricade', couverture: 'haute', bloque: true, hauteur: 1.1, x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1 });
    this.sons.metal(V3(x, y)); this.bruit(x, y, 4, u);
    this.hud.bulle(u, 'Barricade en place !', this.t);
    // l'équipier se poste derrière
    const sx = Math.sign(u.x - x) || 1, sy = Math.sign(u.y - y) || 1;
    const q = this.monde.plusProcheLibre(e.horiz ? x : x + sx * .75, e.horiz ? y + sy * .75 : y, 1);
    if (q) { u.ordre = { type: 'aller' }; if (!u.allerVers(this.monde, q.x, q.y)) u.ordre = null; }
  }

  // ---------- suspects ----------
  majEnnemi(e, dt) {
    if (e.etat === 'mort' || e.etat === 'menotte') return;
    if (e.reponse && (e.reponse.t -= dt) <= 0) { const b = e.reponse.bonus; e.reponse = null; this.repondreSommation(e, b); }
    if (e.etat === 'reddition') { e.stop(); this.majReddition(e, dt); return; }
    e.tirCD -= dt;
    if (e.etourdi > 0) {
      e.etourdi -= dt; e.stop(); e.cible = null;
      if (e.etourdi <= 0) { this.alerter(e); e.reaction = e.spec.reaction * .6; }
      return;
    }
    const vis = (e.visibles || []).filter(p => p.etat === 'actif');
    if (vis.length) {
      let c = vis[0]; for (const p of vis) if (e.dist(p) < e.dist(c)) c = p;
      if (!e.alerte) {
        this.alerter(e);
        this.hud.bulle(e, choix(['Les flics !', 'Police !', 'On a de la visite !']), this.t);
        this.bruit(e.x, e.y, 8, c);
      }
      e.cible = c; e.dernierePos = { x: c.x, y: c.y }; e.perdu = 0;
      if (e.versAbri && !e.chemin.length) e.versAbri = false;
      if (!e.versAbri) e.stop();
      if (e.reaction == null) e.reaction = e.spec.reaction * alea(.8, 1.3);
      // à découvert face à la police : il court se mettre à l'abri près de lui (sans lâcher les otages)
      if (!e.versAbri && !e.abri && e.etat === 'actif' && this.t - (e.tAbri ?? -99) > 4 && Math.random() < dt * 1.5) {
        e.tAbri = this.t;
        const garde = e.spec.executeur || e.role === 'garde';
        const ab = this.chercherAbri(e, e.spec.executeur ? 1.6 : garde ? 2.2 : 3.5, [c], garde ? e.poste : e);
        if (ab.length && e.allerVers(this.monde, ab[0].x, ab[0].y, true)) {
          e.versAbri = true; e.abriVise = ab[0];
          if (Math.random() < .4) this.hud.bulle(e, choix(['Planquez-vous !', 'À couvert !', 'Couvrez-moi !']), this.t);
        }
      }
      if (!e.reponse) e.reaction -= dt; // hésite pendant une sommation
      e.cibleAngle = e.angleVers(c);
      if (e.reaction <= 0 && ecartAngle(e.angle, e.cibleAngle) < .25) this.tirer(e, c);
    } else {
      e.cible = null; e.perdu = (e.perdu || 0) + dt; e.versAbri = false;
      if (e.perdu > 2.5) e.reaction = null;
      if (e.alerte && e.dernierePos) this.chercher(e, dt);
      else if (e.spec.patrouille) this.patrouiller(e, dt);
      else this.roder(e, dt);
      if (e.spec.executeur && e.alerte && this.t - e.alerteDepuis > 14) {
        e.tExec = (e.tExec ?? 4) - dt;
        if (e.tExec <= 0) {
          e.tExec = 9;
          const o = this.civils.find(c => (c.etat === 'otage' || c.etat === 'soumis') && e.dist(c) < 5 && this.monde.ligneDeVue(e.x, e.y, c.x, c.y));
          if (o && Math.random() < .35) {
            this.hud.bulle(e, "Vous l'aurez voulu !", this.t);
            e.cibleAngle = e.angle = e.angleVers(o); e.tirCD = 0; e.execution = true; this.tirer(e, o, true); e.execution = false;
          }
        }
      }
    }
    if (e.chemin.length) { e.avancer(this.monde, dt, VITESSE.ennemi * (e.course ? 1.5 : e.lent ? .6 : 1) * this.facteurVitesse(e)); if (e.cibleAngleMouvement != null && !e.cible) e.cibleAngle = e.cibleAngleMouvement; }
    e.tourner(dt, 6);
  }
  // au calme : fait les cent pas autour de son poste, sans quitter sa pièce
  roder(e, dt) {
    if (e.chemin.length || (e.attente -= dt) > 0) return;
    e.attente = alea(4, 9);
    const r = e.spec.executeur ? 1.2 : 2.8, zone = this.monde.zone(e.poste.x, e.poste.y);
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r;
      const x = e.poste.x + Math.cos(a) * d, y = e.poste.y + Math.sin(a) * d;
      if (this.monde.zone(x, y) !== zone || !this.monde.pointLibre(x, y)) continue;
      if (e.allerVers(this.monde, x, y)) { e.lent = true; return; }
    }
    e.cibleAngle = Math.random() * Math.PI * 2; // reste sur place et regarde ailleurs
  }
  // alerté sans contact : les « chasseurs » vont voir là où ils ont vu ou entendu la police, puis fouillent autour ;
  // les « gardiens » (et ceux qui tiennent les otages) restent à leur poste, l'arme pointée vers la menace
  chercher(e, dt) {
    e.role ||= e.spec.executeur || e.spec.chef || Math.random() < .4 ? 'garde' : 'chasse';
    // alertés, ils baissent les stores près d'eux pour aveugler la police (une fois chacun)
    if (!e.aFerme && Math.random() < dt * .35) {
      const b = this.monde.baies.find(b => !b.store && !b.brisee && this.monde.coteFenetre(b, e.x, e.y) === this.monde.coteInterieur(b) && b.tuiles.some(t => Math.hypot(t.x + .5 - e.x, t.y + .5 - e.y) < 2.6));
      if (b) { b.store = true; e.aFerme = true; this.hud.bulle(e, 'Baissez les stores !', this.t); }
    }
    const d = e.dernierePos; e.lent = false;
    if (e.role === 'garde' || e.perdu < 1.2) {
      if (!e.chemin.length && Math.hypot(e.x - e.poste.x, e.y - e.poste.y) > 1.5) e.allerVers(this.monde, e.poste.x, e.poste.y);
      else if (!e.chemin.length) { e.stop(); e.cibleAngle = e.angleVers(d); }
      return;
    }
    if (e.fouille?.pos !== d) e.fouille = { pos: d, n: 0, t: 0, arrive: false };
    const f = e.fouille;
    if (e.chemin.length) return;
    if (!f.arrive) { f.arrive = true; if (Math.hypot(e.x - d.x, e.y - d.y) > 1 && e.allerVers(this.monde, d.x, d.y, f.n === 0 && e.perdu < 4)) return; }
    if ((f.t += dt) < 2.5) { e.cibleAngle += dt * 1.6; return; } // regarde autour
    f.t = 0;
    if (++f.n > 3) { e.dernierePos = null; e.fouille = null; e.attente = 0; return; } // rien trouvé : retour au poste
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 2.5, x = d.x + Math.cos(a) * r, y = d.y + Math.sin(a) * r;
      if (this.monde.pointLibre(x, y) && this.monde.ligneDeVue(d.x, d.y, x, y) && e.allerVers(this.monde, x, y)) return;
    }
  }
  patrouiller(e, dt) {
    if (e.chemin.length) return;
    if ((e.attente = (e.attente ?? 0) - dt) > 0) return;
    e.iPat = ((e.iPat ?? 0) + 1) % e.spec.patrouille.length;
    const [x, y] = e.spec.patrouille[e.iPat];
    e.allerVers(this.monde, x, y); e.attente = 2.5;
  }

  // ---------- civils ----------
  majCivil(c, dt) {
    if (c.etat === 'mort' || c.etat === 'sorti') return;
    if (c.reponse && (c.reponse.t -= dt) <= 0) {
      c.reponse = null;
      if (c.etat === 'otage') {
        const menace = this.ennemis.some(e => e.etat === 'actif' && e.etourdi <= 0 && e.dist(c) < 5 && this.monde.ligneDeVue(e.x, e.y, c.x, c.y));
        if (!menace) { c.etat = 'soumis'; this.hud.bulle(c, choix(["D'accord, d'accord !", 'Aidez-nous !', 'Ne tirez pas !']), this.t); }
        else this.hud.bulle(c, 'Je ne peux pas, il va me tuer !', this.t);
      }
    }
    if (c.etourdi > 0) { c.etourdi -= dt; c.stop(); return; }
    if (c.etat === 'securise') {
      if (c.chemin.length) { c.avancer(this.monde, dt, VITESSE.civil); c.course = true; if (c.cibleAngleMouvement != null) c.cibleAngle = c.cibleAngleMouvement; }
      else if (c.sortie && Math.hypot(c.x - c.sortie.x, c.y - c.sortie.y) < .8) { c.etat = 'sorti'; c.racine.visible = false; }
      else if ((c.tSortie = (c.tSortie ?? 0) - dt) <= 0) { c.tSortie = 2; this.evacuer(c); }
    }
    c.tourner(dt);
  }
  evacuer(c) {
    for (const s of this.mis.sorties) if (c.allerVers(this.monde, s.x, s.y, true)) { c.sortie = s; return true; }
    return false;
  }

  // ---------- chien ----------
  majChien(d, dt) {
    if (d.etat === 'aterre') return;
    const m = d.maitre; d.cd -= dt;
    if (d.attaque > 0) { d.attaque -= dt; if (d.attaque <= 0) d.cibleChien = null; return; }
    if (!d.cibleChien && d.cd <= 0 && m.etat === 'actif') {
      const e = this.ennemis.find(e => e.etat === 'actif' && e.etourdi <= 0 && e.racine.visible && d.dist(e) < 6 && this.monde.ligneDeVue(d.x, d.y, e.x, e.y));
      if (e) { d.cibleChien = e; this.hud.bulle(m, 'Rex, attaque !', this.t); }
    }
    if (d.cibleChien) {
      const e = d.cibleChien;
      if (e.etat !== 'actif') d.cibleChien = null;
      else if (d.dist(e) < .9) {
        d.stop(); d.attaque = .8; d.cibleAngle = d.angleVers(e);
        e.etourdi = Math.max(e.etourdi, 4); e.cible = null; this.degats(e, 10, d); d.cd = 10;
        this.message(`Rex plaque ${e.nom} au sol !`, 'bon');
      } else if ((d.tRepath -= dt) < 0) { d.tRepath = .4; d.allerVers(this.monde, e.x, e.y, true); }
    } else if (d.dist(m) > 1.8 && (d.tRepath -= dt) < 0) {
      d.tRepath = .5;
      const bx = m.x - Math.cos(m.angle) * .9 + .5, by = m.y - Math.sin(m.angle) * .9;
      d.allerVers(this.monde, bx, by, d.dist(m) > 4);
    }
    if (d.chemin.length) { d.avancer(this.monde, dt, d.course ? 3.2 : VITESSE.marche * 1.1); if (d.cibleAngleMouvement != null) d.cibleAngle = d.cibleAngleMouvement; }
    else if (!d.cibleChien) d.cibleAngle = m.angle;
    d.tourner(dt, 10);
  }

  separer() {
    const L = this.unites.filter(u => u.etat !== 'mort' && u.etat !== 'sorti' && u.etat !== 'aterre');
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > .55 || d < 1e-4) continue;
      // celui qui attend s'écarte ; celui qui marche passe
      const ma = a.chemin.length > 0, mb = b.chemin.length > 0;
      const wa = ma && !mb ? .1 : !ma && mb ? 1.9 : 1, wb = 2 - wa;
      const k = (.55 - d) / 2 * .5, ux = dx / d * k, uy = dy / d * k;
      if (this.monde.pointLibre(a.x - ux * wa, a.y - uy * wa)) { a.x -= ux * wa; a.y -= uy * wa; }
      if (this.monde.pointLibre(b.x + ux * wb, b.y + uy * wb)) { b.x += ux * wb; b.y += uy * wb; }
    }
  }

  // ---------- animations ----------
  choisirAnim(u) {
    const bouge = u.chemin.length > 0;
    u.cibleAccroupi = (u.abri || u.posteTir) && !bouge && !u.action && u.etat === 'actif' && !(u.etourdi > 0) && u.camp !== 'chien' ? 1 : 0;
    if (u.camp === 'chien') return u.jouer(u.etat === 'aterre' ? 'aterre' : u.attaque > 0 ? 'attaque' : bouge ? (u.course ? 'course' : 'marche') : 'repos');
    if (u.etat === 'mort' || u.etat === 'aterre') return u.jouer('aterre');
    if (u.etourdi > 0) return u.jouer('etourdi');
    if (u.etat === 'reddition' || u.etat === 'soumis') return u.jouer('reddition');
    if (u.etat === 'menotte') return u.jouer('menotte');
    if (u.action) return u.jouer(u.action.anim);
    if (u.camp === 'civil') return u.jouer(bouge ? 'course' : u.etat === 'otage' ? 'panique' : 'repos', bouge ? .8 : 1);
    if (bouge) {
      // cadence des pas calée sur la vitesse réelle (animations faites pour 1,35 tuile/s en marche, 2,7 en course)
      const f = u.camp === 'police' ? (u.spec.vitesse || 1) * this.facteurVitesse(u) : 1;
      if (u.course) return u.jouer('course', u.camp === 'police' ? VITESSE.course * f / 2.7 : 1);
      const v = u.camp === 'ennemi' ? VITESSE.ennemi : VITESSE.marche * f;
      return u.jouer(u.cible || u.camp === 'police' && this.t - this.dernierContact < 20 ? 'marche_visee' : 'marche', v / 1.35);
    }
    if (this.t - (u.dernierTir ?? -9) < .22) return u.jouer('tir');
    if (u.cible || u.alerte || (u.camp === 'police' && this.t - this.dernierContact < 20)) return u.jouer('viser');
    return u.jouer('repos');
  }

  // ---------- portes ----------
  ouvrirPorte(p, u, force = false) {
    if (p.detruite) return;
    if (!force && !p.ouverte && p.type !== 'portillon') this.sons.porte(V3(p.cx, p.cy, 1));
    p.ouverte = true; if (force) p.verrouillee = false;
    const r = p.base, dx = u.x * M - p.pivot.position.x, dz = u.y * M - p.pivot.position.z;
    const lz = dx * Math.sin(r) + dz * Math.cos(r);
    p.cibleRot = r + (lz > 0 ? 1.6 : -1.6); p.vitesseRot = force ? 11 : 2.2;
  }
  fermerPorte(p) {
    if (p.detruite) return false;
    if (this.unites.some(u => u.etat !== 'sorti' && Math.floor(u.x) === p.x && Math.floor(u.y) === p.y)) return false;
    p.ouverte = false; p.cibleRot = p.base; p.vitesseRot = 2.6; return true;
  }
  detruirePorte(p) { p.detruite = true; p.ouverte = true; p.verrouillee = false; p.pivot.visible = false; }
  majPortes(dt) {
    for (const p of this.monde.portes.values()) {
      if (p.type === 'portillon' && dt > 0) { // battant qui s'ouvre au passage
        const u = this.unites.find(u => u.etat !== 'sorti' && Math.hypot(u.x - p.cx, u.y - p.cy) < .9);
        if (u && !p.ouverte) this.ouvrirPorte(p, u); else if (!u && p.ouverte) { p.ouverte = false; p.cibleRot = p.base; p.vitesseRot = 3; }
      }
      const d = p.cibleRot - p.pivot.rotation.y; if (Math.abs(d) < 1e-3) continue;
      const pas = p.vitesseRot * dt; p.pivot.rotation.y += Math.abs(d) < pas ? d : Math.sign(d) * pas;
    }
  }
  etourdirAutour(x, y, rayon, duree, filtre = () => true) {
    for (const u of this.unites) {
      if (['mort', 'aterre', 'sorti', 'menotte'].includes(u.etat) || !filtre(u)) continue;
      const d = Math.hypot(u.x - x, u.y - y);
      if (d > rayon || !this.monde.ligneDeVue(x, y, u.x, u.y)) continue;
      const k = 1 - d / (rayon + 1.5);
      u.etourdi = Math.max(u.etourdi, (u.camp === 'police' || u.camp === 'chien' ? duree * .45 : duree) * k + .5);
      if (u.camp === 'ennemi') { this.alerter(u); u.reaction = null; u.cible = null; }
      if (u.action) u.action = null;
    }
  }

  // ---------- grenades et charges ----------
  async lancerGrenade(u, x, y) {
    if (u.flash <= 0) return;
    u.flash--;
    const { objet } = await this.s3d.instancier(this.index.equipements.grenade_flash.fichier);
    objet.scale.setScalar(1.3);
    const g = { objet, depart: u.bouche(), arrivee: V3(x, y, .06), x, y, t: 0, vol: .7, meche: 1, lanceur: u };
    this.s3d.scene.add(objet); this.grenades.push(g);
    this.hud.bulle(u, 'Flash !', this.t);
  }
  majGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i]; g.t += dt;
      const k = Math.min(1, g.t / g.vol);
      g.objet.position.lerpVectors(g.depart, g.arrivee, k); g.objet.position.y += Math.sin(k * Math.PI) * 1.4;
      g.objet.rotation.x += dt * 12 * (1 - k);
      if (k >= 1 && !g.posee) { g.posee = true; this.sons.cliquetis(g.arrivee); }
      if (g.t >= g.vol + g.meche) {
        this.s3d.scene.remove(g.objet); this.grenades.splice(i, 1);
        this.s3d.flashbang(g.arrivee);
        const proche = this.police.some(p => p.etat === 'actif' && Math.hypot(p.x - g.x, p.y - g.y) < 4.5 && this.monde.ligneDeVue(g.x, g.y, p.x, p.y));
        this.sons.flashbang(g.arrivee, proche ? 1 : 0);
        this.etourdirAutour(g.x, g.y, 4.5, 6);
        this.bruit(g.x, g.y, 10, g.lanceur);
      }
    }
  }
  async poserCharge(u, p, cote) {
    const { objet } = await this.s3d.instancier(this.index.equipements.charge_breche.fichier);
    const pt = this.monde.cotesPorte(p)[cote], cx = p.cx + (pt.x - p.cx) * .12, cy = p.cy + (pt.y - p.cy) * .12;
    objet.position.copy(V3(cx, cy, 1.0)); objet.rotation.y = Math.atan2(pt.x - p.cx, pt.y - p.cy);
    this.s3d.scene.add(objet);
    this.charges.push({ porte: p, cote, t: 3, objet, poseur: u });
  }
  majCharges(dt) {
    for (let i = this.charges.length - 1; i >= 0; i--) {
      const c = this.charges[i], avant = c.t;
      if ((c.t -= dt) > 0) { if (Math.ceil(avant * 2) !== Math.ceil(c.t * 2)) this.sons.bip(c.objet.position, c.t < 1); continue; }
      this.charges.splice(i, 1); this.s3d.scene.remove(c.objet);
      const p = c.porte; this.detruirePorte(p);
      this.s3d.explosion(V3(p.cx, p.cy)); this.sons.explosion(V3(p.cx, p.cy, 1));
      for (const u of this.unites) {
        if (['mort', 'aterre', 'sorti'].includes(u.etat)) continue;
        const d = Math.hypot(u.x - p.cx, u.y - p.cy);
        if (d < 1.7) this.degats(u, this.monde.cotePorte(p, u.x, u.y) === c.cote ? 20 : 40, null);
      }
      this.etourdirAutour(p.cx, p.cy, 4.5, 6, u => this.monde.cotePorte(p, u.x, u.y) !== c.cote);
      this.bruit(p.cx, p.cy, 15, c.poseur);
      this.message('Brèche ouverte !', 'bon');
    }
  }

  // ---------- ordres ----------
  selectionActive() { return this.selection.filter(u => u.etat === 'actif'); }
  annulerOrdre(u) { u.ordre = null; u.action = null; u.stop(); u.abriVise = null; }
  // annule aussi la scène prévue (touche X, nouvel ordre direct)
  annulerTout(u) { u.file = []; this.annulerOrdre(u); }
  ordreDeplacer(x, y, course) {
    const sel = this.selectionActive(); if (!sel.length) return;
    const offs = [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9], [.9, .9]];
    let echec = 0;
    sel.forEach((u, i) => {
      let pt = this.monde.plusProcheLibre(x + offs[i][0], y + offs[i][1], 2) || { x, y };
      const ab = this.abriProche(pt.x, pt.y, i ? .8 : .6, u); // près d'un abri : on s'y colle
      if (ab) pt = ab;
      if (this.enchainer) return this.ajouterEtape(u, { type: 'aller', x: pt.x, y: pt.y, course });
      this.annulerTout(u); u.ordre = { type: 'aller' }; if (ab) u.abriVise = ab;
      if (!u.allerVers(this.monde, pt.x, pt.y, course)) { echec++; u.ordre = null; }
    });
    if (echec) this.message(echec === sel.length ? 'Impossible d\'aller là : le chemin est fermé.' : 'Certains équipiers ne peuvent pas atteindre ce point.', 'info');
    this.s3d.marqueur(x, y, this.enchainer ? '#ffffff' : course ? '#ffd27a' : '#7fd3ff');
  }

  // ---------- scènes : étapes enchaînées ----------
  // Ctrl + clic droit ajoute l'ordre à la suite de ceux de l'équipier au lieu de les remplacer.
  ajouterEtape(u, etape) {
    u.file.push(etape);
    if (!u.ordre && !u.action && !u.chemin.length) this.etapeSuivante(u);
  }
  etapeSuivante(u) {
    while (u.file.length) if (this.lancerEtape(u, u.file.shift())) return;
  }
  lancerEtape(u, e) {
    if (e.type === 'aller') {
      u.ordre = { type: 'aller' };
      if (u.allerVers(this.monde, e.x, e.y, e.course)) return true;
      u.ordre = null; this.message(`${u.nom} : étape impossible, le chemin est fermé.`, 'info'); return false;
    }
    if (e.type === 'tirer') {
      if (e.cible.etat !== 'actif') return false;
      u.cibleDesignee = e.cible; u.ordre = { type: 'tirer', cible: e.cible, t: 0, vu: 0 }; return true;
    }
    if (e.type === 'signal') { u.stop(); u.ordre = { type: 'signal', top: this.tops }; return true; }
    if (e.type === 'couvert') { if (this.allerAbri(u)) return true; this.message(`${u.nom} : pas d'abri à portée.`, 'info'); return false; }
    if (e.cible && !this.cibleValide(e.type, e.cible) && e.type !== 'sommation') return false;
    u.ordre = { ...e }; return true;
  }
  // « Top ! » : tous les équipiers qui attendent le signal repartent ensemble
  donnerTop() {
    const n = this.police.filter(u => u.ordre?.type === 'signal').length;
    if (!n) return this.message('Personne n\'attend le top. Ajoutez « Attendre le top » (touche T) dans une scène.', 'info');
    this.tops++; this.message(`Top ! ${n} équipier${n > 1 ? 's' : ''} en action.`, 'bon');
    for (const u of this.police) if (u.ordre?.type === 'signal') this.hud.bulle(u, choix(['Go !', 'On y va !', 'Top !']), this.t);
  }
  attendreTop() {
    const sel = this.selectionActive(); if (!sel.length) return;
    sel.forEach(u => this.ajouterEtape(u, { type: 'signal' }));
    this.message(`${sel.map(u => u.nom).join(', ')} : attendra le top (V) à ce moment de la scène.`, 'info');
  }
  // position prévue de l'équipier à la fin de sa scène (pour choisir qui fait quoi et tracer le plan)
  posEtape(e, depuis) {
    if (e.type === 'aller' || e.type === 'barricade' || e.type === 'flash' && e.x != null) return { x: e.x, y: e.y };
    if (e.type === 'fenetre') return { x: e.baie.cx, y: e.baie.cy };
    if (e.type === 'porte') return this.monde.cotesPorte(e.porte)[this.monde.cotePorte(e.porte, depuis.x, depuis.y)];
    if (e.cible && e.type !== 'tirer') return { x: e.cible.x, y: e.cible.y };
    return null;
  }
  posPrevue(u) {
    let p = u.chemin.length ? u.chemin[u.chemin.length - 1] : { x: u.x, y: u.y };
    for (const e of u.file) p = this.posEtape(e, p) || p;
    return p;
  }
  // l'équipier le mieux placé pour une action, les autres se mettent en colonne près de la porte
  donnerOrdre(u, ordre, accompagner = []) {
    if (this.enchainer) return this.ajouterEtape(u, ordre);
    this.annulerTout(u); u.ordre = ordre;
    if (ordre.porte) {
      const cote = this.monde.cotePorte(ordre.porte, u.x, u.y), pt = this.monde.cotesPorte(ordre.porte)[cote];
      const loin = this.monde.auDela(ordre.porte, 1 - cote, 1.9);
      accompagner.filter(a => a !== u && a.etat === 'actif').forEach((a, i) => {
        const off = ordre.porte.horizontale ? [[-.7, 0], [.7, 0], [0, 0]][i % 3] : [[0, -.7], [0, .7], [0, 0]][i % 3];
        const q = this.monde.plusProcheLibre((i < 2 ? pt.x : loin.x) + off[0], (i < 2 ? pt.y : loin.y) + off[1], 2);
        if (q) { this.annulerTout(a); a.ordre = { type: 'aller' }; a.allerVers(this.monde, q.x, q.y); }
      });
    }
  }
  approcher(u, x, y, rayon = .35) {
    const o = u.ordre, d = Math.hypot(x - u.x, y - u.y);
    if (d <= rayon) { u.stop(); return true; }
    const meme = o.dest && Math.hypot(o.dest.x - x, o.dest.y - y) < .5;
    if (meme && u.chemin.length) return false;
    if (meme && d <= rayon + .9) { u.stop(); return true; }
    if ((o.essais = (o.essais || 0) + 1) > 40) return null;
    o.dest = { x, y };
    return u.allerVers(this.monde, x, y, o.course) ? false : null;
  }
  executerOrdre(u, dt) {
    const o = u.ordre;
    switch (o.type) {
      case 'aller': if (!u.chemin.length) u.ordre = null; break;
      case 'porte': {
        const p = o.porte;
        if (o.cote == null) o.cote = this.monde.cotePorte(p, u.x, u.y);
        const pt = this.monde.cotesPorte(p)[o.cote];
        const r = this.approcher(u, pt.x, pt.y, .3);
        if (r === null) {
          if (!o.autre) { o.autre = true; o.cote = 1 - o.cote; o.dest = null; o.essais = 0; return; }
          this.message(`${u.nom} ne peut pas atteindre la porte.`, 'info'); u.ordre = null; return;
        }
        if (r) { u.ordre = null; this.actionPorte(u, p, o.mode, o.cote, o.essai || 0); }
        break;
      }
      case 'menotter': case 'securiser': case 'soigner': {
        const c = o.cible;
        if (!this.cibleValide(o.type, c)) { u.ordre = null; return; }
        const r = this.approcher(u, c.x, c.y, .95);
        if (r === null) { this.message(`${u.nom} ne peut pas atteindre ${c.nom}.`, 'info'); u.ordre = null; return; }
        if (r) { u.ordre = null; this.actionCible(u, o.type, c); }
        break;
      }
      case 'sommation': {
        const c = o.cible;
        if (c.etat !== 'actif') { u.ordre = null; return; }
        if (u.voit.has(c) && u.dist(c) < 12) { u.stop(); u.ordre = null; u.cibleAngle = u.angleVers(c); this.sommation(u, [c], [], .1); return; }
        if (this.approcher(u, c.x, c.y, 1.5) === null) { this.message(`${u.nom} ne peut pas s'approcher.`, 'info'); u.ordre = null; }
        break;
      }
      case 'fenetre': {
        const b = o.baie;
        if (!o.dest2) {
          o.cote = o.mode === 'store' ? this.monde.coteInterieur(b) : this.monde.coteFenetre(b, u.x, u.y);
          o.tuile = this.monde.fenetreProche(b, u.x, u.y, o.cote, o.mode === 'enjamber');
          if (!o.tuile) { this.message(o.mode === 'enjamber' ? 'Des meubles bloquent cette fenêtre : impossible de passer par là.' : `${u.nom} ne trouve pas où se placer devant cette fenêtre.`, 'info'); u.ordre = null; return; }
          o.dest2 = this.monde.pointFenetre(b, o.tuile, o.cote);
        }
        const r = this.approcher(u, o.dest2.x, o.dest2.y, .35);
        if (r === null) { this.message(o.mode === 'store' ? `${u.nom} ne peut pas atteindre le store : il se manœuvre de l'intérieur.` : `${u.nom} ne peut pas atteindre la fenêtre.`, 'info'); u.ordre = null; return; }
        if (r) { u.ordre = null; this.actionFenetre(u, b, o.mode, o.tuile, o.cote); }
        break;
      }
      case 'tirer': { // étape de scène : feu sur la cible tant qu'elle est en vue, puis on enchaîne
        const c = o.cible; o.t += dt;
        if (c.etat !== 'actif') { u.ordre = null; this.hud.bulle(u, 'Cible neutralisée !', this.t); return; }
        if (u.voit.has(c) && u.dist(c) <= this.portee(u)) o.vu = o.t;
        else if (o.t - o.vu > 1.5) u.ordre = null; // hors de vue : la cible reste désignée, on passe à la suite
        if (u.dist(c) < 14) u.cibleAngle = u.angleVers(c);
        break;
      }
      case 'signal': if (this.tops > o.top) u.ordre = null; break;
      case 'barricade': {
        const r = this.approcher(u, o.x, o.y, 1.1);
        if (r === null) { this.message(`${u.nom} ne peut pas atteindre cet endroit.`, 'info'); u.ordre = null; return; }
        if (r) { u.ordre = null; u.action = { anim: 'interagir', duree: 1.4, regard: { x: o.x, y: o.y }, texte: 'Déploie une barricade', fin: () => this.deployerBarricade(u, o.x, o.y) }; }
        break;
      }
      case 'flash': {
        const d = Math.hypot(o.x - u.x, o.y - u.y);
        if (d <= 9 && this.monde.ligneDeVue(u.x, u.y, o.x, o.y)) {
          u.stop(); u.ordre = null;
          u.action = { anim: 'lancer', duree: .7, regard: { x: o.x, y: o.y }, texte: 'Lance une grenade', fin: () => this.lancerGrenade(u, o.x, o.y) };
        } else if (this.approcher(u, o.x, o.y, 1) === null) { this.message(`${u.nom} n'a pas de ligne pour lancer.`, 'info'); u.ordre = null; }
        break;
      }
    }
  }
  cibleValide(type, c) {
    if (type === 'menotter') return c.etat === 'reddition' || (c.etat === 'actif' && c.etourdi > 0);
    if (type === 'securiser') return c.etat === 'otage' || c.etat === 'soumis';
    if (type === 'soigner') return c.etat === 'aterre' || (c.etat === 'actif' && (c.pv < c.pvMax || c.blessures.jambe > 0 || c.blessures.bras > 0));
    return false;
  }
  actionCible(u, type, c) {
    const regard = c;
    if (type === 'menotter') u.action = { anim: 'interagir', duree: 2, regard, texte: 'Menotte un suspect', fin: () => {
      if (!this.cibleValide('menotter', c)) return;
      c.etat = 'menotte'; c.etourdi = 0; c.stop(); c.reponse = null; this.sons.menottes(V3(c.x, c.y, 1)); if (u.bilan) u.bilan.arretes++;
      this.hud.bulle(u, 'Suspect maîtrisé !', this.t); this.message(`${c.nom} est menotté.`, 'bon');
      this.badgeChef(c);
    } };
    if (type === 'securiser') u.action = { anim: 'interagir', duree: 1.2, regard, texte: 'Sécurise un otage', fin: () => {
      if (!this.cibleValide('securiser', c)) return;
      c.etat = 'securise'; c.reponse = null; this.message(`${c.nom} est en sécurité et évacue.`, 'bon');
      this.hud.bulle(c, 'Merci !', this.t);
      if (c.spec.code && !this.codeCoffre) { this.codeCoffre = true; this.message(this.mis.codeCivil, 'bon'); }
      this.evacuer(c);
    } };
    if (type === 'soigner') u.action = { anim: 'interagir', duree: 2.5, regard, texte: 'Soigne un équipier', fin: () => {
      if (!this.cibleValide('soigner', c)) return;
      if (c.etat === 'aterre') { c.etat = 'actif'; c.pv = 40; this.message(`${c.nom} est relevé.`, 'bon'); }
      else { c.pv = Math.min(c.pvMax, c.pv + 50); this.message(`${c.nom} est soigné${c.blessures.jambe || c.blessures.bras ? ' : blessures bandées' : ''}.`, 'bon'); }
      c.blessures = { tete: 0, bras: 0, jambe: 0 };
      this.s3d.panser?.(c);
    } };
  }
  actionPorte(u, p, mode, cote, essai) {
    const regard = { x: p.cx, y: p.cy };
    if (mode === 'ouvrir') {
      if (p.ouverte || p.detruite) return;
      if (p.verrouillee) {
        if (p.type === 'porte_coffre' && this.codeCoffre) {
          u.action = { anim: 'interagir', duree: 1.6, regard, texte: 'Tape le code', fin: () => { p.verrouillee = false; this.ouvrirPorte(p, u); this.message(this.mis.porteForte.ouverte, 'info'); } };
        } else this.message(p.type === 'porte_coffre' ? this.mis.porteForte.verrou : 'Porte verrouillée. Enfoncez-la ou utilisez une charge.', 'info');
        return;
      }
      u.action = { anim: 'interagir', duree: .8, regard, texte: 'Ouvre la porte', fin: () => this.ouvrirPorte(p, u) };
    }
    if (mode === 'fermer') u.action = { anim: 'interagir', duree: .6, regard, texte: 'Ferme la porte', fin: () => { if (!this.fermerPorte(p)) this.message("Quelqu'un bloque la porte.", 'info'); } };
    if (mode === 'enfoncer') {
      if (p.type === 'porte_coffre') { this.message('Trop solide pour un coup de pied : il faut une charge.', 'info'); return; }
      if (p.ouverte || p.detruite) return;
      u.rejouer('enfoncer');
      u.action = { anim: 'enfoncer', duree: .9, regard, texte: 'Enfonce la porte', fin: () => {
        const ok = p.type === 'entree_vitree' || p.type === 'portillon' || Math.random() < (u.spec.coupDePied || .65);
        if (p.type === 'entree_vitree') this.sons.verre(V3(p.cx, p.cy, 1)); else this.sons.porteEnfoncee(V3(p.cx, p.cy, 1), ok);
        if (ok) {
          if (p.type === 'entree_vitree') { this.detruirePorte(p); this.s3d.eclats(V3(p.cx, p.cy)); } else this.ouvrirPorte(p, u, true);
          this.etourdirAutour(p.cx, p.cy, 2, 2.2, x => x.camp !== 'police' && this.monde.cotePorte(p, x.x, x.y) !== cote);
          this.bruit(p.cx, p.cy, 9, u);
        } else {
          this.bruit(p.cx, p.cy, 7, u);
          if (essai < 3) { this.message('La porte résiste…', 'info'); this.actionPorte(u, p, mode, cote, essai + 1); }
          else this.message('La porte ne cède pas. Essayez une charge.', 'info');
        }
      } };
    }
    if (mode === 'charge') {
      if (u.charges <= 0 || p.detruite) return;
      u.action = { anim: 'interagir', duree: 2, regard, texte: 'Pose une charge', fin: () => {
        u.charges--; this.poserCharge(u, p, cote);
        this.hud.bulle(u, 'Charge posée ! À couvert !', this.t);
        for (const a of this.police) {
          if (a.etat !== 'actif' || Math.hypot(a.x - p.cx, a.y - p.cy) > 2.2) continue;
          const q = this.monde.plusProcheLibre(...Object.values(this.monde.auDela(p, 1 - cote, 2.6 + (a === u ? 0 : .8))), 2);
          if (q) { this.annulerOrdre(a); a.ordre = { type: 'aller' }; a.allerVers(this.monde, q.x, q.y); }
        }
      } };
    }
    if (mode === 'flash') {
      if (u.flash <= 0) return;
      const cible = this.monde.auDela(p, cote, 2.8);
      const lancer = () => { u.action = { anim: 'lancer', duree: .7, regard: cible, texte: 'Lance une grenade', fin: () => this.lancerGrenade(u, cible.x, cible.y) }; };
      if (p.ouverte || p.detruite) return lancer();
      if (p.verrouillee) { this.message('Porte verrouillée : impossible de l\'entrouvrir. Enfoncez-la ou posez une charge.', 'info'); return; }
      u.action = { anim: 'interagir', duree: .5, regard, texte: 'Entrouvre la porte', fin: () => { this.ouvrirPorte(p, u); lancer(); } };
    }
  }

  actionFenetre(u, b, mode, t, cote) {
    const regard = { x: t.x + .5, y: t.y + .5 };
    if (mode === 'store' && !b.brisee) u.action = { anim: 'interagir', duree: .8, regard, texte: b.store ? 'Remonte le store' : 'Baisse le store', fin: () => { b.store = !b.store; this.bruit(regard.x, regard.y, 2.5, u); } };
    if (mode === 'briser' && !b.brisee) {
      u.rejouer('enfoncer');
      u.action = { anim: 'enfoncer', duree: .7, regard, texte: 'Brise la vitre', fin: () => this.briserBaie(b, u) };
    }
    if (mode === 'enjamber') {
      const dest = this.monde.pointFenetre(b, t, 1 - cote); if (!b.brisee || !dest) return;
      u.action = { anim: 'interagir', duree: .9, regard, texte: 'Enjambe la fenêtre', fin: () => { u.ordre = { type: 'aller' }; if (!u.allerVers(this.monde, dest.x, dest.y)) u.ordre = null; } };
    }
  }
  // une balle qui traverse une vitre (entrée vitrée, fenêtre) la brise
  briserSurTrajet(u, depart, arrivee) {
    const ax = u.x, ay = u.y, bx = arrivee.x / M, by = arrivee.z / M;
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4); let prec = '';
    for (let k = 1; k < n; k++) {
      const x = Math.floor(ax + (bx - ax) * k / n), y = Math.floor(ay + (by - ay) * k / n), cle = x + '_' + y;
      if (cle === prec || (x === Math.floor(u.x) && y === Math.floor(u.y))) continue; prec = cle;
      const c = this.monde.car(x, y);
      if (c === 'E') {
        const p = this.monde.portes.get(cle);
        if (p && !p.detruite && !p.ouverte) {
          this.detruirePorte(p); this.s3d.eclats(V3(p.cx, p.cy)); this.sons.verre(V3(p.cx, p.cy, 1)); this.bruit(p.cx, p.cy, 10, u);
          this.message('Une balle a fait voler la porte vitrée en éclats.', 'info');
        }
      } else if (c === 'G') {
        const b = this.monde.fenetres.get(cle);
        if (b && !b.brisee) this.briserBaie(b, u, true);
      } else if (c === 'W') return; // la balle s'arrête dans le mur
    }
  }
  briserBaie(b, source, parBalle = false) {
    if (b.brisee) return;
    b.brisee = true; b.store = false;
    for (const t of b.tuiles) this.s3d.briserVitre?.(t.x, t.y);
    this.sons.verre(V3(b.cx, b.cy, 1.2));
    this.bruit(b.cx, b.cy, 10, source);
    this.message(parBalle ? 'Une balle a brisé une vitre : on peut maintenant passer par là.' : 'Vitre brisée : on peut voir, tirer et passer par là.', 'info');
  }

  // actions proposées dans le menu contextuel
  actionsPour(ent) {
    const sel = this.selectionActive(), A = [];
    if (!sel.length) return A;
    const pos = u => this.enchainer ? this.posPrevue(u) : u;
    const proche = (liste, o) => liste.slice().sort((a, b) => Math.hypot(pos(a).x - o.x, pos(a).y - o.y) - Math.hypot(pos(b).x - o.x, pos(b).y - o.y))[0];
    if (ent.porte) {
      const p = ent.porte, o = { x: p.cx, y: p.cy };
      const go = (mode, quiF = () => true) => () => {
        const cand = sel.filter(quiF); const u = proche(cand, o);
        this.donnerOrdre(u, { type: 'porte', porte: p, mode }, sel);
      };
      if (p.type === 'portillon') return [{ texte: 'Passer le portillon', fn: () => this.ordreDeplacer(...Object.values(this.monde.auDela(p, this.monde.cotePorte(p, sel[0].x, sel[0].y), 1.2)), false) }];
      if (!p.ouverte && !p.detruite) {
        if (p.verrouillee && p.type === 'porte_coffre' && this.codeCoffre) A.push({ texte: this.mis.porteForte.code, fn: go('ouvrir') });
        else A.push({ texte: 'Ouvrir discrètement', fn: go('ouvrir'), off: p.verrouillee && 'Verrouillée' });
        A.push({ texte: "Enfoncer d'un coup de pied", fn: go('enfoncer'), off: p.type === 'porte_coffre' && 'Trop solide' });
        const tech = sel.filter(u => u.charges > 0);
        A.push({ texte: `Charge explosive${tech.length ? ` (${proche(tech, o).nom})` : ''}`, fn: go('charge', u => u.charges > 0), off: !tech.length && (this.police.some(u => u.charges > 0) ? 'Sélectionnez le technicien' : 'Aucune charge') });
        const fl = sel.filter(u => u.flash > 0);
        A.push({ texte: 'Grenade flash par la porte', fn: go('flash', u => u.flash > 0), off: (!fl.length && 'Plus de grenades') || (p.verrouillee && 'Verrouillée') });
      } else if (!p.detruite) {
        A.push({ texte: 'Fermer la porte', fn: go('fermer') });
        const fl = sel.filter(u => u.flash > 0);
        A.push({ texte: 'Lancer une flash dans la pièce', fn: go('flash', u => u.flash > 0), off: !fl.length && 'Plus de grenades' });
      } else {
        const fl = sel.filter(u => u.flash > 0);
        A.push({ texte: 'Lancer une flash dans la pièce', fn: go('flash', u => u.flash > 0), off: !fl.length && 'Plus de grenades' });
      }
      return A;
    }
    if (ent.baie) {
      const b = ent.baie, o = { x: b.cx, y: b.cy }, go = mode => () => this.donnerOrdre(proche(sel, o), { type: 'fenetre', baie: b, mode });
      if (!b.brisee) {
        A.push({ texte: b.store ? 'Remonter le store (de l\'intérieur)' : 'Baisser le store (de l\'intérieur)', fn: go('store') });
        A.push({ texte: 'Briser la vitre (bruyant)', fn: go('briser') });
      } else A.push({ texte: 'Enjamber la fenêtre', fn: go('enjamber') });
      return A;
    }
    if (ent.poste) {
      const p = ent.poste, te = sel.find(u => u.arme?.id === 'precision');
      A.push({ texte: `Prendre position${te ? ` (${te.nom})` : ''}`, fn: () => {
        const u = te || proche(sel, p);
        if (this.enchainer) return this.ajouterEtape(u, { type: 'aller', x: p.x, y: p.y });
        this.annulerTout(u); u.ordre = { type: 'aller' };
        if (!u.allerVers(this.monde, p.x, p.y)) { u.ordre = null; this.message(`${u.nom} ne peut pas atteindre ce poste.`, 'info'); }
        this.s3d.marqueur(p.x, p.y, '#52b788');
      } });
      return A;
    }
    const c = ent.unite;
    if (c.camp === 'ennemi') {
      if (c.etat === 'actif' && this.enchainer) A.push({ texte: 'Tirer sur lui (puis étape suivante)', fn: () => sel.forEach(u => this.ajouterEtape(u, { type: 'tirer', cible: c })) });
      else if (c.etat === 'actif') {
        A.push({ texte: sel.every(u => u.cibleDesignee === c) ? 'Ne plus cibler' : 'Désigner comme cible (tirer)', fn: () => { const off = sel.every(u => u.cibleDesignee === c); sel.forEach(u => u.cibleDesignee = off ? null : c); } });
        A.push({ texte: 'Sommation : ordonner de se rendre', fn: () => { const u = sel.find(u => u.spec.sommation >= .3) || proche(sel, c); this.donnerOrdre(u, { type: 'sommation', cible: c }); } });
      }
      if (this.cibleValide('menotter', c)) A.push({ texte: 'Menotter', fn: () => this.donnerOrdre(proche(sel, c), { type: 'menotter', cible: c }) });
    }
    if (c.camp === 'civil' && this.cibleValide('securiser', c)) A.push({ texte: 'Sécuriser et évacuer', fn: () => this.donnerOrdre(proche(sel, c), { type: 'securiser', cible: c }) });
    if (c.camp === 'police') {
      const med = sel.filter(u => u.spec.soin && u !== c);
      if (this.cibleValide('soigner', c)) A.push({ texte: c.etat === 'aterre' ? 'Relever' : 'Soigner', fn: () => this.donnerOrdre(proche(med, c), { type: 'soigner', cible: c }), off: !med.length && 'Sélectionnez le médecin' });
      A.push({ texte: 'Sélectionner', fn: () => this.selectionner(c) });
    }
    return A;
  }

  // ---------- sélection ----------
  selectionner(u, ajouter = false) {
    if (!ajouter) this.selection = [];
    if (u && !this.selection.includes(u)) this.selection.push(u);
    else if (u && ajouter) this.selection = this.selection.filter(x => x !== u);
    for (const p of this.police) p.anneau.visible = this.selection.includes(p);
  }
  // trajet en cours + étapes de la scène (en ligne droite) ; repères numérotés affichés par le HUD
  majLignes() {
    this.reperes = [];
    for (const p of this.police) {
      if (!this.selection.includes(p) || p.etat !== 'actif') { this.s3d.majLigne(p.ligne, null); continue; }
      const pts = [{ x: p.x, y: p.y }, ...p.chemin];
      let cur = pts[pts.length - 1], n = 0;
      if (p.ordre?.type === 'signal') this.reperes.push({ x: cur.x, y: cur.y, texte: 'Attend le top', u: p, encours: true });
      for (const e of p.file) {
        const q = this.posEtape(e, cur);
        if (q) { pts.push(q); cur = q; }
        this.reperes.push({ x: cur.x, y: cur.y, texte: `${++n}. ${libelleEtape(e)}`, u: p });
      }
      this.s3d.majLigne(p.ligne, pts.length > 1 ? pts : null);
    }
  }
  regler(roe) { for (const u of this.selection) u.roe = roe; }

  // entité sous le curseur
  sousCurseur(cx, cy) {
    const r = this.s3d.canvas.getBoundingClientRect(), mx = cx - r.left, my = cy - r.top;
    let best = null, bd = 34;
    for (const u of this.unites) {
      if (!u.racine.visible || u.etat === 'sorti' || u.camp === 'chien') continue;
      for (const h of [.4, 1, 1.5]) {
        const e = this.s3d.versEcran(u.x, u.y, u.etat === 'aterre' || u.etat === 'mort' ? .2 : h);
        const d = Math.hypot(e.x - mx, e.y - my); if (d < bd) { bd = d; best = { unite: u }; }
      }
    }
    if (best) return best;
    bd = 40;
    const tester = (x, y, h, ent) => { const e = this.s3d.versEcran(x, y, h), d = Math.hypot(e.x - mx, e.y - my); if (d < bd) { bd = d; best = ent; } };
    for (const p of this.monde.portes.values()) tester(p.cx, p.cy, 1, { porte: p });
    for (const b of this.monde.baies) for (const t of b.tuiles) tester(t.x + .5, t.y + .5, 1.5, { baie: b });
    for (const p of this.postes || []) tester(p.x, p.y, 0, { poste: p });
    return best;
  }
  nomEntite(ent, details = false) {
    if (ent.porte) return nomPorte(ent.porte, this.mis) + (!details ? '' : ent.porte.verrouillee ? ' (verrouillée)' : ent.porte.detruite ? ' (détruite)' : ent.porte.ouverte ? ' (ouverte)' : '');
    if (ent.baie) return 'Fenêtre' + (!details ? '' : ent.baie.brisee ? ' (vitre brisée)' : ent.baie.store ? ' (store baissé : on ne voit pas à travers)' : ' (on voit à travers)');
    if (ent.poste) return `Poste de tir : ${ent.poste.nom}` + (details ? ' — à couvert, portée et vue accrues' : '');
    return ent.unite.nom + (details ? etatTexte(ent.unite) : '');
  }

  // ---------- fin de mission ----------
  verifierFin() {
    if (this.fini) return;
    if (!this.objCoffre && this.police.some(p => p.etat === 'actif' && this.monde.zone(p.x, p.y) === this.mis.secteur.zone) && !this.ennemis.some(e => e.etat === 'actif' && this.monde.zone(e.x, e.y) === this.mis.secteur.zone)) {
      this.objCoffre = true; this.message(this.mis.secteur.fait, 'bon');
    }
    if (this.ennemis.every(e => e.etat === 'mort' || e.etat === 'menotte')) return this.terminer(true, 'Tous les suspects sont neutralisés.');
    if (this.police.every(p => p.etat === 'aterre')) return this.terminer(false, "Toute l'équipe est à terre.");
    if (this.stats.civilsMorts >= this.mis.otagesMortsMax) return this.terminer(false, "Trop d'otages ont été tués.");
  }
  terminer(victoire, raison) {
    this.fini = true; this.pause = true;
    const coffre = [...this.monde.portes.values()].find(p => p.type === 'porte_coffre');
    if (victoire && coffre && (coffre.ouverte || coffre.detruite)) this.objCoffre = true;
    const vivants = this.civils.filter(c => c.etat !== 'mort');
    const sauves = victoire ? vivants.length : this.civils.filter(c => c.etat === 'securise' || c.etat === 'sorti').length;
    const arretes = this.ennemis.filter(e => e.etat === 'menotte').length, tues = this.ennemis.filter(e => e.etat === 'mort').length;
    const chef = this.ennemis.some(e => e.spec.chef && e.etat === 'menotte');
    const aterre = this.police.filter(p => p.etat === 'aterre').length, morts = this.stats.civilsMorts;
    const tps = victoire ? Math.max(0, Math.round((480 - this.t) / 2)) : 0;
    const lignes = [
      ['Otages et employés sauvés', `${sauves} / ${this.civils.length}`, sauves * 100],
      ['Suspects arrêtés vivants', arretes, arretes * 150],
      ['Suspects abattus', tues, tues * 50],
      [this.mis.chef.replace(/^Arrêter (.*) vivant$/, (m, x) => x[0].toUpperCase() + x.slice(1) + ' arrêté'), chef ? 'oui' : 'non', chef ? 200 : 0],
      [this.mis.secteur.fait.replace(/\.$/, ''), this.objCoffre ? 'oui' : 'non', this.objCoffre ? 100 : 0],
      ['Civils tués', morts, -250 * morts],
      ['Policiers à terre', aterre, -150 * aterre],
      ['Rapidité', this.chrono(), tps],
    ];
    const score = Math.max(0, lignes.reduce((s, l) => s + l[2], 0));
    const etoiles = !victoire ? 0 : (morts === 0 && aterre === 0 && score >= 1300) ? 3 : (morts === 0 && score >= 800) ? 2 : 1;
    const resultat = { mission: this.mis.id, victoire, score, etoiles, arretes, tues, civilsMorts: morts, police: this.police.map(p => ({ id: p.id, pv: Math.max(0, Math.round(p.pv)), pvMax: p.pvMax, aTerre: p.etat === 'aterre' })) };
    if (this.mods) try { localStorage.setItem('campagne_resultat', JSON.stringify(resultat)); localStorage.removeItem('campagne_mission'); } catch { /* stockage indisponible */ }
    const bilan = this.police.map(p => ({ nom: p.nom, accent: p.spec.accent, etat: p.etat, ...p.bilan }));
    // meilleur résultat par mission (affiché dans le menu « Mission rapide »)
    let record = false;
    if (!this.mods && typeof localStorage !== 'undefined') try {
      const R = JSON.parse(localStorage.getItem('records_missions') || '{}'), r = R[this.mis.id] || { score: 0, etoiles: 0, parties: 0 };
      record = victoire && score > r.score;
      R[this.mis.id] = { score: Math.max(r.score, victoire ? score : 0), etoiles: Math.max(r.etoiles, etoiles), parties: r.parties + 1 };
      localStorage.setItem('records_missions', JSON.stringify(R));
    } catch { /* stockage indisponible */ }
    this.hud.fin({ victoire, raison, lignes, score, etoiles, campagne: !!this.mods, bilan, record });
  }
  chrono() { const s = Math.floor(this.t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  objectifs() {
    const neutralises = this.ennemis.filter(e => e.etat === 'mort' || e.etat === 'menotte').length;
    const sauves = this.civils.filter(c => c.etat === 'securise' || c.etat === 'sorti').length;
    const chef = this.ennemis.find(e => e.spec.chef);
    return [
      { texte: `Neutraliser les suspects (${neutralises}/${this.ennemis.length})`, ok: neutralises === this.ennemis.length },
      { texte: `Mettre les civils en sécurité (${sauves}/${this.civils.length})`, ok: sauves === this.civils.length, rate: this.stats.civilsMorts > 0 },
      { texte: this.mis.chef, ok: chef.etat === 'menotte', rate: chef.etat === 'mort' },
      { texte: this.mis.secteur.objectif, ok: this.objCoffre },
    ];
  }
  message(t, type) { this.hud.message(t, type); }

  // ---------- contrôles ----------
  deplacerCamera(dt) {
    const T = this.touches, v = this.s3d.cam.dist * .9 * dt;
    let dx = 0, dz = 0;
    if (T.has('KeyW') || T.has('ArrowUp')) dz -= v;
    if (T.has('KeyS') || T.has('ArrowDown')) dz += v;
    if (T.has('KeyA') || T.has('ArrowLeft')) dx -= v;
    if (T.has('KeyD') || T.has('ArrowRight')) dx += v;
    if (dx || dz) this.s3d.deplacerCamera(dx, dz);
    // rotation (A / E sur AZERTY, Q / E sur QWERTY) et inclinaison (Page préc. / Page suiv.)
    let r = 0, i = 0;
    if (T.has('KeyQ')) r -= 1.8 * dt;
    if (T.has('KeyE')) r += 1.8 * dt;
    if (T.has('PageUp')) i += 1.2 * dt;
    if (T.has('PageDown')) i -= 1.2 * dt;
    if (r || i) this.s3d.tournerCamera(r, i);
  }
  // repères des abris autour du curseur (vert : abri haut, jaune : abri bas, où l'on s'accroupit)
  montrerAbris(p) {
    if (!p) return this.s3d.majAbris([]);
    const L = this.monde.abris.filter(a => Math.hypot(a.x - p.x, a.y - p.y) < 2.6 && this.explore[Math.floor(a.y) * this.monde.L + Math.floor(a.x)])
      .slice(0, 24).map(a => ({ x: a.x, y: a.y, haute: a.haute, pris: !this.abriLibre(a, {}) }));
    this.s3d.majAbris(L);
  }
  changerVitesse(sens) {
    const V = [.5, 1, 2, 3], i = Math.max(0, Math.min(V.length - 1, V.indexOf(this.vitesse || 1) + sens));
    this.vitesse = V[i]; this.message(`Vitesse du jeu : ×${String(this.vitesse).replace('.', ',')}${this.vitesse < 1 ? ' (ralenti)' : ''}.`, 'info');
  }
  basculerPause() {
    if (this.fini) return;
    this.pause = !this.pause;
  }
  viserFlash() {
    const u = this.selectionActive().find(u => u.flash > 0);
    if (!u) { this.message('Aucun équipier sélectionné n\'a de grenade flash.', 'info'); return; }
    this.modeVisee = { lanceur: u };
    this.message(`${u.nom} : cliquez où lancer la grenade (Échap pour annuler).`, 'info');
  }
  brancherControles() {
    const cv = this.s3d.canvas;
    let glisse = null;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousedown', e => {
      this.hud.fermerMenu();
      if (this.fini) return;
      // molette enfoncée : glisser = déplacer la vue ; avec Alt ou Maj : tourner et incliner
      if (e.button === 1) { glisse = { x: e.clientX, y: e.clientY, tourner: e.altKey || e.shiftKey }; e.preventDefault(); return; }
      if (e.button === 0) {
        if (this.modeVisee) {
          const p = this.s3d.versSol(e.clientX, e.clientY);
          if (p) {
            const u = this.modeVisee.lanceur, type = this.modeVisee.type || 'flash';
            if (e.ctrlKey) this.ajouterEtape(u, { type, x: p.x, y: p.y }); else { this.annulerTout(u); u.ordre = { type, x: p.x, y: p.y }; }
            this.s3d.marqueur(p.x, p.y, type === 'barricade' ? '#4ea8de' : '#ffffff');
          }
          this.modeVisee = null; return;
        }
        const ent = this.sousCurseur(e.clientX, e.clientY);
        if (ent?.unite?.camp === 'police') this.selectionner(ent.unite, e.shiftKey || e.ctrlKey);
        else if (!e.shiftKey) this.selectionner(null);
      }
      if (e.button === 2) {
        this.modeVisee = null; this.enchainer = e.ctrlKey;
        if (!this.selectionActive().length) return;
        const ent = this.sousCurseur(e.clientX, e.clientY);
        if (ent && !(ent.unite && ent.unite.camp === 'police' && this.selection.includes(ent.unite) && this.selection.length === 1)) {
          const acts = this.actionsPour(ent);
          if (acts.length) return this.hud.menu(e.clientX, e.clientY, this.nomEntite(ent) + (this.enchainer ? ' · étape suivante' : ''), acts);
        }
        const p = this.s3d.versSol(e.clientX, e.clientY);
        if (p) this.ordreDeplacer(p.x, p.y, e.shiftKey);
      }
    });
    addEventListener('mousemove', e => {
      if (glisse) {
        const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
        if (glisse.tourner || e.altKey) this.s3d.tournerCamera(-dx * .008, dy * .006);
        else { const k = this.s3d.cam.dist / cv.clientHeight * 1.1; this.s3d.deplacerCamera(-dx * k, -dy * k / Math.max(.5, Math.sin(this.s3d.cam.inclinaison))); }
        Object.assign(glisse, { x: e.clientX, y: e.clientY });
      }
      if (e.target === cv) {
        const ent = this.sousCurseur(e.clientX, e.clientY);
        cv.style.cursor = this.modeVisee ? 'crosshair' : ent ? 'pointer' : 'default';
        this.hud.infobulle(ent && this.nomEntite(ent, true), e.clientX, e.clientY);
        this.montrerAbris(!ent && !this.modeVisee && this.selectionActive().length ? this.s3d.versSol(e.clientX, e.clientY) : null);
      } else { this.hud.infobulle(null); this.montrerAbris(null); }
    });
    addEventListener('mouseup', () => { glisse = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.s3d.zoomer(e.deltaY > 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      this.touches.add(e.code);
      const k = e.key.toLowerCase();
      if (e.code === 'Space') { e.preventDefault(); this.basculerPause(); }
      else if (/^Digit[1-4]$/.test(e.code)) { const u = this.police[+e.code.slice(5) - 1]; if (u) this.selectionner(u, e.shiftKey); }
      else if (e.code === 'Tab') { e.preventDefault(); this.selection = []; this.police.filter(p => p.etat === 'actif').forEach(p => this.selectionner(p, true)); }
      else if (k === 'g') this.viserFlash();
      else if (k === 'b') { this.enchainer = e.ctrlKey; this.ordreCouvert(); this.enchainer = false; }
      else if (k === 'n') this.viserBarricade();
      else if (k === 'x') this.selectionActive().forEach(u => this.annulerTout(u));
      else if (k === 't' && !e.ctrlKey) this.attendreTop();
      else if (k === 'v' && !e.ctrlKey) this.donnerTop();
      else if (k === 'r') { const o = ['libre', 'riposte', 'retenue']; const s = this.selectionActive(); if (s.length) this.regler(o[(o.indexOf(s[0].roe) + 1) % 3]); }
      else if (k === 'c') this.message(this.s3d.basculerCoupe() ? 'Murs coupés.' : 'Murs entiers.', 'info');
      else if (k === 'f') { // F : centrer sur l'équipier ; Maj+F : le suivre (jusqu'au prochain déplacement de la vue)
        const s = this.selectionActive()[0];
        if (s && e.shiftKey) { this.s3d.cam.suivre = () => (s.etat !== 'mort' ? s : null); this.message(`La caméra suit ${s.nom}.`, 'info'); }
        else if (s) this.s3d.centrerSur(s.x, s.y);
      }
      else if (e.code === 'Home') this.s3d.reinitialiserCamera();
      else if (e.key === '+' || e.code === 'NumpadAdd' || e.code === 'Equal') this.changerVitesse(1);
      else if (e.key === '-' || e.code === 'NumpadSubtract' || e.code === 'Minus') this.changerVitesse(-1);
      else if (k === 'm') this.hud.basculerCarte();
      else if (e.code === 'Escape') { if (!this.modeVisee && $menuFerme()) this.hud.menuPause(); this.modeVisee = null; this.hud.fermerMenu(); }
    });
    addEventListener('keyup', e => this.touches.delete(e.code));
    addEventListener('blur', () => this.touches.clear());
  }
}

export function libelleEtape(e) {
  if (e.type === 'aller') return e.course ? 'Courir' : 'Aller';
  if (e.type === 'porte') return { ouvrir: 'Ouvrir la porte', fermer: 'Fermer la porte', enfoncer: 'Enfoncer la porte', charge: 'Charge explosive', flash: 'Flash par la porte' }[e.mode];
  if (e.type === 'tirer') return `Tirer sur ${e.cible.nom}`;
  if (e.type === 'fenetre') return { store: 'Store', briser: 'Briser la vitre', enjamber: 'Enjamber la fenêtre' }[e.mode];
  if (e.type === 'signal') return 'Attendre le top (V)';
  if (e.type === 'couvert') return 'Se mettre à couvert';
  if (e.type === 'barricade') return 'Déployer une barricade';
  return { menotter: 'Menotter', securiser: 'Évacuer le civil', soigner: 'Soigner', sommation: 'Sommation', flash: 'Grenade flash' }[e.type] || e.type;
}
export function nomPorte(p, mis) {
  return { porte: 'Porte', entree_vitree: 'Entrée vitrée', porte_coffre: mis?.porteForte.nom || 'Porte blindée', porte_service: 'Porte de service', portillon: 'Portillon du comptoir' }[p.type];
}
export function etatTexte(u) {
  if (u.etat === 'mort') return ' — neutralisé';
  if (u.etat === 'aterre') return ' — à terre';
  if (u.etourdi > 0) return ' — étourdi';
  return { reddition: ' — se rend', menotte: ' — menotté', otage: ' — otage', soumis: ' — attend les secours', securise: ' — en sécurité' }[u.etat] || '';
}
