// Sons du jeu : de vrais enregistrements s'ils sont fournis (assets/sons/sons.json, voir assets/sons/LISEZMOI.md),
// sinon synthétisés avec la Web Audio API : tirs (un profil par arme), impacts, douilles, explosions, grenades, portes, vitres…
// Spatialisation simple : volume selon la distance au centre de la caméra, panoramique gauche/droite.
import { lireOptions } from './options.js';

// corps : fréquence du « claquement », grave : coup sourd, duree : longueur du tir (s), queue : réverbération
const PROFILS = {
  pistolet: { corps: 1500, grave: 150, duree: .16, gain: .75, queue: .35 },
  revolver_or: { corps: 1100, grave: 105, duree: .26, gain: 1, queue: .55 },
  pm: { corps: 1900, grave: 170, duree: .1, gain: .55, queue: .25 },
  carabine: { corps: 2300, grave: 120, duree: .15, gain: .9, queue: .45, crack: .5 },
  ak: { corps: 1600, grave: 95, duree: .17, gain: .95, queue: .5, crack: .45 },
  mitrailleuse: { corps: 1450, grave: 85, duree: .15, gain: .85, queue: .5, crack: .4 },
  precision: { corps: 2700, grave: 75, duree: .32, gain: 1.25, queue: 1.1, crack: .9, culasse: .75 },
  chasse: { corps: 1200, grave: 70, duree: .34, gain: 1.15, queue: .9, culasse: 1.2 },
  pompe: { corps: 850, grave: 65, duree: .32, gain: 1.2, queue: .8, pompe: .5, plombs: true },
  pompe_scie: { corps: 760, grave: 60, duree: .3, gain: 1.25, queue: .8, pompe: .55, plombs: true },
};

export class Sons {
  constructor() {
    this.ctx = null; this.actives = 0;
    this.ecouteur = () => ({ x: 0, z: 0, dist: 25 }); // centre de la caméra (mètres), branché par le jeu
    this.volume = lireOptions().volume ?? .7;
    const reveil = () => { this.demarrer(); if (this.ctx?.state === 'suspended') this.ctx.resume(); };
    if (typeof addEventListener === 'function') for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, reveil, { capture: true });
  }
  demarrer() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const c = this.ctx = new AudioContext();
    this.maitre = c.createGain(); this.maitre.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = .002; comp.release.value = .15;
    this.maitre.connect(comp).connect(c.destination);
    // réverbération d'intérieur : réponse impulsionnelle générée (bruit qui décroît)
    this.reverb = c.createConvolver(); this.reverb.buffer = this.impulsion(1.6, 2.6);
    this.retour = c.createGain(); this.retour.gain.value = .5;
    this.reverb.connect(this.retour).connect(this.maitre);
    this.bruitBlanc = this.tampon(2, () => Math.random() * 2 - 1);
    let b = 0; this.bruitRose = this.tampon(2, () => (b = b * .97 + (Math.random() * 2 - 1) * .3)); // bruit grave (marron)
    // saturation douce : donne du mordant aux détonations synthétisées
    const n = 1024, k = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; k[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
    this.courbeSat = k;
    this.chargerEchantillons();
  }
  // ---------- enregistrements ----------
  // sons.json : { "pistolet": ["armes/pistolet_1.ogg", …], "impact_beton": […], … } ; une variante est tirée au hasard
  async chargerEchantillons() {
    this.echantillons = {};
    let liste; try { const r = await fetch('assets/sons/sons.json'); if (!r.ok) return; liste = await r.json(); } catch { return; }
    await Promise.all(Object.entries(liste).filter(([k]) => !k.startsWith('_')).map(async ([cle, fichiers]) => {
      const bufs = (await Promise.all([].concat(fichiers).map(async f => {
        try { const r = await fetch('assets/sons/' + f); if (!r.ok) return null; return await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { return null; }
      }))).filter(Boolean);
      if (bufs.length) this.echantillons[cle] = bufs;
    }));
  }
  // joue un enregistrement s'il existe pour cette clé ; renvoie false sinon (on synthétise alors)
  echantillon(cle, pos, gain = 1, rev = .3) {
    const L = this.echantillons?.[cle]; if (!L?.length) return false;
    const v = this.voie(pos, gain, rev); if (!v) return true;
    const src = this.ctx.createBufferSource(); src.buffer = L[Math.floor(Math.random() * L.length)];
    src.playbackRate.value = .94 + Math.random() * .12; // chaque tir un peu différent
    src.connect(v); this.suivre(src); return true;
  }
  saturer(sortie) { const w = this.ctx.createWaveShaper(); w.curve = this.courbeSat; w.oversample = '2x'; w.connect(sortie); return w; }
  // premières réflexions sur les murs proches : la détonation « remplit » la pièce
  echos(sortie, force = 1) {
    const c = this.ctx, e = c.createGain(); e.gain.value = 1;
    for (const [t, g] of [[.011, .45], [.019, .32], [.031, .24], [.047, .16]]) { const d = c.createDelay(.1); d.delayTime.value = t * (.85 + Math.random() * .3); const gg = c.createGain(); gg.gain.value = g * force; e.connect(d).connect(gg).connect(sortie); }
    e.connect(sortie); return e;
  }
  tampon(sec, f) {
    const c = this.ctx, buf = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = f(i); return buf;
  }
  impulsion(sec, pente) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), buf = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, pente); }
    return buf;
  }
  reglerVolume(v) { this.volume = v; if (this.maitre) this.maitre.gain.value = v; }

  // ---------- spatialisation ----------
  // pos : {x, z} en mètres (Vector3 du monde). Renvoie l'entrée d'une chaîne gain → filtre → panoramique, ou null si inaudible
  voie(pos, gain = 1, rev = .3) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.volume <= 0) return null;
    if (this.actives > 90) return null; // un tir synthétisé = ~9 sources
    const e = this.ecouteur(), rx = (pos?.x ?? e.x) - e.x, rz = (pos?.z ?? e.z) - e.z, cc = Math.cos(e.cap || 0), sc = Math.sin(e.cap || 0);
    const dx = rx * cc - rz * sc, dz = rx * sc + rz * cc; // dans le repère de l'écran
    const d = Math.hypot(dx, dz) + Math.max(0, e.dist - 14) * .35; // plus la caméra est haute, plus c'est lointain
    const att = gain / (1 + d / 11);
    if (att < .015) return null;
    const g = c.createGain(); g.gain.value = att;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(1800, 18000 / (1 + d / 9));
    const p = c.createStereoPanner(); p.pan.value = Math.max(-.85, Math.min(.85, dx / 14));
    g.connect(f).connect(p).connect(this.maitre);
    const s = c.createGain(); s.gain.value = rev * Math.min(1.6, .5 + d / 20); p.connect(s).connect(this.reverb);
    return g;
  }
  suivre(src, fin) {
    this.actives++;
    src.onended = () => { this.actives--; };
    src.start(this.ctx.currentTime + (fin?.retard || 0));
  }
  // bruit filtré avec enveloppe percussive
  bruit(sortie, { type = 'bandpass', freq = 1000, q = 1, duree = .1, gain = 1, attaque = .001, retard = 0, rose = false, glisse = null }) {
    const c = this.ctx, t = c.currentTime + retard;
    const src = c.createBufferSource(); src.buffer = rose ? this.bruitRose : this.bruitBlanc;
    src.playbackRate.value = .8 + Math.random() * .4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (glisse) f.frequency.exponentialRampToValueAtTime(glisse, t + duree);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attaque); g.gain.exponentialRampToValueAtTime(.0008, t + duree);
    src.connect(f).connect(g).connect(sortie);
    this.suivre(src, { retard }); src.stop(t + duree + .05);
  }
  // oscillateur avec glissement de fréquence
  ton(sortie, { forme = 'sine', de = 200, a = 60, duree = .15, gain = 1, retard = 0, attaque = .002, vibrato = 0 }) {
    const c = this.ctx, t = c.currentTime + retard;
    const o = c.createOscillator(); o.type = forme; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, a), t + duree);
    if (vibrato) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 28; lg.gain.value = vibrato; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + duree + .05); }
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attaque); g.gain.exponentialRampToValueAtTime(.0008, t + duree);
    o.connect(g).connect(sortie);
    this.suivre(o, { retard }); o.stop(t + duree + .05);
  }

  // ---------- armes ----------
  tir(arme, pos, camp) {
    const P = PROFILS[arme] || PROFILS.pistolet;
    const g0 = P.gain * (camp === 'police' ? .9 : 1);
    if (this.echantillon(arme, pos, g0 * 1.1, P.queue * .5)) { if (P.pompe && !this.echantillons.pompe_arme) { const v = this.voie(pos, .5, .1); if (v) { this.clic(v, P.pompe, 1700, .8); this.clic(v, P.pompe + .13, 1300, .9); } } return; }
    const v0 = this.voie(pos, g0, P.queue * .55); if (!v0) return;
    const v = this.echos(this.saturer(v0), .9);
    const j = .92 + Math.random() * .16; // chaque tir est un peu différent
    this.bruit(v, { type: 'highpass', freq: 600, q: .5, duree: .006, gain: 1.8, attaque: .0002 });                 // front d'onde : claquement très bref
    this.bruit(v, { type: 'highpass', freq: P.corps * 1.4 * j, q: .7, duree: .035, gain: 1.1 });                   // claquement de la bouche
    this.bruit(v, { type: 'lowpass', freq: P.corps * 2.2 * j, q: .5, duree: P.duree, gain: 1.6, attaque: .0005, glisse: 260 }); // souffle de la détonation
    this.bruit(v, { type: 'bandpass', freq: P.corps * j, q: .6, duree: P.duree, gain: 1, glisse: P.corps * .35 }); // corps du tir
    this.bruit(v, { type: 'lowpass', freq: 420, q: .8, duree: P.duree * 1.6, gain: 1.4, rose: true });             // souffle grave
    this.ton(v, { de: P.grave * 2.4 * j, a: P.grave * .6, duree: .14 + P.duree * .4, gain: 1.1 });                  // coup sourd
    this.ton(v0, { de: 70, a: 38, duree: .12 + P.duree * .5, gain: .9 * Math.min(1.4, P.gain), attaque: .001 });      // infra-basse : le tir se « sent »
    this.bruit(v0, { type: 'lowpass', freq: 1200, duree: P.duree * 4 + .25, gain: .22, rose: true, retard: .02, attaque: .03 }); // queue : écho de la pièce
    if (P.crack) this.bruit(v, { type: 'highpass', freq: 5200, q: .5, duree: .02, gain: P.crack, retard: .004 });     // onde supersonique
    if (P.plombs) this.bruit(v, { type: 'bandpass', freq: 2600, q: .4, duree: .09, gain: .5, retard: .012 });
    if (P.pompe) { this.clic(v, P.pompe, 1700, .8); this.clic(v, P.pompe + .13, 1300, .9); }                     // pompe : clac-clac
    if (P.culasse) { this.clic(v, P.culasse, 2300, .6); this.clic(v, P.culasse + .2, 1800, .7); }                 // culasse
    if (!P.plombs && Math.random() < .55) this.douille(pos, .35 + Math.random() * .25);
  }
  clic(v, retard, freq, gain) { this.bruit(v, { type: 'bandpass', freq, q: 6, duree: .03, gain, retard }); this.ton(v, { de: freq * 1.9, a: freq * 1.6, duree: .03, gain: gain * .3, retard }); }
  douille(pos, retard) {
    if (this.echantillons?.douille) { setTimeout(() => this.echantillon('douille', pos, .25, .1), retard * 1000); return; }
    const v = this.voie(pos, .22, .1); if (!v) return;
    for (let k = 0; k < 3; k++) {
      const f = 3800 + Math.random() * 2600;
      this.ton(v, { forme: 'triangle', de: f, a: f * .97, duree: .05 + Math.random() * .05, gain: .6 / (k + 1), retard: retard + k * (.06 + Math.random() * .05) });
    }
  }
  // ---------- impacts ----------
  // matiere : chair, beton, metal, bois, vitre
  impact(matiere, pos) {
    if (this.echantillon('impact_' + matiere, pos, matiere === 'chair' ? .7 : .5, .2)) return;
    const v = this.voie(pos, matiere === 'chair' ? .7 : .5, .2); if (!v) return;
    if (matiere === 'chair') {
      this.bruit(v, { type: 'lowpass', freq: 650, q: 1.5, duree: .09, gain: 1.4, rose: true });
      this.ton(v, { de: 140, a: 55, duree: .09, gain: .8 });
    } else if (matiere === 'metal') {
      this.bruit(v, { type: 'highpass', freq: 3000, duree: .03, gain: .8 });
      const f = 1800 + Math.random() * 1800;
      this.ton(v, { forme: 'triangle', de: f, a: f * .9, duree: .35, gain: .35 });
      this.ton(v, { de: f * 1.51, a: f * 1.4, duree: .25, gain: .15 });
    } else if (matiere === 'bois') {
      this.bruit(v, { type: 'bandpass', freq: 700, q: 2, duree: .07, gain: 1.2 });
      this.bruit(v, { type: 'bandpass', freq: 2200, q: 3, duree: .04, gain: .5, retard: .01 });
    } else if (matiere === 'vitre') {
      this.verre(pos, .5);
      return;
    } else {
      this.bruit(v, { type: 'bandpass', freq: 2400, q: 1.2, duree: .05, gain: 1 });
      this.bruit(v, { type: 'lowpass', freq: 900, duree: .12, gain: .6, rose: true });
    }
    // ricochet : sifflement qui s'éloigne
    if (matiere !== 'chair' && Math.random() < .22) this.ton(v, { forme: 'sine', de: 3200 + Math.random() * 1500, a: 900, duree: .3 + Math.random() * .2, gain: .25, retard: .02, vibrato: 60 });
  }
  passage(pos) { // balle qui frôle : souffle court
    const v = this.voie(pos, .35, .05); if (!v) return;
    this.bruit(v, { type: 'bandpass', freq: 1800, q: 1.5, duree: .08, gain: .7, attaque: .03, glisse: 700 });
  }
  // ---------- explosifs ----------
  explosion(pos) {
    if (this.echantillon('explosion', pos, 1.6, .9)) return;
    const v = this.voie(pos, 1.6, .9); if (!v) return;
    this.bruit(v, { type: 'highpass', freq: 1500, duree: .06, gain: 1.4 });
    this.bruit(v, { type: 'lowpass', freq: 900, duree: 1.4, gain: 2, rose: true, glisse: 120 });
    this.bruit(v, { type: 'bandpass', freq: 400, q: .5, duree: .9, gain: 1.2 });
    this.ton(v, { de: 110, a: 28, duree: .9, gain: 1.6 });
    for (let k = 0; k < 6; k++) this.bruit(v, { type: 'bandpass', freq: 1500 + Math.random() * 3000, q: 3, duree: .05, gain: .3, retard: .25 + Math.random() * .8 }); // débris qui retombent
  }
  flashbang(pos, sifflement = 0) {
    if (sifflement > 0 && this.ctx && this.echantillons?.flashbang) this.ton(this.maitre, { de: 3600, a: 3400, duree: 1.5 + 2.5 * sifflement, gain: .07 * sifflement, attaque: .05 });
    if (this.echantillon('flashbang', pos, 1.5, .8)) return;
    const v = this.voie(pos, 1.5, .8); if (!v) return;
    this.bruit(v, { type: 'highpass', freq: 900, duree: .12, gain: 1.8 });
    this.bruit(v, { type: 'lowpass', freq: 1400, duree: .7, gain: 1.4, rose: true });
    this.ton(v, { de: 160, a: 40, duree: .4, gain: 1.2 });
    if (sifflement > 0 && this.ctx) this.ton(this.maitre, { de: 3600, a: 3400, duree: 1.5 + 2.5 * sifflement, gain: .07 * sifflement, attaque: .05 }); // acouphène
  }
  cliquetis(pos) { // grenade qui rebondit
    const v = this.voie(pos, .45, .15); if (!v) return;
    for (let k = 0; k < 3; k++) { const f = 2400 + Math.random() * 900; this.ton(v, { forme: 'triangle', de: f, a: f * .95, duree: .08, gain: .5 / (k + 1), retard: k * .12 }); }
  }
  bip(pos, aigu = false) {
    const v = this.voie(pos, .45, .05); if (!v) return;
    this.ton(v, { forme: 'square', de: aigu ? 2200 : 1700, a: aigu ? 2200 : 1700, duree: .07, gain: .25 });
  }
  // ---------- décor ----------
  verre(pos, force = 1) {
    if (this.echantillon('verre', pos, .8 * force, .3)) return;
    const v = this.voie(pos, .8 * force, .3); if (!v) return;
    this.bruit(v, { type: 'highpass', freq: 2500, duree: .25, gain: 1.2 });
    for (let k = 0; k < 10 * force; k++) { const f = 3000 + Math.random() * 5000; this.ton(v, { forme: 'triangle', de: f, a: f * .9, duree: .06 + Math.random() * .1, gain: .25, retard: Math.random() * .5 }); }
  }
  porteEnfoncee(pos, cede) {
    if (this.echantillon('porte_enfoncee', pos, 1, .5)) return;
    const v = this.voie(pos, 1, .5); if (!v) return;
    this.bruit(v, { type: 'lowpass', freq: 500, duree: .25, gain: 1.6, rose: true });
    this.ton(v, { de: 120, a: 50, duree: .2, gain: 1.1 });
    if (cede) { this.bruit(v, { type: 'bandpass', freq: 1100, q: 1.5, duree: .18, gain: 1, retard: .02 }); this.bruit(v, { type: 'lowpass', freq: 700, duree: .4, gain: .9, retard: .25, rose: true }); }
  }
  porte(pos) {
    const v = this.voie(pos, .4, .2); if (!v) return;
    this.clic(v, 0, 1500, .6);
    this.ton(v, { forme: 'sawtooth', de: 240, a: 380, duree: .45, gain: .05, retard: .08, vibrato: 25 });
  }
  // ---------- arrivée sur les lieux ----------
  // sirène « deux tons » à la française ; renvoie une fonction pour l'arrêter (fondu)
  sirene(pos, duree = 4) {
    const c = this.ctx, v = this.voie(pos, .55, .5); if (!v) return () => {};
    const t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'square'; f.type = 'lowpass'; f.frequency.value = 2200; f.Q.value = 2;
    for (let k = 0; k * .5 < duree + 1; k++) o.frequency.setValueAtTime(k % 2 ? 580 : 435, t + k * .5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .25);
    o.connect(f).connect(g).connect(v); this.suivre(o); o.stop(t + duree + 1.2);
    return (fondu = .8) => { const n = c.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + fondu); o.frequency.cancelScheduledValues(n); o.frequency.setValueAtTime(o.frequency.value, n); o.frequency.exponentialRampToValueAtTime(220, n + fondu); };
  }
  // ronronnement du moteur pendant duree, puis coupure
  moteur(pos, duree) {
    const v = this.voie(pos, .7, .1); if (!v) return;
    this.bruit(v, { type: 'lowpass', freq: 160, q: 3, duree, gain: 1.1, rose: true, attaque: .3 });
    this.ton(v, { forme: 'sawtooth', de: 48, a: 30, duree, gain: .12, attaque: .3 });
  }
  freinage(pos) { // crissement court des pneus + soupir des freins pneumatiques
    const v = this.voie(pos, .5, .2); if (!v) return;
    this.bruit(v, { type: 'bandpass', freq: 2600, q: 8, duree: .45, gain: .5, attaque: .05, glisse: 1900 });
    this.bruit(v, { type: 'highpass', freq: 3500, duree: .5, gain: .35, retard: .5, attaque: .02 });
  }
  portiere(pos, retard = 0) { // porte coulissante du fourgon : roulement puis claquement
    const v = this.voie(pos, .6, .3); if (!v) return;
    this.bruit(v, { type: 'bandpass', freq: 900, q: 2, duree: .35, gain: .5, retard, attaque: .08 });
    this.bruit(v, { type: 'lowpass', freq: 500, duree: .2, gain: 1.2, rose: true, retard: retard + .35 });
    this.clic(v, retard + .36, 1400, .6);
  }
  radio() { // grésillement d'émetteur avant chaque message radio
    if (!this.ctx || this.ctx.state !== 'running') return;
    const g = this.ctx.createGain(); g.gain.value = .35; g.connect(this.maitre);
    this.bruit(g, { type: 'bandpass', freq: 1800, q: 1.5, duree: .12, gain: .7 });
    this.ton(g, { forme: 'square', de: 1250, a: 1250, duree: .05, gain: .12, retard: .12 });
  }
  menottes(pos) { if (this.echantillon('menottes', pos, .45, .1)) return; const v = this.voie(pos, .45, .1); if (!v) return; for (let k = 0; k < 4; k++) this.clic(v, k * .07, 2800 + k * 200, .5); }
  metal(pos) { // barricade posée
    const v = this.voie(pos, .8, .4); if (!v) return;
    this.bruit(v, { type: 'lowpass', freq: 600, duree: .2, gain: 1.2, rose: true });
    this.ton(v, { forme: 'triangle', de: 420, a: 380, duree: .6, gain: .4 }); this.ton(v, { de: 1130, a: 1100, duree: .4, gain: .2 });
  }
  chute(pos) { const v = this.voie(pos, .6, .2); if (!v) return; this.bruit(v, { type: 'lowpass', freq: 380, duree: .22, gain: 1.4, rose: true }); this.ton(v, { de: 90, a: 45, duree: .18, gain: .6 }); }
}
