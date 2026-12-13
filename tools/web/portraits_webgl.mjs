// Portraits éclairés en WebGL (meilleurs que ceux du moteur logiciel de build.mjs).
// Ouvre tools/web/studio_portraits.html dans Firefox sans fenêtre et écrit assets3d/portraits/<id>.png.
// Usage (depuis la racine du projet, après node tools/modeles3d/build.mjs) : node tools/web/portraits_webgl.mjs [taille]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(path.resolve('tools/test/package.json'));
const puppeteer = require('puppeteer-core');
const TAILLE = +(process.argv[2] || 320);
const FIREFOX = process.env.FIREFOX || 'C:/Program Files/Mozilla Firefox/firefox.exe';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const RACINE = path.resolve('.');
const serveur = http.createServer((req, res) => {
  const f = path.join(RACINE, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(RACINE) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise(r => serveur.on('listening', r));
const b = await puppeteer.launch({ browser: 'firefox', executablePath: FIREFOX, headless: true });
const p = await b.newPage();
p.on('pageerror', e => console.error('Erreur dans la page :', e.message));
await p.goto(`http://127.0.0.1:${serveur.address().port}/tools/web/studio_portraits.html?taille=${TAILLE}`);
await p.waitForFunction('window.fini === true', { timeout: 180000 });
const r = await p.evaluate('window.resultats');
for (const [id, url] of Object.entries(r)) fs.writeFileSync(path.join('assets3d', 'portraits', id + '.png'), Buffer.from(url.split(',')[1], 'base64'));
console.log(Object.keys(r).length, 'portraits WebGL ->', 'assets3d/portraits');
await b.close(); serveur.close();
