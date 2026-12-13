# Modélise les véhicules du jeu dans Blender et les exporte pour tools/modeles3d/decor.mjs.
# Usage : "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python tools/blender/vehicules.py [-- apercu]
# Coordonnées du jeu : x vers l'avant du véhicule, y vers le haut, z latéral ; origine au sol, au centre.
# Les tailles au sol sont celles des anciens modèles (les cartes et les abris en dépendent),
# ainsi que la position des rampes lumineuses (jeu/scene3d.js, RAMPE).
# Sortie : tools/modeles3d/vehicules_blender/<id>.json
#   { palette: [[hex, matière]], pos: [...], couleur: [indice par triangle], verre: [...] (triangles des vitres) }
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.normpath(os.path.join(ICI, '..', 'modeles3d', 'vehicules_blender'))
APERCU = 'apercu' in sys.argv
PX = 1.25 / 64
VITRE = '#1c2733'  # verre fumé, opaque (la cabine est pleine derrière)

def rot3(rx=0, ry=0, rz=0):  # convention three.js (Euler 'XYZ') : M = Rx · Ry · Rz
    return Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rz), 4, 'Z')

PILE = [Matrix.Identity(4)]
class repere:
    def __init__(self, p=(0, 0, 0), r=(0, 0, 0)): self.m = Matrix.Translation(Vector(p)) @ rot3(*r)
    def __enter__(self): PILE.append(PILE[-1] @ self.m)
    def __exit__(self, *a): PILE.pop()

MATS = {}
def materiau(hexa, mat):
    cle = hexa + '|' + mat
    if cle not in MATS:
        m = bpy.data.materials.new(cle); h = hexa.lstrip('#')
        if len(h) == 3: h = ''.join(ch * 2 for ch in h)
        c = [((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)]
        m.diffuse_color = (*c, .45 if mat == 'verre' else 1); MATS[cle] = m
    return MATS[cle]

COLL = None
def finir(bm, col, mat, p, r, bev, seg=1, angle=35):
    bm.transform(PILE[-1] @ Matrix.Translation(Vector(p)) @ rot3(*r))
    me = bpy.data.meshes.new('piece'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('piece', me); COLL.objects.link(ob)
    me.materials.append(materiau(col, mat))
    if bev > 0:
        b = ob.modifiers.new('chanfrein', 'BEVEL'); b.width = bev; b.segments = seg
        b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle); b.use_clamp_overlap = True
    return ob

def box(w, h, d, col, p=(0, 0, 0), r=(0, 0, 0), mat='peinture', bev=.01, seg=1):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    return finir(bm, col, mat, p, r, min(bev, min(w, h, d) * .3), seg)

def cylz(rayon, larg, col, p=(0, 0, 0), r=(0, 0, 0), mat='caoutchouc', seg=16, r2=None, bev=.01):
    """Cylindre d'axe Z (roues, phares ronds)."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=rayon, radius2=rayon if r2 is None else r2, depth=larg)
    return finir(bm, col, mat, p, r, min(bev, rayon * .3, larg * .3))

def profil(points, z0, z1, col, mat='peinture', bev=.03, seg=2, angle=30):
    """Pièce découpée dans un profil vu de côté (points (x, y)), extrudée de z0 à z1."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for x, y in points]; b = [bm.verts.new((x, y, z1)) for x, y in points]
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    n = len(points)
    for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finir(bm, col, mat, (0, 0, 0), (0, 0, 0), bev, seg, angle)

def deux_cotes(f, W):
    for s in (-1, 1): f(s, s * W / 2)

def roue(x, z, R, larg, jante='#aeb4bb', rayons=5):
    s = 1 if z > 0 else -1
    with repere((x, R, z)):
        cylz(R, larg, '#141414', mat='caoutchouc', seg=20, bev=.03)
        cylz(R * .62, larg + .01, jante, mat='metal', seg=16, bev=.008)
        cylz(R * .5, larg + .02, '#2a2d31', mat='metal', seg=16, bev=0)
        for k in range(rayons):
            box(.05, R * .95, .02, jante, (0, 0, s * (larg / 2 + .006)), (0, 0, k * 360 / rayons), mat='metal', bev=.006)
        cylz(R * .14, larg + .05, jante, mat='metal', seg=10, bev=.005)
        for k in range(12):  # crampons du pneu, visibles sur la bande de roulement
            a = math.radians(k * 30); box(.06, .02, larg * .9, '#0c0c0c', (math.cos(a) * R, math.sin(a) * R, 0), (0, 0, k * 30 + 90), mat='caoutchouc', bev=0)

def passage(x, R, W, col='#121316'):
    """Passage de roue : disque sombre plaqué sur la carrosserie, un peu plus grand que la roue."""
    deux_cotes(lambda s, z: cylz(R + .07, .02, col, (x, R + .02, z + s * .002), mat='caoutchouc', seg=20, bev=0), W)

def interieur(x0, x1, y0, W, volant_x):
    """Sièges, tableau de bord et volant (vus à travers les vitres)."""
    for z in (-W * .22, W * .22):
        box(.45, .12, .45, '#24262b', ((x0 + x1) / 2, y0 + .06, z), mat='tissu', bev=.03)
        box(.12, .55, .45, '#24262b', ((x0 + x1) / 2 - .25, y0 + .32, z), (0, 0, 10), mat='tissu', bev=.03)
        box(.1, .14, .25, '#24262b', ((x0 + x1) / 2 - .29, y0 + .66, z), (0, 0, 10), mat='tissu', bev=.03)
    box(.35, .2, W * .9, '#1b1c20', (x1, y0 + .35, 0), mat='polymere', bev=.03)
    with repere((volant_x, y0 + .55, W * .22), (0, 0, 60)):
        cylz(.17, .03, '#111214', (0, 0, 0), (90, 0, 0), mat='polymere', seg=14, bev=.008)

def phare(x, y, z, w, h, col, mat='neutre'):
    box(.03, h, w, col, (x, y, z), mat=mat, bev=.008)

# ---------- véhicules ----------
def voiture(L, W, carros, bas, vitre=VITRE, police=False):
    """Berline : caisse, pavillon et vitres sur un profil, pare-chocs, calandre, roues, rétroviseurs."""
    h = L / 2; R = .33; xr = (L * .31, -L * .3); Wc = W - .06
    # caisse basse (capot plongeant, coffre)
    profil([(-h, .3), (h, .3), (h, .62), (h - .08, .76), (h - .7, .86), (h - 1.7, .9), (-h + .3, .92), (-h, .86), (-h - .02, .6)], -Wc / 2, Wc / 2, carros, bev=.05, seg=3)
    # pavillon : montants et toit, puis les vitres posées dessus
    cab = [(-h + .62, .9), (h - 1.55, .9), (h - 2.1, 1.36), (-h + 1.0, 1.38), (-h + .55, .95)]
    profil(cab, -Wc / 2 + .1, Wc / 2 - .1, carros, bev=.06, seg=3)
    vit = [(-h + .74, .97), (h - 1.62, .97), (h - 2.1, 1.31), (-h + 1.04, 1.32)]
    deux_cotes(lambda s, z: profil(vit, z - s * .1 - .006, z - s * .1 + .006, vitre, mat='vitre', bev=0), Wc)
    deux_cotes(lambda s, z: box(.07, .38, .016, carros, (((-h + .74) + (h - 1.62)) / 2 + .12, 1.15, z - s * .1), (0, 0, 4)), Wc)  # montant central
    with repere((h - 1.83, 1.13, 0), (0, 0, 50)): box(.02, .58, Wc - .24, vitre, mat='vitre', bev=0)  # pare-brise
    with repere((-h + .8, 1.15, 0), (0, 0, -45)): box(.02, .52, Wc - .26, vitre, mat='vitre', bev=0)  # lunette arrière
    # pare-chocs, calandre, phares, plaques
    box(.18, .22, Wc + .04, bas, (h - .03, .42, 0), mat='polymere', bev=.04, seg=2)
    box(.18, .22, Wc + .04, bas, (-h + .02, .42, 0), mat='polymere', bev=.04, seg=2)
    box(.03, .14, Wc * .4, '#15171a', (h + .005, .62, 0), mat='polymere', bev=.01)
    for k in range(4): box(.035, .012, Wc * .38, '#3a3d42', (h + .01, .57 + k * .03, 0), mat='metal', bev=0)
    deux_cotes(lambda s, z: phare(h - .02, .66, z * .72, .32, .09, '#fff3b0'), Wc)
    deux_cotes(lambda s, z: phare(h + .004, .5, z * .8, .12, .05, '#ffb347'), Wc)  # clignotants
    deux_cotes(lambda s, z: phare(-h - .02, .72, z * .74, .3, .1, '#c1121f'), Wc)
    box(.02, .11, .5, '#f2f2f2', (h + .08, .42, 0), mat='neutre', bev=0); box(.02, .11, .5, '#f2f2f2', (-h - .07, .42, 0), mat='neutre', bev=0)
    # rétroviseurs, poignées, joints des portes, bas de caisse
    deux_cotes(lambda s, z: box(.14, .09, .12, carros, (h - 1.62, 1.0, z + s * .035), bev=.02), Wc)
    for x in (h - 1.75, h - 2.7 if L > 4 else -h + 1.6):
        deux_cotes(lambda s, z: box(.12, .025, .02, '#2a2c30', (x - .35, .8, z + s * .004), mat='metal', bev=.006), Wc)
    for x in (h - 1.55, h - 2.5, -h + .7):
        deux_cotes(lambda s, z: box(.008, .55, .008, '#15171a', (x, .64, z + s * .002), mat='neutre', bev=0), Wc)
    deux_cotes(lambda s, z: box(L * .62, .08, .03, bas, (0, .34, z), mat='polymere', bev=.015), Wc)
    for x in xr: passage(x, R, Wc); deux_cotes(lambda s, z: roue(x, z - s * .08, R, .22), Wc)

def voiture_police():
    L, W = 220 * PX, 100 * PX
    voiture(L, W, '#f1f3f5', '#2a2d33', police=True)
    Wc = W - .06; h = L / 2
    # livrée : bande bleue et liseré rouge sur les flancs, capot et coffre bleus en bord
    deux_cotes(lambda s, z: box(L - .3, .17, .008, '#1d3557', (0, .58, z + s * .004), bev=0), Wc)
    deux_cotes(lambda s, z: box(L - .3, .03, .008, '#d4202c', (0, .47, z + s * .004), bev=0), Wc)
    deux_cotes(lambda s, z: [box(.08, .1, .008, '#f1f3f5', (x, .58, z + s * .006), bev=0) for x in (-.6, -.3, 0, .3, .6)], Wc)  # « POLICE » en lettres blanches
    box(.9, .012, .5, '#1d3557', (h - .55, .885, 0), (0, 0, -6), bev=0)
    # rampe lumineuse (rouge à +z, bleue à -z, comme les feux du jeu)
    box(.22, .05, 1.0, '#1b1c20', (-.15, 1.43, 0), mat='polymere', bev=.015)
    box(.2, .08, .42, '#e63946', (-.15, 1.5, .23), mat='neutre', bev=.02); box(.2, .08, .42, '#3a86ff', (-.15, 1.5, -.23), mat='neutre', bev=.02)
    box(.21, .085, .06, '#d9dde3', (-.15, 1.5, 0), mat='neutre', bev=.01)
    # pare-buffle et antenne
    for z in (-.35, .35): box(.05, .32, .05, '#1b1c20', (h + .14, .5, z), mat='metal', bev=.01)
    box(.05, .05, .8, '#1b1c20', (h + .14, .64, 0), mat='metal', bev=.01)
    with repere((-h + .5, .95, -.3), (0, 0, -8)): cylz(.004, .5, '#111', (0, .25, 0), (90, 0, 0), mat='polymere', seg=4, bev=0)

def voiture_civile():
    voiture(3.6, 1.71, '#7a1f2b', '#2a2a2a')

def fourgon(L, W, carros, haut, bas, livree=None):
    h = L / 2; R = .4; Wc = W - .04
    nez = [(-h, .36), (h, .36), (h, 1.05), (h - .12, 1.22), (h - .62, 2.05), (h - .86, haut), (-h, haut)]
    profil(nez, -Wc / 2, Wc / 2, carros, bev=.06, seg=3)
    # pare-brise et vitres de cabine
    with repere((h - .37, 1.64, 0), (0, 0, 31)): box(.025, .86, Wc - .22, VITRE, mat='vitre', bev=0)
    vit = [(h - 1.25, 1.45), (h - .5, 1.45), (h - .78, 2.06), (h - 1.25, 2.06)]
    deux_cotes(lambda s, z: profil(vit, z - .006, z + .006, VITRE, mat='vitre', bev=0), Wc)
    # joints de portes : cabine, porte latérale coulissante, portes arrière
    for x in (h - .45, h - 1.3, h - 1.42, h - 2.75):
        deux_cotes(lambda s, z: box(.01, 1.55, .008, '#0d0e10', (x, 1.15, z + s * .002), mat='neutre', bev=0), Wc)
    deux_cotes(lambda s, z: box(1.3, .03, .012, '#3a3d42', (h - 2.1, 2.02, z + s * .004), mat='metal', bev=0), Wc)  # rail de porte coulissante
    deux_cotes(lambda s, z: box(.16, .03, .02, '#2a2c30', (h - 1.55, 1.25, z + s * .008), mat='metal', bev=.006), Wc)
    box(.008, 1.55, .01, '#0d0e10', (-h - .002, 1.2, 0), mat='neutre', bev=0)
    for z in (-.45, .45): box(.02, .2, .04, '#2a2c30', (-h - .01, 1.25, z), mat='metal', bev=.005)
    # bas de caisse, pare-chocs, marchepied, calandre, phares
    deux_cotes(lambda s, z: box(L - 1.2, .14, .03, bas, (-.1, .43, z), mat='polymere', bev=.02), Wc)
    box(.22, .28, Wc + .04, bas, (h - .02, .5, 0), mat='polymere', bev=.05, seg=2)
    box(.25, .28, Wc + .04, bas, (-h + .02, .5, 0), mat='polymere', bev=.05, seg=2)
    box(.5, .05, Wc + .2, '#2a2c30', (-h - .1, .45, 0), mat='metal', bev=.01)  # marchepied arrière
    box(.03, .36, Wc * .5, '#15171a', (h + .004, .82, 0), mat='polymere', bev=.01)
    for k in range(5): box(.035, .015, Wc * .48, '#3a3d42', (h + .01, .7 + k * .06, 0), mat='metal', bev=0)
    deux_cotes(lambda s, z: phare(h + .004, .88, z * .74, .36, .16, '#fff3b0'), Wc)
    deux_cotes(lambda s, z: phare(h + .006, .66, z * .8, .14, .06, '#ffb347'), Wc)
    deux_cotes(lambda s, z: phare(-h - .006, .95, z * .88, .14, .4, '#c1121f'), Wc)
    box(.02, .12, .52, '#f2f2f2', (h + .1, .5, 0), mat='neutre', bev=0); box(.02, .12, .52, '#f2f2f2', (-h - .1, .55, 0), mat='neutre', bev=0)
    # grands rétroviseurs
    deux_cotes(lambda s, z: [box(.05, .05, .2, '#1b1c20', (h - .55, 1.75, z + s * .1), mat='metal', bev=.01), box(.08, .3, .14, '#1b1c20', (h - .55, 1.72, z + s * .22), mat='polymere', bev=.02)], Wc)
    if livree: livree(h, Wc)
    xs = (h - 1.0, -h + 1.15)
    for x in xs: passage(x, R, Wc); deux_cotes(lambda s, z: roue(x, z - s * .1, R, .28, jante='#7b8189', rayons=6), Wc)
    for x in xs: deux_cotes(lambda s, z: box(.03, .25, .2, '#0d0d0f', (x - .5, .32, z - s * .1), mat='caoutchouc', bev=0), Wc)  # bavettes

def fourgon_swat():
    L, W = 300 * PX, 120 * PX; h = L / 2
    def livree(h, Wc):
        deux_cotes(lambda s, z: box(L - .5, .1, .008, '#4ea8de', (0, 1.12, z + s * .004), bev=0), Wc)
        deux_cotes(lambda s, z: box(2.2, .22, .008, '#d9dee5', (-.7, 1.45, z + s * .004), bev=0), Wc)  # bande « POLICE »
        deux_cotes(lambda s, z: [box(.12, .14, .006, '#22262e', (x, 1.45, z + s * .008), bev=0) for x in (-1.5, -1.18, -.86, -.54, -.22, .1)], Wc)
        # vitres arrière grillagées
        deux_cotes(lambda s, z: box(.7, .32, .01, VITRE, (-1.75, 1.85, z + s * .006), mat='vitre', bev=0), Wc)
        for k in range(5): deux_cotes(lambda s, z: box(.012, .32, .01, '#111', (-2.05 + k * .15, 1.85, z + s * .012), mat='metal', bev=0), Wc)
        # galerie de toit, échelle, rampe lumineuse (position de RAMPE : x 2.05, y 2.52, z ±.3), projecteurs, pare-buffle
        for z in (-Wc / 2 + .12, Wc / 2 - .12): box(3.6, .05, .05, '#2a2c30', (-.8, 2.5, z), mat='metal', bev=.01)
        for x in (-2.5, -1.6, -.7, .2, .9): box(.05, .1, .05, '#2a2c30', (x, 2.45, -Wc / 2 + .12), mat='metal', bev=0); box(.05, .1, .05, '#2a2c30', (x, 2.45, Wc / 2 - .12), mat='metal', bev=0); box(.04, .03, Wc - .24, '#2a2c30', (x, 2.5, 0), mat='metal', bev=0)
        for z in (-.5, -.35): box(.04, 1.9, .04, '#3a3d42', (-h - .05, 1.4, z), mat='metal', bev=.008)
        for k in range(6): box(.04, .03, .19, '#3a3d42', (-h - .05, .6 + k * .3, -.425), mat='metal', bev=0)
        box(.26, .07, 1.25, '#1b1c20', (2.05, 2.43, 0), mat='polymere', bev=.02)
        box(.22, .1, .55, '#e63946', (2.05, 2.51, .31), mat='neutre', bev=.02); box(.22, .1, .55, '#3a86ff', (2.05, 2.51, -.31), mat='neutre', bev=.02)
        for z in (-.75, .75): box(.12, .12, .14, '#1b1c20', (1.85, 2.48, z), mat='metal', bev=.02); box(.01, .09, .1, '#fff3b0', (1.92, 2.48, z), mat='neutre', bev=0)
        for z in (-.6, .6): box(.06, .5, .06, '#1b1c20', (h + .18, .7, z), mat='metal', bev=.015)
        for y in (.55, .9): box(.06, .06, 1.3, '#1b1c20', (h + .18, y, 0), mat='metal', bev=.015)
    fourgon(L, W, '#22262e', 2.38, '#15171a', livree)

def fourgon_braqueurs():
    L, W = 280 * PX, 116 * PX
    def livree(h, Wc):
        deux_cotes(lambda s, z: box(.9, .5, .01, '#b5bcc4', (-.6, 1.4, z + s * .005), bev=.005), Wc)  # tôle remplacée, d'une autre teinte
        deux_cotes(lambda s, z: [box(.1, .06, .006, '#7a5230', (x, y, z + s * .006), mat='metal', bev=0) for x, y in ((-2.1, .55), (-1.9, .62), (1.1, .5), (-.2, 1.9))], Wc)  # rouille
        box(1.6, .04, .05, '#7b8189', (-.4, 2.25, -.5), mat='metal', bev=.01); box(1.6, .04, .05, '#7b8189', (-.4, 2.25, .5), mat='metal', bev=.01)
    fourgon(L, W, '#dee2e6', 2.2, '#3a3d42', livree)

VEHICULES = { 'voiture_police': voiture_police, 'fourgon_swat': fourgon_swat, 'fourgon_braqueurs': fourgon_braqueurs, 'voiture_civile': voiture_civile }

# ---------- export ----------
def exporter(nom, coll):
    dg = bpy.context.evaluated_depsgraph_get()
    palette, pos, col, verre = [], [], [], []
    for ob in coll.objects:
        ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
        hexa, mat = ob.data.materials[0].name.split('|'); M = ob.matrix_world
        dst = verre if mat == 'verre' else pos
        if mat != 'verre':
            if [hexa, mat] not in palette: palette.append([hexa, mat])
            ci = palette.index([hexa, mat])
        for t in me.loop_triangles:
            for i in t.vertices:
                v = M @ me.vertices[i].co; dst.extend((round(v.x, 4), round(v.y, 4), round(v.z, 4)))
            if mat != 'verre': col.append(ci)
        ev.to_mesh_clear()
    os.makedirs(SORTIE, exist_ok=True)
    with open(os.path.join(SORTIE, nom + '.json'), 'w') as f:
        json.dump({'source': 'tools/blender/vehicules.py', 'palette': palette, 'pos': pos, 'couleur': col, 'verre': verre}, f, separators=(',', ':'))
    return len(col) + len(verre) // 9

for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
colls = {}
for nom, fab in VEHICULES.items():
    COLL = bpy.data.collections.new(nom); bpy.context.scene.collection.children.link(COLL); colls[nom] = COLL
    fab(); print('véhicule %-18s %5d triangles' % (nom, exporter(nom, COLL)))

if APERCU:
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'BOTH'
    sh.background_type = 'VIEWPORT'; sh.background_color = (.16, .18, .22)
    sc.render.resolution_x, sc.render.resolution_y = 2000, 1100
    # le jeu a Y en haut : on bascule tout (Y du jeu -> Z de Blender) et on aligne les véhicules
    for i, nom in enumerate(VEHICULES):
        for ob in colls[nom].objects: ob.matrix_world = Matrix.Translation(((i % 2) * 7 - 3.5, (i // 2) * 5, 0)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ ob.matrix_world
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 15; cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    def viser(pos, cible):
        z = (Vector(pos) - Vector(cible)).normalized(); x = Vector((0, 0, 1)).cross(z).normalized(); y = z.cross(x)
        m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = Vector(pos); cam.matrix_world = m
    for vue, pos in (('vehicules_avant', (14, -14, 10)), ('vehicules_arriere', (-14, 14, 10))):
        viser(pos, (0, 2.5, 1)); sc.render.filepath = os.path.join(ICI, 'apercus', vue + '.png'); bpy.ops.render.render(write_still=True)
    print('aperçus écrits')
