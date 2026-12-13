// Confort d'interface commun aux pages (menu, commissariat, mission) :
// petits sons de survol et de clic, fondus entre les pages, notifications, compteurs animés.
import { lireOptions } from './options.js';

let ctx = null, sortie = null, dernierSurvol = 0;
const sansAnim = typeof requestAnimationFrame === 'undefined';
const reduit = sansAnim || typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function audio() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sortie = ctx.createGain(); sortie.connect(ctx.destination);
  } catch { ctx = null; }
  return ctx;
}
const volume = () => { const v = lireOptions().volume; return typeof v === 'number' ? v : .7; };

function bip(f0, f1, duree, gain, type = 'sine', delai = 0) {
  const t = ctx.currentTime + delai, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + duree);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + duree);
  o.connect(g).connect(sortie); o.start(t); o.stop(t + duree + .02);
}
function souffle(f0, f1, duree, gain, q = 1.2) {
  const n = Math.ceil(ctx.sampleRate * duree), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = b; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + duree);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + duree * .3); g.gain.exponentialRampToValueAtTime(.0001, t + duree);
  s.connect(f).connect(g).connect(sortie); s.start(t);
}

// sons d'interface : survol, clic, ouvrir, fermer, valider, refus, achat
export function sonUI(type) {
  const v = volume(); if (!v || !audio() || ctx.state !== 'running') return;
  sortie.gain.value = v * .9;
  switch (type) {
    case 'survol': bip(2600, 2300, .035, .035); break;
    case 'clic': souffle(3200, 1800, .04, .14, 3); bip(900, 520, .07, .08, 'triangle'); break;
    case 'ouvrir': souffle(300, 2400, .22, .09); bip(660, 660, .06, .04, 'triangle', .05); break;
    case 'fermer': souffle(2200, 300, .18, .07); break;
    case 'valider': bip(784, 784, .08, .08, 'triangle'); bip(1175, 1175, .14, .08, 'triangle', .085); break;
    case 'refus': bip(220, 180, .16, .09, 'square'); break;
    case 'achat': bip(1318, 1318, .06, .06, 'triangle'); bip(1760, 1760, .1, .06, 'triangle', .06); souffle(5000, 7000, .12, .03, 2); break;
    case 'etoile': bip(1046, 1568, .25, .09, 'triangle'); souffle(6000, 9000, .3, .04, 4); break;
  }
}

// fondu au noir puis changement de page
export function naviguer(url) {
  const go = () => { if (url === null) location.reload(); else location.href = url; };
  if (reduit) return go();
  const v = document.createElement('div'); v.className = 'ui-sortie'; document.body.appendChild(v);
  requestAnimationFrame(() => v.classList.add('on'));
  setTimeout(go, 260);
}

// petites notifications en bas à droite
export function notifier(html, type = 'info', duree = 3200) {
  let z = document.querySelector('.ui-toasts');
  if (!z) { z = document.createElement('div'); z.className = 'ui-toasts'; z.setAttribute('aria-live', 'polite'); document.body.appendChild(z); }
  const t = document.createElement('div'); t.className = 'ui-toast ' + type; t.innerHTML = html; z.appendChild(t);
  while (z.children.length > 4) z.firstChild.remove();
  setTimeout(() => { t.classList.add('part'); setTimeout(() => t.remove(), 300); }, duree);
}

// compteur qui défile jusqu'à sa valeur
export function compter(el, de, a, duree = 600, format = n => Math.round(n).toLocaleString('fr-FR')) {
  if (!el) return;
  if (reduit || de === a) { el.textContent = format(a); return; }
  const t0 = performance.now();
  const pas = t => {
    const k = Math.min(1, (t - t0) / duree), e = 1 - (1 - k) ** 3;
    el.textContent = format(de + (a - de) * e);
    if (k < 1) requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

const CSS = `
  @keyframes ui-entree { from { opacity: 0; } }
  body { animation: ui-entree .45s ease-out both; }
  .ui-sortie { position: fixed; inset: 0; background: #05080c; opacity: 0; z-index: 9999; pointer-events: all; transition: opacity .25s ease-in; }
  .ui-sortie.on { opacity: 1; }
  .ui-toasts { position: fixed; right: 18px; bottom: 18px; z-index: 9000; display: flex; flex-direction: column; gap: 8px; align-items: flex-end; pointer-events: none; }
  .ui-toast { font: 600 14px Barlow, 'Segoe UI', sans-serif; color: #e8edf3; background: #121a24f0; border: 1px solid #2a3646; border-left: 4px solid #4ea8de; border-radius: 8px; padding: 10px 14px; box-shadow: 0 10px 30px #0008; max-width: 360px; animation: ui-toast .3s cubic-bezier(.2,.9,.3,1.2) both; transition: opacity .3s, transform .3s; }
  .ui-toast.bon { border-left-color: #52b788; } .ui-toast.mauvais { border-left-color: #e5484d; } .ui-toast.or { border-left-color: #f2c14e; }
  .ui-toast small { display: block; font-weight: 400; color: #93a1b3; font-size: 12px; }
  .ui-toast.part { opacity: 0; transform: translateX(20px); }
  @keyframes ui-toast { from { opacity: 0; transform: translateY(14px) scale(.96); } }
  * { scrollbar-width: thin; scrollbar-color: #2f3d50 transparent; }
  ::-webkit-scrollbar { width: 10px; height: 10px; } ::-webkit-scrollbar-thumb { background: #2f3d50; border-radius: 6px; border: 2px solid transparent; background-clip: padding-box; }
  ::-webkit-scrollbar-thumb:hover { background-color: #45566c; } ::-webkit-scrollbar-track { background: transparent; }
  ::selection { background: #f2c14e55; }
  button:not(:disabled):active { transform: translateY(1px) scale(.985); }
  @media (prefers-reduced-motion: reduce) { body, .ui-toast { animation: none; } .ui-sortie { transition: none; } }
`;

// à appeler une fois par page
export function installerInterface() {
  if (typeof document === 'undefined' || document.querySelector('#ui-commun')) return;
  const s = document.createElement('style'); s.id = 'ui-commun'; s.textContent = CSS; document.head.appendChild(s);
  // le contexte audio ne peut démarrer qu'après un geste du joueur
  const reveil = () => { if (audio() && ctx.state === 'suspended') ctx.resume(); };
  addEventListener('pointerdown', reveil, true); addEventListener('keydown', reveil, true);
  // survol et clic des boutons (et des cartes cliquables)
  const cible = e => e.target.closest?.('button:not(:disabled), .agent:not(.mort):not(.indispo), .choix-carte, [data-son]');
  document.addEventListener('pointerover', e => {
    const c = cible(e); if (!c || c.contains(e.relatedTarget)) return;
    const t = performance.now(); if (t - dernierSurvol < 45) return; dernierSurvol = t; sonUI('survol');
  });
  document.addEventListener('click', e => {
    const c = cible(e); if (!c || c.dataset.son === 'aucun') return;
    sonUI(c.dataset.son || 'clic');
  });
  // retour arrière depuis le cache : enlever le voile noir
  addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('.ui-sortie').forEach(v => v.remove()); });
}
