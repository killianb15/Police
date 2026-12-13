// Textures de matière faites dans Blender (tools/blender/textures.py → assets/textures/matieres.png).
// Chaque sommet des modèles porte son numéro de matière (attribut _materiau, voir tools/modeles3d/lib.mjs) ;
// le shader projette la case correspondante de l'atlas sur trois axes (sans dépliage UV), dans le repère du modèle :
// les textures suivent donc les personnages quand ils bougent. R = teinte, G = relief, B = rugosité.
import * as THREE from 'three';

const T = 256, MARGE = 16, CASE = T + 2 * MARGE, COLS = 4, TAILLE = CASE * COLS;
// par matière : taille d'une case en mètres, force de la teinte, du relief, de la rugosité
//                neutre tissu jean sangle cuir peau cheveux metal bois polym platre beton peint tapis caout carton
const ECHELLE = [1, .22, .28, .16, .22, .16, .2, .45, .9, .3, 1.4, 1.2, .9, .5, .3, .45];
const TEINTE  = [0, 1.3, 1.4, 1.2, 1.3, 1, 1.3, 1.1, 1.4, .9, 1, 1.3, .9, 1.2, 1, 1.2];
const RELIEF  = [0, 1, 1, 1.1, 1.1, .45, .8, .6, .8, .6, .7, 1, .25, 1, .6, .8];
const RUGO    = [0, .5, .5, .45, .7, .5, .45, 1, .5, .45, .4, .5, .7, .4, .5, .4];
const tableau = a => `float[16](${a.map(x => x.toFixed(3)).join(',')})`;

let texture = null;
const faits = new WeakSet();
function atlas() {
  if (texture) return texture;
  texture = new THREE.TextureLoader().load(new URL('../assets/textures/matieres.png', import.meta.url).href);
  texture.colorSpace = THREE.NoColorSpace; texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

const COMMUN = `uniform sampler2D tMatieres;
  in float vMatiere; in vec3 vMatPos; in vec3 vMatNrm;
  const float M_ECH[16] = ${tableau(ECHELLE)}; const float M_TEI[16] = ${tableau(TEINTE)};
  const float M_REL[16] = ${tableau(RELIEF)}; const float M_RUG[16] = ${tableau(RUGO)};
  // lit la case n de l'atlas aux coordonnées p (en cases) ; les dérivées sont bornées pour ne pas déborder sur la case voisine
  vec3 matCase(float n, vec2 p) {
    vec2 f = fract(p), base = (vec2(mod(n, ${COLS}.), floor(n / ${COLS}.)) * ${CASE}. + ${MARGE}.) / ${TAILLE}.;
    vec2 dx = dFdx(p) * ${T}. / ${TAILLE}., dy = dFdy(p) * ${T}. / ${TAILLE}.;
    float lim = ${(MARGE * .5) / TAILLE};
    dx *= min(1., lim / max(length(dx), 1e-6)); dy *= min(1., lim / max(length(dy), 1e-6));
    return textureGrad(tMatieres, base + f * ${T}. / ${TAILLE}., dx, dy).rgb;
  }
  // projection sur trois axes, mélangée selon la normale du modèle
  vec3 matLire(float n, vec3 p, vec3 nrm) {
    vec3 w = pow(abs(nrm), vec3(4.)); w /= w.x + w.y + w.z + 1e-5;
    return matCase(n, p.zy) * w.x + matCase(n, p.xz + .37) * w.y + matCase(n, p.xy + .71) * w.z;
  }
`;

// installe les textures de matière sur un matériau (une seule fois) ; ne touche ni au verre ni aux matériaux sans couleurs par sommet
// ech : mètres par unité du maillage (les GLB compressés stockent les positions des personnages entre -1 et 1)
export function appliquerMatieres(mat, ech = 1) {
  if (!mat || faits.has(mat) || !mat.isMeshStandardMaterial || mat.transparent || !mat.vertexColors) return;
  faits.add(mat); mat.userData.matieres = true;
  const avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    avant?.call(mat, sh, r);
    sh.uniforms.tMatieres = { value: atlas() }; sh.uniforms.matEch = { value: ech };
    // personnages : repère du modèle au repos (la texture suit le corps) ; décor : repère du monde (échelle réelle)
    sh.vertexShader = 'in float _materiau;\nuniform float matEch;\nout float vMatiere; out vec3 vMatPos; out vec3 vMatNrm;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMatiere = floor(_materiau * 15. + .5);
        #ifdef USE_SKINNING
          vMatPos = position * matEch; vMatNrm = normal;
        #else
          vMatPos = (modelMatrix * vec4(position, 1.)).xyz; vMatNrm = mat3(modelMatrix) * normal;
        #endif`);
    sh.fragmentShader = COMMUN + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        int mId = int(vMatiere + .5); float mH = .5; float mR = .5;
        float mFin = 1., mRel = 0.; // le détail s'efface de loin (pas de scintillement)
        if (mId > 0) {
          vec3 mP = vMatPos / M_ECH[mId];
          mFin = 1. - smoothstep(${4 / T}, ${14 / T}, length(fwidth(mP))); // au-delà de ~8 texels par pixel, le motif fin crénèle
          vec3 mT = matLire(float(mId), mP, normalize(vMatNrm));
          diffuseColor.rgb *= 1. + (mT.r - .5) * 1.6 * M_TEI[mId] * mFin;
          mH = mT.g; mR = mT.b;
          mRel = 1. - smoothstep(${1 / T}, ${3 / T}, length(fwidth(mP))); // relief seulement de près (sinon moiré)
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (mId > 0) roughnessFactor = clamp(roughnessFactor + (mR - .5) * M_RUG[mId] * mFin, .04, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (mId > 0) { // relief : perturbation de la normale par la pente de la hauteur à l'écran
          vec2 dH = vec2(dFdx(mH), dFdy(mH)) * M_REL[mId] * M_ECH[mId] * mRel * .012; // hauteur du relief : ~1 % de la case
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
        }`);
  };
  mat.customProgramCacheKey = () => (cle ? cle.call(mat) : '') + '|matieres';
  mat.needsUpdate = true;
}

export function texturer(objet) {
  if (!objet) return objet;
  objet.updateMatrixWorld(true);
  objet.traverse(m => {
    if (!m.isMesh) return;
    let ech = 1;
    if (m.isSkinnedMesh && [].concat(m.material).some(x => !faits.has(x))) { // taille réelle (os appliqués) / taille stockée
      const g = m.geometry; g.computeBoundingBox(); const brut = g.boundingBox.getSize(new THREE.Vector3()).y;
      m.computeBoundingBox(); const reel = m.boundingBox.getSize(new THREE.Vector3()).y;
      if (brut > 1e-6 && reel > 1e-6) ech = reel / brut;
    }
    [].concat(m.material).forEach(x => appliquerMatieres(x, ech));
  });
  return objet;
}
