// Simule des campagnes complètes : un joueur automatique choisit l'équipe, dépense l'argent et tranche les événements.
// Les résultats des missions 3D sont tirés au hasard (taux de réussite REUSSITE, 0,7 par défaut).
// node tools/test/test_campagne.mjs [nombre de campagnes] [difficulté]
import { Campagne } from '../../campagne/moteur.js';
import { OPERATIONS, AMELIORATIONS, EVENEMENTS } from '../../campagne/donnees.js';
const N = +(process.argv[2] || 200), diff = process.argv[3] || 'normal', REUSSITE = +(process.env.REUSSITE || .7);
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) process.exitCode = 1; };
const vus = {}, bilan = { gagnees: 0, perdues: 0, morts: 0, ops: 0, budgetFin: 0, raisons: {} };
for (let n = 0; n < N; n++) {
  const C = new Campagne(null, { nom: 'Test', difficulte: diff });
  for (let g = 0; g < 60 && !C.E.fini; g++) {
    // dépenses : soins, recrue si moins de 6 agents, améliorations, entraînement
    for (const p of C.vivants()) if (p.statut === 'blesse' && C.disponibles().length < 4) C.soigner(p);
    if (C.vivants().length < 6) C.recruter(0);
    for (const a of AMELIORATIONS) if (C.E.budget > a.cout + 6000) C.ameliorer(a.id);
    for (const p of C.disponibles()) if (C.E.budget > 8000) C.entrainer(p);
    const equipe = [...C.disponibles()].sort((a, b) => b.niveau - a.niveau).slice(0, 4);
    if (!equipe.length) { C.verifierFin(); if (!C.E.fini) C.terminer(false, 'bloqué'); break; }
    const m = C.preparerMission(equipe);
    if (!m) throw new Error('mission non préparée');
    const v = Math.random() < REUSSITE * (equipe.length / 4), et = v ? 1 + Math.floor(Math.random() * 3) : 0;
    const police = equipe.map(() => { const aTerre = Math.random() < (v ? .1 : .35); const pv = aTerre ? 0 : Math.round(20 + Math.random() * 100); return { pv, pvMax: 115, aTerre }; });
    const r = C.appliquerResultat({ victoire: v, score: v ? 600 + et * 400 : 150, etoiles: et, arretes: 3, tues: 2, civilsMorts: Math.random() < .15 ? 1 : 0, police });
    if (!r || !r.lignes.length) throw new Error('rapport vide');
    bilan.ops++;
    const ev = C.tirerEvenement();
    if (ev) { vus[ev.titre] = (vus[ev.titre] || 0) + 1; C.choisir(Math.floor(Math.random() * ev.choix.length)); }
  }
  if (!C.E.fini) C.terminer(false, 'trop long');
  const f = C.E.fin; f.victoire ? bilan.gagnees++ : bilan.perdues++;
  bilan.raisons[f.raison] = (bilan.raisons[f.raison] || 0) + 1; bilan.morts += C.E.stats.morts; bilan.budgetFin += C.E.budget;
  // sauvegarde : aller-retour JSON
  const C2 = new Campagne(JSON.parse(JSON.stringify(C.E)));
  if (C2.E.operation !== C.E.operation || C2.E.agents.length !== C.E.agents.length) throw new Error('sauvegarde incohérente');
}
console.log(`${N} campagnes (${diff}, réussite ${REUSSITE * 100} %) : ${bilan.gagnees} gagnées, ${bilan.perdues} perdues, ${(bilan.ops / N).toFixed(1)} opérations jouées, ${(bilan.morts / N).toFixed(1)} morts, budget final moyen ${Math.round(bilan.budgetFin / N)} €`);
for (const [r, k] of Object.entries(bilan.raisons)) console.log(`   ${k} × ${r}`);
console.log('événements vus :', Object.entries(vus).map(([t, k]) => `${t} (${k})`).join(', '));
ok(bilan.gagnees > 0, 'des campagnes sont gagnées');
ok(!bilan.raisons['trop long'] && !bilan.raisons['bloqué'], 'aucune campagne bloquée');
ok(Object.keys(vus).length >= EVENEMENTS.length - 1, `événements variés (${Object.keys(vus).length} / ${EVENEMENTS.length})`);
ok(OPERATIONS.length === 8, '8 opérations');
