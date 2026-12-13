// Portraits (gros plan du visage) pour l'interface du jeu : assets3d/portraits/<id>.png
// Usage : node portraits.mjs [dossier_sortie] [ids séparés par des virgules]
import fs from 'fs';
import path from 'path';
import { THREE } from './lib.mjs';
import { construirePersonnage, construireChien, POLICE, ENNEMIS, CIVILS } from './personnages.mjs';
import { triangles, svgDe, poser } from './rendu.mjs';
const { Resvg } = await import('@resvg/resvg-js');

const OUT = process.argv[2] || path.join('..', '..', 'assets3d', 'portraits');
const tous = [...POLICE, ...ENNEMIS, ...CIVILS];
const ids = process.argv[3] ? process.argv[3].split(',') : [...tous.map(s => s.id), 'chien_k9'];

export function portraitSVG(id, taille = 256, { az = 18, el = 6 } = {}) {
  const chien = id === 'chien_k9';
  const { objet, clips } = chien ? construireChien() : construirePersonnage(tous.find(s => s.id === id));
  poser(objet, clips, 'repos', 0);
  objet.updateMatrixWorld(true);
  const os = objet.getObjectByName(chien ? 'tete' : 'tete');
  const centre = new THREE.Vector3(); os.getWorldPosition(centre); centre.y += chien ? .02 : .15;
  const A = az * Math.PI / 180, E = el * Math.PI / 180;
  const fwd = new THREE.Vector3(-Math.sin(A) * Math.cos(E), -Math.sin(E), -Math.cos(A) * Math.cos(E));
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const ech = taille / (chien ? .55 : .5);
  const cx = centre.dot(right), cy = -centre.dot(up);
  const tris = triangles(objet, { az, el, lum: [.35, .8, .9] });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 ${taille} ${taille}">${svgDe(tris, taille / 2 - cx * ech, taille * .48 - cy * ech, ech)}</svg>`;
}

if (process.argv[1] && process.argv[1].endsWith('portraits.mjs')) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const id of ids) {
    fs.writeFileSync(path.join(OUT, id + '.png'), new Resvg(portraitSVG(id)).render().asPng());
  }
  console.log(ids.length, 'portraits ->', OUT);
}
