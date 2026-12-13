// Teste l'interface du commissariat dans jsdom : chargement, choix de l'équipe, achats, lancement, retour de mission 3D, événement.
import fs from 'fs';
import { JSDOM } from 'jsdom';
const html = fs.readFileSync('campagne.html', 'utf8').replace(/<script type="module"[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'http://localhost/campagne.html', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window', 'document', 'localStorage', 'HTMLElement', 'Node', 'innerWidth', 'innerHeight'])
  Object.defineProperty(globalThis, k, { value: k === 'window' ? w : w[k], configurable: true, writable: true });
globalThis.addEventListener = w.addEventListener.bind(w);
let destination = null;
globalThis.location = { set href(v) { destination = v; }, get href() { return 'http://localhost/campagne.html'; } };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
globalThis.fetch = async () => ({ ok: true, json: async () => index });
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) process.exitCode = 1; };
const $ = s => w.document.querySelector(s);
const attendre = () => new Promise(r => setTimeout(r, 50));

localStorage.setItem('campagne_nouvelle', JSON.stringify({ nom: 'Commissaire Test', difficulte: 'normal' }));
await import('../../campagne/ui.js'); await attendre();
const C = w.campagne;
ok(C && !$('#chargement'), 'chargement terminé');
ok(/Commissaire Test/.test($('#commissaire').textContent), 'nom du commissaire affiché');
ok($('#agents').children.length === 8, '8 agents affichés');
ok(!$('#voile').hidden && /Premiers pas/.test($('#voile').textContent), 'fenêtre « Premiers pas »');
$('#voile .choix button').click();
ok($('#voile').hidden, 'fenêtre fermée');
ok(/Opération Coffre-Fort/.test($('#operation').textContent), 'première opération : la banque');
ok($('#lancer').disabled, 'lancement impossible sans équipe');
// équipe de 4
[...$('#agents').children].slice(0, 5).forEach(c => c.click());
ok($('#agents').querySelectorAll('.choisi').length === 4, '4 agents au maximum dans l\'équipe');
ok(!$('#lancer').disabled && /4 agents/.test($('#lancer').textContent), 'bouton de lancement actif');
// achats
const budget = C.E.budget;
[...$('#ameliorations').querySelectorAll('button')][0].click();
ok(C.E.ameliorations.gilets && C.E.budget === budget - 8000, 'gilets achetés');
$('#agents .agent .acts button').click();
ok(C.E.agents.some(p => p.entraine), 'agent entraîné');
const nb = C.E.agents.length; $('#recrues button').click();
ok(C.E.agents.length === nb + 1 || C.E.budget < 5000, 'recrue engagée');
// lancement
$('#lancer').click();
ok(destination === 'mission.html#campagne', 'départ vers la mission 3D');
const m = JSON.parse(localStorage.getItem('campagne_mission'));
ok(m.mission === 'banque' && m.equipe.length === 4 && m.reglages.ennemis.pv === 1, 'mission transmise (banque, 4 agents, réglages)');
ok(m.equipe.every(x => x.pvBonus >= 15), 'bonus des gilets transmis');
// retour de mission : victoire, un agent à terre
const equipe = m.equipe.map(x => C.E.agents.find(p => p.uid === x.uid));
localStorage.setItem('campagne_resultat', JSON.stringify({ mission: 'banque', victoire: true, score: 1800, etoiles: 3, arretes: 4, tues: 2, civilsMorts: 0,
  police: [{ pv: 0, pvMax: 100, aTerre: true }, { pv: 30, pvMax: 100 }, { pv: 90, pvMax: 100 }, { pv: 100, pvMax: 100 }] }));
// rechargement de la page : nouvelle instance de l'interface
w.document.body.innerHTML = new JSDOM(html).window.document.body.innerHTML;
await import('../../campagne/ui.js?2'); await attendre();
const C2 = w.campagne;
ok(C2 !== C && C2.E.operation === 1, 'opération réussie : on passe à la suivante');
ok(/Opération réussie/.test($('#voile').textContent), 'rapport affiché');
ok(/Opération Docks/.test($('#operation').textContent), 'deuxième opération : l\'entrepôt');
const e0 = C2.E.agents.find(p => p.uid === equipe[0].uid), e1 = C2.E.agents.find(p => p.uid === equipe[1].uid);
ok(e0.statut === 'mort' || (e0.statut === 'blesse' && e0.repos >= 1), 'agent tombé : mort ou grièvement blessé');
ok(e1.statut === 'blesse', 'agent touché : blessé');
ok(C2.E.agents.find(p => p.uid === equipe[3].uid).xp > 0, 'expérience gagnée');
$('#voile .choix .gros').click();
ok(!$('#voile').hidden && $('#voile .fenetre:not(.sombre)'), 'un événement suit le rapport');
$('#voile .choix button').click();
while (!$('#voile').hidden) $('#voile .choix button').click();
ok(/Opération Coffre-Fort : réussite/.test($('#journal').textContent), 'journal mis à jour');
// soins d'un blessé
const blesse = C2.E.agents.find(p => p.statut === 'blesse');
if (blesse) { C2.E.budget = 50000; C2.emettre('maj'); [...$('#agents').querySelectorAll('button')].find(b => /Soigner/.test(b.textContent)).click(); ok(blesse.statut === 'actif', 'blessé soigné'); }
// mission abandonnée
C2.preparerMission(C2.disponibles().slice(0, 2)); C2.emettre('maj');
ok(!$('#banniere').hidden, 'bannière « opération en cours »');
[...$('#banniere').querySelectorAll('button')][1].click(); $('#voile .choix .gros').click();
ok(!C2.E.missionEnCours && C2.E.stats.echecs === 1, 'abandon compté comme échec');
