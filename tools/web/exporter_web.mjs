// Prépare une version en ligne (sans serveur local) : GLB -> glTF JSON embarqué, Three.js depuis jsDelivr.
// Usage : node tools/web/exporter_web.mjs <dossier_sortie> <page.html> [fichiers ou dossiers en plus...]
import fs from 'fs';
import path from 'path';
const [OUT, PAGE, ...extras] = process.argv.slice(2);
fs.rmSync(OUT, { recursive: true, force: true });
const ecrire = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
const index = JSON.parse(fs.readFileSync('assets3d/index.json', 'utf8'));
const glbVersJson = rel => {
  const b = fs.readFileSync(rel), jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'));
  const o = 20 + jl, bl = b.readUInt32LE(o), bin = b.subarray(o + 8, o + 8 + bl);
  json.buffers = [{ byteLength: bin.length, uri: 'data:application/octet-stream;base64,' + bin.toString('base64') }];
  const nf = rel.replace(/\.glb$/, '.gltf.json'); ecrire(nf, JSON.stringify(json)); return nf;
};
// CATEGORIES=personnages,cartes : n'exporte que ces modèles ; SANS_MINIATURES=1 : pas de vignettes
const CATS = process.env.CATEGORIES ? process.env.CATEGORIES.split(',') : null;
for (const [nomCat, cat] of Object.entries(index)) if (cat && typeof cat === 'object') {
  if (CATS && !CATS.includes(nomCat)) { delete index[nomCat]; continue; }
  for (const it of Object.values(cat)) {
  if (!it.fichier) continue;
  it.fichier = glbVersJson(it.fichier);
  for (const k of ['miniature', 'portrait']) if (it[k] && fs.existsSync(it[k]) && !(k === 'miniature' && process.env.SANS_MINIATURES)) ecrire(it[k], fs.readFileSync(it[k]));
  }
}
ecrire('assets3d/index.json', JSON.stringify(index));
const versCdn = h => h
  .replace('"three": "./lib/three/three.module.min.js"', '"three": "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js"')
  .replace('"three/addons/": "./lib/three/addons/"', '"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/"');
const copier = rel => { const s = fs.statSync(rel); if (s.isDirectory()) fs.readdirSync(rel).forEach(f => copier(path.join(rel, f).split(path.sep).join('/'))); else ecrire(rel, rel.endsWith('.html') ? versCdn(fs.readFileSync(rel, 'utf8')) : fs.readFileSync(rel)); };
extras.forEach(copier);
const html = versCdn(fs.readFileSync(PAGE, 'utf8'));
ecrire('index.html', html); ecrire(path.basename(PAGE), html);
const liste = [];
const lister = d => fs.readdirSync(path.join(OUT, d)).forEach(f => { const r = d ? d + '/' + f : f; fs.statSync(path.join(OUT, r)).isDirectory() ? lister(r) : liste.push({ as: r, path: path.resolve(OUT, r).split(path.sep).join('/') }); });
lister('');
fs.writeFileSync(path.join(OUT, '..', path.basename(OUT) + '_liste.json'), JSON.stringify(liste));
console.log(liste.length, 'fichiers dans', OUT);
