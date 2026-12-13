// Moteur de la campagne : une suite d'opérations jouées en 3D. Entre deux opérations : recrutement, entraînement,
// soins, équipement et un événement à trancher. Sans DOM (testable sous Node).
import { EQUIPE, TRAITS, TRAITS_DEPART, TRAITS_POSITIFS, TRAITS_NEGATIFS, NOMS, OPERATIONS, NIVEAUX, COUTS, AMELIORATIONS, SEUILS_XP, XP_ENTRAINEMENT, EVENEMENTS } from './donnees.js';
export { SEUILS_XP };

const alea = (a, b) => a + Math.random() * (b - a);
const choix = l => l[Math.floor(Math.random() * l.length)];
const melange = l => { const r = [...l]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const borne = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const CLE = 'campagne_sauvegarde';
export const VERSION = 2;

// budget de départ et force des suspects selon la difficulté
export const DIFFICULTES = {
  facile: { nom: 'Recrue', desc: 'Plus de budget, des suspects moins résistants, les agents tombés survivent plus souvent.', budget: 20000, ennemis: { pv: .9, precision: .9, reaction: 1.1 }, mort: .7 },
  normal: { nom: 'Commissaire', desc: "L'expérience prévue : chaque perte compte.", budget: 14000, ennemis: { pv: 1, precision: 1, reaction: 1 }, mort: 1 },
  difficile: { nom: 'Préfet de fer', desc: 'Budget serré, suspects aguerris, peu de seconde chance.', budget: 9000, ennemis: { pv: 1.1, precision: 1.07, reaction: .9 }, mort: 1.25 },
};

let uid = 0;
function nomAleatoire() { return `${NOMS.grades[0]} ${choix(NOMS.prenoms)} ${choix(NOMS.noms)}`; }
function creerAgent(spec, { niveau = 1, nom, traits } = {}) {
  return {
    uid: ++uid, spec, nom: nom || EQUIPE[spec].nom, niveau, xp: SEUILS_XP[niveau - 1],
    traits: traits || [...TRAITS_DEPART[spec]], statut: 'actif', repos: 0, missions: 0, arrestations: 0, entraine: false, histoire: [],
  };
}
function candidat() {
  const spec = choix(Object.keys(EQUIPE)), niveau = Math.random() < .3 ? 2 : 1;
  const traits = [choix(TRAITS_POSITIFS)]; if (Math.random() < .45) traits.push(choix(TRAITS_NEGATIFS)); else if (Math.random() < .3) traits.push(choix(TRAITS_POSITIFS.filter(t => t !== traits[0])));
  return { spec, niveau, nom: nomAleatoire(), traits, cout: niveau === 2 ? COUTS.recrueNiv2 : COUTS.recrue };
}

export class Campagne {
  constructor(etat, reglages = {}) {
    this.E = etat && etat.version === VERSION ? etat : this.nouvelle(reglages);
    uid = Math.max(0, ...this.E.agents.map(p => p.uid));
    this.ecouteurs = { maj: [], journal: [] };
    this.A = this.aides();
  }
  get D() { return DIFFICULTES[this.E.difficulte] || DIFFICULTES.normal; }
  nouvelle({ nom = 'Commissaire Bertin', difficulte = 'normal' } = {}) {
    uid = 0;
    const D = DIFFICULTES[difficulte] || DIFFICULTES.normal;
    return {
      version: VERSION, commissaire: nom, difficulte, budget: D.budget, confiance: 60, operation: 0, tentatives: 0,
      agents: Object.keys(EQUIPE).map(s => creerAgent(s, { niveau: s === 'chef' ? 2 : 1 })),
      recrues: [candidat(), candidat(), candidat()], ameliorations: {}, journal: [], drapeaux: {}, deja: {},
      stats: { reussites: 0, echecs: 0, arrestations: 0, morts: 0, etoiles: 0 }, missionEnCours: null, evenement: null, fini: false,
    };
  }
  sur(type, f) { this.ecouteurs[type].push(f); }
  emettre(type, ...a) { for (const f of this.ecouteurs[type]) f(...a); }
  sauver() { try { globalThis.localStorage?.setItem(CLE, JSON.stringify(this.E)); } catch { /* stockage indisponible */ } }
  static charger() {
    try { const s = globalThis.localStorage?.getItem(CLE); if (!s) return null; const e = JSON.parse(s); return e.version === VERSION ? new Campagne(e) : null; } catch { return null; }
  }
  static effacer() { try { globalThis.localStorage?.removeItem(CLE); } catch { /* indisponible */ } }

  // ---------- aides (utilisées par les événements) ----------
  aides() {
    const self = this, E = () => this.E;
    return {
      budget: n => { E().budget += n; },
      confiance: n => { E().confiance = borne(E().confiance + n); },
      xp: (p, n) => self.gagnerXp(p, n),
      trait: (p, t) => { if (!p.traits.includes(t)) { p.traits.push(t); self.histoire(p, `Gagne le trait « ${TRAITS[t].nom} ».`); } },
      depart: p => { p.statut = 'parti'; self.histoire(p, "Quitte l'unité."); self.journal(`${p.nom} quitte l'unité.`, 'mauvais'); },
      actifs: () => melange(self.vivants()),
      un: f => { const L = self.vivants().filter(f); return L.length ? { a: choix(L) } : null; },
      moinsXp: n => [...self.vivants()].sort((a, b) => a.xp - b.xp).slice(0, n),
      nouvelAgent: (spec, traits) => { const p = creerAgent(spec, { nom: nomAleatoire(), traits }); self.E.agents.push(p); self.histoire(p, "Rejoint l'unité."); return p; },
    };
  }
  journal(texte, type = 'info') { this.E.journal.unshift({ op: this.E.operation + 1, texte, type }); this.E.journal.length = Math.min(this.E.journal.length, 60); this.emettre('journal'); }
  histoire(p, t) { p.histoire.unshift(`Opération ${this.E.operation + 1} : ${t}`); p.histoire.length = Math.min(p.histoire.length, 15); }

  // ---------- valeurs dérivées ----------
  vivants() { return this.E.agents.filter(p => p.statut === 'actif' || p.statut === 'blesse'); }
  disponibles() { return this.E.agents.filter(p => p.statut === 'actif'); }
  morts() { return this.E.agents.filter(p => p.statut === 'mort'); }
  operationCourante() { return OPERATIONS[this.E.operation] || null; }
  niveauOp(op = this.operationCourante()) { return NIVEAUX[op.niveau]; }
  // statistiques de l'agent en mission 3D
  modsAgent(p) {
    const a = this.E.ameliorations;
    let precision = (1 + .03 * (p.niveau - 1)) * (a.stand_tir ? 1.05 : 1), pv = 5 * (p.niveau - 1) + (a.gilets ? 15 : 0), vitesse = 1, sommation = 0;
    for (const t of p.traits) { const T = TRAITS[t]; precision *= T.precision || 1; pv += T.pv || 0; vitesse *= T.vitesse || 1; sommation += T.sommation || 0; }
    return { id: p.spec, uid: p.uid, nom: p.nom, niveau: p.niveau, traits: p.traits.map(t => TRAITS[t].nom), precision, pvBonus: pv, vitesse, sommation, flashBonus: a.grenades ? 1 : 0 };
  }

  // ---------- entre deux opérations ----------
  peutPayer(n) { return this.E.budget >= n; }
  recruter(i) {
    const c = this.E.recrues[i]; if (!c || !this.peutPayer(c.cout)) return null;
    this.E.budget -= c.cout; this.E.recrues.splice(i, 1);
    const p = creerAgent(c.spec, { niveau: c.niveau, nom: c.nom, traits: c.traits });
    this.E.agents.push(p); this.histoire(p, "Rejoint l'unité.");
    this.journal(`${p.nom} rejoint l'unité (${EQUIPE[p.spec].role}, niveau ${p.niveau}).`, 'bon');
    this.sauver(); this.emettre('maj'); return p;
  }
  entrainer(p) {
    if (p.entraine || p.statut !== 'actif' || p.niveau >= 5 || !this.peutPayer(COUTS.entrainement)) return false;
    this.E.budget -= COUTS.entrainement; p.entraine = true;
    const monte = this.gagnerXp(p, XP_ENTRAINEMENT);
    this.journal(`${p.nom} s'entraîne (+${XP_ENTRAINEMENT} XP)${monte ? ` et passe niveau ${p.niveau}` : ''}.`, 'info');
    this.sauver(); this.emettre('maj'); return true;
  }
  soigner(p) {
    if (p.statut !== 'blesse' || !this.peutPayer(COUTS.soins)) return false;
    this.E.budget -= COUTS.soins; p.statut = 'actif'; p.repos = 0;
    this.journal(`${p.nom} reçoit des soins intensifs et reprend du service.`, 'info');
    this.sauver(); this.emettre('maj'); return true;
  }
  renvoyer(p) {
    p.statut = 'renvoye'; this.histoire(p, "Est renvoyé de l'unité."); this.journal(`${p.nom} est renvoyé.`, 'mauvais');
    this.sauver(); this.emettre('maj');
  }
  ameliorer(id) {
    const a = AMELIORATIONS.find(x => x.id === id);
    if (!a || this.E.ameliorations[id] || !this.peutPayer(a.cout)) return false;
    this.E.budget -= a.cout; this.E.ameliorations[id] = true;
    this.journal(`Achat : ${a.nom}.`, 'info'); this.sauver(); this.emettre('maj'); return true;
  }

  // ---------- opération ----------
  // prépare la mission 3D et renvoie ce que la page mission lira (localStorage campagne_mission)
  preparerMission(equipe) {
    const op = this.operationCourante(); if (!op || !equipe.length || equipe.length > 4) return null;
    if (equipe.some(p => p.statut !== 'actif')) return null;
    const N = this.niveauOp(op).ennemis, D = this.D.ennemis, indic = this.E.drapeaux.indic ? .9 : 1;
    const ennemis = { pv: N.pv * D.pv * indic, precision: N.precision * D.precision, reaction: N.reaction * D.reaction };
    const m = { mission: op.mission, titre: op.titre, operation: this.E.operation, equipe: equipe.map(p => this.modsAgent(p)), reglages: { ennemis } };
    this.E.missionEnCours = m;
    this.sauver();
    return m;
  }
  abandonnerMission() { this.E.missionEnCours = null; this.sauver(); this.emettre('maj'); }
  // résultat écrit par la page mission ; renvoie le rapport à afficher
  appliquerResultat(res) {
    const E = this.E, m = E.missionEnCours; if (!m) return null;
    const op = OPERATIONS[m.operation];
    E.missionEnCours = null;
    const lignes = [], equipe = m.equipe.map(x => E.agents.find(p => p.uid === x.uid));
    const medic = equipe.some(p => p?.spec === 'medecin');
    let meilleur = null;
    // les blessés des opérations précédentes se reposent
    for (const p of E.agents) if (p.statut === 'blesse' && !equipe.includes(p) && --p.repos <= 0) { p.statut = 'actif'; p.repos = 0; lignes.push(`${p.nom} est rétabli.`); }
    equipe.forEach((p, k) => {
      if (!p) return;
      const r = res.police[k] || { pv: 100, pvMax: 100 };
      p.missions++; p.arrestations += res.arretes || 0; p.entraine = false;
      if (r.aTerre) {
        let risque = (res.victoire ? .3 : .5) * this.D.mort * (medic ? .6 : 1) * (E.ameliorations.infirmerie ? .5 : 1);
        for (const t of p.traits) risque *= TRAITS[t].risque || 1;
        if (Math.random() < risque) { this.mourir(p, op.titre); lignes.push(`✝ ${p.nom} n'a pas survécu à ses blessures.`); return; }
        this.blesser(p, 2); lignes.push(`${p.nom} est grièvement blessé : absent ${p.repos} opérations.`);
      } else if (r.pv < r.pvMax * .5) { this.blesser(p, 1); lignes.push(`${p.nom} est blessé : absent à la prochaine opération.`); }
      const xp = res.victoire ? 40 + 15 * res.etoiles : 15;
      if (this.gagnerXp(p, xp)) lignes.push(`${p.nom} passe niveau ${p.niveau} !`);
      if (!r.aTerre && (!meilleur || r.pv > meilleur.pv)) meilleur = { p, pv: r.pv };
    });
    for (const p of E.agents) p.entraine = false;
    // conséquences
    const double = E.drapeaux.journaliste ? 2 : 1; delete E.drapeaux.journaliste; delete E.drapeaux.indic;
    let conf = res.victoire ? (res.etoiles - 1) * 5 - 5 * res.civilsMorts : -15 - 5 * res.civilsMorts;
    if (E.drapeaux.promesse) { delete E.drapeaux.promesse; if (res.etoiles < 3) { conf -= 15; lignes.push('Promesse au préfet non tenue : confiance −15.'); } }
    conf *= double;
    const prime = res.victoire ? op.prime + Math.round(res.score * 4) : 2000;
    this.A.confiance(conf); this.A.budget(prime);
    E.stats.arrestations += res.arretes || 0; E.stats.etoiles += res.etoiles || 0;
    if (res.victoire) {
      E.stats.reussites++; E.operation++; E.tentatives = 0;
      if (res.etoiles === 3 && meilleur) E.drapeaux.exploit = meilleur.p.uid;
    } else { E.stats.echecs++; E.tentatives++; }
    E.recrues = [candidat(), candidat(), candidat()];
    this.journal(`${op.titre} : ${res.victoire ? `réussite (${'★'.repeat(res.etoiles)})` : 'échec'}.`, res.victoire ? 'bon' : 'mauvais');
    const rapport = {
      titre: res.victoire ? 'Opération réussie' : 'Opération ratée', sous: op.titre, victoire: res.victoire,
      lignes: [`Score : ${res.score} — ${'★'.repeat(res.etoiles)}${'☆'.repeat(3 - res.etoiles)}`, `Suspects arrêtés : ${res.arretes}, abattus : ${res.tues}, civils tués : ${res.civilsMorts}`, ...lignes],
      effets: `Prime +${prime.toLocaleString('fr-FR')} € · confiance du préfet ${conf >= 0 ? '+' : ''}${conf}${res.victoire ? '' : " · l'opération est à refaire"}`,
    };
    this.verifierFin();
    this.sauver(); this.emettre('maj');
    return rapport;
  }
  blesser(p, repos) {
    p.statut = 'blesse'; p.repos = Math.max(1, repos - (this.E.ameliorations.infirmerie && repos > 1 ? 1 : 0));
    this.histoire(p, `Blessé${repos > 1 ? ' grièvement' : ''}.`);
  }
  mourir(p, ou) {
    p.statut = 'mort'; this.E.stats.morts++; this.E.drapeaux.deuil = p.nom;
    this.histoire(p, `Mort en service (${ou}).`);
    this.A.confiance(-3);
    this.journal(`✝ ${p.nom} est mort en service. L'unité est en deuil.`, 'mauvais');
  }
  gagnerXp(p, n) {
    const avant = p.niveau;
    p.xp = Math.max(SEUILS_XP[p.niveau - 1], p.xp + n);
    while (p.niveau < 5 && p.xp >= SEUILS_XP[p.niveau]) p.niveau++;
    if (p.niveau > avant) {
      this.histoire(p, `Passe niveau ${p.niveau}.`);
      if (p.niveau === 3) this.A.trait(p, choix(TRAITS_POSITIFS.filter(t => !p.traits.includes(t))) || 'veteran');
      if (p.niveau >= 4) this.A.trait(p, 'veteran');
      return true;
    }
    return false;
  }

  // ---------- événements ----------
  tirerEvenement() {
    const E = this.E; if (E.fini) return null;
    const cand = [];
    for (const ev of EVENEMENTS) {
      if (ev.unique && E.deja[ev.id]) continue;
      if (E.deja[ev.id] && E.operation + E.stats.echecs - E.deja[ev.id] < 3) continue;
      const ctx = ev.cond(E, this.A); if (ctx) cand.push({ ev, ctx });
    }
    // les conséquences directes (deuil, héros, préfet) passent en premier
    const prio = cand.filter(c => ['trauma', 'decoration', 'prefet_budget'].includes(c.ev.id));
    const c = prio.length ? prio[0] : cand.length ? choix(cand) : null;
    if (!c) return null;
    E.deja[c.ev.id] = E.operation + E.stats.echecs;
    this.courant = c;
    const val = v => typeof v === 'function' ? v(c.ctx, E) : v;
    return { titre: c.ev.titre, image: val(c.ev.image), texte: val(c.ev.texte), choix: c.ev.choix.map((ch, i) => ({ texte: val(ch.texte), info: val(ch.info), i })) };
  }
  choisir(i) {
    const { ev, ctx } = this.courant; this.courant = null;
    const ch = ev.choix[i];
    const res = ch.effet(this.E, ctx, this.A);
    this.journal(`${ev.titre} — ${typeof ch.texte === 'function' ? ch.texte(ctx) : ch.texte}.${typeof res === 'string' ? ' ' + res : ''}`, 'evenement');
    this.verifierFin(); this.sauver(); this.emettre('maj');
    return res;
  }

  // ---------- fin ----------
  verifierFin() {
    const E = this.E; if (E.fini) return;
    if (E.operation >= OPERATIONS.length) return this.terminer(true, 'Le réseau du Baron est démantelé. Toutes les opérations sont réussies.');
    if (E.confiance <= 0) return this.terminer(false, 'Le préfet vous retire sa confiance : vous êtes relevé de votre commandement.');
    if (this.vivants().length === 0 || (this.vivants().length < 2 && E.budget < COUTS.recrue)) return this.terminer(false, "Il ne reste plus assez d'agents pour mener une opération.");
  }
  terminer(victoire, raison) {
    const E = this.E; E.fini = true;
    E.fin = { victoire, raison, note: Math.round(E.stats.etoiles * 10 + E.confiance - E.stats.morts * 15 - E.stats.echecs * 8 + E.budget / 2000) };
    this.journal(raison, victoire ? 'bon' : 'mauvais');
  }
}
