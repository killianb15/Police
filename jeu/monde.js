// Monde logique : grille de la carte, portes, obstacles, chemins (A*) et lignes de vue.
// Unités logiques : la tuile. Une tuile (x, y) couvre [x, x+1] × [y, y+1]. 1 tuile = 1,25 m en 3D.
// Ce module ne dépend pas de Three.js (testable sous Node).

export const SOUS = 2; // sous-cases de navigation par tuile

const TYPES_PORTE = { D: 'porte', E: 'entree_vitree', X: 'porte_coffre', B: 'porte_service', g: 'portillon' };

export class Monde {
  // carte : contenu de banque.json ; emprises : [{x0,y0,x1,y1,couverture,type}] en tuiles (obstacles au sol)
  constructor(carte, emprises = []) {
    this.carte = carte;
    this.L = carte.largeur; this.H = carte.hauteur;
    this.grille = carte.grille;
    this.emprises = emprises;
    this.portes = new Map(); // "x_y" -> porte
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.L; x++) {
      const c = this.grille[y][x];
      if (!TYPES_PORTE[c]) continue;
      const horiz = this.mural(x - 1, y) || this.mural(x + 1, y);
      this.portes.set(`${x}_${y}`, {
        id: `porte_${x}_${y}`, x, y, c, type: TYPES_PORTE[c], horizontale: horiz,
        verrouillee: c === 'E' || c === 'X' || c === 'B',
        ouverte: false, detruite: false,
        vitree: c === 'E' || c === 'g', // ne bloque pas la vue
        cx: x + .5, cy: y + .5,
      });
    }
    // fenêtres : tuiles G regroupées par baie (tuiles voisines alignées). store fermé = bloque la vue ; vitre brisée = on peut enjamber
    this.fenetres = new Map(); this.baies = [];
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.L; x++) {
      if (this.grille[y][x] !== 'G' || this.fenetres.has(`${x}_${y}`)) continue;
      const horiz = this.mural(x - 1, y) || this.mural(x + 1, y) || this.car(x - 1, y) === 'G' || this.car(x + 1, y) === 'G';
      const b = { id: this.baies.length, horizontale: horiz, tuiles: [], store: false, brisee: false };
      for (let k = 0; this.car(horiz ? x + k : x, horiz ? y : y + k) === 'G'; k++) {
        const t = { x: horiz ? x + k : x, y: horiz ? y : y + k }; b.tuiles.push(t); this.fenetres.set(`${t.x}_${t.y}`, b);
      }
      const n = b.tuiles.length; b.cx = (b.tuiles[0].x + b.tuiles[n - 1].x + 1) / 2; b.cy = (b.tuiles[0].y + b.tuiles[n - 1].y + 1) / 2;
      this.baies.push(b);
    }
    this.NW = this.L * SOUS; this.NH = this.H * SOUS;
    this.bloqueObjets = new Uint8Array(this.NW * this.NH);
    for (const e of emprises) if (e.bloque) this.bloquer(e);
    this.calculerAbris();
  }
  bloquer(e) {
    const i0 = Math.max(0, Math.floor((e.x0 - .12) * SOUS)), i1 = Math.min(this.NW - 1, Math.ceil((e.x1 + .12) * SOUS));
    const j0 = Math.max(0, Math.floor((e.y0 - .12) * SOUS)), j1 = Math.min(this.NH - 1, Math.ceil((e.y1 + .12) * SOUS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cx = (i + .5) / SOUS, cy = (j + .5) / SOUS;
      if (cx > e.x0 - .12 && cx < e.x1 + .12 && cy > e.y0 - .12 && cy < e.y1 + .12) this.bloqueObjets[j * this.NW + i] = 1;
    }
  }

  // ---------- abris ----------
  // points où se mettre à couvert : cases libres collées à un objet qui protège des balles (ou à un guichet)
  calculerAbris() {
    this.abris = [];
    for (const e of this.emprises) if (e.couverture) this.abrisAutour(e);
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.L; x++) if (this.car(x, y) === 'K') this.abrisAutour({ x0: x, y0: y, x1: x + 1, y1: y + 1, couverture: 'haute' });
  }
  abrisAutour(e) {
    const ecart = .45, haute = e.couverture === 'haute';
    const ajout = (x, y) => {
      if (!this.pointLibre(x, y) || this.abris.some(a => Math.hypot(a.x - x, a.y - y) < .5)) return;
      this.abris.push({ x, y, haute, e });
    };
    const le = e.x1 - e.x0, he = e.y1 - e.y0;
    const nx = Math.max(1, Math.round(le / .6)), ny = Math.max(1, Math.round(he / .6));
    for (let k = 0; k < nx; k++) { const x = e.x0 + le * (k + .5) / nx; ajout(x, e.y0 - ecart); ajout(x, e.y1 + ecart); }
    for (let k = 0; k < ny; k++) { const y = e.y0 + he * (k + .5) / ny; ajout(e.x0 - ecart, y); ajout(e.x1 + ecart, y); }
  }
  // nouvel obstacle en cours de partie (barricade déployée) : bloque le passage et offre des abris
  ajouterEmprise(e) {
    this.emprises.push(e);
    if (e.bloque) { this.bloquer(e); this.abris = this.abris.filter(a => this.pointLibre(a.x, a.y)); }
    if (e.couverture) this.abrisAutour(e);
  }
  // une zone rectangulaire est-elle entièrement libre ?
  zoneLibre(x0, y0, x1, y1) {
    for (let y = y0; y <= y1 + 1e-6; y += .25) for (let x = x0; x <= x1 + 1e-6; x += .25) if (!this.pointLibre(x, y)) return false;
    return true;
  }
  car(x, y) { return (y < 0 || y >= this.H || x < 0 || x >= this.L) ? 'W' : this.grille[y][x]; }
  mural(x, y) { return 'WGK'.includes(this.car(x, y)); }
  porteEn(x, y) { return this.portes.get(`${Math.floor(x)}_${Math.floor(y)}`) || null; }
  zone(x, y) { const l = this.carte.legende[this.car(Math.floor(x), Math.floor(y))]; return l && l.zone || null; }
  interieur(x, y) { return !!this.zone(x, y) || !!this.porteEn(x, y); }

  // ---------- traversée ----------
  tuileLibre(tx, ty) {
    const c = this.car(tx, ty);
    if (c === 'G') return !!this.fenetres.get(`${tx}_${ty}`)?.brisee;
    if (c === 'W' || c === 'K') return false;
    if (!TYPES_PORTE[c] && this.carte.legende[c]?.solide) return false;
    const p = TYPES_PORTE[c] ? this.portes.get(`${tx}_${ty}`) : null;
    if (p && !p.ouverte && !p.detruite && p.type !== 'portillon') return false; // le portillon s'ouvre en passant
    return true;
  }
  caseLibre(i, j) {
    if (i < 0 || j < 0 || i >= this.NW || j >= this.NH) return false;
    if (this.bloqueObjets[j * this.NW + i]) return false;
    return this.tuileLibre(Math.floor(i / SOUS), Math.floor(j / SOUS));
  }
  pointLibre(x, y) { return this.caseLibre(Math.floor(x * SOUS), Math.floor(y * SOUS)); }

  // case libre la plus proche (recherche en spirale)
  plusProcheLibre(x, y, rayon = 4) {
    if (this.pointLibre(x, y)) return { x, y };
    let best = null, bd = Infinity;
    const i0 = Math.floor(x * SOUS), j0 = Math.floor(y * SOUS), r = rayon * SOUS;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if (!this.caseLibre(i, j)) continue;
      const cx = (i + .5) / SOUS, cy = (j + .5) / SOUS, d = (cx - x) ** 2 + (cy - y) ** 2;
      if (d < bd) { bd = d; best = { x: cx, y: cy }; }
    }
    return best;
  }

  // segment praticable (pour lisser les chemins)
  segmentLibre(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / .2));
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      // marge latérale : on teste aussi deux points décalés
      if (!this.pointLibre(x, y)) return false;
      const nx = -(by - ay) / (d || 1) * .22, ny = (bx - ax) / (d || 1) * .22;
      if (!this.pointLibre(x + nx, y + ny) || !this.pointLibre(x - nx, y - ny)) return false;
    }
    return true;
  }

  // A* sur les sous-cases, 8 directions sans couper les angles. Renvoie [{x,y}] (tuiles) ou null.
  chemin(ax, ay, bx, by) {
    const but = this.plusProcheLibre(bx, by, 3); if (!but) return null;
    const W = this.NW, N = W * this.NH;
    const si = Math.floor(ax * SOUS), sj = Math.floor(ay * SOUS);
    const gi = Math.floor(but.x * SOUS), gj = Math.floor(but.y * SOUS);
    const s = sj * W + si, g = gj * W + gi;
    if (s === g) return [{ x: but.x, y: but.y }];
    const G = new Float32Array(N).fill(Infinity), P = new Int32Array(N).fill(-1), F = new Uint8Array(N);
    const tas = []; // tas binaire [f, idx]
    const push = (f, i) => { tas.push([f, i]); let k = tas.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (tas[p][0] <= tas[k][0]) break; [tas[p], tas[k]] = [tas[k], tas[p]]; k = p; } };
    const pop = () => { const top = tas[0], last = tas.pop(); if (tas.length) { tas[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < tas.length && tas[l][0] < tas[m][0]) m = l; if (r < tas.length && tas[r][0] < tas[m][0]) m = r; if (m === k) break; [tas[m], tas[k]] = [tas[k], tas[m]]; k = m; } } return top; };
    const h = i => { const dx = Math.abs(i % W - gi), dy = Math.abs(((i / W) | 0) - gj); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    G[s] = 0; push(h(s), s);
    let iter = 0;
    while (tas.length && iter++ < 40000) {
      const [, c] = pop(); if (F[c]) continue; F[c] = 1;
      if (c === g) break;
      const ci = c % W, cj = (c / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!this.caseLibre(ni, nj)) continue;
        if (di && dj && (!this.caseLibre(ci + di, cj) || !this.caseLibre(ci, cj + dj))) continue;
        const n = nj * W + ni; if (F[n]) continue;
        const ng = G[c] + (di && dj ? 1.414 : 1);
        if (ng < G[n]) { G[n] = ng; P[n] = c; push(ng + h(n), n); }
      }
    }
    if (P[g] === -1) return null;
    const pts = []; for (let c = g; c !== s && c !== -1; c = P[c]) pts.push({ x: (c % W + .5) / SOUS, y: (((c / W) | 0) + .5) / SOUS });
    pts.reverse(); pts[pts.length - 1] = { x: but.x, y: but.y };
    // lissage : on saute les points intermédiaires quand le segment est libre
    const lisse = []; let cur = { x: ax, y: ay }, k = 0;
    while (k < pts.length) {
      let far = k;
      for (let m = pts.length - 1; m > k; m--) if (this.segmentLibre(cur.x, cur.y, pts[m].x, pts[m].y)) { far = m; break; }
      lisse.push(pts[far]); cur = pts[far]; k = far + 1;
    }
    return lisse;
  }

  // ---------- vue ----------
  // nature des tuiles pour la vue : 0 transparente, 1 mur (toujours opaque), 2 porte ou fenêtre (selon son état)
  grilleVue() {
    if (this._vue) return this._vue;
    const g = this._vue = new Uint8Array(this.L * this.H);
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.L; x++) {
      const c = this.grille[y][x]; g[y * this.L + x] = c === 'W' ? 1 : (c === 'G' || TYPES_PORTE[c]) ? 2 : 0;
    }
    return g;
  }
  opaque(x, y) {
    if (x < 0 || y < 0 || x >= this.L || y >= this.H) return true;
    const v = this._vue[y * this.L + x]; return v === 1 || (v === 2 && this.tuileBloqueVue(x, y));
  }
  // parcours exact des tuiles traversées par le segment (a → b), sans la première ni la dernière ; faux si l'une est opaque
  rayonLibre(ax, ay, bx, by) {
    this.grilleVue();
    let x = Math.floor(ax), y = Math.floor(ay); const tx = Math.floor(bx), ty = Math.floor(by);
    if (x === tx && y === ty) return true;
    const dx = bx - ax, dy = by - ay, px = dx > 0 ? 1 : -1, py = dy > 0 ? 1 : -1;
    const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
    let mx = dx ? (dx > 0 ? x + 1 - ax : ax - x) * ddx : Infinity, my = dy ? (dy > 0 ? y + 1 - ay : ay - y) * ddy : Infinity;
    for (let n = Math.abs(tx - x) + Math.abs(ty - y); n > 1; n--) {
      // coin traversé exactement : on passe en diagonale, sans s'arrêter sur les deux voisines
      if (Math.abs(mx - my) < 1e-9) { x += px; y += py; mx += ddx; my += ddy; n--; if (n <= 0 || (x === tx && y === ty)) break; }
      else if (mx < my) { x += px; mx += ddx; } else { y += py; my += ddy; }
      if (x === tx && y === ty) break;
      if (this.opaque(x, y)) return false;
    }
    return true;
  }
  tuileBloqueVue(tx, ty) {
    const c = this.car(tx, ty);
    if (c === 'W') return true;
    if (c === 'G') { const b = this.fenetres.get(`${tx}_${ty}`); return b.store && !b.brisee; }
    const p = TYPES_PORTE[c] ? this.portes.get(`${tx}_${ty}`) : null;
    if (p && !p.ouverte && !p.detruite && !p.vitree) return true;
    return false;
  }
  // (on voit toujours depuis/vers la tuile où l'on se tient, même une porte)
  ligneDeVue(ax, ay, bx, by) { return this.rayonLibre(ax, ay, bx, by); }

  // brouillard de guerre : tuiles vues depuis au moins un des yeux [{x, y}] (1 = vue). Les murs vus sont inclus.
  champVision(yeux, porteeDefaut = 24, sortie = new Uint8Array(this.L * this.H)) {
    sortie.fill(0); this.grilleVue();
    const rayon = (ax, ay, bx, by) => this.rayonLibre(ax, ay, bx, by);
    for (const o of yeux) {
      const portee = o.portee || porteeDefaut;
      const sx = Math.floor(o.x), sy = Math.floor(o.y);
      const x0 = Math.max(0, Math.floor(o.x - portee)), x1 = Math.min(this.L - 1, Math.ceil(o.x + portee));
      const y0 = Math.max(0, Math.floor(o.y - portee)), y1 = Math.min(this.H - 1, Math.ceil(o.y + portee));
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const i = ty * this.L + tx; if (sortie[i]) continue;
        if (Math.hypot(tx + .5 - o.x, ty + .5 - o.y) > portee) continue;
        let ok = rayon(o.x, o.y, tx + .5, ty + .5, sx, sy, tx, ty);
        // tuile opaque (mur, porte) : on vise aussi son bord le plus proche, sinon les murs vus en biais restent noirs
        if (!ok && this.opaque(tx, ty)) {
          const bx = Math.min(tx + .95, Math.max(tx + .05, o.x)), by = Math.min(ty + .95, Math.max(ty + .05, o.y));
          ok = rayon(o.x, o.y, bx, by, sx, sy, tx, ty);
        }
        if (ok) sortie[i] = 1;
      }
    }
    return sortie;
  }

  // couverture entre le tireur (a) et la cible (b) : 1 = aucune, <1 = protégée
  couverture(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay); if (d < 1.2) return 1;
    const ux = (ax - bx) / d, uy = (ay - by) / d;
    let f = 1;
    for (let s = .3; s <= 1.3; s += .2) {
      const x = bx + ux * s, y = by + uy * s;
      if (this.car(Math.floor(x), Math.floor(y)) === 'K') f = Math.min(f, .4);
      for (const e of this.emprises) if (e.couverture && x > e.x0 && x < e.x1 && y > e.y0 && y < e.y1) f = Math.min(f, e.couverture === 'haute' ? .35 : .6);
    }
    return f;
  }

  // ---------- portes ----------
  // points d'approche des deux côtés de la porte
  cotesPorte(p) {
    return p.horizontale ? [{ x: p.cx, y: p.cy - 1 }, { x: p.cx, y: p.cy + 1 }] : [{ x: p.cx - 1, y: p.cy }, { x: p.cx + 1, y: p.cy }];
  }
  // fenêtre : tuile de la baie la plus proche de (x, y) et point où se placer, côté `cote` (0 = nord/ouest) ; null si aucun libre
  // tuile la plus proche de (x, y) dont le point d'approche est dégagé côté `cote` (et côté opposé si `deuxCotes`, pour enjamber)
  fenetreProche(b, x, y, cote = null, deuxCotes = false) {
    const ok = t => cote == null || (this.pointFenetre(b, t, cote) && (!deuxCotes || this.pointFenetre(b, t, 1 - cote)));
    const L = b.tuiles.filter(ok).sort((m, t) => Math.hypot(m.x + .5 - x, m.y + .5 - y) - Math.hypot(t.x + .5 - x, t.y + .5 - y));
    return L[0] || null;
  }
  coteFenetre(b, x, y) { return b.horizontale ? (y < b.cy ? 0 : 1) : (x < b.cx ? 0 : 1); }
  pointFenetre(b, t, cote) {
    const s = cote === 0 ? -1 : 1, px = b.horizontale ? t.x + .5 : t.x + .5 + s * .95, py = b.horizontale ? t.y + .5 + s * .95 : t.y + .5;
    const q = this.plusProcheLibre(px, py, 1);
    return q && Math.hypot(q.x - px, q.y - py) < .5 ? q : null; // un meuble collé à la fenêtre la rend inutilisable de ce côté
  }
  // côté intérieur (celui qui a une zone) : on ne manœuvre le store que de là
  coteInterieur(b) { const t = b.tuiles[0]; return this.zone(b.horizontale ? t.x + .5 : t.x - .5, b.horizontale ? t.y - .5 : t.y + .5) ? 0 : 1; }
  // côté de la porte où se trouve (x, y) : 0 ou 1
  cotePorte(p, x, y) { return p.horizontale ? (y < p.cy ? 0 : 1) : (x < p.cx ? 0 : 1); }
  // point au-delà de la porte, à la distance d, vu depuis le côté `cote`
  auDela(p, cote, d) { const s = cote === 0 ? 1 : -1; return p.horizontale ? { x: p.cx, y: p.cy + s * d } : { x: p.cx + s * d, y: p.cy }; }
}
