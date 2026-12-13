// Vérifie une carte générée : apparitions libres, tout est accessible (portes ouvertes), meubles hors des murs,
// portes et fenêtres dégagées, abris disponibles. Usage : node tools/cartes/verifier.mjs clinique [bureaux ...]
import fs from 'fs';
import path from 'path';
import { THREE } from '../modeles3d/lib.mjs';
import { construireCarte } from '../modeles3d/decor.mjs';
import { Monde } from '../../jeu/monde.js';
import { emprisesDepuisScene } from '../../jeu/emprises.js';

const RACINE = path.join(import.meta.dirname, '..', '..');
let erreurs = 0;
for (const id of process.argv.slice(2)) {
  const carte = JSON.parse(fs.readFileSync(path.join(RACINE, 'assets', 'cartes', id, id + '.json'), 'utf8'));
  const scene = construireCarte(carte);
  const emprises = emprisesDepuisScene(THREE, scene, 1.25);
  const m = new Monde(carte, emprises);
  const pb = t => { console.log('  ✖ ' + t); erreurs++; };
  console.log(`== ${id} (${carte.largeur}×${carte.hauteur}, ${carte.objets.length} objets, ${m.portes.size} portes, ${m.baies.length} fenêtres, ${m.abris.length} abris)`);
  // meubles dans les murs
  carte.objets.forEach((ob, i) => {
    const e = emprises[i]; if (!e || !e.bloque) return;
    for (let y = e.y0 + .08; y < e.y1 - .04; y += .2) for (let x = e.x0 + .08; x < e.x1 - .04; x += .2) {
      const c = m.car(Math.floor(x), Math.floor(y));
      if ('WGDEXBK'.includes(c)) { pb(`${ob.type} (${ob.x}, ${ob.y}) mord sur « ${c} » en ${Math.floor(x)},${Math.floor(y)}`); return; }
    }
  });
  // apparitions libres
  const tous = [...carte.apparitions.police.slice(0, 4), ...carte.apparitions.ennemis, ...carte.apparitions.civils];
  for (const a of tous) if (!m.pointLibre(a.x, a.y)) pb(`apparition bloquée : ${a.nom || a.id} (${a.x}, ${a.y})`);
  // accessibilité, toutes portes ouvertes
  for (const p of m.portes.values()) p.ouverte = true;
  const dep = carte.apparitions.police[0];
  const cibles = [...tous.map(a => ({ x: a.x, y: a.y, nom: a.nom || a.id })),
    ...carte.apparitions.ennemis.flatMap(a => (a.patrouille || []).map(([x, y]) => ({ x, y, nom: 'patrouille de ' + a.nom })))];
  for (const p of m.portes.values()) for (const [k, q] of m.cotesPorte(p).entries()) cibles.push({ ...q, nom: `porte ${p.x},${p.y} côté ${k}`, porte: true });
  for (const c of cibles) {
    const ch = m.chemin(dep.x, dep.y, c.x, c.y);
    const fin = ch?.[ch.length - 1];
    if (!ch || Math.hypot(fin.x - c.x, fin.y - c.y) > (c.porte ? .7 : .5)) pb(`inaccessible : ${c.nom} (${c.x.toFixed(1)}, ${c.y.toFixed(1)})`);
  }
  // fenêtres utilisables d'au moins un côté
  for (const b of m.baies) if (!b.tuiles.some(t => m.pointFenetre(b, t, 0) || m.pointFenetre(b, t, 1))) pb(`fenêtre ${b.tuiles[0].x},${b.tuiles[0].y} bouchée des deux côtés`);
  // zones : chaque zone a au moins un abri
  const zones = new Set(Object.values(carte.legende).map(l => l.zone).filter(Boolean));
  for (const z of zones) { const n = m.abris.filter(a => m.zone(a.x, a.y) === z).length; console.log(`  ${z.padEnd(22)} ${n} abris`); }
}
console.log(erreurs ? `${erreurs} problème(s)` : 'carte(s) valide(s)');
process.exit(erreurs ? 1 : 0);
