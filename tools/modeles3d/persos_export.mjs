// Exporte les pièces d'origine de chaque personnage (par os, repère de l'os au repos) pour tools/blender/persos.py.
// Usage : node tools/modeles3d/persos_export.mjs
import fs from 'fs';
import path from 'path';
import { THREE } from './lib.mjs';
import { preparerPersonnage, POLICE, ENNEMIS, CIVILS } from './personnages.mjs';

const SORTIE = path.join(import.meta.dirname, '..', 'blender', 'persos_source');
fs.mkdirSync(SORTIE, { recursive: true });
const hex = c => '#' + new THREE.Color(c.getX(0), c.getY(0), c.getZ(0)).getHexString(); // couleurs des sommets en linéaire -> sRGB
for (const s of [...POLICE, ...ENNEMIS, ...CIVILS]) {
  const { sq } = preparerPersonnage(s);
  sq.os.racine.updateMatrixWorld(true);
  const os = {}; for (const n of sq.ordre) { const p = sq.os[n].getWorldPosition(sq.os[n].position.clone()); os[n] = [p.x, p.y, p.z].map(v => +v.toFixed(5)); }
  const pieces = sq.pieces.filter(p => p.os !== 'arme' && p.os !== 'bouclier_os').map(({ os, g }) => ({ os, couleur: hex(g.attributes.color), pos: Array.from(g.attributes.position.array, v => +v.toFixed(5)) }));
  const tris = pieces.reduce((n, p) => n + p.pos.length / 9, 0);
  fs.writeFileSync(path.join(SORTIE, s.id + '.json'), JSON.stringify({ id: s.id, spec: { ...s, sc: s.lourd ? 1.15 : 1 }, os, pieces }));
  console.log(s.id.padEnd(18), pieces.length, 'pièces', tris, 'triangles');
}
