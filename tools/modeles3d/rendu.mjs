// Rendu logiciel (sans WebGL) pour vérifier les modèles : projette les triangles et produit un SVG.
import { THREE } from './lib.mjs';
const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
function lin2s(x) { return x <= .0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - .055; }
// Renvoie les triangles projetés {pts:[[x,y]x3], z, col}
export function triangles(obj, { az = 35, el = 30, lum = [.4, .9, .5] } = {}) {
  obj.updateMatrixWorld(true);
  const A = az * Math.PI / 180, E = el * Math.PI / 180;
  const fwd = new THREE.Vector3(-Math.sin(A) * Math.cos(E), -Math.sin(E), -Math.cos(A) * Math.cos(E)); // direction de vue
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const L = new THREE.Vector3(...lum).normalize(), out = [];
  obj.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry, pos = g.attributes.position, col = g.attributes.color, n = pos.count;
    const alpha = m.material.transparent ? m.material.opacity : 1;
    const P = new Array(n);
    for (let i = 0; i < n; i++) { const p = new THREE.Vector3(); m.getVertexPosition(i, p); p.applyMatrix4(m.matrixWorld); P[i] = p; }
    for (let i = 0; i < n; i += 3) {
      a.copy(P[i]); b.copy(P[i + 1]); c.copy(P[i + 2]);
      const nrm = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      if (nrm.dot(fwd) > 0 && alpha === 1) continue;
      const k = .38 + .62 * Math.max(0, nrm.dot(L));
      const cr = col ? [col.getX(i), col.getY(i), col.getZ(i)] : [.7, .7, .7];
      const rgb = cr.map(x => Math.round(255 * Math.min(1, lin2s(x * k))));
      const pr = [a, b, c].map(p => [p.dot(right), -p.dot(up)]);
      out.push({ pts: pr, z: (a.dot(fwd) + b.dot(fwd) + c.dot(fwd)) / 3, col: `rgb(${rgb})`, alpha });
    }
  });
  return out;
}
export function svgDe(tris, x0, y0, echelle) {
  tris.sort((p, q) => q.z - p.z);
  return tris.map(t => `<polygon points="${t.pts.map(([x, y]) => `${(x0 + x * echelle).toFixed(1)},${(y0 + y * echelle).toFixed(1)}`).join(' ')}" fill="${t.col}" stroke="${t.col}" stroke-width=".4"${t.alpha < 1 ? ` fill-opacity="${t.alpha}"` : ''}/>`).join('');
}
// Applique une animation à l'instant t
export function poser(objet, clips, nom, t) {
  const mixer = new THREE.AnimationMixer(objet);
  const cl = clips.find(c => c.name === nom); if (!cl) return;
  const act = mixer.clipAction(cl); act.play(); mixer.setTime(Math.min(t, cl.duration - 1e-4));
}
