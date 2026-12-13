// Résout 'three' et 'three/addons/' comme l'import map du navigateur.
import { pathToFileURL } from 'url';
import path from 'path';
const T = path.resolve('tools/modeles3d/node_modules/three');
export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: pathToFileURL(path.join(T, 'build/three.module.js')).href, shortCircuit: true };
  if (spec.startsWith('three/addons/')) return { url: pathToFileURL(path.join(T, 'examples/jsm', spec.slice(13))).href, shortCircuit: true };
  return next(spec, ctx);
}
