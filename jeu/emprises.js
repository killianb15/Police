// Emprises au sol des objets de la carte 3D (en tuiles), calculées depuis les boîtes englobantes.
export function emprisesDepuisScene(THREE, scene, M) {
  const out = [], b = new THREE.Box3(), t = new THREE.Box3();
  scene.updateMatrixWorld(true);
  const objets = scene.getObjectByName('objets'); if (!objets) return out;
  for (const o of objets.children) {
    // boîte des maillages réels seulement (les lueurs de gyrophare, décoratives, n'occupent pas le sol)
    b.makeEmpty();
    o.traverse(c => { if (c.geometry && !c.userData.decoratif) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); b.union(t.copy(c.geometry.boundingBox).applyMatrix4(c.matrixWorld)); } });
    const haut = b.max.y, bas = b.min.y;
    out.push({
      type: o.userData.type, couverture: o.userData.couverture || null,
      x0: b.min.x / M, y0: b.min.z / M, x1: b.max.x / M, y1: b.max.z / M,
      bloque: haut > .35 && bas < .8, hauteur: haut,
    });
  }
  return out;
}
