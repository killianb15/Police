// Interface : cartes de l'équipe (visage + vie), objectifs, messages, menus, briefing et écran de fin.
import { EQUIPE, ARMES, EQUIPE_DEFAUT } from './config.js';
import { MISSIONS, CONSEILS } from './missions.js';
import { etatTexte } from './jeu.js';
import { lireOptions, ecrireOptions } from './options.js';
import { naviguer, sonUI, compter } from './interface.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ROE = [['libre', 'Libre', 'Tire sur tout suspect armé qui ne se rend pas'], ['riposte', 'Riposte', 'Tire seulement sur les suspects qui menacent ou tirent'], ['retenue', 'Retenue', 'Ne tire jamais sans cible désignée']];

export class Hud {
  constructor(index, mission = MISSIONS.banque) {
    this.index = index; this.mis = mission;
    this.jeu = null; this.cartes = new Map(); this.etiq = new Map(); this.tMaj = 0;
    if (!lireOptions().etiquettes) $('#etiquettes')?.classList.add('sans-etiq');
    const b = $('#btn-menu'); if (b) b.onclick = () => this.menuPause();
    const mc = $('#minicarte'); if (mc) mc.hidden = !lireOptions().miniCarte;
  }
  portrait(id) { return this.index.personnages[id]?.portrait || this.index.personnages[id]?.miniature; }

  // ---------- briefing ----------
  briefing(onLancer) {
    const m = $('#modal'); m.className = 'modal briefing'; m.hidden = false;
    let choisis = [...EQUIPE_DEFAUT];
    m.innerHTML = `
      <div class="brief">
        <div class="brief-g">
          <div class="sur">${this.mis.lieu}</div>
          <h1>${this.mis.titre}</h1>
          <p>${this.mis.texte}</p>
          <h3>Objectifs</h3>
          <ul class="obj-liste">${this.mis.briefing.map(o => `<li>${o}</li>`).join('')}</ul>
          <h3>Commandes</h3>
          <ul class="aide">${CONSEILS.map(c => `<li>${c}</li>`).join('')}
            <li>1 à 4 : choisir un équipier (Maj : ajouter), Tab : toute l'équipe. G : grenade flash, X : annuler, R : règles d'engagement.</li>
            <li>Caméra : ZQSD / WASD ou flèches pour la déplacer, A / E (Q / E en QWERTY) pour la tourner, Page préc. / suiv. pour l'incliner, molette pour zoomer, clic molette glissé pour la déplacer (avec Alt : la tourner et l'incliner), Origine : vue d'origine. M : mini-carte (cliquez dessus pour y aller). + / − : vitesse du jeu (ralenti ×0,5 à ×3). F : centrer, Maj+F : suivre l'équipier, C : murs entiers ou coupés.</li></ul>
        </div>
        <div class="brief-d">
          <h3>Composez l'équipe <span id="compte"></span></h3>
          <div class="choix"></div>
          <button id="lancer" class="gros">Lancer la mission</button>
          <div id="charge-txt" class="petit">Chargement des modèles…</div>
        </div>
      </div>`;
    const grille = $('.choix', m);
    const maj = () => {
      grille.querySelectorAll('.choix-carte').forEach(c => c.classList.toggle('pris', choisis.includes(c.dataset.id)));
      $('#compte', m).textContent = `${choisis.length} / 4`;
      $('#lancer', m).disabled = choisis.length !== 4 || !this.pret;
    };
    for (const [id, s] of Object.entries(EQUIPE)) {
      const arme = ARMES[this.index.personnages[id].arme]?.nom || '';
      const c = el('div', 'choix-carte', `<img src="${this.portrait(id)}"><div><b>${s.role}</b><i>${s.nom} · ${arme}</i><span>${s.talent}</span></div>`);
      c.dataset.id = id; c.style.setProperty('--accent', s.accent);
      c.onclick = () => {
        if (choisis.includes(id)) choisis = choisis.filter(x => x !== id);
        else if (choisis.length < 4) choisis.push(id);
        maj();
      };
      grille.appendChild(c);
    }
    this.majBriefing = maj; maj();
    $('#lancer', m).onclick = () => { m.hidden = true; onLancer(choisis); };
  }
  menuPause() {
    const j = this.jeu, m = $('#modal'); if (!j?.demarre || j.fini || !m.hidden) return;
    const avant = j.pause; j.pause = true;
    m.className = 'modal pause-menu'; m.hidden = false; sonUI('ouvrir');
    m.innerHTML = `<div class="boite"><h2>Mission en pause</h2><button data-a="reprendre">Reprendre</button><label class="petit">Volume des sons<input type="range" id="vol-pause" min="0" max="100" step="5" value="${Math.round(j.sons.volume * 100)}" style="width:100%;accent-color:var(--or)"></label>${j.mods ? '<button data-a="quitter">Retour au commissariat<br><small class="petit">La mission reste suspendue : reprenez-la ou abandonnez-la depuis le commissariat.</small></button>' : '<button data-a="recommencer">Recommencer la mission</button><button data-a="quitter">Menu principal</button>'}</div>`;
    $('#vol-pause').oninput = e => { const v = e.target.value / 100; j.sons.reglerVolume(v); ecrireOptions({ ...lireOptions(), volume: v }); };
    m.onclick = e => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a && e.target !== m) return;
      if (!a || a === 'reprendre') { m.hidden = true; m.onclick = null; j.pause = avant; sonUI('fermer'); return; }
      if (a === 'recommencer') naviguer(null);
      if (a === 'quitter') naviguer(j.mods ? 'campagne.html' : 'menu.html');
    };
  }
  prete() { this.pret = true; const t = $('#charge-txt'); if (t) t.textContent = ''; this.majBriefing && this.majBriefing(); }

  // ---------- cartes de l'équipe ----------
  initEquipe(police, chien) {
    const z = $('#equipe'); z.innerHTML = '';
    police.forEach((u, i) => {
      const s = u.spec;
      const c = el('div', 'carte', `
        <div class="portrait"><img src="${this.portrait(u.id)}"><span class="num">${i + 1}</span>${u.niveau ? `<span class="niv">niv. ${u.niveau}</span>` : ''}<span class="ko">À TERRE</span></div>
        <div class="infos">
          <div class="nom">${u.nom}</div>
          <div class="role">${s.role}</div><div class="arme">${u.arme.nom}</div>${u.traits?.length ? `<div class="traits" title="${u.traits.join(', ')}">${u.traits.join(' · ')}</div>` : ''}
          <div class="pv"><div class="pv-barre"></div><span class="pv-txt"></span></div>
          <div class="statut"></div>
          <div class="roe">${ROE.map(([k, t, d]) => `<button data-roe="${k}" title="${d}">${t}</button>`).join('')}</div>
          <div class="equip"></div>
        </div>`);
      c.style.setProperty('--accent', s.accent);
      c.onclick = e => { if (e.target.dataset.roe) return; this.jeu.selectionner(u, e.shiftKey || e.ctrlKey); };
      c.ondblclick = () => this.jeu.s3d.centrerSur(u.x, u.y);
      c.querySelectorAll('[data-roe]').forEach(b => b.onclick = e => { e.stopPropagation(); u.roe = b.dataset.roe; });
      z.appendChild(c); this.cartes.set(u, c);
    });
    this.chien = chien;
  }
  statut(u) {
    if (u.etat === 'aterre') return 'À terre : besoin du médecin';
    if (u.etourdi > 0) return 'Étourdi !';
    if (u.action) return u.action.texte;
    if (u.abriVise && u.chemin?.length) return 'Court se mettre à couvert';
    const o = u.ordre, suite = u.file?.length ? ` (+${u.file.length} étape${u.file.length > 1 ? 's' : ''})` : '';
    if (o) return ({ aller: u.course ? 'Court' : 'Se déplace', porte: 'Rejoint la porte', menotter: 'Va menotter', securiser: 'Va chercher un civil', soigner: 'Va soigner', sommation: "S'approche du suspect", flash: 'Se place pour lancer', fenetre: 'Va à la fenêtre', tirer: `Tire sur ${o.cible?.nom}`, signal: 'Attend le top (V)' }[o.type] || '…') + suite;
    if (u.cible) return `Engage : ${u.cible.nom}`;
    if (u.cibleDesignee) return `Cible : ${u.cibleDesignee.nom}`;
    if (u.abri) return u.abri.haute ? 'À couvert (abri haut)' : 'À couvert, accroupi';
    return u.posteTir ? 'Poste de tir : couvre' : 'En position';
  }
  // ---------- mini-carte (coin bas droit) : zones explorées, équipe, suspects et civils vus, champ de la caméra ----------
  basculerCarte() {
    const o = lireOptions(); o.miniCarte = !o.miniCarte; ecrireOptions(o);
    const c = $('#minicarte'); if (c) c.hidden = !o.miniCarte;
  }
  majCarte(jeu) {
    const z = $('#minicarte'); if (!z || z.hidden || !jeu.monde || !jeu.explore) return;
    const M = jeu.monde, cv = $('canvas', z), boite = 190, e = Math.min(boite / M.L, boite / M.H);
    if (cv.width !== Math.round(M.L * e)) {
      cv.width = Math.round(M.L * e); cv.height = Math.round(M.H * e);
      // clic ou glisser sur la carte : centrer la caméra à cet endroit
      const viser = ev => { const r = cv.getBoundingClientRect(); jeu.s3d.centrerSur((ev.clientX - r.left) / r.width * M.L, (ev.clientY - r.top) / r.height * M.H); };
      cv.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); viser(ev); cv.setPointerCapture(ev.pointerId); cv.onpointermove = viser; };
      cv.onpointerup = () => { cv.onpointermove = null; };
    }
    const g = cv.getContext?.('2d'); if (!g) return; g.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.L; x++) {
      const i = y * M.L + x; if (!jeu.explore[i]) continue;
      const c = M.grille[y][x], vu = jeu.champ?.[i] === 1;
      g.fillStyle = c === 'W' ? (vu ? '#c9d3df' : '#7d8794') : c === 'G' ? '#6fb7e6' : 'DEXBg'.includes(c) ? '#c08a4a' : (vu ? '#3a4a5e' : '#263241');
      g.fillRect(x * e, y * e, e + .5, e + .5);
    }
    const point = (u, col, r = 3) => { g.fillStyle = col; g.beginPath(); g.arc(u.x * e, u.y * e, r, 0, 7); g.fill(); };
    for (const c of jeu.civils) if (c.racine.visible && c.etat !== 'sorti') point(c, c.etat === 'mort' ? '#555' : '#f2d06b', 2.5);
    for (const s of jeu.ennemis) if (s.racine.visible) point(s, s.etat === 'actif' ? '#ff4d4d' : s.etat === 'mort' ? '#555' : '#e9a23b', 3);
    for (const p of jeu.police) {
      point(p, p.etat === 'aterre' ? '#777' : p.spec.accent, jeu.selection.includes(p) ? 4 : 3);
      if (jeu.selection.includes(p)) { g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.arc(p.x * e, p.y * e, 5, 0, 7); g.stroke(); }
    }
    // champ de la caméra : les quatre coins de l'écran projetés au sol
    const s3d = jeu.s3d, r = s3d.canvas?.getBoundingClientRect?.();
    if (r && s3d.versSol) {
      const coins = [[0, 0], [r.width, 0], [r.width, r.height], [0, r.height]].map(([x, y]) => s3d.versSol(r.left + x, r.top + Math.max(y, r.height * .08)));
      if (coins.every(Boolean)) { g.strokeStyle = '#ffffffb0'; g.lineWidth = 1.2; g.beginPath(); coins.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](p.x * e, p.y * e)); g.closePath(); g.stroke(); }
    }
    // boussole : le nord tourne avec la caméra
    const n = $('.nord', z); if (n) n.style.transform = `rotate(${(s3d.cam?.lisse?.cap || 0)}rad)`;
    const v = $('.vitesse', z); if (v) { const t = jeu.vitesse && jeu.vitesse !== 1 ? `×${String(jeu.vitesse).replace('.', ',')}` : ''; if (v.textContent !== t) v.textContent = t; }
  }
  maj(jeu) {
    const now = performance.now(); if (now - this.tMaj < 100) return; this.tMaj = now;
    this.majCarte(jeu);
    for (const [u, c] of this.cartes) {
      const k = Math.max(0, u.pv / u.pvMax);
      const b = $('.pv-barre', c); b.style.width = `${k * 100}%`; b.style.background = k > .6 ? '#4caf50' : k > .3 ? '#f4a261' : '#e63946';
      $('.pv-txt', c).textContent = `${Math.ceil(u.pv)} / ${u.pvMax}`;
      $('.statut', c).textContent = this.statut(u);
      c.classList.toggle('sel', jeu.selection.includes(u));
      c.classList.toggle('ko', u.etat === 'aterre');
      c.classList.toggle('touche', now - (u.dernierDegat || 0) < 300);
      c.querySelectorAll('[data-roe]').forEach(bt => bt.classList.toggle('on', bt.dataset.roe === u.roe));
      const eq = [];
      if (u.spec.flash) eq.push(`<span title="Grenades flash"><img src="assets/armes/grenade_flash.svg">×${u.flash}</span>`);
      if (u.spec.charges) eq.push(`<span title="Charges explosives"><img src="assets/armes/charge_breche.svg">×${u.charges}</span>`);
      if (u.spec.soin) eq.push(`<span title="Trousse médicale"><img src="assets/armes/trousse_medicale.svg"></span>`);
      if (u.spec.barricades) eq.push(`<span title="Barricades balistiques"><img src="assets/armes/bouclier.svg">×${u.barricades}</span>`);
      const bl = u.blessures || {};
      if (bl.jambe) eq.push(`<span class="blessure" title="Touché à la jambe : se déplace moins vite. Le médecin peut le soigner.">✚ jambe${bl.jambe > 1 ? ' ×' + bl.jambe : ''}</span>`);
      if (bl.bras) eq.push(`<span class="blessure" title="Touché au bras : vise moins bien. Le médecin peut le soigner.">✚ bras${bl.bras > 1 ? ' ×' + bl.bras : ''}</span>`);
      if (u.etat === 'actif' && u.pv < u.pvMax * .5) eq.push(`<span class="blessure" title="Perd du sang">${u.pv < u.pvMax * .25 ? 'Hémorragie' : 'Saigne'}</span>`);
      if (u.spec.chien && this.chien) eq.push(`<span title="Rex, chien K9">Rex ${this.chien.etat === 'aterre' ? '(blessé)' : `${Math.ceil(this.chien.pv)} PV`}</span>`);
      const h = eq.join(''); const z = $('.equip', c); if (z.innerHTML !== h) z.innerHTML = h;
    }
    $('#chrono').textContent = jeu.chrono();
    $('#objectifs').innerHTML = `<b>Objectifs</b>` + jeu.objectifs().map(o => `<div class="${o.ok ? 'ok' : o.rate ? 'rate' : ''}">${o.ok ? '✔' : o.rate ? '✖' : '○'} ${o.texte}</div>`).join('')
      + `<div class="petit">Civils tués : ${jeu.stats.civilsMorts} / ${jeu.mis.otagesMortsMax - 1} max</div>`;
    $('#pause').hidden = !jeu.pause || jeu.fini;
    $('#mission')?.classList.toggle('en-pause', !!jeu.pause && !jeu.fini && !!jeu.demarre && !jeu.intro);
    // les messages restent au-dessus de la barre d'ordres, même quand elle passe sur deux lignes
    const hb = $('#barre')?.offsetHeight; if (hb && hb !== this.hBarre) { this.hBarre = hb; $('#mission').style.setProperty('--h-barre', hb + 'px'); }
    const sel = jeu.selectionActive();
    const barre = $('#barre');
    const attente = jeu.police.filter(u => u.ordre?.type === 'signal').length;
    const top = attente ? `<button data-a="top" class="top">TOP ! ${attente} en attente <kbd>V</kbd></button>` : '';
    const cle = sel.map(u => u.uid + u.roe + u.flash + '/' + u.barricades).join(',') + '|' + attente;
    if (barre.dataset.cle !== cle) {
      barre.dataset.cle = cle;
      if (!sel.length) barre.innerHTML = `<span class="petit">Cliquez sur un équipier (ou 1 à 4, Tab pour tous).</span>${top}`;
      else {
        const roe = sel.every(u => u.roe === sel[0].roe) ? sel[0].roe : null, fl = sel.reduce((s, u) => s + u.flash, 0), bar = sel.reduce((s, u) => s + (u.barricades || 0), 0);
        barre.innerHTML = `<span class="sel-noms">${sel.map(u => u.nom).join(', ')}</span>
          <span class="grp">${ROE.map(([k, t, d]) => `<button data-roe="${k}" class="${roe === k ? 'on' : ''}" title="${d}">${t}</button>`).join('')}</span>
          <button data-a="flash" ${fl ? '' : 'disabled'}>Grenade flash ×${fl} <kbd>G</kbd></button>
          <button data-a="couvert" title="Court vers l'abri le plus sûr à portée (bureau, comptoir, véhicule, pilier…). Ctrl : ajoute l'étape à la scène">À couvert <kbd>B</kbd></button>
          ${bar ? `<button data-a="barricade" title="Déploie une barricade balistique : elle bloque le passage et protège celui qui est derrière">Barricade ×${bar} <kbd>N</kbd></button>` : ''}
          <button data-a="attendre" title="Ajoute une étape : l'équipier s'arrête là et attend votre signal">Attendre le top <kbd>T</kbd></button>${top}
          <button data-a="stop" title="Annule l'ordre en cours et toute la scène prévue">Annuler <kbd>X</kbd></button>
          <button data-a="pause">${jeu.pause ? 'Reprendre' : 'Pause'} <kbd>Espace</kbd></button>`;
        barre.querySelectorAll('[data-roe]').forEach(b => b.onclick = () => { jeu.regler(b.dataset.roe); barre.dataset.cle = ''; });
        barre.querySelector('[data-a=flash]').onclick = () => jeu.viserFlash();
        barre.querySelector('[data-a=couvert]').onclick = () => { jeu.enchainer = false; jeu.ordreCouvert(); };
        const bb = barre.querySelector('[data-a=barricade]'); if (bb) bb.onclick = () => jeu.viserBarricade();
        barre.querySelector('[data-a=stop]').onclick = () => sel.forEach(u => jeu.annulerTout(u));
        barre.querySelector('[data-a=attendre]').onclick = () => jeu.attendreTop();
        barre.querySelector('[data-a=pause]').onclick = () => { jeu.basculerPause(); barre.dataset.cle = ''; };
      }
    }
    const bt = barre.querySelector('[data-a=top]'); if (bt) bt.onclick = () => jeu.donnerTop();
    const bp = barre.querySelector('[data-a=pause]'); if (bp) bp.firstChild.textContent = (jeu.pause ? 'Reprendre' : 'Pause') + ' ';
  }

  // ---------- étiquettes au-dessus des unités ----------
  bulle(u, texte) { u.bulle = { texte, fin: performance.now() + 2300 }; }
  majEtiquettes(jeu) {
    this.majReperes(jeu);
    const z = $('#etiquettes'), now = performance.now();
    for (const u of jeu.unites) {
      let d = this.etiq.get(u);
      if (!d) { d = el('div', 'etiq ' + u.camp, '<div class="bulle"></div><div class="tag"></div>'); z.appendChild(d); this.etiq.set(u, d); }
      if (!u.racine.visible || u.etat === 'sorti') { d.style.display = 'none'; continue; }
      const p = jeu.s3d.versEcran(u.x, u.y, u.camp === 'chien' ? 1 : 2.1);
      if (!p.devant) { d.style.display = 'none'; continue; }
      d.style.display = ''; d.style.transform = `translate(${p.x}px, ${p.y}px)`;
      const b = d.firstChild, t = d.lastChild;
      const bulle = u.bulle && now < u.bulle.fin ? u.bulle.texte : '';
      if (b.textContent !== bulle) b.textContent = bulle;
      b.style.display = bulle ? '' : 'none';
      let tag = '', cls = '';
      if (u.camp === 'ennemi') {
        if (u.etat === 'mort') { tag = 'NEUTRALISÉ'; cls = 'gris'; }
        else if (u.etat === 'menotte') { tag = 'MENOTTÉ'; cls = 'bleu'; }
        else if (u.etat === 'reddition') { tag = u.agite ? 'AGITÉ ! MENOTTEZ' : 'SE REND'; cls = u.agite ? 'jaune clignote' : 'vert'; }
        else if (u.etourdi > 0) { tag = 'ÉTOURDI'; cls = 'jaune'; }
        else if (jeu.police.some(p => p.cibleDesignee === u)) { tag = '◎ CIBLE'; cls = 'rouge'; }
        else if (u.hostile) { tag = 'ARMÉ !'; cls = 'rouge'; }
        else if (u.alerte) { tag = '!'; cls = 'rouge'; }
      } else if (u.camp === 'civil') {
        if (u.etat === 'mort') { tag = 'TUÉ'; cls = 'gris'; }
        else if (u.etourdi > 0) { tag = 'ÉTOURDI'; cls = 'jaune'; }
        else tag = { otage: 'OTAGE', soumis: 'À ÉVACUER', securise: 'EN SÉCURITÉ' }[u.etat] || '', cls = u.etat === 'securise' ? 'vert' : 'civ';
      } else if (u.camp === 'police') {
        if (u.etat === 'aterre') { tag = 'À TERRE'; cls = 'rouge'; }
        else if (u.etourdi > 0) { tag = 'ÉTOURDI'; cls = 'jaune'; }
        else { tag = `<i style="width:${Math.max(0, u.pv / u.pvMax) * 100}%"></i>`; cls = 'pvmini'; if (u.abri) tag += `<b class="abri" title="À couvert">⛨</b>`; }
        if (u.touche) tag = `<em>${u.touche}</em>` + tag;
      }
      if (t.dataset.h !== tag + cls) { t.dataset.h = tag + cls; t.innerHTML = tag; t.className = 'tag ' + cls; t.style.display = tag ? '' : 'none'; }
    }
  }

  // repères numérotés des étapes prévues (équipiers sélectionnés)
  majReperes(jeu) {
    const z = $('#etiquettes'); this.poolReperes ||= [];
    const L = jeu.reperes || [], pile = new Map();
    L.forEach((r, i) => {
      let d = this.poolReperes[i];
      if (!d) { d = el('div', 'repere'); z.appendChild(d); this.poolReperes.push(d); }
      const p = jeu.s3d.versEcran(r.x, r.y, .1), cle = `${Math.round(r.x * 2)}_${Math.round(r.y * 2)}`, k = pile.get(cle) || 0; pile.set(cle, k + 1);
      d.style.display = p.devant ? '' : 'none';
      d.style.transform = `translate(${p.x}px, ${p.y + k * 18}px)`;
      d.style.setProperty('--accent', r.u.spec.accent);
      if (d.textContent !== r.texte) d.textContent = r.texte;
      d.classList.toggle('encours', !!r.encours);
    });
    for (let i = L.length; i < this.poolReperes.length; i++) this.poolReperes[i].style.display = 'none';
  }

  // ---------- messages, menus ----------
  // le même message répété (« Suspect repéré : Braqueur. ») s'affiche une fois avec un compteur ×2, ×3…
  message(texte, type = 'info') {
    const z = $('#messages'); if (!z) return;
    let m = z.lastElementChild;
    if (m?.dataset.texte === texte + '|' + type && !m.classList.contains('vieux')) {
      m.dataset.n = +m.dataset.n + 1; m.innerHTML = `${texte}<b class="n pulse">×${m.dataset.n}</b>`;
      clearTimeout(m._t1); clearTimeout(m._t2);
    } else {
      m = el('div', 'msg ' + type, texte); m.dataset.texte = texte + '|' + type; m.dataset.n = 1;
      z.appendChild(m); while (z.children.length > 5) z.firstChild.remove();
    }
    const duree = type === 'mauvais' || type === 'alerte' ? 8000 : 6000;
    m._t1 = setTimeout(() => m.classList.add('vieux'), duree);
    m._t2 = setTimeout(() => m.remove(), duree + 900);
  }
  menu(x, y, titre, actions) {
    const m = $('#menu'); m.innerHTML = `<div class="titre">${titre}</div>`;
    for (const a of actions) {
      const b = el('button', '', a.texte + (a.off ? `<small>${a.off}</small>` : ''));
      if (a.off) b.disabled = true;
      b.onclick = () => { this.fermerMenu(); a.fn(); };
      m.appendChild(b);
    }
    m.hidden = false;
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  }
  fermerMenu() { $('#menu').hidden = true; }
  infobulle(texte, x, y) {
    const i = $('#infobulle');
    if (!texte) { i.hidden = true; return; }
    i.hidden = false; i.textContent = texte; i.style.left = x + 16 + 'px'; i.style.top = y + 14 + 'px';
  }

  // ---------- fin ----------
  fin({ victoire, raison, lignes, score, etoiles, campagne, bilan = [], record = false }) {
    const m = $('#modal'); m.className = 'modal fin'; m.hidden = false;
    m.innerHTML = `<div class="fin-boite ${victoire ? 'gagne' : 'perdu'}">
      <div class="tampon">${victoire ? 'Affaire classée' : 'Échec'}</div>
      <h1>${victoire ? 'Mission accomplie' : 'Mission échouée'}</h1>
      <div class="raison">${raison}</div>
      <div class="etoiles" style="--t0:${(1150 + lignes.length * 90) / 1000}s">${[1, 2, 3].map(i => `<span class="${i <= etoiles ? 'on' : ''}" style="--i:${i}">★</span>`).join('')}</div>
      <table>${lignes.map(([a, b, c], i) => `<tr class="ligne-fin" style="--i:${i}"><td>${a}</td><td>${b}</td><td class="${c < 0 ? 'neg' : ''}">${c > 0 ? '+' : ''}${c}</td></tr>`).join('')}
        <tr class="total"><td>Score${record ? ' <span class="record">Nouveau record !</span>' : ''}</td><td></td><td id="score-fin">0</td></tr></table>
      ${bilan.length ? `<table class="bilan"><tr><th>Agent</th><th>Tirs</th><th>Précision</th><th>Abattus</th><th>Arrêtés</th><th>Blessures</th></tr>${bilan.map(b => `<tr><td style="border-left:4px solid ${b.accent}">${b.nom}${b.etat === 'aterre' ? ' <span class="neg">(à terre)</span>' : ''}</td><td>${b.tirs}</td><td>${b.tirs ? Math.round(100 * b.touches / b.tirs) + ' %' : '–'}</td><td>${b.abattus}</td><td>${b.arretes}</td><td>${b.degats ? b.degats + ' PV' : '–'}</td></tr>`).join('')}</table>` : ''}
      <div class="petit">★★★ : aucun civil ni policier perdu et au moins 1300 points. ★★ : aucun civil tué et 800 points.</div>
      ${campagne ? '<button class="gros" data-a="campagne">Retour au commissariat</button>' : '<div class="fin-actions"><button class="gros" data-a="rejouer">Rejouer</button><button class="gros secondaire" data-a="menu">Menu principal</button></div>'}
    </div>`;
    m.querySelectorAll('[data-a]').forEach(b => b.onclick = () => naviguer({ campagne: 'campagne.html', rejouer: null, menu: 'menu.html' }[b.dataset.a]));
    // révélation : lignes du rapport, score qui défile, puis les étoiles une à une
    const t0 = 250 + lignes.length * 90;
    setTimeout(() => compter($('#score-fin', m), 0, score, 900), t0);
    for (let i = 1; i <= etoiles; i++) setTimeout(() => sonUI('etoile'), t0 + 900 + i * 260);
    if (!victoire) setTimeout(() => sonUI('refus'), 300);
  }
}
