// Interface du commissariat : équipe, prochaine opération, recrutement, équipement, événements et rapports.
import { Campagne, SEUILS_XP } from './moteur.js';
import { EQUIPE, TRAITS, OPERATIONS, NIVEAUX, COUTS, AMELIORATIONS, XP_ENTRAINEMENT } from './donnees.js';
import { MISSIONS } from '../jeu/missions.js';
import { installerInterface, naviguer, notifier, compter, sonUI } from '../jeu/interface.js';
installerInterface();

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const euros = n => `${Math.round(n).toLocaleString('fr-FR')} €`;
const stock = {
  lire: k => { try { return localStorage.getItem(k); } catch { return null; } },
  ecrire: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  effacer: k => { try { localStorage.removeItem(k); } catch { /* indisponible */ } },
};

let index = null, C = null, equipe = [], file = [], budgetAffiche = null, premierRendu = true;
const portrait = spec => index?.personnages?.[spec]?.portrait || '';
const puceTrait = t => `<span class="tr" style="border-color:${TRAITS[t].couleur};color:${TRAITS[t].couleur}" title="${TRAITS[t].desc}">${TRAITS[t].nom}</span>`;
const libre = () => $('#voile').hidden;

// ---------- fenêtres ----------
function ouvrir(html, sombre = false) {
  const v = $('#voile'); v.innerHTML = ''; v.hidden = false; sonUI('ouvrir');
  const f = el('div', 'fenetre' + (sombre ? ' sombre' : ''), html); v.appendChild(f);
  return f;
}
function fermer() { $('#voile').hidden = true; $('#voile').innerHTML = ''; const f = file.shift(); if (f) f(); }
const enFile = f => { if (libre()) f(); else file.push(f); };
function bouton(f, texte, action, cls = '') { const b = el('button', cls, texte); b.onclick = action; f.querySelector('.choix').appendChild(b); return b; }
function confirmer(titre, texte, oui) {
  const f = ouvrir(`<header><div><h3>${titre}</h3></div></header><div class="corps"><p>${texte}</p></div><div class="choix"></div>`, true);
  bouton(f, 'Confirmer', () => { fermer(); oui(); }, 'gros'); bouton(f, 'Annuler', fermer);
}

function fenetreEvenement(ev) {
  const f = ouvrir(`<header><img src="${portrait(ev.image)}" alt=""><div><h3>${ev.titre}</h3><div class="sous">Entre deux opérations</div></div></header>
    <div class="corps"><p>${ev.texte}</p></div><div class="choix"></div>`);
  for (const ch of ev.choix) bouton(f, `${ch.texte}<small>${ch.info}</small>`, () => {
    const res = C.choisir(ch.i); fermer();
    if (typeof res === 'string' && res) enFile(() => { const g = ouvrir(`<header><div><h3>${ev.titre}</h3></div></header><div class="corps"><p>${res}</p></div><div class="choix"></div>`); bouton(g, 'Continuer', fermer); });
    if (C.E.fini) enFile(fenetreFin);
  });
}
function fenetreRapport(r) {
  const f = ouvrir(`<header><div style="font-size:52px">${r.victoire ? '🏅' : '⚠️'}</div><div><h3>${r.titre}</h3><div class="sous">${r.sous}</div></div></header>
    <div class="corps">${r.lignes.map(l => `<p class="${/✝/.test(l) ? 'ko' : /niveau|rétabli/.test(l) ? 'ok' : ''}">${l}</p>`).join('')}<p><b>${r.effets}</b></p></div><div class="choix"></div>`, true);
  bouton(f, 'Continuer', fermer, 'gros');
}
function fenetreFin() {
  const E = C.E, r = E.fin;
  const f = ouvrir(`<header><div style="font-size:52px">${r.victoire ? '🏆' : '📉'}</div><div><h3>${r.victoire ? 'Campagne terminée' : 'Fin du commandement'}</h3><div class="sous">${E.commissaire} · ${C.D.nom}</div></div></header>
    <div class="corps"><p>${r.raison}</p>
    <p>Opérations réussies : <b>${E.stats.reussites}</b> · échecs : <b>${E.stats.echecs}</b> · étoiles : <b>${E.stats.etoiles}</b></p>
    <p>Suspects arrêtés : <b>${E.stats.arrestations}</b> · agents morts en service : <b>${E.stats.morts}</b>${C.morts().length ? ` (${C.morts().map(p => p.nom).join(', ')})` : ''}</p>
    <p style="font-size:20px">Note finale : <b>${r.note}</b></p></div><div class="choix"></div>`, true);
  bouton(f, 'Retour au menu', () => { Campagne.effacer(); naviguer('menu.html'); }, 'gros');
}
function ficheAgent(p) {
  const S = EQUIPE[p.spec];
  const f = ouvrir(`<header><img src="${portrait(p.spec)}" alt=""><div><h3>${p.nom}</h3><div class="sous">${S.role} · niveau ${p.niveau} · ${p.xp} XP · ${p.missions} opération(s), ${p.arrestations} arrestation(s)</div></div></header>
    <div class="corps"><p>${S.talent}</p><p>${p.traits.map(puceTrait).join('')}</p>
    <p>${p.traits.map(t => `<b>${TRAITS[t].nom}</b> : ${TRAITS[t].desc}`).join('<br>')}</p>
    <h4 style="margin:12px 0 4px">Historique</h4>${p.histoire.map(h => `<div class="hist">${h}</div>`).join('') || '<div class="hist">Rien encore.</div>'}</div><div class="choix"></div>`, true);
  bouton(f, 'Fermer', fermer, 'gros');
  if (p.statut === 'actif' || p.statut === 'blesse') bouton(f, `Renvoyer ${p.nom}<small>Définitif. Libère sa place sans rien rapporter.</small>`, () => { fermer(); confirmer('Renvoyer', `Renvoyer ${p.nom} de l'unité ?`, () => { equipe = equipe.filter(x => x !== p.uid); C.renvoyer(p); }); });
}
function premiersPas() {
  const f = ouvrir(`<header><div style="font-size:44px">📋</div><div><h3>Premiers pas</h3><div class="sous">${OPERATIONS.length} opérations pour démanteler le réseau du Baron</div></div></header>
    <div class="corps"><ol style="margin:0;padding-left:20px;display:grid;gap:6px">
    <li>Choisissez jusqu'à <b>4 agents</b> dans la colonne de gauche, puis <b>lancez l'opération</b> : vous la jouez en 3D.</li>
    <li>Chaque opération rapporte de l'<b>expérience</b> (niveaux 1 à 5 : plus de PV et de précision, et un nouveau trait au niveau 3) et une <b>prime</b>.</li>
    <li>Un agent qui tombe peut <b>mourir pour de bon</b>. Les blessés manquent une ou deux opérations, sauf si vous payez des soins.</li>
    <li>Entre deux opérations : <b>recrutez</b>, <b>entraînez</b>, <b>équipez</b> l'unité et tranchez un <b>événement</b>.</li>
    <li>Une opération ratée est à refaire, et coûte la <b>confiance du préfet</b>. À zéro, vous êtes relevé.</li></ol></div><div class="choix"></div>`, true);
  bouton(f, 'Compris', fermer, 'gros');
}

// ---------- affichage ----------
const ETATS = { actif: ['Disponible', '#52b788'], blesse: ['Blessé', '#e5484d'], mort: ['Mort en service', '#777'], parti: ["A quitté l'unité", '#777'], renvoye: ['Renvoyé', '#777'] };
function carteAgent(p) {
  const S = EQUIPE[p.spec], [et, col] = ETATS[p.statut];
  const prochain = SEUILS_XP[p.niveau] ?? SEUILS_XP[4], base = SEUILS_XP[p.niveau - 1];
  const pct = p.niveau >= 5 ? 100 : Math.round((p.xp - base) / (prochain - base) * 100);
  const c = el('div', 'agent' + (p.statut === 'mort' ? ' mort' : p.statut !== 'actif' ? ' indispo' : '') + (equipe.includes(p.uid) ? ' choisi' : ''));
  c.style.setProperty('--acc', S.accent); c.dataset.uid = p.uid;
  if (equipe.includes(p.uid)) c.dataset.slot = equipe.indexOf(p.uid) + 1;
  c.innerHTML = `<img class="portrait" src="${portrait(p.spec)}" alt=""><div style="min-width:0"><div class="n">${p.nom}</div><div class="r">${S.role}</div>
    <div class="xp" title="${p.niveau >= 5 ? 'Niveau maximal' : `${p.xp} / ${prochain} XP`}"><i style="width:${pct}%"></i></div>
    <div class="st" style="color:${col}">${et}${p.statut === 'blesse' ? ` — absent ${p.repos} op.` : ''}</div><div>${p.traits.map(puceTrait).join('')}</div></div>
    <div class="niv">niv. ${p.niveau}</div>`;
  if (p.statut === 'actif' || p.statut === 'blesse') {
    const acts = el('div', 'acts');
    const ent = el('button', 'mini', p.entraine ? 'Entraîné' : `Entraîner · ${euros(COUTS.entrainement)}`);
    ent.title = `+${XP_ENTRAINEMENT} XP, une fois entre deux opérations`;
    ent.dataset.son = 'aucun';
    ent.disabled = p.entraine || p.statut !== 'actif' || p.niveau >= 5 || C.E.budget < COUTS.entrainement;
    ent.onclick = e => { e.stopPropagation(); const niv = p.niveau; if (C.entrainer(p)) { sonUI('achat'); notifier(p.niveau > niv ? `${p.nom} passe <b>niveau ${p.niveau}</b> !<small>Entraînement terminé (+${XP_ENTRAINEMENT} XP)</small>` : `${p.nom} s'entraîne<small>+${XP_ENTRAINEMENT} XP</small>`, p.niveau > niv ? 'or' : 'bon'); } };
    acts.appendChild(ent);
    if (p.statut === 'blesse') { const s = el('button', 'mini', `Soigner · ${euros(COUTS.soins)}`); s.dataset.son = 'aucun'; s.disabled = C.E.budget < COUTS.soins; s.onclick = e => { e.stopPropagation(); if (C.soigner(p)) { sonUI('achat'); notifier(`${p.nom} reprend du service<small>Soins intensifs payés</small>`, 'bon'); } }; acts.appendChild(s); }
    const fi = el('button', 'mini', 'Fiche'); fi.onclick = e => { e.stopPropagation(); ficheAgent(p); }; acts.appendChild(fi);
    c.appendChild(acts);
  }
  c.dataset.son = 'aucun';
  c.onclick = () => {
    if (p.statut !== 'actif' || C.E.missionEnCours) return;
    if (equipe.includes(p.uid)) { equipe = equipe.filter(x => x !== p.uid); sonUI('fermer'); }
    else if (equipe.length < 4) { equipe.push(p.uid); sonUI('valider'); }
    else { sonUI('refus'); notifier("L'équipe est complète<small>Retirez d'abord un agent (4 au maximum)</small>", 'mauvais', 2200); return; }
    majTout();
  };
  return c;
}
function majHaut() {
  const E = C.E;
  $('#commissaire').textContent = `${E.commissaire} · ${C.D.nom}`;
  const rb = $('#r-budget b');
  if (budgetAffiche === null) rb.textContent = euros(E.budget);
  else if (budgetAffiche !== E.budget) {
    compter(rb, budgetAffiche, E.budget, 700, euros);
    rb.classList.remove('baisse', 'hausse'); void rb.offsetWidth; rb.classList.add(E.budget < budgetAffiche ? 'baisse' : 'hausse');
  }
  budgetAffiche = E.budget;
  const col = E.confiance < 30 ? 'var(--mal)' : E.confiance < 55 ? 'var(--or)' : 'var(--bon)';
  $('#r-conf b').textContent = `${Math.round(E.confiance)} / 100`; $('#r-conf i').style.cssText = `width:${E.confiance}%;background:${col}`;
  $('#r-op b').textContent = `${Math.min(E.operation + 1, OPERATIONS.length)} / ${OPERATIONS.length}`;
  $('#r-bilan b').textContent = `${E.stats.etoiles} ★ · ${E.stats.morts} ✝`;
}
function majAgents() {
  const z = $('#agents'); z.innerHTML = '';
  const ordre = { actif: 0, blesse: 1, mort: 2, parti: 3, renvoye: 3 };
  [...C.E.agents].filter(p => p.statut !== 'parti' && p.statut !== 'renvoye').sort((a, b) => ordre[a.statut] - ordre[b.statut]).forEach((p, i) => {
    const c = carteAgent(p); if (premierRendu) { c.classList.add('arrive'); c.style.setProperty('--i', i); } z.appendChild(c);
  });
}
function majOperation() {
  const E = C.E, op = C.operationCourante(), z = $('#operation');
  if (!op) { z.innerHTML = '<p class="aide">Toutes les opérations sont terminées.</p>'; return; }
  const M = MISSIONS[op.mission], N = NIVEAUX[op.niveau];
  const choisis = equipe.map(u => E.agents.find(p => p.uid === u)).filter(Boolean);
  z.innerHTML = `<div class="op"><div class="vue" style="background-image:url('${index.cartes[op.mission]?.miniature || ''}')"><div class="num">Opération ${E.operation + 1} / ${OPERATIONS.length}${E.tentatives ? ` · tentative ${E.tentatives + 1}` : ''}</div></div>
    <div class="infos"><div class="lieu">${M.icone} ${M.lieu}</div><h3>${op.titre}</h3><p>${op.texte}</p>
    <div class="puces"><span class="puce">Suspects : ${N.nom}</span><span class="puce">Prime : ${euros(op.prime)} + score</span></div>
    <div class="slots">${[0, 1, 2, 3].map(i => choisis[i] ? `<div class="slot plein" style="--acc:${EQUIPE[choisis[i].spec].accent}"><img src="${portrait(choisis[i].spec)}" alt=""><span>${choisis[i].nom}</span></div>` : `<div class="slot">Place ${i + 1}</div>`).join('')}</div>
    <button id="lancer" class="${choisis.length === 4 ? 'pret' : ''}" data-son="valider">${choisis.length ? `Lancer l'opération avec ${choisis.length} agent${choisis.length > 1 ? 's' : ''}` : 'Choisissez votre équipe'}</button>
    <div class="progression">${OPERATIONS.map((o, i) => `<i class="${i < E.operation ? 'fait' : i === E.operation ? 'ici' : ''}" title="${o.titre}"></i>`).join('')}</div></div></div>`;
  const b = $('#lancer'); b.disabled = !choisis.length || !!E.missionEnCours || E.fini;
  b.onclick = () => {
    if (choisis.length < 4) confirmer('Équipe incomplète', `Partir avec seulement ${choisis.length} agent${choisis.length > 1 ? 's' : ''} ? Une équipe de 4 est recommandée.`, () => lancer(choisis));
    else lancer(choisis);
  };
}
function lancer(choisis) {
  const m = C.preparerMission(choisis); if (!m) return;
  if (!stock.ecrire('campagne_mission', JSON.stringify(m))) { C.abandonnerMission(); return alerteStockage(); }
  stock.effacer('campagne_resultat');
  naviguer('mission.html#campagne');
}
function alerteStockage() {
  const f = ouvrir(`<header><div><h3>Stockage indisponible</h3></div></header><div class="corps"><p>Ce navigateur bloque le stockage local : impossible de transmettre l'équipe à la mission 3D. Lancez le jeu avec lancer_jeu.bat.</p></div><div class="choix"></div>`, true);
  bouton(f, 'Fermer', fermer, 'gros');
}
function majBanniere() {
  const m = C.E.missionEnCours, z = $('#banniere');
  z.hidden = !m; if (!m) return;
  z.innerHTML = `<b>Opération en cours : ${m.titre}</b><div class="aide" style="margin:2px 0 0">L'équipe est sur le terrain. Reprenez la mission, ou abandonnez-la (compte comme un échec).</div><div class="boutons"></div>`;
  const r = el('button', 'mini', 'Reprendre la mission'); r.onclick = () => { stock.ecrire('campagne_mission', JSON.stringify(m)); naviguer('mission.html#campagne'); };
  const a = el('button', 'mini', 'Abandonner'); a.onclick = () => confirmer('Abandonner', "L'opération sera comptée comme un échec (confiance du préfet −15). Les agents rentrent indemnes.", () => {
    stock.effacer('campagne_mission');
    const rap = C.appliquerResultat({ victoire: false, score: 0, etoiles: 0, arretes: 0, tues: 0, civilsMorts: 0, police: [] });
    if (rap) apresMission(rap);
  });
  z.querySelector('.boutons').append(r, a);
}
function majRecrues() {
  const z = $('#recrues'); z.innerHTML = '';
  if (!C.E.recrues.length) { z.innerHTML = '<p class="aide">De nouveaux candidats se présenteront après la prochaine opération.</p>'; return; }
  C.E.recrues.forEach((r, i) => {
    const l = el('div', 'ligne-achat', `<img src="${portrait(r.spec)}" alt=""><div><b>${r.nom}</b><small>${EQUIPE[r.spec].role} · niveau ${r.niveau}</small><div>${r.traits.map(puceTrait).join('')}</div></div>`);
    const b = el('button', 'mini', euros(r.cout)); b.disabled = C.E.budget < r.cout || !!C.E.missionEnCours; b.title = 'Recruter';
    b.onclick = () => { const p = C.recruter(i); if (p) { sonUI('achat'); notifier(`${p.nom} rejoint l'unité<small>${EQUIPE[p.spec].role} · niveau ${p.niveau}</small>`, 'bon'); } };
    b.dataset.son = 'aucun'; l.appendChild(b); z.appendChild(l);
  });
}
function majAmeliorations() {
  const z = $('#ameliorations'); z.innerHTML = '';
  for (const a of AMELIORATIONS) {
    const l = el('div', 'ligne-achat sans-img', `<div><b>${a.nom}</b><small>${a.desc}</small></div>`);
    if (C.E.ameliorations[a.id]) l.appendChild(el('span', 'acquis', 'Acquis'));
    else { const b = el('button', 'mini', euros(a.cout)); b.disabled = C.E.budget < a.cout; b.dataset.son = 'aucun'; b.onclick = () => { if (C.ameliorer(a.id)) { sonUI('achat'); notifier(`Achat : <b>${a.nom}</b><small>${a.desc}</small>`, 'or'); } }; l.appendChild(b); }
    z.appendChild(l);
  }
}
function majJournal() { $('#journal').innerHTML = C.E.journal.map(j => `<div class="l ${j.type}"><small>Opération ${Math.min(j.op, OPERATIONS.length)}</small>${j.texte}</div>`).join('') || '<p class="aide">Aucune entrée.</p>'; }
function majTout() {
  equipe = equipe.filter(u => C.E.agents.find(p => p.uid === u)?.statut === 'actif');
  majHaut(); majAgents(); majOperation(); majBanniere(); majRecrues(); majAmeliorations(); majJournal();
  premierRendu = false;
}

// après une mission : rapport, puis un événement, puis éventuellement la fin
function apresMission(rapport) {
  equipe = [];
  enFile(() => fenetreRapport(rapport));
  if (C.E.fini) return enFile(fenetreFin);
  const ev = C.tirerEvenement();
  if (ev) enFile(() => fenetreEvenement(ev));
}

// ---------- démarrage ----------
async function demarrer() {
  try { index = await (await fetch('assets3d/index.json')).json(); } catch { index = { personnages: {}, cartes: {} }; }
  C = Campagne.charger();
  if (!C) {
    let reglages = {}; try { reglages = JSON.parse(stock.lire('campagne_nouvelle') || '{}'); } catch { reglages = {}; }
    stock.effacer('campagne_nouvelle');
    C = new Campagne(null, reglages);
    C.journal(`${C.E.commissaire} prend le commandement de l'unité.`, 'info');
    C.sauver();
  }
  window.campagne = C;
  C.sur('maj', majTout); C.sur('journal', majJournal);
  $('#quitter').onclick = () => { C.sauver(); naviguer('menu.html'); };
  $('#chargement').remove();
  majTout();
  // retour d'une mission 3D
  let res = null; try { res = JSON.parse(stock.lire('campagne_resultat') || 'null'); } catch { res = null; }
  if (res && C.E.missionEnCours) {
    stock.effacer('campagne_resultat');
    const rap = C.appliquerResultat(res);
    if (rap) apresMission(rap);
  } else if (res) stock.effacer('campagne_resultat');
  if (!C.E.drapeaux.tuto) { C.E.drapeaux.tuto = true; C.sauver(); enFile(premiersPas); }
  if (C.E.fini && !res) enFile(fenetreFin);
}
demarrer();
