// Bibliothèque commune : géométrie low-poly, squelettes, IK, animations, export GLB.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'fs';
import path from 'path';

// GLTFExporter a besoin de FileReader (navigateur) : petite version Node.
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); }
  readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); }); }
};

export { THREE };
export const DEG = Math.PI / 180;
export const M = 1.25;            // mètres par tuile de la carte 2D
export const PX = M / 64;         // mètres par pixel de la carte 2D

// ---------- géométrie ----------
function finir(g, hex) {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  g.computeVertexNormals();
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function placer(g, p, r, s) {
  p = p || [0, 0, 0]; r = r || [0, 0, 0]; s = s || [1, 1, 1];
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG, 'XYZ')), new THREE.Vector3(...s));
  g.applyMatrix4(m); return g;
}
// Boîte : dimensions, couleur, position, rotation (degrés)
export const box = (w, h, d, hex, p, r, s) => placer(finir(new THREE.BoxGeometry(w, h, d), hex), p, r, s);
export const plan = (w, d, hex, p) => placer(finir(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), hex), p);
export const cyl = (rt, rb, h, hex, p, r, seg = 8, s) => placer(finir(new THREE.CylinderGeometry(rt, rb, h, seg), hex), p, r, s);
export const ico = (rad, hex, p, s, det = 1, r) => placer(finir(new THREE.IcosahedronGeometry(rad, det), hex), p, r, s);
export const sph = (rad, hex, p, s, ws = 8, hs = 6, r, ts = 0, tl = Math.PI) => placer(finir(new THREE.SphereGeometry(rad, ws, hs, 0, Math.PI * 2, ts, tl), hex), p, r, s);
export const cone = (rad, h, hex, p, r, seg = 8) => placer(finir(new THREE.ConeGeometry(rad, h, seg), hex), p, r);
export const tore = (rad, tube, hex, p, r, seg = 10) => placer(finir(new THREE.TorusGeometry(rad, tube, 4, seg), hex), p, r);
// Prisme à partir d'un contour 2D (x,y) extrudé sur l'épaisseur e (axe Z)
export function prisme(points, e, hex, p, r) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: e, bevelEnabled: false });
  g.translate(0, 0, -e / 2);
  return placer(finir(g, hex), p, r);
}
// Couleur selon l'orientation des faces (dessus / côtés) : utile pour les murs
export function colorerParFace(g, haut, cote) {
  const n = g.attributes.normal, c = g.attributes.color, H = new THREE.Color(haut), S = new THREE.Color(cote);
  for (let i = 0; i < n.count; i++) { const k = n.getY(i) > .5 ? H : S; c.setXYZ(i, k.r, k.g, k.b); }
  return g;
}
export function transformer(geoms, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) { return geoms.map(g => placer(g.clone(), p, r, s)); }
export const fusion = geoms => mergeGeometries(geoms.flat(), false);

export const matCouleurs = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .82, metalness: 0, name: 'couleurs' });
export const matVerre = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .1, metalness: .1, transparent: true, opacity: .45, name: 'verre' });

// Matière de chaque sommet (tissu, peau, métal… : voir MATIERES), lue par le jeu pour projeter les textures faites dans Blender
// (tools/blender/textures.py). Stockée divisée par 15 pour rester entre 0 et 1 après la quantification des GLB.
export const MATIERES = { neutre: 0, tissu: 1, jean: 2, sangle: 3, cuir: 4, peau: 5, cheveux: 6, metal: 7, bois: 8, polymere: 9, platre: 10, beton: 11, peinture: 12, tapisserie: 13, caoutchouc: 14, carton: 15 };
export function fixerMateriau(g, id) {
  if (g.attributes.materiau) return g;
  const v = (typeof id === 'string' ? MATIERES[id] ?? 0 : id) / 15;
  g.setAttribute('materiau', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
  return g;
}
// couleur d'une pièce (toutes nos pièces sont d'une seule couleur, sauf celles venues de Blender)
export const couleurPiece = g => { const c = g.attributes.color; return c ? new THREE.Color(c.getX(0), c.getY(0), c.getZ(0)) : null; };
// classeur par couleur la plus proche : table = [[hex, matière], …]
export function classeurCouleurs(table, defaut = 'tissu', seuil = .06) {
  const t = table.filter(([h]) => h).map(([h, m]) => [new THREE.Color(h), m]);
  return g => {
    const c = couleurPiece(g); if (!c) return defaut;
    let best = defaut, d0 = Infinity;
    for (const [k, m] of t) { const d = (k.r - c.r) ** 2 + (k.g - c.g) ** 2 + (k.b - c.b) ** 2; if (d < d0) { d0 = d; best = m; } }
    return d0 < seuil ? best : defaut;
  };
}

// Maillage statique à partir de pièces opaques (+ verre optionnel)
export function maillage(nom, opaques, verres = [], classer = null) {
  for (const g of [...opaques, ...verres].flat()) fixerMateriau(g, classer ? classer(g) : 0);
  const grp = new THREE.Group(); grp.name = nom;
  if (opaques.length) { const m = new THREE.Mesh(fusion(opaques), matCouleurs()); m.name = nom + '_corps'; grp.add(m); }
  if (verres.length) { const m = new THREE.Mesh(fusion(verres), matVerre()); m.name = nom + '_verre'; grp.add(m); }
  return grp;
}

// ---------- squelette ----------
export class Squelette {
  constructor() { this.os = {}; this.ordre = []; this.pieces = []; }
  ajouterOs(nom, parent, x, y, z) {
    const b = new THREE.Bone(); b.name = nom; b.position.set(x, y, z);
    if (parent) this.os[parent].add(b);
    this.os[nom] = b; this.ordre.push(nom); b.userData.repos = b.position.clone(); return b;
  }
  // pièces définies dans le repère local de l'os (au repos)
  attacher(nom, ...geoms) { for (const g of geoms.flat()) this.pieces.push({ os: nom, g }); }
  construire(nom) {
    const racine = this.os[this.ordre[0]]; racine.updateMatrixWorld(true);
    const idx = Object.fromEntries(this.ordre.map((n, i) => [n, i]));
    const geoms = this.pieces.map(({ os, g }) => {
      const c = fixerMateriau(g.clone(), this.classer ? this.classer(g, os) : 0); c.applyMatrix4(this.os[os].matrixWorld);
      const n = c.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = idx[os]; sw[i * 4] = 1; }
      c.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); c.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      return c;
    });
    const mesh = new THREE.SkinnedMesh(mergeGeometries(geoms, false), matCouleurs()); mesh.name = nom + '_maillage';
    const grp = new THREE.Group(); grp.name = nom; grp.add(racine); grp.add(mesh);
    mesh.bind(new THREE.Skeleton(this.ordre.map(n => this.os[n])));
    this.objet = grp; this.mesh = mesh; return grp;
  }
}

// IK à deux os : épaule S, cible T (repère du parent), longueurs a et b, vecteur pôle (direction du coude).
const BAS = new THREE.Vector3(0, -1, 0);
export function ik2(S, T, a, b, pole) {
  const d = T.clone().sub(S); const L = Math.min(Math.max(d.length(), .05), a + b - 1e-3); const u = d.normalize();
  const cosA = (a * a + L * L - b * b) / (2 * a * L), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
  const E = S.clone().add(u.clone().multiplyScalar(a * cosA)).add(v.multiplyScalar(a * sinA));
  const Tc = S.clone().add(u.clone().multiplyScalar(L));
  const q1 = new THREE.Quaternion().setFromUnitVectors(BAS, E.clone().sub(S).normalize());
  const loc = Tc.clone().sub(E).normalize().applyQuaternion(q1.clone().invert());
  const q2 = new THREE.Quaternion().setFromUnitVectors(BAS, loc);
  return [q1, q2];
}
export const qe = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x * DEG, y * DEG, z * DEG, 'XYZ'));

// Clip à partir d'une fonction pose(t) -> { q: {os: Quaternion}, p: {os: [x,y,z]}, s: {os: nombre} }
export function clip(sq, nom, duree, poseFn, images = 24) {
  const n = Math.max(2, Math.round(duree * images) + 1), temps = [], Q = {}, P = {}, S = {};
  const posOs = ['racine', 'hanches', 'arme', 'bouclier_os', 'corps'].filter(o => sq.os[o]);
  const echOs = ['arme', 'bouclier_os'].filter(o => sq.os[o]);
  for (const o of sq.ordre) Q[o] = [];
  for (const o of posOs) P[o] = [];
  for (const o of echOs) S[o] = [];
  for (let i = 0; i < n; i++) {
    const t = duree * i / (n - 1); temps.push(t);
    const pose = poseFn(t / duree, t);
    for (const o of sq.ordre) { const q = (pose.q && pose.q[o]) || new THREE.Quaternion(); Q[o].push(q.x, q.y, q.z, q.w); }
    for (const o of posOs) { const p = (pose.p && pose.p[o]) || sq.os[o].userData.repos.toArray(); P[o].push(...p); }
    for (const o of echOs) { const s = pose.s && pose.s[o] !== undefined ? pose.s[o] : 1; S[o].push(s, s, s); }
  }
  const pistes = [];
  for (const o of sq.ordre) pistes.push(new THREE.QuaternionKeyframeTrack(`${o}.quaternion`, temps, Q[o]));
  for (const o of posOs) pistes.push(new THREE.VectorKeyframeTrack(`${o}.position`, temps, P[o]));
  for (const o of echOs) pistes.push(new THREE.VectorKeyframeTrack(`${o}.scale`, temps, S[o]));
  return new THREE.AnimationClip(nom, duree, pistes);
}

// ---------- export ----------
export async function exporterGLB(objet, fichier, animations = []) {
  const buf = await new Promise((res, rej) => new GLTFExporter().parse(objet, res, rej, { binary: true, animations, onlyVisible: false }));
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, Buffer.from(buf));
  return buf.byteLength;
}
