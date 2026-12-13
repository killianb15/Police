# Fabrique dans Blender les textures de matière du jeu : chaque matière est un réseau de nœuds procéduraux
# (bruit et Voronoï en 4D sur un tore, donc raccordable sans couture), cuit par Cycles dans une image.
# Usage : "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python tools/blender/textures.py [-- apercu]
#
# Sortie : assets/textures/matieres.png, un atlas de 4 × 4 cases de 256 px (+ 16 px de marge recopiée en boucle),
#   canal R = variation de teinte (0,5 = couleur d'origine), G = relief (hauteur 0..1), B = variation de rugosité (0,5 = neutre).
# Le jeu (jeu/matieres.js) projette ces cases sur les modèles selon leur matière, sans dépliage UV.
import bpy, math, os, sys
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.normpath(os.path.join(ICI, '..', '..'))
SORTIE = os.path.join(RACINE, 'assets', 'textures', 'matieres.png')
APERCU = 'apercu' in sys.argv
T, MARGE, COLS = 256, 16, 4
CASE = T + 2 * MARGE
TAU = 2 * math.pi

# ordre = numéro de matière (jeu/matieres.js utilise les mêmes numéros)
MATIERES = ['neutre', 'tissu', 'jean', 'sangle', 'cuir', 'peau', 'cheveux', 'metal',
            'bois', 'polymere', 'platre', 'beton', 'peinture', 'tapisserie', 'caoutchouc', 'carton']
# écart-type visé pour la teinte (R) et la rugosité (B) après normalisation
CONTRASTE = { 'neutre': (0, 0), 'tissu': (.06, .08), 'jean': (.09, .08), 'sangle': (.06, .06), 'cuir': (.07, .12), 'peau': (.035, .07),
              'cheveux': (.1, .08), 'metal': (.06, .16), 'bois': (.1, .08), 'polymere': (.03, .06), 'platre': (.05, .06), 'beton': (.08, .1),
              'peinture': (.035, .12), 'tapisserie': (.06, .06), 'caoutchouc': (.04, .08), 'carton': (.07, .06) }

# ---------- petit langage pour les nœuds ----------
class Graphe:
    def __init__(self, mat):
        mat.use_nodes = True; self.nt = mat.node_tree; self.n = self.nt.nodes; self.l = self.nt.links
        for x in list(self.n): self.n.remove(x)
        tc = self.n.new('ShaderNodeTexCoord'); sep = self.n.new('ShaderNodeSeparateXYZ'); self.l.new(tc.outputs['UV'], sep.inputs[0])
        self.u, self.v = sep.outputs[0], sep.outputs[1]
    def m(self, op, a, b=None, c=None):
        x = self.n.new('ShaderNodeMath'); x.operation = op
        for i, e in enumerate((a, b, c)):
            if e is None: continue
            if isinstance(e, (int, float)): x.inputs[i].default_value = e
            else: self.l.new(e, x.inputs[i])
        return x.outputs[0]
    def add(self, *t):
        r = t[0]
        for e in t[1:]: r = self.m('ADD', r, e)
        return r
    def mul(self, a, b): return self.m('MULTIPLY', a, b)
    def sin(self, x, n=1): return self.m('SINE', self.mul(x, TAU * n))  # sin(2π·n·x)
    def abs(self, x): return self.m('ABSOLUTE', x)
    def tore(self, nu, nv, dec=0.0):
        """Coordonnées 4D sur un tore : nu (resp. nv) motifs sur la largeur (resp. la hauteur), raccord parfait."""
        ru, rv = nu / TAU, nv / TAU
        x = self.add(self.mul(self.m('COSINE', self.mul(self.u, TAU)), ru), dec)
        y = self.add(self.mul(self.m('SINE', self.mul(self.u, TAU)), ru), dec * 1.7)
        z = self.add(self.mul(self.m('COSINE', self.mul(self.v, TAU)), rv), dec * 2.3)
        w = self.add(self.mul(self.m('SINE', self.mul(self.v, TAU)), rv), dec * 3.1)
        cx = self.n.new('ShaderNodeCombineXYZ')
        for i, s in enumerate((x, y, z)): self.l.new(s, cx.inputs[i])
        return cx.outputs[0], w
    def bruit(self, nu, nv, detail=2.0, rugo=.5, dec=0.0):
        vec, w = self.tore(nu, nv, dec)
        b = self.n.new('ShaderNodeTexNoise'); b.noise_dimensions = '4D'
        self.l.new(vec, b.inputs['Vector']); self.l.new(w, b.inputs['W'])
        b.inputs['Scale'].default_value = 1.0; b.inputs['Detail'].default_value = detail; b.inputs['Roughness'].default_value = rugo
        return b.outputs['Fac']
    def voronoi(self, nu, nv, trait='F1', dec=0.0, hasard=1.0):
        vec, w = self.tore(nu, nv, dec)
        b = self.n.new('ShaderNodeTexVoronoi'); b.voronoi_dimensions = '4D'; b.feature = trait
        self.l.new(vec, b.inputs['Vector']); self.l.new(w, b.inputs['W'])
        b.inputs['Scale'].default_value = 1.0; b.inputs['Randomness'].default_value = hasard
        return b.outputs['Distance']
    def ligne(self, x, largeur):
        """1 sur une ligne fine là où x passe par 0,5 (contours de bruit = rayures, fissures)."""
        return self.m('MAXIMUM', 0.0, self.m('SUBTRACT', 1.0, self.mul(self.abs(self.m('SUBTRACT', x, .5)), 1 / largeur)))
    def sortie(self, r, g, b):
        cc = self.n.new('ShaderNodeCombineColor')
        for i, s in enumerate((r, g, b)):
            if isinstance(s, (int, float)): cc.inputs[i].default_value = s
            else: self.l.new(s, cc.inputs[i])
        em = self.n.new('ShaderNodeEmission'); out = self.n.new('ShaderNodeOutputMaterial')
        self.l.new(cc.outputs[0], em.inputs['Color']); self.l.new(em.outputs[0], out.inputs['Surface'])

# ---------- les matières ----------
def neutre(g): g.sortie(.5, .5, .5)

def tissu(g):  # toile : fils dessus-dessous, fibres, légères salissures
    s = g.mul(g.sin(g.u, 24), g.sin(g.v, 24)); p = g.m('GREATER_THAN', s, 0.0)
    wu, wv = g.abs(g.sin(g.u, 24)), g.abs(g.sin(g.v, 24))
    h = g.add(g.mul(wu, p), g.mul(wv, g.m('SUBTRACT', 1.0, p)))
    fib, tache = g.bruit(160, 160, 3, .6, 1.3), g.bruit(3, 3, 3, .5, 7.1)
    g.sortie(g.add(g.mul(h, .5), g.mul(fib, .6), g.mul(tache, .8)), g.add(h, g.mul(fib, .35)), g.add(fib, g.mul(tache, .5)))

def jean(g):  # sergé en diagonale, fils flammés verticaux, délavage
    tw = g.sin(g.add(g.u, g.v), 36); flamme = g.bruit(5, 90, 2, .5, 2.2); dela = g.bruit(2, 2, 3, .5, 4.4)
    g.sortie(g.add(g.mul(tw, .25), g.mul(flamme, 1.0), g.mul(dela, 1.0)), g.add(g.mul(tw, .5), g.mul(flamme, .3)), flamme)

def sangle(g):  # nylon tissé en côtes (gilets, sangles, sacs)
    cote = g.abs(g.sin(g.v, 18)); fin = g.bruit(220, 20, 2, .5, 3.3)
    g.sortie(g.add(g.mul(cote, .4), g.mul(fin, .6)), g.add(cote, g.mul(fin, .3)), fin)

def cuir(g):  # grain du cuir et plis
    grain = g.voronoi(26, 26, 'SMOOTH_F1', 5.5); pli = g.bruit(6, 6, 6, .7, 1.9)
    g.sortie(g.add(g.mul(grain, .6), g.mul(pli, .9)), g.add(g.mul(grain, .8), g.mul(pli, .5)), g.add(pli, g.mul(grain, .3)))

def peau(g):  # pores, rougeurs douces
    pores = g.voronoi(70, 70, 'F1', 8.2); rougeur = g.bruit(3, 3, 2, .5, 6.6); fin = g.bruit(30, 30, 2, .5, 9.9)
    g.sortie(g.add(rougeur, g.mul(fin, .3)), g.add(g.mul(pores, .6), g.mul(fin, .4)), g.add(fin, g.mul(pores, .3)))

def cheveux(g):  # mèches et brins dans un sens
    brins = g.bruit(150, 2.5, 4, .6, 1.1); meche = g.bruit(18, 1, 2, .5, 2.7)
    g.sortie(g.add(brins, g.mul(meche, .6)), brins, brins)

def metal(g):  # acier brossé, rayures, traces de doigts
    brosse = g.bruit(280, 2, 3, .5, .7); traces = g.bruit(4, 4, 3, .5, 3.9)
    ray = g.add(g.ligne(g.bruit(3, 50, 0, .5, 5.0), .012), g.ligne(g.bruit(40, 3, 0, .5, 6.0), .012))
    g.sortie(g.add(g.mul(brosse, .5), g.mul(ray, -.6), g.mul(traces, .5)), g.add(g.mul(brosse, .3), g.mul(ray, -1.0)), g.add(g.mul(brosse, .3), g.mul(ray, 1.2), g.mul(traces, .8)))

def bois(g):  # cernes ondulés et fil du bois
    cerne = g.sin(g.add(g.v, g.mul(g.bruit(3, 1.5, 2, .5, 4.2), .35)), 7); fil = g.bruit(2, 160, 3, .6, 8.8)
    g.sortie(g.add(g.mul(cerne, .6), g.mul(fil, .8)), g.add(g.mul(fil, .6), g.mul(cerne, .3)), fil)

def polymere(g):  # plastique grainé (crosses, casques, poignées)
    grain = g.voronoi(90, 90, 'F1', 2.4); fin = g.bruit(60, 60, 2, .5, 6.1)
    g.sortie(g.add(g.mul(grain, .4), g.mul(fin, .3)), grain, g.mul(grain, .6))

def platre(g):  # mur peint : ondulations du rouleau, petites piqûres
    n1, n2 = g.bruit(4, 4, 4, .6, 1.7), g.bruit(25, 25, 2, .5, 3.6)
    pique = g.m('SUBTRACT', 1.0, g.m('MINIMUM', 1.0, g.mul(g.voronoi(40, 40, 'F1', 9.3, .9), 14.0)))
    g.sortie(g.add(g.mul(n1, .8), g.mul(n2, .3)), g.add(g.mul(n2, .4), g.mul(n1, .3), g.mul(pique, -.6)), n1)

def beton(g):  # granulats, mouchetures, taches d'humidité, bulles
    agg = g.voronoi(18, 18, 'F1', 4.7); mouche = g.bruit(120, 120, 2, .5, 2.9); tache = g.bruit(2.5, 2.5, 6, .65, 7.7)
    bulle = g.m('SUBTRACT', 1.0, g.m('MINIMUM', 1.0, g.mul(g.voronoi(30, 30, 'F1', 1.2, .8), 10.0)))
    g.sortie(g.add(tache, g.mul(mouche, .5), g.mul(agg, .3)), g.add(g.mul(agg, .4), g.mul(mouche, .4), g.mul(bulle, -.8)), g.add(tache, g.mul(mouche, .5)))

def peinture(g):  # carrosserie : peau d'orange, poussière
    peau_o, pous = g.bruit(40, 40, 1, .5, 2.0), g.bruit(3, 3, 5, .6, 5.5)
    g.sortie(pous, peau_o, g.add(g.mul(pous, .6), g.mul(peau_o, .3)))

def tapisserie(g):  # capitonnage en losanges + trame fine
    los = g.mul(g.abs(g.sin(g.add(g.u, g.v), 5)), g.abs(g.sin(g.m('SUBTRACT', g.u, g.v), 5)))
    trame = g.mul(g.abs(g.sin(g.u, 60)), g.abs(g.sin(g.v, 60)))
    g.sortie(g.add(g.mul(los, .3), g.mul(trame, .4), g.mul(g.bruit(3, 3, 3, .5, 1.0), .5)), g.add(los, g.mul(trame, .3)), trame)

def caoutchouc(g):  # semelles, pneus, joints
    fin, tache = g.bruit(80, 80, 2, .5, 3.0), g.bruit(5, 5, 3, .5, 8.0)
    g.sortie(g.add(g.mul(tache, .5), g.mul(fin, .3)), fin, tache)

def carton(g):  # cannelures et fibres
    cann = g.sin(g.u, 24); fib = g.bruit(150, 30, 3, .6, 4.0)
    g.sortie(g.add(fib, g.bruit(3, 3, 3, .5, 2.2)), g.add(g.mul(cann, .5), g.mul(fib, .4)), fib)

FABRIQUES = { k: globals()[k] for k in MATIERES }

# ---------- cuisson ----------
def preparer_scene():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1
    bpy.ops.mesh.primitive_plane_add(size=2); plan = bpy.context.active_object
    return sc, plan

def cuire(plan, nom):
    mat = bpy.data.materials.new('tex_' + nom); g = Graphe(mat); FABRIQUES[nom](g)
    img = bpy.data.images.new('img_' + nom, T, T, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    noeud = g.n.new('ShaderNodeTexImage'); noeud.image = img; g.n.active = noeud
    plan.data.materials.clear(); plan.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT'); plan.select_set(True); bpy.context.view_layer.objects.active = plan
    bpy.ops.object.bake(type='EMIT', margin=0)
    px = np.empty(T * T * 4, dtype=np.float32); img.pixels.foreach_get(px)
    return px.reshape(T, T, 4)[:, :, :3].copy()

def normaliser(a, nom):
    sr, sb = CONTRASTE[nom]; out = np.empty_like(a)
    for c, s in ((0, sr), (2, sb)):
        x = a[:, :, c]; sd = x.std()
        out[:, :, c] = .5 if sd < 1e-6 or s == 0 else np.clip((x - x.mean()) / sd * s + .5, 0, 1)
    h = a[:, :, 1]; lo, hi = np.percentile(h, 1), np.percentile(h, 99)
    out[:, :, 1] = .5 if hi - lo < 1e-6 or nom == 'neutre' else np.clip((h - lo) / (hi - lo), 0, 1)
    return out

sc, plan = preparer_scene()
cotes = int(math.ceil(len(MATIERES) / COLS))
atlas = np.zeros((cotes * CASE, COLS * CASE, 3), dtype=np.float32)
tuiles = {}
for i, nom in enumerate(MATIERES):
    t = normaliser(cuire(plan, nom), nom); tuiles[nom] = t
    lig, col = i // COLS, i % COLS
    atlas[lig * CASE:(lig + 1) * CASE, col * CASE:(col + 1) * CASE] = np.pad(t, ((MARGE, MARGE), (MARGE, MARGE), (0, 0)), mode='wrap')
    print('matière %2d %-11s teinte σ=%.3f' % (i, nom, t[:, :, 0].std()))

# écriture (les lignes d'image Blender partent du bas : l'atlas est stocké dans ce sens, le jeu lit avec flipY=false)
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
H, W = atlas.shape[:2]
im = bpy.data.images.new('matieres', W, H, alpha=False); im.colorspace_settings.name = 'Non-Color'
rgba = np.ones((H, W, 4), dtype=np.float32); rgba[:, :, :3] = atlas
im.pixels.foreach_set(rgba.ravel()); im.filepath_raw = SORTIE; im.file_format = 'PNG'; im.save()
print('atlas %dx%d écrit : %s' % (W, H, SORTIE))

# ---------- aperçu : une sphère par matière, teinte + relief, sous un éclairage de studio ----------
if APERCU:
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    try: sc.render.engine = 'BLENDER_EEVEE'
    except TypeError: sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.world = sc.world or bpy.data.worlds.new('monde'); sc.world.use_nodes = True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.05, .06, .08, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    BASE = { 'tissu': (.12, .16, .3), 'jean': (.1, .16, .32), 'sangle': (.15, .18, .24), 'cuir': (.08, .05, .03), 'peau': (.75, .5, .35), 'cheveux': (.25, .15, .07),
             'metal': (.5, .52, .55), 'bois': (.45, .25, .1), 'polymere': (.06, .06, .07), 'platre': (.7, .68, .62), 'beton': (.5, .49, .46), 'peinture': (.6, .05, .05),
             'tapisserie': (.4, .1, .1), 'caoutchouc': (.05, .05, .05), 'carton': (.6, .45, .28), 'neutre': (.5, .5, .5) }
    for i, nom in enumerate(MATIERES):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.42, segments=48, ring_count=24, location=((i % 8) - 3.5, 0, .55 - (i // 8) * 1.1))
        sp = bpy.context.active_object; bpy.ops.object.shade_smooth()
        img = bpy.data.images.new('ap_' + nom, T, T, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
        px = np.ones((T, T, 4), dtype=np.float32); px[:, :, :3] = tuiles[nom]; img.pixels.foreach_set(px.ravel())
        m = bpy.data.materials.new('ap_' + nom); m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (3, 3, 3); tc = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(tc.outputs['UV'], mp.inputs[0]); nt.links.new(mp.outputs[0], tex.inputs[0])
        sepc = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex.outputs['Color'], sepc.inputs[0])
        teinte = nt.nodes.new('ShaderNodeMath'); teinte.operation = 'ADD'; teinte.inputs[1].default_value = .5; nt.links.new(sepc.outputs[0], teinte.inputs[0])
        mixc = nt.nodes.new('ShaderNodeVectorMath'); mixc.operation = 'SCALE'; mixc.inputs[0].default_value = BASE[nom]
        nt.links.new(teinte.outputs[0], mixc.inputs['Scale']); nt.links.new(mixc.outputs[0], bsdf.inputs['Base Color'])
        bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Distance'].default_value = .02; nt.links.new(sepc.outputs[1], bump.inputs['Height']); nt.links.new(bump.outputs[0], bsdf.inputs['Normal'])
        rg = nt.nodes.new('ShaderNodeMath'); rg.operation = 'MULTIPLY_ADD'; rg.inputs[1].default_value = .8; rg.inputs[2].default_value = .2
        nt.links.new(sepc.outputs[2], rg.inputs[0]); nt.links.new(rg.outputs[0], bsdf.inputs['Roughness'])
        if nom == 'metal': bsdf.inputs['Metallic'].default_value = .9
        sp.data.materials.append(m)
    ld = bpy.data.lights.new('soleil', 'SUN'); ld.energy = 4; lo = bpy.data.objects.new('soleil', ld); sc.collection.objects.link(lo); lo.rotation_euler = (math.radians(50), math.radians(-30), math.radians(20))
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 8.6; cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam)
    cam.location = (0, -10, 0); cam.rotation_euler = (math.radians(90), 0, 0); sc.camera = cam
    sc.render.filepath = os.path.join(ICI, 'apercus', 'matieres.png'); bpy.ops.render.render(write_still=True)
    print('aperçu :', sc.render.filepath)
