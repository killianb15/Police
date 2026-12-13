// Compresse les GLB de assets3d/ : fusion des doublons, soudure des sommets, quantification, compression meshopt.
// Les pages chargent ces fichiers avec MeshoptDecoder. Usage : node optimiser.mjs (après build.mjs)
import fs from 'fs';
import path from 'path';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, quantize, meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const RACINE = path.join(import.meta.dirname, '..', '..', 'assets3d');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); // le décodeur sert à relire (et sauter) les GLB déjà compressés
const fichiers = [];
const parcourir = d => fs.readdirSync(d).forEach(f => { const p = path.join(d, f); fs.statSync(p).isDirectory() ? parcourir(p) : p.endsWith('.glb') && fichiers.push(p); });
parcourir(RACINE);
let avant = 0, apres = 0;
for (const f of fichiers) {
  const t0 = fs.statSync(f).size; avant += t0;
  const doc = await io.read(f);
  if (doc.getRoot().listExtensionsUsed().some(e => e.extensionName === 'EXT_meshopt_compression')) { apres += t0; continue; } // déjà fait
  // prune garde les nœuds vides (pivots de portes, groupes nommés utilisés par le jeu)
  await doc.transform(dedup(), resample(), prune({ keepLeaves: true, keepAttributes: true }), weld(), quantize({ quantizePosition: 14, quantizeNormal: 10 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(f, doc);
  apres += fs.statSync(f).size;
}
console.log(`${fichiers.length} GLB : ${(avant / 1048576).toFixed(2)} Mo -> ${(apres / 1048576).toFixed(2)} Mo`);
