// Couche 3D : rendu, caméra vue de haut, chargement des modèles, effets visuels, sélection à l'écran.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { M } from './config.js';
import { lireOptions, QUALITES } from './options.js';
import { texturer } from './matieres.js';

export const V3 = (x, y, h = 0) => new THREE.Vector3(x * M, h, y * M); // tuiles -> monde
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), HAUT = Y;
const METAL = /voiture|fourgon|chariot|armoire|serveur|distributeur|conteneur|futs|rayonnage|casiers|etagere|vestiaires|extincteur|barricade|ecrans|lampadaire|poubelle|lit_hopital/;
const BOIS = /bureau|banc|caisse|palette|table|chaise|canape|arbre|haie|plan_travail|lit$/;
// matière d'un objet touché par une balle (pour l'effet et le son)
function matiereDe(o) {
  for (let p = o; p; p = p.parent) {
    if (p.name === 'vitres') return 'vitre';
    if (p.name === 'portes') return 'bois';
    const t = p.userData?.type; if (t) return METAL.test(t) ? 'metal' : BOIS.test(t) ? 'bois' : 'beton';
  }
  return 'beton';
}
const visibleRec = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export class Scene3D {
  constructor(conteneur) {
    this.conteneur = conteneur;
    this.canvas = document.createElement('canvas'); conteneur.appendChild(this.canvas);
    const Q = this.qualite = QUALITES[lireOptions().qualite] || QUALITES.haute;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: Q.aa, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, Q.ratio));
    r.shadowMap.enabled = Q.ombres > 0; r.shadowMap.type = Q.douces ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    r.localClippingEnabled = true;
    // rendu « filmique » : les blancs ne saturent plus, les couleurs restent riches dans les ombres
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .85;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#10161e');
    this.scene.fog = new THREE.Fog('#10161e', 60, 110);
    this.camera = new THREE.PerspectiveCamera(38, 1, .5, 200);
    // éclairage d'ambiance : un environnement (ciel, sol, plafonniers) donne des reflets doux aux surfaces
    this.scene.environment = environnement(r); this.scene.environmentIntensity = .6;
    this.scene.add(new THREE.HemisphereLight('#d6e2ff', '#40362a', .45));
    const sol = this.soleil = new THREE.DirectionalLight('#ffeedd', 1.9);
    sol.position.set(14, 30, 22); sol.target.position.set(20, 0, 14);
    sol.castShadow = Q.ombres > 0; sol.shadow.mapSize.set(Q.ombres || 512, Q.ombres || 512);
    Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 1, far: 80 });
    sol.shadow.bias = -.0004; sol.shadow.normalBias = .02; sol.shadow.camera.updateProjectionMatrix();
    this.scene.add(sol, sol.target);
    // caméra : cible au sol, distance, inclinaison fixe
    // cap : rotation autour de la verticale (0 = caméra au sud, regard vers le nord) ; inclinaison : 90° = vue de dessus
    this.cam = { x: 12, z: 18, dist: 26, cap: 0, inclinaison: 58 * Math.PI / 180, lisse: { x: 12, z: 18, dist: 26, cap: 0, inclinaison: 58 * Math.PI / 180 }, suivre: null };
    this.coupe = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.75); // murs coupés à 1,75 m
    this.coupeActive = true;
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); this.cache = new Map();
    this.effets = []; this.decals = {}; this.douilles = []; this.secousse = 0;
    this.creerRessources();
    this.lumieres = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#ffd27a', 0, 7, 2); this.scene.add(l); return l; });
    this.iLum = 0;
    this.rc = new THREE.Raycaster(); this.planSol = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    new ResizeObserver(() => this.taille()).observe(conteneur); this.taille();
  }
  taille() {
    const w = this.conteneur.clientWidth, h = this.conteneur.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  // ---------- chargement ----------
  charger(url) {
    if (!this.cache.has(url)) this.cache.set(url, this.loader.loadAsync(url));
    return this.cache.get(url);
  }
  async instancier(url) {
    const g = await this.charger(url);
    const o = texturer(SkeletonUtils.clone(g.scene));
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
    return { objet: o, animations: g.animations };
  }
  async chargerCarte(url) {
    const g = await this.charger(url); const c = g.scene;
    c.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    const plans = [this.coupe];
    for (const nom of ['murs', 'vitres', 'mobilier_fixe']) { const m = c.getObjectByName(nom); if (m) this.couper(m, plans); }
    this.couper(c.getObjectByName('portes'), plans);
    const sol = c.getObjectByName('sols'); if (sol) sol.castShadow = false;
    this.affinerMateriaux(c); this.preparerAbords(c); texturer(c); // après les copies de matériaux (une copie perd le shader modifié)
    this.scene.add(c); this.carte = c;
    this.gyrophares(c);
    // ce que les balles peuvent toucher
    this.cibles = ['murs', 'vitres', 'mobilier_fixe', 'portes', 'objets', 'sols'].map(n => c.getObjectByName(n)).filter(Boolean);
    return c;
  }
  couper(obj, plans) {
    obj?.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.clippingPlanes = plans; m.material.side = THREE.DoubleSide; m.material.clipShadows = false; } });
  }
  // matières plus crédibles : métal qui accroche la lumière, vitres qui reflètent, sols et murs moins uniformes
  affinerMateriaux(c) {
    const regler = (racine, f) => racine?.traverse(m => {
      if (!m.isMesh) return;
      const cl = x => { const n = x.clone(); n.clippingPlanes = x.clippingPlanes; f(n); return n; }; // clone() copie les plans de coupe : on garde le plan partagé (touche C) // copie : le matériau du GLB peut être partagé entre sols, murs et objets
      m.material = Array.isArray(m.material) ? m.material.map(cl) : cl(m.material);
    });
    regler(c.getObjectByName('sols'), x => { x.roughness = .72; x.userData.detail = 'sol'; });
    regler(c.getObjectByName('murs'), x => { x.roughness = .9; x.userData.detail = 'mur'; });
    regler(c.getObjectByName('vitres'), x => { x.roughness = .04; x.envMapIntensity = 2.2; });
    c.getObjectByName('objets')?.children.forEach(o => {
      const t = o.userData?.type || ''; if (!METAL.test(t)) return;
      regler(o, x => { if (x.name === 'verre' || x.transparent) return; x.metalness = .45; x.roughness = .42; });
    });
  }
  // ---------- abords de la carte ----------
  // décor hors jeu (tools/modeles3d/decor.mjs, construireAbords) : fenêtres des façades, lampadaires allumés,
  // ni balles ni clics, et les bâtiments qui cachent la vue deviennent transparents
  preparerAbords(c) {
    this.immeubles = [];
    const A = c.getObjectByName('abords'); if (!A) return;
    const md = A.parent?.userData || {}; this.bornesCarte = { x: (md.largeur || 32) * M, z: (md.hauteur || 22) * M };
    A.traverse(m => { if (m.isMesh) { m.raycast = () => {}; m.userData.decoratif = true; m.castShadow = false; m.receiveShadow = true; } });
    for (const m of A.children) {
      if (!m.userData.immeuble) continue;
      // (selon l'export, le nœud est le maillage lui-même ou un groupe qui le contient)
      const mats = [];
      m.traverse(x => {
        if (!x.isMesh) return;
        x.material = x.material.clone(); mats.push(x.material);
        if (!/_toit/.test(x.name) && !/_toit/.test(x.parent?.name || '')) this.facade(x.material, m.userData);
      });
      this.immeubles.push({ m, mats, op: 1 });
    }
    for (const [x, y, z] of A.userData.lampes || []) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texLueur, color: '#ffd38a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9, toneMapped: false }));
      s.position.set(x, y - .05, z); s.scale.setScalar(1.3);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.texLueur, color: '#ffb35c', transparent: true, opacity: .32, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      g.position.set(x, .02, z); g.scale.setScalar(7);
      for (const o of [s, g]) { o.raycast = () => {}; o.userData.decoratif = true; A.add(o); }
    }
  }
  // fenêtres dessinées dans le shader (coordonnées monde) : vitres sombres, quelques-unes allumées
  facade(mat, info) {
    const theme = info.theme || 'ville', h = info.h || 10, graine = (info.centre?.[0] || 0) * 1.7 + (info.centre?.[1] || 0) * 3.1;
    const P = { ville: [2.4, 3.0, .3, .72, .3, .78, .3], industrie: [3.2, 0, .1, .9, .78, .9, .15], villa: [2.6, 2.8, .3, .7, .28, .78, .35] }[theme];
    // hauteur et graine en uniformes : un seul programme par type de lieu, pas un par bâtiment
    const U = { facH: { value: h }, facGraine: { value: graine % 97 } };
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vFacP; varying vec3 vFacN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vFacP = (modelMatrix * vec4(transformed, 1.)).xyz; vFacN = normalize(mat3(modelMatrix) * objectNormal);`);
      sh.fragmentShader = `varying vec3 vFacP; varying vec3 vFacN; uniform float facH; uniform float facGraine;
        float facHasard(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float facVitre = 0., facAllume = 0., facIntens = 1.;
          if (abs(vFacN.y) < .3 && vFacP.y > .6 && vFacP.y < facH - .4) {
            float u = abs(vFacN.x) > .5 ? vFacP.z : vFacP.x;
            vec2 pas = vec2(${P[0].toFixed(2)}, ${theme === 'industrie' ? 'facH' : P[1].toFixed(2)}), cel = floor(vec2(u, vFacP.y) / pas), f = fract(vec2(u, vFacP.y) / pas);
            vec2 aa = fwidth(vec2(u, vFacP.y) / pas) * 1.2;
            facVitre = smoothstep(${P[2]} - aa.x, ${P[2]} + aa.x, f.x) * smoothstep(${P[3]} + aa.x, ${P[3]} - aa.x, f.x)
                     * smoothstep(${P[4]} - aa.y, ${P[4]} + aa.y, f.y) * smoothstep(${P[5]} + aa.y, ${P[5]} - aa.y, f.y);
            // tirage par fenêtre (cellule + face) : surtout pas la position exacte, qui tombe pile sur un entier le long de la façade
            vec2 facCle = cel + vec2(facGraine, floor(vFacN.x * 2. + vFacN.z * 3. + .5) * 17.);
            facAllume = step(facHasard(facCle), ${P[6]}); facIntens = .7 + .6 * facHasard(facCle + 5.3);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .07, .1), facVitre);
            diffuseColor.rgb *= mix(1., .82, step(.92, f.y)); // corniche entre les étages
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, .15, facVitre);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(1., .74, .4) * facVitre * facAllume * facIntens;`);
    };
    mat.customProgramCacheKey = () => 'facade' + theme;
    mat.needsUpdate = true;
  }
  // un bâtiment entre la caméra et ce qu'elle regarde devient transparent
  majAbords(dt) {
    if (!this.immeubles?.length) return;
    // un bâtiment cache la carte s'il est du côté de la caméra et dépasse la ligne de vue qui part du bord de la carte
    const cam = this.camera.position, k = Math.min(1, dt * 6), B = this.bornesCarte;
    for (const I of this.immeubles) {
      const { centre: [x, z], rayon, h } = I.m.userData;
      let cible = 1;
      if (B) {
        const ex = Math.max(0, Math.min(B.x, x)), ez = Math.max(0, Math.min(B.z, z)); // point du bord de la carte le plus proche
        const bx = x - ex, bz = z - ez, cx = cam.x - ex, cz = cam.z - ez, dc = Math.hypot(cx, cz) || 1;
        if (bx * cx + bz * cz > 0) { // entre la carte et la caméra
          const db = Math.max(0, Math.hypot(bx, bz) - rayon);
          if (h > db * cam.y / dc - .5) cible = .12;
        }
      }
      I.op += (cible - I.op) * k;
      const tr = I.op < .98;
      for (const m of I.mats) { if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = I.op; m.depthWrite = I.op > .5; }
    }
  }
  // gyrophares des véhicules de police : rampe rouge et bleue qui clignote, reflet coloré au sol
  gyrophares(c) {
    this.gyros = [];
    const RAMPE = { voiture_police: [-.15, 1.52, .22], fourgon_swat: [2.05, 2.52, .3] }; // position de la rampe (m, repère du véhicule)
    const sol = (couleur) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.texLueur, color: couleur, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.renderOrder = 1; return m; };
    c.getObjectByName('objets')?.children.forEach((o, n) => {
      const r = RAMPE[o.userData?.type]; if (!r) return;
      const feux = ['#ff2a3a', '#2a6bff'].map((couleur, k) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texLueur, color: couleur, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
        s.position.set(r[0], r[1], k ? -r[2] : r[2]); s.scale.setScalar(.7);
        const g = sol(couleur); g.position.set(r[0], .03 - o.position.y, (k ? -1 : 1) * 1.6); g.scale.setScalar(5.5);
        s.raycast = g.raycast = () => {}; s.userData.decoratif = g.userData.decoratif = true; // ni balles, ni clics, ni emprise au sol
        // lumière seulement : les balles et les clics la traversent
        o.add(s, g); return { s, g };
      });
      this.gyros.push({ o, feux, phase: n * .37, actif: true });
    });
  }
  majGyrophares() {
    const t = performance.now() / 1000;
    for (const G of this.gyros || []) G.feux.forEach(({ s, g }, k) => {
      // motif réel : deux éclats rapides d'un côté, puis de l'autre
      const c = (t * 1.6 + G.phase + k * .5) % 1, on = G.actif && (c < .12 || (c > .2 && c < .32)) ? 1 : 0;
      s.material.opacity = .15 + .85 * on; s.scale.setScalar(on ? .9 : .45); g.material.opacity = .22 * on;
    });
  }
  // ---------- brouillard de guerre ----------
  // une texture d'une case par tuile assombrit la carte là où l'équipe ne voit pas (injectée dans les shaders du décor)
  // murs : grille (lignes de caractères), 'W' = mur ; sert à assombrir le pied des murs (occlusion ambiante simulée)
  // legende : légende de la carte ; le type de sol de chaque case (marbre, parquet…) choisit son motif dans le shader
  activerBrouillard(L, H, murs = null, legende = null) {
    const data = new Uint8Array(L * H * 4).fill(26); // 0,1 × 255 : tout est inconnu au départ
    const tex = new THREE.DataTexture(data, L, H, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    this.brouillard = { L, H, tex, data, cible: new Float32Array(L * H).fill(.1), val: new Float32Array(L * H).fill(.1),
      uniforms: { tFow: { value: tex }, fowTaille: { value: new THREE.Vector2(L * M, H * M) }, fowNb: { value: new THREE.Vector2(L, H) } } };
    for (let i = 0; i < L * H; i++) data[i * 4 + 1] = 255; // canal vert : 0 = vitre brisée sur cette tuile
    for (let i = 0; i < L * H; i++) data[i * 4 + 2] = 'WG'.includes(murs?.[Math.floor(i / L)]?.[i % L] || '.') ? 255 : 0; // canal bleu : mur ou fenêtre
    for (let i = 0; i < L * H; i++) data[i * 4 + 3] = typeSol(legende?.[murs?.[Math.floor(i / L)]?.[i % L]]?.tuile) * 20; // canal alpha : type de sol
    const vus = new Set();
    const vitres = new Set(); this.carte.getObjectByName('vitres')?.traverse(m => { if (m.isMesh) [].concat(m.material).forEach(x => vitres.add(x)); });
    const abords = this.carte.getObjectByName('abords');
    this.carte.traverse(m => {
      if (!m.isMesh) return;
      for (let p = m; p; p = p.parent) if (p === abords) return; // hors carte : pas de brouillard
      for (const mat of [].concat(m.material)) { if (!vus.has(mat)) { vus.add(mat); this.brouillerMateriau(mat, vitres.has(mat)); } }
    });
    for (const mat of Object.values(this.matDecals).flat()) this.brouillerMateriau(mat, false); // sang : tableau de 3 matériaux
  }
  // assombrit un matériau là où l'équipe ne voit pas (texture du brouillard lue dans le shader)
  brouillerMateriau(mat, vitre = false) {
    const avant = mat.onBeforeCompile;
    if (mat.userData.brouille) return; mat.userData.brouille = true; // jamais injecté deux fois
    const detail = mat.userData.detail || '';
    mat.onBeforeCompile = (sh, r) => {
      avant?.call(mat, sh, r);
      Object.assign(sh.uniforms, this.brouillard.uniforms);
      sh.vertexShader = 'varying vec2 vFow;\nvarying float vFowY;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 fowP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fowP = instanceMatrix * fowP;
        #endif
        fowP = modelMatrix * fowP; vFow = fowP.xz; vFowY = fowP.y;`);
      // détail des surfaces : bruit en coordonnées monde (usure, salissures), pied des murs assombri
      const couleur = detail === 'sol' ? `#include <color_fragment>
        float dn = detBruit(vFow * 1.9) * .45 + detBruit(vFow * 7.3) * .3 + detBruit(vFow * .4) * .25;
        diffuseColor.rgb *= mix(.9, 1.07, dn);
        float rgSol = 0.;
        { // motif selon le type de sol de la case
          vec2 w = vFow; float px = length(fwidth(w)), fin = 1. - smoothstep(.015, .05, px); // les détails fins s'effacent de loin (pas de scintillement)
          float typ = floor(texture2D(tFow, (floor(w / fowTaille * fowNb) + .5) / fowNb).a * 255. / 20. + .5);
          if (typ == 1.) { // marbre : veines sinueuses, poli
            float v = abs(sin((w.x * 1.1 + w.y * .6) * 2.6 + detBruit(w * 1.4) * 5. + detBruit(w * 4.3) * 1.4));
            diffuseColor.rgb *= mix(.8, 1., smoothstep(0., .14 + px * 2., v)); rgSol = -.5;
          } else if (typ == 2.) { // moquette : fibres, mat
            diffuseColor.rgb *= mix(1., mix(.88, 1.08, detBruit(w * 24.) * .6 + detBruit(w * 9.) * .4), fin); rgSol = .25;
          } else if (typ == 3.) { // parquet : lames décalées, ton par lame, veinage, joints
            float rang = floor(w.y / .2), x = w.x + detHasard(vec2(rang, 7.)) * 4., lame = floor(x / 1.4);
            float fy = fract(w.y / .2), fx = fract(x / 1.4), lw = max(.02, px * 6.);
            float joint = smoothstep(0., lw, fy) * smoothstep(1., 1. - lw, fy) * smoothstep(0., lw * .2, fx) * smoothstep(1., 1. - lw * .2, fx);
            float veine = detBruit(vec2(x * 1.5, w.y * 30.)) * .6 + detBruit(vec2(x * 6., w.y * 60.)) * .4 * fin;
            diffuseColor.rgb *= (.84 + .22 * detHasard(vec2(rang, lame))) * mix(.88, 1.06, veine) * mix(.6, 1., joint); rgSol = -.2;
          } else if (typ == 4.) { // carrelage : carreaux de 31 cm, joints, brillant
            vec2 f = fract(w / .3125); float j = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * .3125;
            float g = smoothstep(0., max(.006, px), j); diffuseColor.rgb *= mix(.72, 1., g); rgSol = mix(.25, -.4, g);
          } else if (typ == 5.) { // béton : grain, taches, joints de dilatation
            vec2 f = fract(w / 2.5); float j = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * 2.5;
            diffuseColor.rgb *= mix(1., mix(.86, 1.05, detBruit(w * 14.)), fin) * (1. - .14 * smoothstep(.55, .8, detBruit(w * .6 + 3.))) * mix(.72, 1., smoothstep(0., max(.008, px), j)); rgSol = .1;
          } else if (typ == 6.) { // trottoir : dalles, usure
            vec2 f = fract(w / .625); float j = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * .625;
            diffuseColor.rgb *= mix(.78, 1., smoothstep(0., max(.01, px), j)) * (.94 + .1 * detHasard(floor(w / .625))); rgSol = .15;
          } else if (typ == 7.) { // asphalte : granulats, fissures
            float c = abs(detBruit(w * .9) - .5);
            diffuseColor.rgb *= mix(1., mix(.82, 1.1, detBruit(w * 26.)), fin) * mix(1., mix(.86, 1., smoothstep(0., .005 + px, c)), smoothstep(.66, .74, detBruit(w * .22 + 7.)) * fin); rgSol = .2; // fissures fines et rares, par zones
          } else if (typ == 8.) { // herbe : touffes et brins
            diffuseColor.rgb *= mix(.82, 1.12, detBruit(w * 3.)) * mix(1., mix(.75, 1.15, detBruit(w * 30.)), fin); rgSol = .3;
          } else if (typ == 9.) { // gravier : cailloux
            diffuseColor.rgb *= mix(1., mix(.68, 1.18, detBruit(w * 22.) * .7 + detBruit(w * 47.) * .3), fin); rgSol = .25;
          }
        }
        { vec2 e = .55 / fowNb, uv = vFow / fowTaille;
          float m = (texture2D(tFow, uv + vec2(e.x, 0.)).b + texture2D(tFow, uv - vec2(e.x, 0.)).b + texture2D(tFow, uv + vec2(0., e.y)).b + texture2D(tFow, uv - vec2(0., e.y)).b) * .25;
          diffuseColor.rgb *= 1. - .38 * smoothstep(.05, .6, m); }`
        : detail === 'mur' ? `#include <color_fragment>
        float dn = detBruit(vec2(vFow.x + vFow.y, vFowY) * vec2(2.1, 3.7)) * .55 + detBruit((vFow + vFowY) * 8.) * .2 + detBruit(vFow * .5) * .25;
        diffuseColor.rgb *= mix(.92, 1.05, dn) * mix(.6, 1., smoothstep(0., .75, vFowY));
        diffuseColor.rgb *= mix(.55, 1., smoothstep(.11, .125, vFowY)); // plinthe sombre au pied du mur
        float rgSol = 0.;` : '#include <color_fragment>';
      const rugosite = detail ? `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + rgSol + (dn - .5) * .35, .05, 1.);` : '#include <roughnessmap_fragment>';
      sh.fragmentShader = `uniform sampler2D tFow;\nuniform vec2 fowTaille;\nuniform vec2 fowNb;\nvarying vec2 vFow;\nvarying float vFowY;
        float detHasard(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float detBruit(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(detHasard(i), detHasard(i + vec2(1., 0.)), f.x), mix(detHasard(i + vec2(0., 1.)), detHasard(i + vec2(1., 1.)), f.x), f.y); }
        // visibilité adoucie (5 échantillons) : bords du champ de vision moins carrés
        float fowLire(vec2 uv) { vec2 e = .45 / fowNb;
          return (2. * texture2D(tFow, uv).r + texture2D(tFow, uv + vec2(e.x, 0.)).r + texture2D(tFow, uv - vec2(e.x, 0.)).r + texture2D(tFow, uv + vec2(0., e.y)).r + texture2D(tFow, uv - vec2(0., e.y)).r) / 6.; }
        ` + sh.fragmentShader
        .replace('#include <clipping_planes_fragment>', vitre ? `#include <clipping_planes_fragment>
        if (texture2D(tFow, (floor(vFow / fowTaille * fowNb) + .5) / fowNb).g < .5) discard;` : '#include <clipping_planes_fragment>')
        .replace('#include <color_fragment>', couleur)
        .replace('#include <roughnessmap_fragment>', rugosite)
        // zones explorées mais hors de vue : pénombre froide et désaturée, comme un souvenir
        .replace('#include <fog_fragment>', `{ float fv = fowLire(vFow / fowTaille);
          vec3 gris = vec3(dot(gl_FragColor.rgb, vec3(.299, .587, .114))) * vec3(.85, .92, 1.08);
          gl_FragColor.rgb = mix(gris, gl_FragColor.rgb, smoothstep(.42, .9, fv)) * fv; }
        #include <fog_fragment>`);
    };
    mat.customProgramCacheKey = () => (vitre ? 'brouillard-vitre' : 'brouillard') + detail + mat.type + (mat.userData.matieres ? '|matieres' : '');
    mat.needsUpdate = true;
  }
  briserVitre(x, y) {
    const B = this.brouillard; if (!B) return;
    B.data[(y * B.L + x) * 4 + 1] = 0; B.tex.needsUpdate = true;
    this.eclats(V3(x + .5, y + .5));
  }
  // stores des fenêtres : un panneau à lamelles par baie, enroulé vers le haut quand il est ouvert
  creerStores(baies) {
    const c = document.createElement('canvas'); c.width = 8; c.height = 32; const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9aa1a8' : '#c4c9ce'; g.fillRect(0, i * 4, 8, 3); g.fillStyle = '#5d636a'; g.fillRect(0, i * 4 + 3, 8, 1); }
    const tex = new THREE.CanvasTexture(c); tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 2); tex.colorSpace = THREE.SRGBColorSpace;
    for (const b of baies) {
      const long = b.tuiles.length * M;
      const geo = new THREE.BoxGeometry(b.horizontale ? long : .05, 1.3, b.horizontale ? .05 : long).translate(0, -.65, 0);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .8, clippingPlanes: [this.coupe], side: THREE.DoubleSide });
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.name = 'store';
      m.position.set(b.cx * M, 2.2, b.cy * M);
      m.scale.y = b.store ? 1 : .04; b.mesh = m; this.carte.add(m);
    }
  }
  majStores(baies, dt) {
    for (const b of baies) {
      if (!b.mesh) continue;
      const cible = b.brisee ? 0 : b.store ? 1 : .04;
      b.mesh.scale.y += (cible - b.mesh.scale.y) * Math.min(1, dt * 5);
      b.mesh.visible = b.mesh.scale.y > .01;
    }
  }
  // postes de tir : anneau vert permanent au sol
  posteTir(x, y) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: '#52b788', transparent: true, opacity: .85, depthWrite: false, toneMapped: false });
    g.add(new THREE.Mesh(new THREE.RingGeometry(.42, .5, 32).rotateX(-Math.PI / 2), mat));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, t = new THREE.Mesh(new THREE.PlaneGeometry(.22, .06).rotateX(-Math.PI / 2), mat);
      t.position.set(Math.cos(a) * .62, 0, Math.sin(a) * .62); t.rotation.y = -a; g.add(t);
    }
    g.position.copy(V3(x, y, .035)); g.renderOrder = 2; g.userData.mat = mat; this.scene.add(g); return g;
  }
  // poste occupé : la marque passe en doré
  marquerPoste(g, occupe) { g.userData.mat.color.set(occupe ? '#f4c430' : '#52b788'); g.scale.setScalar(occupe ? 1.15 : 1); }
  // visible : 1 = vu maintenant, 2 = déjà exploré, 0 = inconnu
  majBrouillard(etat) {
    const B = this.brouillard; if (!B) return;
    for (let i = 0; i < etat.length; i++) B.cible[i] = etat[i] === 1 ? 1 : etat[i] === 2 ? .4 : .1;
  }
  fondreBrouillard(dt) {
    const B = this.brouillard; if (!B) return;
    const k = Math.min(1, dt * 6); let change = false;
    for (let i = 0; i < B.val.length; i++) {
      const v = B.val[i] + (B.cible[i] - B.val[i]) * k;
      if (Math.abs(v - B.val[i]) > .002) { B.val[i] = v; change = true; B.data[i * 4] = Math.round(v * 255); }
    }
    if (change) B.tex.needsUpdate = true;
  }
  basculerCoupe() { this.coupeActive = !this.coupeActive; this.coupe.constant = this.coupeActive ? 1.75 : 50; return this.coupeActive; }

  // ---------- caméra ----------
  // dx, dz dans le repère de l'écran (droite, bas) : convertis selon le cap de la caméra
  deplacerCamera(dx, dz) {
    const B = this.bornes || { x: 42, z: 30 }, c = Math.cos(this.cam.cap), s = Math.sin(this.cam.cap);
    this.cam.x = Math.max(-2, Math.min(B.x, this.cam.x + dx * c + dz * s)); this.cam.z = Math.max(-2, Math.min(B.z, this.cam.z - dx * s + dz * c));
    if (dx || dz) this.cam.suivre = null;
  }
  zoomer(f) { this.cam.dist = Math.max(5, Math.min(55, this.cam.dist * f)); }
  tournerCamera(dCap, dIncl = 0) {
    this.cam.cap += dCap;
    this.cam.inclinaison = Math.max(25 * Math.PI / 180, Math.min(89 * Math.PI / 180, this.cam.inclinaison + dIncl));
  }
  // vue par défaut : nord en haut, inclinaison d'origine (le cap revient par le chemin le plus court)
  reinitialiserCamera() { this.cam.cap = Math.round(this.cam.cap / (2 * Math.PI)) * 2 * Math.PI; this.cam.inclinaison = 58 * Math.PI / 180; }
  centrerSur(x, y) { this.cam.x = x * M; this.cam.z = y * M; }
  majCamera(dt) {
    const C = this.cam, L = C.lisse, k = Math.min(1, dt * 10);
    if (C.suivre) { const u = C.suivre(); if (u) { C.x = u.x * M; C.z = u.y * M; } else C.suivre = null; }
    for (const p of ['x', 'z', 'dist', 'cap', 'inclinaison']) L[p] += (C[p] - L[p]) * k;
    this.suivreOmbre(L);
    const a = L.inclinaison, h = Math.cos(a) * L.dist;
    this.camera.position.set(L.x + Math.sin(L.cap) * h, Math.sin(a) * L.dist, L.z + Math.cos(L.cap) * h);
    this.camera.lookAt(L.x, 0, L.z);
  }
  // la zone d'ombre du soleil suit la vue (plus nette de près, et couvre les grandes cartes)
  suivreOmbre(L) {
    const sol = this.soleil; if (!sol?.castShadow) return;
    const pas = .5, x = Math.round(L.x / pas) * pas, z = Math.round(L.z / pas) * pas; // pas fixe : les ombres ne scintillent pas
    const r = Math.round(Math.max(14, Math.min(34, L.dist * (1.25 - .45 * Math.sin(L.inclinaison)) * 1.1)) / 2) * 2;
    if (x === this._ombre?.x && z === this._ombre?.z && r === this._ombre?.r) return;
    this._ombre = { x, z, r };
    sol.target.position.set(x, 0, z); sol.position.set(x - 6, 30, z + 8);
    Object.assign(sol.shadow.camera, { left: -r, right: r, top: r * .8 + 4, bottom: -r * .8 - 4 }); sol.shadow.camera.updateProjectionMatrix();
  }
  // résolution adaptative : baisse la définition si les images sont trop lentes, la remonte quand tout va bien
  adapterResolution(dt) {
    if (this.resAuto === undefined) this.resAuto = !!lireOptions().resolutionAuto;
    if (!this.resAuto || !this.renderer.getPixelRatio) return;
    const A = this._adapt ||= { t: 0, n: 0, bons: 0, ratio: this.renderer.getPixelRatio(), max: this.renderer.getPixelRatio() };
    if (dt <= 0 || dt > .25) return; // onglet en arrière-plan, chargement
    A.t += dt; A.n++;
    if (A.t < 2) return;
    const moy = A.t / A.n; A.t = 0; A.n = 0;
    let r = A.ratio;
    if (moy > 1 / 40) { r = Math.max(.6, r * .85); A.bons = 0; }
    else if (moy < 1 / 57 && ++A.bons >= 3) { r = Math.min(A.max, r * 1.1); A.bons = 0; }
    if (Math.abs(r - A.ratio) > .01) { A.ratio = r; this.renderer.setPixelRatio(r); this.taille(); }
    this.fps = Math.round(1 / moy);
  }
  // pixel écran -> point au sol (tuiles)
  versSol(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.rc.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1), this.camera);
    const p = new THREE.Vector3(); if (!this.rc.ray.intersectPlane(this.planSol, p)) return null;
    return { x: p.x / M, y: p.z / M };
  }
  // tuiles (+ hauteur en m) -> pixel écran relatif au conteneur
  versEcran(x, y, h = 0) {
    const v = V3(x, y, h).project(this.camera);
    return { x: (v.x + 1) / 2 * this.conteneur.clientWidth, y: (1 - v.y) / 2 * this.conteneur.clientHeight, devant: v.z < 1 };
  }

  // ---------- effets ----------
  // garder : l'objet reste dans la scène à la fin (décals qui grandissent, douilles au sol…)
  ajouterEffet(obj, duree, maj, garder = false) { if (obj) this.scene.add(obj); this.effets.push({ obj, t: 0, duree, maj, garder }); }
  lumiere(pos, couleur, intensite, portee, duree) {
    const l = this.lumieres[this.iLum++ % this.lumieres.length];
    l.position.copy(pos); l.color.set(couleur); l.distance = portee; l.intensity = intensite;
    this.effets.push({ obj: null, t: 0, duree, maj: (e, k) => { l.intensity = intensite * (1 - k); } });
  }
  lueur(pos, couleur, taille, duree, tex = this.texLueur) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: couleur, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, transparent: true, rotation: Math.random() * Math.PI * 2 }));
    s.position.copy(pos); s.scale.setScalar(taille);
    this.ajouterEffet(s, duree, (e, k) => { s.material.opacity = 1 - k; });
    return s;
  }
  // secousse de la caméra (explosions, tirs tout proches)
  secouer(force, pos = null) {
    if (pos) { const L = this.cam.lisse; force /= 1 + Math.hypot(pos.x - L.x, pos.z - L.z) / 6; }
    this.secousse = Math.min(1.2, (this.secousse || 0) + force);
  }

  // ---------- tirs ----------
  // depart, arrivee : Vector3 monde ; arme : id de l'arme (taille de la flamme, plombs)
  tir(depart, arrivee, police, arme = '') {
    const dir = arrivee.clone().sub(depart), L = dir.length(); dir.normalize();
    const gros = ['pompe', 'pompe_scie', 'chasse', 'precision', 'mitrailleuse'].includes(arme);
    // flamme de bouche : étoile + cône orienté dans l'axe du canon
    this.lueur(depart, '#ffd58a', (gros ? .95 : .6) * (.85 + Math.random() * .3), .05, this.texEtoile);
    this.lueur(depart, '#ff9b3d', gros ? 1.1 : .7, .07);
    const cone = new THREE.Mesh(this.geoCone, this.matFlamme.clone());
    cone.position.copy(depart).addScaledVector(dir, .12); cone.quaternion.setFromUnitVectors(Y, dir); cone.scale.set(1, gros ? 1.6 : 1, 1);
    this.ajouterEffet(cone, .045, (e, k) => { cone.material.opacity = 1 - k; });
    this.lumiere(depart, '#ffbb66', gros ? 9 : 6, 7, .07);
    // traceur : un trait lumineux qui file jusqu'à l'impact
    const n = arme === 'pompe' || arme === 'pompe_scie' ? 5 : 1;
    for (let i = 0; i < n; i++) {
      const fin = n > 1 ? arrivee.clone().add(new THREE.Vector3((Math.random() - .5) * .6, (Math.random() - .5) * .4, (Math.random() - .5) * .6)) : arrivee;
      const d2 = fin.clone().sub(depart).normalize();
      const tr = new THREE.Mesh(this.geoTraceur, police ? this.matTraceurP : this.matTraceurE);
      tr.quaternion.setFromUnitVectors(Y, d2);
      const duree = Math.max(.03, L / 140);
      this.ajouterEffet(tr, duree, (e, k) => { tr.position.lerpVectors(depart, fin, Math.min(1, k * 1.05)); tr.visible = k < .98; });
    }
    // fumée de bouche
    for (let i = 0; i < (gros ? 3 : 1); i++) this.fumee(depart.clone().addScaledVector(dir, .1), '#9a9a9a', 1, .9, .18, .25);
    // douille éjectée sur le côté
    if (n === 1) this.douille(depart, dir, arme === 'precision' || arme === 'chasse');
    if (gros && police) this.secouer(.04, depart);
  }
  douille(pos, dir, grosse) {
    const d = new THREE.Mesh(this.geoDouille, this.matDouille);
    d.position.copy(pos).addScaledVector(dir, -.25); if (grosse) d.scale.setScalar(1.4);
    const cote = new THREE.Vector3(-dir.z, 0, dir.x);
    const v = cote.multiplyScalar(1.6 + Math.random()).add(new THREE.Vector3(0, 2 + Math.random(), 0)).addScaledVector(dir, -.4);
    const w = new THREE.Vector3(Math.random() * 20, Math.random() * 20, Math.random() * 20); let rebonds = 0;
    this.ajouterEffet(d, 2.5, (e, k, dt) => {
      if (k >= 1) { d.position.y = .012; d.rotation.set(Math.PI / 2, 0, d.rotation.z); return; } // posée au sol quoi qu'il arrive
      if (v.lengthSq() < 1e-4) return;
      v.y -= 11 * dt; d.position.addScaledVector(v, dt); d.rotation.x += w.x * dt; d.rotation.z += w.z * dt;
      if (d.position.y < .012) { d.position.y = .012; if (rebonds++ < 2) { v.y *= -.35; v.x *= .5; v.z *= .5; w.multiplyScalar(.5); } else { v.set(0, 0, 0); d.rotation.x = Math.PI / 2; } }
    }, true);
    this.douilles.push(d); if (this.douilles.length > 70) this.scene.remove(this.douilles.shift());
  }
  // rayon contre le décor (murs, meubles, sols, portes, barricades) : premier point touché, avec sa normale et sa matière
  lancerRayon(depart, arrivee) {
    if (!this.cibles) return null;
    const dir = arrivee.clone().sub(depart), L = dir.length(); if (L < 1e-3) return null;
    this.rc.set(depart, dir.divideScalar(L)); this.rc.far = L; this.rc.near = .05;
    const hits = this.rc.intersectObjects(this.cibles, true);
    this.rc.far = Infinity; this.rc.near = 0;
    for (const h of hits) {
      if (!h.face || !visibleRec(h.object)) continue;
      if (this.coupeActive && h.point.y > 1.72) continue; // partie de mur coupée : invisible
      const nrm = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      if (nrm.dot(this.rc.ray.direction) > 0) nrm.negate();
      return { point: h.point, normal: nrm, matiere: matiereDe(h.object) };
    }
    return null;
  }
  // blessure visible sur le corps : la balle est suivie jusqu'à la surface du personnage, et une plaie
  // (tache de sang qui s'étend sur le vêtement) est collée à l'os touché, pour suivre les animations.
  // En sortie (balle qui traverse), une tache plus large de l'autre côté.
  blessure(u, pos, dir, fort = 1) {
    const racine = u?.modele || u?.racine; if (!racine) return;
    const d = dir.clone().normalize();
    const poser = (depart, sens, taille, sortie) => {
      this.rc.set(depart, sens); this.rc.far = 2.4; this.rc.near = 0;
      let hits = []; try { hits = this.rc.intersectObject(racine, true); } catch { hits = []; }
      this.rc.far = Infinity;
      const h = hits.find(x => x.object.isSkinnedMesh && x.face && !x.object.userData.plaie);
      if (!h) return;
      const m = h.object, si = m.geometry.attributes.skinIndex; if (!si) return;
      const idx = si.getX(h.face.a), os = m.skeleton?.bones[idx]; if (!os) return;
      os.updateWorldMatrix(true, false);
      // normale de la face, passée par la même transformation que le skinning (pièces rigides : un seul os)
      const W = new THREE.Matrix4().copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(os.matrixWorld).multiply(m.skeleton.boneInverses[idx]).multiply(m.bindMatrix);
      const n = h.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(W)).normalize();
      if (n.dot(sens) > 0) n.negate();
      const p = new THREE.Mesh(this.geoDecal, sortie ? this.matPlaies.sortie : this.matPlaies.entree[Math.floor(Math.random() * this.matPlaies.entree.length)]);
      p.userData.plaie = true; p.userData.decoratif = true; p.raycast = () => {}; p.renderOrder = 2; p.frustumCulled = false;
      os.add(p);
      const inv = os.matrixWorld.clone().invert();
      p.position.copy(h.point).addScaledVector(n, .004).applyMatrix4(inv);
      const qOs = os.getWorldQuaternion(new THREE.Quaternion()).invert();
      p.quaternion.copy(qOs.multiply(new THREE.Quaternion().setFromUnitVectors(Z, n))); p.rotateZ(Math.random() * 6.3);
      const ech = os.getWorldScale(new THREE.Vector3()).x || 1, t = taille / ech;
      p.scale.setScalar(t * .35);
      this.ajouterEffet(null, sortie ? 1.2 : 2.2, (e, k) => { p.scale.setScalar(t * (.35 + .65 * Math.sqrt(k))); });
      const L = u.plaies ||= []; L.push(p);
      if (L.length > 9) L.shift().removeFromParent();
    };
    poser(pos.clone().addScaledVector(d, -1.2), d, (.19 + Math.random() * .06) * Math.min(1.4, fort), false);
    if (fort > 1.2 || Math.random() < .45) poser(pos.clone().addScaledVector(d, 1.2), d.clone().negate(), .28 + Math.random() * .08, true);
  }
  // le médecin a soigné : les plaies sont recouvertes de pansements
  panser(u) {
    for (const p of u?.plaies || []) {
      p.material = this.matPlaies.pansement; p.rotation.z = Math.round(p.rotation.z / (Math.PI / 2)) * Math.PI / 2;
      p.scale.multiplyScalar(.85);
    }
  }
  // tout effacer (personnage qui ressort de la carte, recommencement)
  effacerPlaies(u) { for (const p of u?.plaies || []) p.removeFromParent(); if (u) u.plaies = []; }

  // balle perdue qui frappe le décor : étincelles ou poussière, éclats, trou
  impactSurface(pos, normal, matiere = 'beton') {
    if (matiere === 'vitre') {
      // vitre : impact en étoile avec fissures, éclats qui tombent en scintillant
      for (let i = 0; i < 7; i++) this.debris(pos, '#cfeaf5', .3, pos.y, .6);
      this.lueur(pos.clone().addScaledVector(normal, .02), '#e8f6ff', .3, .08, this.texEtoile);
      const t = this.matDecals.fissure[Math.floor(Math.random() * this.matDecals.fissure.length)];
      this.decal(t, pos, normal, .35 + Math.random() * .25, Math.random() * 6.3, 60);
      this.decal(t, pos, normal.clone().negate(), .35 + Math.random() * .2, Math.random() * 6.3, 60); // visible des deux côtés
      return;
    }
    const metal = matiere === 'metal', bois = matiere === 'bois';
    // ricochet : une étincelle file dans la direction réfléchie
    if (metal || (!bois && Math.random() < .25)) {
      const r = normal.clone().multiplyScalar(.6 + Math.random() * .6).add(new THREE.Vector3((Math.random() - .5) * 1.6, Math.random() * .6, (Math.random() - .5) * 1.6)).normalize();
      const tr = new THREE.Mesh(this.geoTraceur, this.matTraceurE); tr.quaternion.setFromUnitVectors(Y, r); tr.scale.set(.6, .5, .6);
      const fin = pos.clone().addScaledVector(r, 3 + Math.random() * 4);
      this.ajouterEffet(tr, .09, (e, k) => { tr.position.lerpVectors(pos, fin, k); });
    }
    // poussière qui reste suspendue un instant devant le trou
    if (!metal) this.fumee(pos.clone().addScaledVector(normal, .05), bois ? '#a08060' : '#c8beb0', 1, 1.6, .1, .06, normal.clone().multiplyScalar(.3));
    this.lueur(pos.clone().addScaledVector(normal, .03), metal ? '#fff2c0' : '#ffe0a0', metal ? .35 : .22, .06, this.texEtoile);
    // étincelles (métal, béton) qui rebondissent depuis la surface
    for (let i = 0; i < (metal ? 9 : bois ? 0 : 4); i++) {
      const s = new THREE.Sprite(this.matEtincelle); s.scale.setScalar(.05);
      s.position.copy(pos);
      const v = normal.clone().multiplyScalar(2 + Math.random() * 3).add(new THREE.Vector3((Math.random() - .5) * 4, Math.random() * 3, (Math.random() - .5) * 4));
      this.ajouterEffet(s, .18 + Math.random() * .2, (e, k, dt) => { v.y -= 14 * dt; s.position.addScaledVector(v, dt); s.scale.setScalar(.05 * (1 - k * .7)); });
    }
    // poussière et éclats
    const teinte = bois ? '#8a6a48' : metal ? '#777' : '#b5ab9c';
    this.fumee(pos.clone().addScaledVector(normal, .08), teinte, metal ? 1 : 3, .7, .12, 0, normal);
    for (let i = 0; i < (metal ? 0 : bois ? 5 : 3); i++) this.debris(pos, bois ? '#a07a52' : '#9c968c', .25, pos.y, .5);
    // trou de balle collé à la surface
    const vars = this.matDecals['trous_' + matiere] || this.matDecals.trous_beton;
    this.decal(vars[Math.floor(Math.random() * vars.length)], pos, normal, (metal ? .07 : bois ? .12 : .11) * (.8 + Math.random() * .45), Math.random() * Math.PI * 2, 70);
  }
  // balle qui touche un personnage : brume de sang, gouttes, éclaboussure au sol et sur le mur derrière
  impactChair(pos, dir, fort = 1) {
    const d = dir.clone().setY(0).normalize();
    this.lueur(pos, '#7a0000', .25, .08);
    for (let i = 0; i < 3 + 2 * fort; i++) {
      const s = new THREE.Sprite(this.matBrume.clone()); s.scale.setScalar(.12);
      s.position.copy(pos).addScaledVector(d, .1);
      const v = d.clone().multiplyScalar(.8 + Math.random() * 1.2).add(new THREE.Vector3((Math.random() - .5) * .6, Math.random() * .5, (Math.random() - .5) * .6));
      this.ajouterEffet(s, .35 + Math.random() * .2, (e, k, dt) => { s.position.addScaledVector(v, dt); s.scale.setScalar(.12 + k * .45); s.material.opacity = .75 * (1 - k); });
    }
    for (let i = 0; i < 6 + 4 * fort; i++) {
      const s = new THREE.Sprite(this.matGoutteVol); s.scale.setScalar(.035 + Math.random() * .03);
      s.position.copy(pos);
      const v = d.clone().multiplyScalar(1.5 + Math.random() * 3).add(new THREE.Vector3((Math.random() - .5) * 1.6, .5 + Math.random() * 1.5, (Math.random() - .5) * 1.6));
      let pose = false;
      this.ajouterEffet(s, .9, (e, k, dt) => {
        if (pose) return;
        v.y -= 12 * dt; s.position.addScaledVector(v, dt);
        if (s.position.y < .02) { pose = true; s.visible = false; if (Math.random() < .5) this.decal(this.matDecals.goutte, s.position.clone().setY(0), HAUT, .04 + Math.random() * .05, Math.random() * 6); }
      });
    }
    // éclaboussure allongée au sol, dans l'axe du tir
    const sol = pos.clone().addScaledVector(d, .35 + Math.random() * .6).setY(0);
    this.decal(this.matDecals.sang[Math.floor(Math.random() * 3)], sol, HAUT, .35 + .2 * fort, Math.atan2(-d.x, -d.z), 120, 1.7);
    // et sur le mur juste derrière
    const h = this.lancerRayon(pos, pos.clone().addScaledVector(d, 1.6).setY(pos.y - .25));
    if (h && h.matiere !== 'vitre') this.decal(this.matDecals.sang[Math.floor(Math.random() * 3)], h.point, h.normal, .3 + .15 * fort, Math.random() * 6, 120);
  }
  // flaque de sang qui s'étend sous un blessé à terre
  flaque(x, y, taille = .8) {
    const m = this.decal(this.matDecals.flaque, V3(x + (Math.random() - .5) * .2, y + (Math.random() - .5) * .2, 0), HAUT, 1, Math.random() * 6, 40);
    m.scale.setScalar(.1);
    this.ajouterEffet(null, 7, (e, k) => { m.scale.setScalar(.1 + (taille - .1) * Math.sqrt(k)); });
    return m;
  }
  goutte(x, y) { this.decal(this.matDecals.goutte, V3(x + (Math.random() - .5) * .25, y + (Math.random() - .5) * .25, 0), HAUT, .05 + Math.random() * .06, Math.random() * 6); }
  // ancienne interface : petite tache sous la cible
  sang(x, y) { this.goutte(x, y); }
  impact(pos) { this.lueur(pos, '#ffffff', .25, .1); }
  // décal : quad plaqué sur une surface (taille en m), légèrement décollé pour éviter le scintillement
  decal(mat, pos, normal, taille, rot = 0, max = 200, allonge = 1) {
    const m = new THREE.Mesh(this.geoDecal, mat);
    m.position.copy(pos).addScaledVector(normal, .012 + Math.random() * .004);
    m.quaternion.setFromUnitVectors(Z, normal); m.rotateZ(rot);
    m.scale.set(taille, taille * allonge, 1); m.renderOrder = 1;
    this.scene.add(m);
    const L = this.decals[mat.uuid] ||= []; L.push(m);
    if (L.length > max) this.scene.remove(L.shift());
    return m;
  }

  // ---------- explosifs ----------
  flashbang(pos) {
    this.lumiere(pos.clone().setY(1.5), '#ffffff', 80, 16, .6);
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false }));
    s.position.copy(pos).setY(.6);
    this.ajouterEffet(s, .4, (e, k) => { s.scale.setScalar(.3 + k * 4); s.material.opacity = 1 - k; });
    this.lueur(pos.clone().setY(.8), '#ffffff', 6, .35, this.texEtoile);
    this.onde(pos, '#ffffff', 5, .45);
    for (let i = 0; i < 12; i++) this.etincelle(pos, '#fff8e0');
    this.fumee(pos, '#d8d8d8', 6, 3, .6, .1);
    this.decal(this.matDecals.brulure, pos.clone().setY(0), HAUT, .7, Math.random() * 6, 20);
    this.secouer(.25, pos);
  }
  explosion(pos) {
    this.lumiere(pos.clone().setY(1.2), '#ff9a3c', 70, 14, .7);
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false, toneMapped: false }));
    s.position.copy(pos).setY(1);
    this.ajouterEffet(s, .55, (e, k) => { s.scale.setScalar(.3 + Math.sqrt(k) * 2.4); s.material.opacity = 1 - k; s.material.color.setHSL(.1 - k * .08, 1, .7 - k * .4); });
    for (let i = 0; i < 5; i++) {
      const b = this.lueur(pos.clone().add(new THREE.Vector3((Math.random() - .5) * 1.4, .4 + Math.random() * 1.2, (Math.random() - .5) * 1.4)), '#ff7a1c', 1.6 + Math.random(), .4 + Math.random() * .3);
      b.material.blending = THREE.AdditiveBlending;
    }
    this.onde(pos, '#ffcc88', 6, .5);
    this.fumee(pos, '#3d3a38', 12, 4.5, .9, .25);
    for (let i = 0; i < 18; i++) this.debris(pos, Math.random() < .5 ? '#6b4a2f' : '#4a4a4a');
    for (let i = 0; i < 16; i++) this.etincelle(pos, '#ffb347');
    this.decal(this.matDecals.brulure, pos.clone().setY(0), HAUT, 2.2, Math.random() * 6, 20);
    this.secouer(.9, pos);
  }
  onde(pos, couleur, rayon, duree) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.position.copy(pos).setY(.08);
    this.ajouterEffet(m, duree, (e, k) => { m.scale.setScalar(.2 + k * rayon); m.material.opacity = .8 * (1 - k); });
  }
  etincelle(pos, couleur) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texLueur, color: couleur, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, transparent: true }));
    s.scale.setScalar(.1); s.position.copy(pos).setY(.8);
    const v = new THREE.Vector3((Math.random() - .5) * 12, 2 + Math.random() * 5, (Math.random() - .5) * 12);
    this.ajouterEffet(s, .5 + Math.random() * .4, (e, k, dt) => { v.y -= 12 * dt; s.position.addScaledVector(v, dt); if (s.position.y < .03) { s.position.y = .03; v.y *= -.3; } s.material.opacity = 1 - k; });
  }
  eclats(pos) { for (let i = 0; i < 22; i++) this.debris(pos, '#bfe3f0', .5); }
  debris(pos, couleur, vit = 1, hauteur = null, taille = 1) {
    const d = new THREE.Mesh(this.geoDebris, this.matDebris(couleur));
    d.scale.setScalar(taille * (.6 + Math.random() * .8));
    d.position.copy(pos).setY(hauteur ?? 1 + Math.random());
    const v = new THREE.Vector3((Math.random() - .5) * 8 * vit, (1 + Math.random() * 3) * Math.max(.5, vit), (Math.random() - .5) * 8 * vit), w = Math.random() * 10;
    this.ajouterEffet(d, 1.6, (e, k, dt) => {
      if (d.position.y <= .02 && v.lengthSq() === 0) return;
      v.y -= 12 * dt; d.position.addScaledVector(v, dt); d.rotation.x += w * dt;
      if (d.position.y < .02) { d.position.y = .02; v.set(0, 0, 0); }
    });
  }
  matDebris(c) { return (this.cacheMat ||= {})[c] ||= new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .9 }); }
  // n bouffées ; vitesse de montée ; dir : poussée initiale (normale de la surface)
  fumee(pos, couleur, n, duree, taille = 1, montee = .3, dir = null) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texFumee, color: couleur, transparent: true, depthWrite: false, opacity: .7, rotation: Math.random() * 6 }));
      const o = taille >= .9 ? new THREE.Vector3((Math.random() - .5) * 1.5, .5 + Math.random(), (Math.random() - .5) * 1.5) : new THREE.Vector3();
      s.position.copy(pos).add(o);
      const v = (dir ? dir.clone().multiplyScalar(.6) : new THREE.Vector3()).add(new THREE.Vector3((Math.random() - .5) * .3, montee, (Math.random() - .5) * .3));
      const t0 = taille * (.7 + Math.random() * .6);
      this.ajouterEffet(s, duree * (.6 + Math.random() * .4), (e, k, dt) => { s.scale.setScalar(t0 * (1 + k * 3)); s.material.opacity = .55 * (1 - k); s.position.addScaledVector(v, dt); v.multiplyScalar(1 - dt * 1.5); });
    }
  }

  // ---------- couverture ----------
  // barricade balistique déployable (panneau d'acier sur pieds). horizontale : le panneau s'étend selon x
  barricade(x, y, horizontale) {
    const g = new THREE.Group(), acier = new THREE.MeshStandardMaterial({ color: '#2c3540', metalness: .6, roughness: .45 });
    const bande = new THREE.MeshStandardMaterial({ map: this.texBande, roughness: .6 });
    const panneau = new THREE.Mesh(new THREE.BoxGeometry(1.15, .95, .07), [acier, acier, acier, acier, new THREE.MeshStandardMaterial({ map: this.texPolice, metalness: .4, roughness: .5 }), acier]);
    panneau.position.y = .6; g.add(panneau);
    const haut = new THREE.Mesh(new THREE.BoxGeometry(1.17, .07, .09), bande); haut.position.y = 1.08; g.add(haut);
    const vitre = new THREE.Mesh(new THREE.BoxGeometry(.32, .1, .08), new THREE.MeshStandardMaterial({ color: '#203a55', metalness: .9, roughness: .1 })); vitre.position.set(0, .88, 0); g.add(vitre);
    for (const s of [-.45, .45]) {
      const pied = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .55), acier); pied.position.set(s, .05, 0); g.add(pied);
      const roue = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .04, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#111' })); roue.position.set(s, .06, .25); g.add(roue);
    }
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.position.copy(V3(x, y)); g.rotation.y = horizontale ? 0 : Math.PI / 2; g.name = 'barricade'; g.userData.type = 'barricade';
    g.scale.setScalar(.05);
    this.ajouterEffet(null, .35, (e, k) => g.scale.setScalar(.05 + .95 * (1 - (1 - k) ** 3)));
    this.scene.add(g); this.cibles?.push(g);
    return g;
  }
  // repères au sol des abris proches du curseur : [{x, y, haute}]
  majAbris(liste) {
    this.poolAbris ||= [];
    liste.forEach((a, i) => {
      let m = this.poolAbris[i];
      if (!m) { m = new THREE.Mesh(this.geoAbri, new THREE.MeshBasicMaterial({ map: this.texAbri, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 3; this.scene.add(m); this.poolAbris.push(m); }
      m.visible = true; m.position.copy(V3(a.x, a.y, .05)); m.material.color.set(a.haute ? '#6fdc8c' : '#f2c14e'); m.material.opacity = a.pris ? .3 : .9;
    });
    for (let i = liste.length; i < this.poolAbris.length; i++) this.poolAbris[i].visible = false;
  }
  marqueur(x, y, couleur = '#7fd3ff') {
    const m = new THREE.Mesh(new THREE.RingGeometry(.25, .34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, depthWrite: false, toneMapped: false }));
    m.position.copy(V3(x, y, .04));
    this.ajouterEffet(m, .7, (e, k) => { m.scale.setScalar(1 + k); m.material.opacity = 1 - k; });
  }
  anneau(couleur) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.36, .45, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: .95, depthWrite: false, toneMapped: false }));
    m.position.y = .03; m.renderOrder = 2; return m;
  }
  ligne(couleur) {
    const l = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: couleur, dashSize: .25, gapSize: .15, transparent: true, opacity: .8, toneMapped: false }));
    l.frustumCulled = false; this.scene.add(l); return l;
  }
  majLigne(l, pts) {
    if (!pts || pts.length < 2) { l.visible = false; return; }
    l.visible = true; l.geometry.setFromPoints(pts.map(p => V3(p.x, p.y, .06))); l.computeLineDistances();
  }

  rendre(dt, dtCam = dt) {
    for (let i = this.effets.length - 1; i >= 0; i--) {
      const e = this.effets[i]; e.t += dt; const k = Math.min(1, e.t / e.duree);
      if (e.maj) e.maj(e, k, dt);
      if (k >= 1) {
        if (e.obj && !e.garder) { this.scene.remove(e.obj); if (!e.obj.geometry?.userData.partage) e.obj.geometry?.dispose(); }
        this.effets.splice(i, 1);
      }
    }
    this.majCamera(dtCam); this.adapterResolution(dtCam); this.majGyrophares(); this.majAbords(dtCam);
    if (this.secousse > .001) {
      const a = this.secousse * this.secousse * .35;
      this.camera.position.x += (Math.random() - .5) * a; this.camera.position.y += (Math.random() - .5) * a * .5; this.camera.position.z += (Math.random() - .5) * a;
      this.secousse *= Math.max(0, 1 - dtCam * 7);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

// texture dessinée sur un canvas
function texCanvas(taille, dessin, h = taille) {
  const c = document.createElement('canvas'); c.width = taille; c.height = h; dessin(c.getContext('2d'), taille, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// tache de sang irrégulière : un gros noyau, des lobes, des gouttelettes projetées dans un sens
function dessinSang(g, T, allonge) {
  const r = T / 2;
  g.fillStyle = '#fff';
  const blob = (x, y, rr) => { g.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, q = rr * (.75 + Math.random() * .4); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  blob(r, r * (allonge ? 1.25 : 1), r * .34);
  for (let i = 0; i < 7; i++) { const a = Math.random() * Math.PI * 2, d = r * (.25 + Math.random() * .25); blob(r + Math.cos(a) * d, r + Math.sin(a) * d * (allonge ? 1.3 : 1), r * (.1 + Math.random() * .12)); }
  for (let i = 0; i < 26; i++) {
    const a = allonge ? -Math.PI / 2 + (Math.random() - .5) * 1.2 : Math.random() * Math.PI * 2, d = r * (.45 + Math.random() * .5);
    blob(r + Math.cos(a) * d, r + Math.sin(a) * d, r * (.015 + Math.random() * .04));
  }
}
// trou dans le béton / plâtre : cratère écaillé plus clair, cœur noir, petites fissures
function dessinTrouBeton(g, T) {
  const r = T / 2, poly = (rr, irr, col) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2, q = rr * (1 - irr / 2 + Math.random() * irr); g.lineTo(r + Math.cos(a) * q, r + Math.sin(a) * q); } g.fill(); };
  const d = g.createRadialGradient(r, r, 0, r, r, r); d.addColorStop(0, 'rgba(40,36,32,.55)'); d.addColorStop(1, 'rgba(40,36,32,0)'); g.fillStyle = d; g.fillRect(0, 0, T, T);
  poly(r * .55, .5, 'rgba(168,160,148,.75)'); poly(r * .36, .4, 'rgba(112,104,96,.95)'); poly(r * .2, .3, 'rgba(12,10,9,1)');
  g.strokeStyle = 'rgba(25,22,20,.75)'; g.lineWidth = 1;
  for (let k = 0; k < 5; k++) { let a = Math.random() * 7, x = r + Math.cos(a) * r * .3, y = r + Math.sin(a) * r * .3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { a += (Math.random() - .5) * .9; x += Math.cos(a) * 5; y += Math.sin(a) * 5; g.lineTo(x, y); } g.stroke(); }
}
// trou dans le bois : cœur sombre, échardes claires arrachées dans le sens du fil
function dessinTrouBois(g, T) {
  const r = T / 2, d = g.createRadialGradient(r, r, 0, r, r, r * .6); d.addColorStop(0, 'rgba(30,18,8,.8)'); d.addColorStop(1, 'rgba(30,18,8,0)'); g.fillStyle = d; g.fillRect(0, 0, T, T);
  for (let k = 0; k < 9; k++) {
    const sens = Math.random() < .5 ? -1 : 1, l = r * (.3 + Math.random() * .55), x = r + (Math.random() - .5) * r * .3;
    g.fillStyle = `rgba(${215 + Math.random() * 25 | 0},${175 + Math.random() * 25 | 0},${120 + Math.random() * 20 | 0},.95)`;
    g.beginPath(); g.moveTo(x - 2, r); g.lineTo(x + (Math.random() - .5) * 6, r + sens * l); g.lineTo(x + 2, r); g.fill();
  }
  g.fillStyle = 'rgba(15,9,4,1)'; g.beginPath(); g.ellipse(r, r, r * .15, r * .2, 0, 0, 7); g.fill();
}
// impact sur du métal : enfoncement, anneau brillant de métal mis à nu
function dessinTrouMetal(g, T) {
  const r = T / 2;
  let d = g.createRadialGradient(r, r, 0, r, r, r * .7); d.addColorStop(0, 'rgba(20,20,22,1)'); d.addColorStop(.3, 'rgba(70,72,76,1)'); d.addColorStop(.45, 'rgba(190,194,200,1)'); d.addColorStop(.6, 'rgba(130,134,140,.6)'); d.addColorStop(1, 'rgba(60,60,60,0)');
  g.fillStyle = d; g.fillRect(0, 0, T, T);
  g.strokeStyle = 'rgba(200,202,208,.6)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { const a = Math.random() * 7; g.beginPath(); g.moveTo(r + Math.cos(a) * r * .35, r + Math.sin(a) * r * .35); g.lineTo(r + Math.cos(a) * r * (.6 + Math.random() * .3), r + Math.sin(a) * r * (.6 + Math.random() * .3)); g.stroke(); }
}
// vitre étoilée : fissures en rayons brisés, deux anneaux concentriques, éclat blanc au centre
function dessinFissure(g, T) {
  const r = T / 2, n = 9 + (Math.random() * 6 | 0), rayons = [];
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineCap = 'round';
  for (let k = 0; k < n; k++) {
    let a = k / n * Math.PI * 2 + Math.random() * .4, x = r, y = r; const pts = [[x, y]]; const L = r * (.55 + Math.random() * .42);
    g.lineWidth = 1 + Math.random(); g.beginPath(); g.moveTo(x, y);
    for (let d = 0; d < L; d += 6 + Math.random() * 6) { a += (Math.random() - .5) * .35; x = r + Math.cos(a) * d; y = r + Math.sin(a) * d; g.lineTo(x, y); pts.push([x, y]); }
    g.stroke(); rayons.push(pts);
    if (Math.random() < .5) { const [bx, by] = pts[pts.length >> 1] || [r, r], b = a + (Math.random() < .5 ? .7 : -.7); g.lineWidth = .8; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(b) * r * .2, by + Math.sin(b) * r * .2); g.stroke(); }
  }
  g.lineWidth = .9;
  for (const f of [.22, .45]) { g.beginPath(); rayons.forEach((p, i) => { const q = p[Math.min(p.length - 1, Math.round(p.length * f))]; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.stroke(); }
  const d = g.createRadialGradient(r, r, 0, r, r, r * .14); d.addColorStop(0, 'rgba(255,255,255,.95)'); d.addColorStop(.5, 'rgba(230,240,250,.6)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, T, T);
  g.fillStyle = 'rgba(10,12,14,.9)'; g.beginPath(); g.arc(r, r, 2.2, 0, 7); g.fill();
}
// plaie : tache de sang imbibant le vêtement, cœur presque noir ; en sortie, plus large et éclatée
function dessinPlaie(g, T, sortie) {
  const r = T / 2, blob = (x, y, rr, col) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, q = rr * (.7 + Math.random() * .45); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  blob(r, r, r * (sortie ? .62 : .55), 'rgba(92,8,8,.82)');
  for (let i = 0; i < (sortie ? 10 : 5); i++) { const a = Math.random() * 7, d = r * (.35 + Math.random() * (sortie ? .55 : .3)); blob(r + Math.cos(a) * d, r + Math.sin(a) * d, r * (.06 + Math.random() * .12), 'rgba(110,10,10,.85)'); }
  blob(r, r, r * .3, 'rgba(60,2,2,.95)');
  g.fillStyle = 'rgba(15,0,0,1)'; g.beginPath(); g.arc(r, r, r * (sortie ? .14 : .09), 0, 7); g.fill();
  g.fillStyle = 'rgba(255,190,190,.35)'; g.beginPath(); g.arc(r - r * .12, r - r * .14, r * .05, 0, 7); g.fill(); // reflet mouillé
}
// pansement : compresse blanche, sparadrap en croix, légère tache rouge qui transparaît
function dessinPansement(g, T) {
  const r = T / 2;
  g.fillStyle = 'rgba(214,206,190,1)'; g.fillRect(r - T * .4, r - T * .12, T * .8, T * .24); g.fillRect(r - T * .12, r - T * .4, T * .24, T * .8);
  g.fillStyle = 'rgba(246,246,242,1)'; g.fillRect(r - T * .24, r - T * .24, T * .48, T * .48);
  g.strokeStyle = 'rgba(200,200,195,1)'; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(r - T * .24, r + k * 5); g.lineTo(r + T * .24, r + k * 5); g.stroke(); }
  const d = g.createRadialGradient(r, r, 0, r, r, T * .16); d.addColorStop(0, 'rgba(150,20,20,.6)'); d.addColorStop(1, 'rgba(150,20,20,0)'); g.fillStyle = d; g.fillRect(0, 0, T, T);
}
Scene3D.prototype.creerRessources = function () {
  this.texLueur = texLueur();
  this.texEtoile = texCanvas(64, (g, T) => {
    g.translate(T / 2, T / 2); const d = g.createRadialGradient(0, 0, 0, 0, 0, T / 2); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,240,200,.8)'); d.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = d; for (let k = 0; k < 7; k++) { g.rotate(Math.PI * 2 / 7); g.beginPath(); g.moveTo(-3, 0); g.lineTo(0, -T / 2 * (.6 + Math.random() * .4)); g.lineTo(3, 0); g.fill(); }
    g.beginPath(); g.arc(0, 0, T * .16, 0, 7); g.fill();
  });
  this.texFumee = texCanvas(64, (g, T) => {
    for (let i = 0; i < 9; i++) { const x = T * (.3 + Math.random() * .4), y = T * (.3 + Math.random() * .4), r = T * (.15 + Math.random() * .15); const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(255,255,255,.35)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, T, T); }
  });
  this.texBande = texCanvas(64, (g, T, H) => { g.fillStyle = '#f2c14e'; g.fillRect(0, 0, T, H); g.fillStyle = '#111'; for (let x = -H; x < T; x += 12) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 6, H); g.lineTo(x + 6 + H, 0); g.lineTo(x + H, 0); g.fill(); } }, 8);
  this.texPolice = texCanvas(128, (g, T, H) => {
    g.fillStyle = '#26303b'; g.fillRect(0, 0, T, H); g.fillStyle = '#1b222b'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 26 + 4, T, 2);
    g.fillStyle = '#e8eef5'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('POLICE', T / 2, H * .62);
    g.fillStyle = '#2f6fbf'; g.fillRect(8, H - 14, T - 16, 5);
  }, 100);
  this.texAbri = texCanvas(64, (g, T) => { // bouclier stylisé
    g.translate(T / 2, T / 2); g.strokeStyle = '#fff'; g.lineWidth = 5; g.fillStyle = 'rgba(255,255,255,.25)';
    g.beginPath(); g.moveTo(0, -24); g.lineTo(20, -16); g.lineTo(18, 4); g.quadraticCurveTo(12, 18, 0, 26); g.quadraticCurveTo(-12, 18, -18, 4); g.lineTo(-20, -16); g.closePath(); g.fill(); g.stroke();
  });
  const decalMat = (tex, couleur, opacite = 1) => new THREE.MeshBasicMaterial({ map: tex, color: couleur, transparent: true, opacity: opacite, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, clippingPlanes: [this.coupe], side: THREE.DoubleSide });
  // décal éclairé par la scène (trous de balle) : ne « brille » pas dans le noir
  const decalLit = (tex, rugo = .9, metal = 0) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: rugo, metalness: metal, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, clippingPlanes: [this.coupe], side: THREE.DoubleSide });
  const texTrou = texCanvas(64, (g, T) => {
    const r = T / 2; let d = g.createRadialGradient(r, r, 0, r, r, r); d.addColorStop(0, 'rgba(0,0,0,1)'); d.addColorStop(.18, 'rgba(10,8,6,1)'); d.addColorStop(.3, 'rgba(70,65,60,.85)'); d.addColorStop(.55, 'rgba(120,110,100,.35)'); d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d; g.fillRect(0, 0, T, T);
    g.strokeStyle = 'rgba(20,18,16,.7)'; g.lineWidth = 1.2; for (let k = 0; k < 6; k++) { const a = Math.random() * 7; g.beginPath(); g.moveTo(r + Math.cos(a) * 6, r + Math.sin(a) * 6); g.lineTo(r + Math.cos(a) * (14 + Math.random() * 14), r + Math.sin(a) * (14 + Math.random() * 14)); g.stroke(); }
  });
  this.matDecals = {
    trou: decalMat(texTrou, '#ffffff'),
    sang: [0, 1, 2].map(i => decalMat(texCanvas(128, (g, T) => dessinSang(g, T, i > 0)), i === 2 ? '#4a0606' : '#6e0b0b', .92)),
    goutte: decalMat(texCanvas(32, (g, T) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(T / 2, T / 2, T * .3, 0, 7); g.fill(); g.beginPath(); g.arc(T * .75, T * .3, T * .08, 0, 7); g.fill(); }), '#5a0909', .9),
    flaque: decalMat(texCanvas(128, (g, T) => {
      const r = T / 2; g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2, q = r * (.62 + Math.random() * .3); g.lineTo(r + Math.cos(a) * q, r + Math.sin(a) * q); } g.fill();
      g.globalCompositeOperation = 'source-atop'; const d = g.createRadialGradient(r * .8, r * .8, 0, r, r, r); d.addColorStop(0, '#ffffff'); d.addColorStop(1, '#8a8a8a'); g.fillStyle = d; g.fillRect(0, 0, T, T);
    }), '#4f0707', .95),
    brulure: decalMat(texCanvas(128, (g, T) => { const r = T / 2, d = g.createRadialGradient(r, r, 0, r, r, r); d.addColorStop(0, 'rgba(0,0,0,.95)'); d.addColorStop(.5, 'rgba(15,12,10,.7)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, T, T); }), '#ffffff', .9),    // trous de balle selon la matière (3 variantes chacun) et vitre étoilée
    trous_beton: [0, 1, 2].map(() => decalLit(texCanvas(64, dessinTrouBeton), .95)),
    trous_bois: [0, 1, 2].map(() => decalLit(texCanvas(64, dessinTrouBois), .85)),
    trous_metal: [0, 1, 2].map(() => decalLit(texCanvas(64, dessinTrouMetal), .35, .8)),
    fissure: [0, 1, 2].map(() => decalMat(texCanvas(128, dessinFissure), '#dfe9f0', .6)),
  };
  // plaies sur les personnages (éclairées, aspect mouillé), et pansements après les soins
  const matPlaie = (tex, rugo = .35) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: rugo, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  this.matPlaies = {
    entree: [0, 1, 2].map(() => matPlaie(texCanvas(64, (g, T) => dessinPlaie(g, T, false)))),
    sortie: matPlaie(texCanvas(64, (g, T) => dessinPlaie(g, T, true))),
    pansement: matPlaie(texCanvas(64, dessinPansement), .9),
  };
  this.matEtincelle = new THREE.SpriteMaterial({ map: this.texLueur, color: '#ffd27a', blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, transparent: true });
  this.matBrume = new THREE.SpriteMaterial({ map: this.texFumee, color: '#7a0808', depthWrite: false, transparent: true, opacity: .75 });
  this.matGoutteVol = new THREE.SpriteMaterial({ map: this.texLueur, color: '#5c0505', depthWrite: false, transparent: true });
  this.matFlamme = new THREE.MeshBasicMaterial({ color: '#ffd9a0', blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, transparent: true });
  this.matTraceurP = new THREE.MeshBasicMaterial({ color: '#d9efff', blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, transparent: true, opacity: .9 });
  this.matTraceurE = new THREE.MeshBasicMaterial({ color: '#ffb35a', blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false, transparent: true, opacity: .9 });
  this.matDouille = new THREE.MeshStandardMaterial({ color: '#c9a144', metalness: .9, roughness: .3 });
  const partage = g => { g.userData.partage = true; return g; };
  this.geoCone = partage(new THREE.ConeGeometry(.07, .32, 7, 1, true).translate(0, .16, 0));
  this.geoTraceur = partage(new THREE.CylinderGeometry(.014, .006, 1.1, 5, 1, true).translate(0, -.55, 0));
  this.geoDouille = partage(new THREE.CylinderGeometry(.012, .012, .04, 6));
  this.geoDecal = partage(new THREE.PlaneGeometry(1, 1));
  this.geoDebris = partage(new THREE.BoxGeometry(.08, .03, .12));
  this.geoAbri = partage(new THREE.PlaneGeometry(.42, .42).rotateX(-Math.PI / 2));
};

function texLueur() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.4, 'rgba(255,255,255,.5)'); d.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// type de sol d'une tuile (nom dans la légende de la carte) -> motif dessiné par le shader
function typeSol(t = '') {
  if (!t.startsWith('sol_')) return 0;
  if (/marbre/.test(t)) return 1; if (/moquette/.test(t)) return 2; if (/bois|parquet/.test(t)) return 3;
  if (/carrelage|clinique|labo/.test(t)) return 4; if (/beton|quai|coffre/.test(t)) return 5; if (/trottoir/.test(t)) return 6;
  if (/asphalte/.test(t)) return 7; if (/herbe/.test(t)) return 8; if (/gravier/.test(t)) return 9; return 0;
}
// environnement d'éclairage généré (pas de fichier HDR) : ciel, horizon, sol et quelques plafonniers.
// Il donne aux surfaces une lumière d'ambiance directionnelle et des reflets doux (métal, vitres, sols cirés).
function environnement(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16), p = geo.attributes.position, col = [];
  const ciel = new THREE.Color(.62, .7, .85), horizon = new THREE.Color(.38, .38, .4), sol = new THREE.Color(.16, .13, .1), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; c.copy(horizon).lerp(y > 0 ? ciel : sol, Math.min(1, Math.abs(y) * 1.6)); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const lampe = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.8, 4.4) });
  for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3], [0, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3, .8).rotateX(Math.PI / 2), lampe); m.position.set(x, 8, z); s.add(m); }
  const t = pm.fromScene(s, .03).texture; pm.dispose(); return t;
}
