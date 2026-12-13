// Captures d'écran du jeu dans un vrai navigateur (WebGL), pour juger le rendu.
// Usage : lancer le serveur (PORT=8090 SANS_NAVIGATEUR=1 node tools/serveur.mjs) puis
//   node tools/test/captures.mjs <dossier_sortie> [mission]
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const puppeteer = require('./node_modules/puppeteer-core');

const sortie = process.argv[2] || 'captures';
const mission = process.argv[3] || 'banque';
const PORT = process.env.PORT || 8090;
const base = `http://localhost:${PORT}`;
const nav = process.env.NAVIGATEUR || [
  `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1217/chrome-win64/chrome.exe`,
  `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1134/chrome-win/chrome.exe`,
].find(f => fs.existsSync(f));
fs.mkdirSync(sortie, { recursive: true });

const browser = await puppeteer.launch({ executablePath: nav, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,900'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900 });
const erreurs = [];
page.on('pageerror', e => erreurs.push(e.message));
page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
const pause = ms => new Promise(r => setTimeout(r, ms));
const shot = async nom => { await page.screenshot({ path: path.join(sortie, nom + '.png') }); console.log('capture', nom); };

await page.goto(`${base}/menu.html`, { waitUntil: 'networkidle0' }); await pause(800); await shot('1_menu');
await page.goto(`${base}/campagne.html`, { waitUntil: 'networkidle0' }); await pause(800); await shot('2_campagne');
await page.goto(`${base}/mission.html#m=${mission}`, { waitUntil: 'domcontentloaded' }); await pause(350);
await page.evaluate(() => { const m = document.querySelector('#modal'); if (m) m.style.visibility = 'hidden'; }); await shot('2b_chargement');
await page.evaluate(() => { const m = document.querySelector('#modal'); if (m) m.style.visibility = ''; });
await page.waitForFunction(() => !document.querySelector('#chargement'), { timeout: 60000 }); await pause(1200);
await shot('3_briefing');
await page.click('#lancer');
// cinématique d'arrivée (si activée) : quelques images, puis on attend la fin
for (const [ms, nom] of [[900, 'i1_arrivee'], [1300, 'i2_freinage'], [1600, 'i3_descente'], [1800, 'i4_deploiement']]) { await pause(ms); if (await page.$('#mission.cinematique')) await shot(nom); }
await page.waitForFunction(() => !document.querySelector('#mission.cinematique'), { timeout: 30000 }); await pause(1500);
await shot('4_mission');
// vue rapprochée sur l'équipe
await page.evaluate(() => { const j = window.jeu; const u = j.police?.[0] || j.unites?.find(u => u.camp === 'police'); if (u) { j.s3d.centrerSur(u.x, u.y); } j.s3d.cam.dist = 14; });
await pause(1500); await shot('5_proche');
// pause + menu contextuel ouvert
await page.keyboard.press('Space'); await pause(400); await shot('6_pause');
// effets : tirs, impacts, sang, explosion (déclenchés directement, capture pendant l'effet)
await page.keyboard.press('Space'); await pause(200);
await page.evaluate(async () => {
  const j = window.jeu, s = j.s3d, u = j.police[0], THREE = await import('three');
  const P = (x, y, h) => new THREE.Vector3(x * 1.25, h, y * 1.25);
  for (let k = 0; k < 4; k++) s.tir(P(u.x, u.y, 1.3), P(u.x + 3 + k * .3, u.y - 4, 1), true, 'pm');
  s.impactChair(P(u.x + 2, u.y - 2, 1.2), new THREE.Vector3(0, 0, -1), 1.5); s.flaque(u.x + 2, u.y - 2);
  s.explosion(P(u.x - 3, u.y - 3, 0));
});
await pause(90); await shot('7_effets');
await pause(2500); await shot('8_apres_effets');
console.log(erreurs.length ? 'ERREURS :\n' + erreurs.join('\n') : 'aucune erreur console');
await browser.close();
