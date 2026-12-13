// Petit serveur local pour ouvrir les pages 3D (les navigateurs bloquent les GLB en file://).
// Usage : node tools/serveur.mjs  puis  http://localhost:8080/apercu3d.html
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +(process.env.PORT || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8' };

const ouvrir = url => { if (process.platform === 'win32' && !process.env.SANS_NAVIGATEUR) exec(`start "" "${url}"`); };

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const fichier = path.normalize(path.join(RACINE, url === '/' ? '/menu.html' : url));
  if (!fichier.startsWith(RACINE)) { res.writeHead(403); return res.end(); }
  fs.readFile(fichier, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Introuvable'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).on('error', e => {
  // Serveur déjà lancé (jeu ouvert deux fois) : on rouvre juste la page.
  if (e.code === 'EADDRINUSE') {
    console.log(`Le jeu tourne déjà sur le port ${PORT} : ouverture de la page.`);
    ouvrir(`http://localhost:${PORT}/${process.argv[2] || 'menu.html'}`);
    setTimeout(() => process.exit(0), 500);
  } else { console.error(e.message); process.exit(1); }
}).listen(PORT, '127.0.0.1', () => {
  const page = process.argv[2] || 'menu.html';
  const url = `http://localhost:${PORT}/${page}`;
  console.log(`Serveur lancé : ${url}  (Ctrl+C pour arrêter)`);
  ouvrir(url);
});
