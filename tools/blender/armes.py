# Modélise les armes du jeu dans Blender, puis les exporte pour le pipeline des personnages.
# Usage : "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --python tools/blender/armes.py
#         (ajouter "-- apercu" pour rendre aussi des planches d'aperçu dans tools/blender/apercus/)
#
# Les coordonnées sont celles du jeu : x latéral, y vers le haut, z vers l'avant (canon vers +Z).
# Armes longues : origine à la crosse. Armes de poing : origine à la poignée.
# Les points de prise des mains (« prise », « avant » dans tools/modeles3d/armes.mjs) ne changent pas.
# Export : tools/modeles3d/armes_blender/<id>.json (triangles, une couleur par triangle) ;
# tools/modeles3d/armes.mjs les charge à la place des anciennes formes simples.
import bpy, bmesh, json, math, os, sys
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'modeles3d', 'armes_blender')
APERCU = 'apercu' in sys.argv

MET, MET2, DRK, NOIR = '#2b2f36', '#3d434d', '#17191d', '#0d0f12'
WOOD, WOOD2, WOODC = '#8b5a2b', '#6b4220', '#a8703a'
GOLD, GOLD2, OLIVE, OLIVE2 = '#d4af37', '#a8842a', '#4b5320', '#3a4119'
CAOUT, LAITON, ROUGE, VERRE, ACIER = '#1b1c1f', '#c9a144', '#b3261e', '#3a8fb7', '#5a606a'

# ---------- outils ----------
def rot3(rx=0, ry=0, rz=0):
    # même convention que three.js (Euler 'XYZ') : M = Rx · Ry · Rz
    return Matrix.Rotation(math.radians(rx), 4, 'X') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rz), 4, 'Z')

PILE = [Matrix.Identity(4)]
class repere:
    """Les pièces créées dans ce bloc sont placées dans un sous-repère (position, rotation en degrés)."""
    def __init__(self, p=(0, 0, 0), r=(0, 0, 0)): self.m = Matrix.Translation(Vector(p)) @ rot3(*r)
    def __enter__(self): PILE.append(PILE[-1] @ self.m)
    def __exit__(self, *a): PILE.pop()

MATS = {}
def materiau(hexa):
    if hexa not in MATS:
        m = bpy.data.materials.new(hexa); h = hexa.lstrip('#')
        if len(h) == 3: h = ''.join(ch * 2 for ch in h)
        c = [((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)]
        m.diffuse_color = (*c, 1); MATS[hexa] = m
    return MATS[hexa]

COLL = None
def finir(bm, col, p, r, bev, seg=1):
    bm.transform(PILE[-1] @ Matrix.Translation(Vector(p)) @ rot3(*r))
    me = bpy.data.meshes.new('piece'); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new('piece', me); COLL.objects.link(ob)
    me.materials.append(materiau(col))
    if bev > 0:
        b = ob.modifiers.new('chanfrein', 'BEVEL'); b.width = bev; b.segments = seg
        b.limit_method = 'ANGLE'; b.angle_limit = math.radians(35); b.use_clamp_overlap = True
    return ob

def box(w, h, d, col, p=(0, 0, 0), r=(0, 0, 0), bev=.003):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    return finir(bm, col, p, r, min(bev, min(w, h, d) * .3))

def cyl(r1, L, col, p=(0, 0, 0), r=(0, 0, 0), seg=12, r2=None, bev=.002):
    """Cylindre (ou tronc de cône) le long de Z."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r1 if r2 is None else r2, depth=L)
    return finir(bm, col, p, r, min(bev, r1 * .3, L * .3))

def sphere(rad, col, p=(0, 0, 0), ech=(1, 1, 1), seg=10):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2), radius=rad)
    bmesh.ops.scale(bm, vec=ech, verts=bm.verts)
    return finir(bm, col, p, (0, 0, 0), 0)

def arc(R, rt, col, a0, a1, p=(0, 0, 0), r=(0, 0, 0), seg=10, segt=6):
    """Portion de tore (pontet, anneaux), dans le plan YZ du repère : a0..a1 en degrés."""
    bm = bmesh.new(); anneaux = []
    for i in range(seg + 1):
        a = math.radians(a0 + (a1 - a0) * i / seg); c = Vector((0, math.sin(a) * R, math.cos(a) * R))
        u = Vector((0, math.sin(a), math.cos(a))); x = Vector((1, 0, 0))
        anneaux.append([bm.verts.new(c + (u * math.cos(2 * math.pi * j / segt) + x * math.sin(2 * math.pi * j / segt)) * rt) for j in range(segt)])
    for i in range(seg):
        for j in range(segt):
            k = (j + 1) % segt
            bm.faces.new((anneaux[i][j], anneaux[i][k], anneaux[i + 1][k], anneaux[i + 1][j]))
    bm.faces.new(list(reversed(anneaux[0]))); bm.faces.new(anneaux[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finir(bm, col, p, r, 0)

def profil(points, larg, col, x=0, bev=.004):
    """Pièce découpée dans un profil vu de côté : points (z, y), extrudée sur la largeur (axe X)."""
    bm = bmesh.new()
    g = [bm.verts.new((x - larg / 2, y, z)) for z, y in points]
    d = [bm.verts.new((x + larg / 2, y, z)) for z, y in points]
    bm.faces.new(g); bm.faces.new(list(reversed(d)))
    n = len(points)
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((g[i], g[j], d[j], d[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finir(bm, col, (0, 0, 0), (0, 0, 0), bev)

def chargeur(z_av, z_ar, y0, long, courbe, col, larg=.03, n=8, bev=.003, base=None):
    """Chargeur courbe d'un seul tenant : bord avant et bord arrière qui s'incurvent vers l'avant."""
    av = [(z_av + courbe * (i / n) ** 2, y0 - long * i / n) for i in range(n + 1)]
    ar = [(z_ar + courbe * .85 * (i / n) ** 2, y0 - long * i / n) for i in range(n + 1)]
    profil(av + list(reversed(ar)), larg, col, bev=bev)
    if base: zb = (av[-1][0] + ar[-1][0]) / 2; box(larg + .006, .012, (av[-1][0] - ar[-1][0]) + .01, base, (0, y0 - long, zb), bev=.003)

def rail(z0, z1, y, x=0, rz=0, larg=.022, col=NOIR):
    """Rail Picatinny : semelle + crans réguliers."""
    with repere((x, y, 0), (0, 0, rz)):
        box(larg, .008, z1 - z0, col, (0, 0, (z0 + z1) / 2), bev=.001)
        z = z0 + .006
        while z < z1 - .004:
            box(larg + .004, .006, .0045, col, (0, .006, z), bev=.0008); z += .01

def bouche(z, rayon, y=0, x=0):
    """Âme du canon : disque noir à la sortie."""
    cyl(rayon * .55, .004, '#050505', (x, y, z), bev=0, seg=10)

def stries(z0, z1, y, larg, col, pas=.008, x=0, h=.004):
    z = z0
    while z < z1: box(larg, h, .003, col, (x, y, z), bev=0); z += pas

# ---------- armes ----------
def carabine():  # carabine d'assaut type HK416, police
    # crosse rétractable : plaque de couche, corps, appui-joue, tube
    box(.044, .125, .022, CAOUT, (0, -.012, .01), bev=.004)
    profil([(0, .05), (0, -.075), (.03, -.07), (.16, -.03), (.19, -.015), (.19, .03), (.12, .06), (.02, .065)], .05, DRK, bev=.006)
    box(.052, .02, .02, MET, (0, -.045, .155))  # verrou de crosse
    cyl(.016, .1, MET, (0, .0, .2), seg=12)
    # boîte de culasse inférieure, puits de chargeur, chargeur courbe
    box(.046, .06, .2, MET2, (0, -.02, .34), bev=.004)
    box(.044, .06, .07, MET2, (0, -.075, .385), bev=.004)
    chargeur(.415, .355, -.09, .14, .035, '#25282d', larg=.03, base=CAOUT)
    # poignée pistolet striée, pontet, détente, sélecteur
    with repere((0, -.08, .245), (-15, 0, 0)):
        box(.032, .1, .045, CAOUT, (0, 0, 0), bev=.006)
        box(.033, .07, .004, '#101114', (0, -.005, .023), bev=0)
    arc(.028, .004, MET, 100, 260, (0, -.07, .3), (0, 0, 0))
    box(.006, .022, .008, MET, (0, -.06, .3), (-20, 0, 0), bev=0)
    box(.004, .012, .02, ACIER, (.026, -.01, .27), bev=0)
    # boîte supérieure, fenêtre d'éjection, levier d'armement, rail
    box(.05, .055, .27, MET2, (0, .035, .33), bev=.004)
    box(.003, .022, .06, NOIR, (-.026, .035, .35), bev=0)
    box(.008, .016, .03, ACIER, (-.027, .045, .29), bev=.001)
    box(.03, .012, .03, MET, (0, .06, .195), bev=.002)
    rail(.2, .465, .066)
    # garde-main M-LOK : corps, fentes, rails latéral et inférieur
    box(.058, .066, .3, DRK, (0, .025, .615), bev=.006)
    for z in (.5, .55, .6, .65, .7):
        for x in (.0295, -.0295): box(.002, .012, .03, NOIR, (x, .02, z), bev=0)
    rail(.47, .76, .066)
    rail(.62, .72, -.01, x=0, rz=180)
    # lampe tactique sur le côté gauche
    with repere((.045, .02, .7)):
        box(.012, .02, .03, NOIR, (-.008, 0, 0))
        cyl(.014, .07, '#1e2024', (.01, 0, .01), seg=12)
        cyl(.016, .01, '#cfe8ff', (.01, 0, .048), seg=12, bev=0)
    # poignée verticale (main gauche)
    cyl(.016, .075, CAOUT, (0, -.045, .47), (90, 0, 0), seg=10, r2=.014)
    # canon, guidon, cache-flamme à fentes
    cyl(.011, .13, MET, (0, .02, .825), seg=12)
    box(.012, .05, .016, MET, (0, .065, .75), bev=.002)
    box(.004, .016, .004, MET, (0, .1, .75), bev=0)
    cyl(.016, .055, NOIR, (0, .02, .9), seg=12)
    for a in range(0, 360, 90): box(.003, .004, .03, '#050505', (math.cos(math.radians(a)) * .016, .02 + math.sin(math.radians(a)) * .016, .905), (0, 0, a), bev=0)
    bouche(.9275, .016, .02)
    # viseur holographique
    with repere((0, .07, .3)):
        box(.04, .012, .075, NOIR, (0, .008, 0))
        box(.036, .045, .008, NOIR, (0, .035, -.03)); box(.036, .045, .008, NOIR, (0, .035, .03))
        box(.006, .045, .06, NOIR, (.017, .035, 0)); box(.006, .045, .06, NOIR, (-.017, .035, 0)); box(.04, .008, .066, NOIR, (0, .06, 0))
        box(.028, .035, .002, VERRE, (0, .036, .031), bev=0)
        box(.004, .004, .002, '#ff3030', (0, .036, .029), bev=0)
    # anneau de sangle
    arc(.01, .002, ACIER, 0, 360, (.03, -.02, .05), (0, 90, 0), seg=8, segt=4)

def pm():  # pistolet-mitrailleur type MP5
    # crosse rétractable : deux tiges et plaque
    box(.05, .09, .016, CAOUT, (0, -.01, .02), bev=.004)
    for x in (.02, -.02): cyl(.006, .12, ACIER, (x, .0, .085), seg=8)
    # boîte de culasse ronde, tube d'armement, tambour de hausse
    cyl(.027, .25, MET2, (0, .01, .27), seg=14)
    box(.05, .045, .25, MET2, (0, -.012, .27), bev=.004)
    cyl(.011, .2, MET, (0, .04, .38), seg=10)
    box(.01, .012, .04, ACIER, (.018, .04, .42), bev=.001)
    with repere((0, .05, .17)):
        cyl(.014, .02, NOIR, (0, 0, 0), (0, 90, 0), seg=10)
        box(.008, .02, .008, NOIR, (0, -.014, 0))
    rail(.17, .34, .04, larg=.018)
    # poignée, pontet, sélecteur
    with repere((0, -.07, .215), (-12, 0, 0)):
        box(.032, .095, .045, CAOUT, (0, 0, 0), bev=.006)
    arc(.025, .004, CAOUT, 100, 260, (0, -.06, .262))
    box(.016, .014, .016, ACIER, (.026, -.02, .235), bev=.001)
    # chargeur courbé vers l'avant
    chargeur(.35, .315, -.03, .14, .05, MET, larg=.024)
    # garde-main en tulipe, guidon à anneau, canon
    box(.052, .05, .1, CAOUT, (0, -.01, .43), bev=.008)
    for z in (.4, .42, .44, .46): box(.054, .006, .004, NOIR, (0, -.035, z), bev=0)
    arc(.016, .003, MET, 0, 360, (0, .05, .46), (0, 90, 0), seg=10, segt=4)
    box(.004, .025, .006, MET, (0, .04, .46), bev=0)
    cyl(.01, .06, MET, (0, .01, .5), seg=10)
    cyl(.014, .02, NOIR, (0, .01, .525), seg=10)
    bouche(.536, .014, .01)
    # lampe intégrée sous le garde-main
    cyl(.012, .05, NOIR, (0, -.045, .45), seg=10); cyl(.013, .006, '#cfe8ff', (0, -.045, .477), seg=10, bev=0)

def ak():  # fusil d'assaut type AK, bois
    # crosse en bois effilée, plaque de couche
    box(.044, .11, .02, DRK, (0, -.035, .01), bev=.003)
    profil([(.008, .04), (.008, -.09), (.05, -.085), (.21, -.035), (.21, .03), (.06, .045)], .044, WOOD, bev=.007)
    profil([(.02, -.01), (.02, -.02), (.19, .0), (.19, .008)], .045, WOOD2, bev=0)  # veine du bois
    # boîte de culasse, couvercle nervuré, levier d'armement, sélecteur
    box(.05, .07, .27, MET2, (0, 0, .335), bev=.004)
    box(.046, .022, .26, MET, (0, .045, .33), bev=.005)
    for z in (.24, .3, .36, .42): box(.047, .004, .004, NOIR, (0, .056, z), bev=0)
    box(.012, .012, .03, ACIER, (-.03, .02, .44), bev=.002)
    box(.003, .04, .09, ACIER, (-.026, .0, .3), (0, 0, 0), bev=0)
    # poignée bois, pontet, détente
    with repere((0, -.075, .255), (-18, 0, 0)):
        box(.032, .1, .042, WOOD, (0, 0, 0), bev=.007)
    arc(.03, .004, MET, 100, 255, (0, -.05, .3))
    # chargeur banane : segments de plus en plus inclinés vers l'avant
    chargeur(.43, .36, -.035, .2, .1, MET, larg=.028, n=10)
    for i in range(1, 5): t = i / 5; box(.03, .004, .05, '#1f2329', (0, -.035 - .2 * t, .395 + .1 * .92 * t * t), (math.degrees(math.atan(.2 * t)) * 1.6, 0, 0), bev=0)
    # garde-main bois inférieur et supérieur (tube de gaz), bloc de gaz, hausse
    box(.058, .062, .19, WOOD, (0, -.008, .56), bev=.008)
    for z in (.5, .53, .56, .59, .62): box(.06, .004, .006, WOOD2, (0, -.03, z), bev=0)
    cyl(.016, .14, WOOD, (0, .043, .55), seg=10)
    cyl(.012, .1, MET, (0, .043, .66), seg=10)
    box(.04, .045, .03, MET, (0, .025, .665), bev=.003)
    box(.03, .015, .05, MET, (0, .055, .47), bev=.002)  # hausse
    # canon, baguette, guidon, frein de bouche oblique
    cyl(.011, .25, MET, (0, .01, .76), seg=12)
    cyl(.004, .24, ACIER, (0, -.012, .74), seg=6)
    with repere((0, .03, .815)):
        box(.012, .03, .016, MET, (0, 0, 0), bev=.002); box(.004, .022, .004, MET, (0, .02, 0), bev=0)
    cyl(.015, .04, MET, (0, .01, .9), seg=12)
    box(.022, .008, .01, '#050505', (0, .021, .905), (0, 0, 0), bev=0)
    bouche(.92, .015, .01)
    arc(.012, .002, ACIER, 0, 360, (0, -.03, .62), (0, 90, 0), seg=8, segt=4)

def pompe():  # fusil à pompe type Remington 870 police
    box(.044, .12, .02, CAOUT, (0, -.03, .01), bev=.005)
    profil([(.01, .04), (.01, -.09), (.06, -.085), (.21, -.03), (.21, .035), (.06, .045)], .045, DRK, bev=.007)
    with repere((0, -.08, .225), (-18, 0, 0)): box(.032, .09, .04, DRK, bev=.006)
    # boîte de culasse, fenêtre d'éjection, porte-cartouches latéral
    box(.052, .085, .2, MET2, (0, 0, .31), bev=.005)
    box(.003, .03, .07, NOIR, (-.027, .012, .31), bev=0)
    with repere((.028, -.005, .31)):
        box(.006, .045, .13, CAOUT, (0, 0, 0), bev=.002)
        for i in range(5):
            cyl(.009, .045, ROUGE, (.008, .0, -.052 + i * .026), (90, 0, 0), seg=8, bev=0)
            cyl(.0095, .01, LAITON, (.008, -.02, -.052 + i * .026), (90, 0, 0), seg=8, bev=0)
    arc(.03, .004, MET, 100, 260, (0, -.045, .28))
    # canon, tube magasin, bague, guidon
    cyl(.016, .55, MET, (0, .02, .675), seg=12)
    cyl(.0135, .43, MET2, (0, -.024, .615), seg=12)
    box(.02, .055, .02, MET, (0, -.002, .82), bev=.002)
    sphere(.005, '#e0e0e0', (0, .04, .94))
    bouche(.951, .016, .02)
    # pompe à rainures (main gauche)
    box(.064, .066, .17, CAOUT, (0, -.02, .5), bev=.008)
    for z in range(9): box(.066, .062, .005, '#101114', (0, -.02, .43 + z * .017), bev=0)
    # lampe sous la pompe
    cyl(.013, .05, NOIR, (0, -.065, .53), seg=10); cyl(.014, .006, '#cfe8ff', (0, -.065, .557), seg=10, bev=0)

def pompe_scie():  # fusil juxtaposé à canons sciés
    profil([(.095, .03), (.11, -.02), (.04, -.115), (.0, -.11), (.012, -.08), (.06, -.01), (.07, .03)], .04, WOOD, bev=.007)
    for k in range(3): box(.042, .012, .03, '#2a2a2a', (0, -.05 - k * .02, .055 - k * .013), (-55, 0, 0), bev=0)  # ruban adhésif
    box(.05, .075, .16, MET2, (0, 0, .17), bev=.005)
    box(.003, .03, .1, GOLD2, (.026, .0, .17), bev=0)  # gravure
    box(.012, .014, .025, MET, (0, .045, .11), (-20, 0, 0), bev=.002)  # clé d'ouverture
    for x in (.0175, -.0175): box(.01, .02, .02, MET, (x, .045, .1), (-25, 0, 0), bev=.002)  # chiens
    arc(.026, .004, MET, 100, 260, (0, -.05, .14))
    for x in (.017, -.017):
        cyl(.016, .3, MET, (x, .012, .4), seg=12)
        bouche(.551, .02, .012, x)
    box(.018, .006, .3, MET, (0, .03, .4), bev=0)  # bande ventilée
    box(.06, .04, .14, WOOD, (0, -.026, .35), bev=.008)
    box(.062, .004, .1, WOOD2, (0, -.026, .35), bev=0)
    for x in (.017, -.017): cyl(.0185, .012, ACIER, (x, .012, .545), seg=12, bev=0)  # coupe à la scie

def precision():  # fusil de précision à verrou, olive
    box(.05, .13, .02, CAOUT, (0, -.02, .01), bev=.005)
    profil([(.01, .05), (.01, -.085), (.06, -.09), (.2, -.06), (.24, -.03), (.28, -.03), (.28, .025), (.18, .03), (.12, .045), (.05, .05)], .052, OLIVE, bev=.008)
    for x in (.0262, -.0262): profil([(.13, -.01), (.2, -.035), (.21, -.01), (.15, .01)], .002, OLIVE2, x=x, bev=0)  # creux de la crosse
    box(.04, .03, .1, OLIVE2, (0, .07, .1), bev=.006)  # appui-joue réglable
    for x in (.012, -.012): cyl(.004, .03, ACIER, (x, .055, .1), (90, 0, 0), seg=6, bev=0)
    with repere((0, -.09, .28), (-15, 0, 0)): box(.035, .1, .045, OLIVE, bev=.008)
    arc(.028, .004, MET, 100, 260, (0, -.055, .33))
    # boîte de culasse, levier de culasse à boule, chargeur
    cyl(.025, .26, MET2, (0, .0, .4), seg=14)
    box(.052, .03, .26, OLIVE, (0, -.025, .4), bev=.005)
    with repere((-.025, .005, .33), (0, 0, -60)):
        cyl(.005, .05, ACIER, (0, .0, 0), (0, 90, 0), seg=8); sphere(.011, ACIER, (-.026, 0, 0))
    box(.035, .05, .07, NOIR, (0, -.055, .4), bev=.004)
    rail(.29, .5, .03)
    # lunette : tube, cloches, tourelles, objectif bleuté, colliers
    with repere((0, .075, 0)):
        cyl(.016, .22, NOIR, (0, 0, .39), seg=14)
        cyl(.028, .07, NOIR, (0, 0, .245), seg=14, r2=.018)
        cyl(.03, .002, VERRE, (0, 0, .209), seg=14, bev=0)
        cyl(.019, .09, NOIR, (0, 0, .54), seg=14, r2=.032)
        cyl(.033, .02, NOIR, (0, 0, .595), seg=14)
        cyl(.029, .002, VERRE, (0, 0, .606), seg=14, bev=0)
        cyl(.012, .022, NOIR, (0, .022, .39), (90, 0, 0), seg=12); cyl(.012, .022, NOIR, (.022, 0, .39), (0, 90, 0), seg=12)
        for z in (.33, .45): box(.04, .05, .018, MET, (0, -.03, z), bev=.003)
    # canon lourd cannelé, frein de bouche, bipied replié
    cyl(.014, .5, MET, (0, .0, .78), seg=12)
    for a in range(0, 360, 60): box(.004, .004, .3, NOIR, (math.cos(math.radians(a)) * .0135, math.sin(math.radians(a)) * .0135, .72), (0, 0, a), bev=0)
    box(.04, .03, .06, DRK, (0, .0, 1.05), bev=.004)
    for x in (.0205, -.0205): box(.002, .02, .015, '#050505', (x, 0, 1.05), bev=0)
    bouche(1.081, .016)
    box(.05, .02, .03, NOIR, (0, -.035, .6), bev=.003)
    for x in (.024, -.024): cyl(.006, .22, ACIER, (x, -.045, .72), seg=8)

def chasse():  # carabine de chasse à lunette, bois
    box(.046, .12, .02, '#3a2a1a', (0, -.035, .01), bev=.005)
    profil([(.01, .045), (.01, -.1), (.05, -.095), (.22, -.04), (.27, -.03), (.27, .02), (.13, .03), (.07, .055), (.03, .055)], .046, WOOD, bev=.008)
    profil([(.03, .04), (.06, .04), (.2, .0), (.19, -.005)], .047, WOODC, bev=0)  # veine claire
    with repere((0, -.08, .27), (-20, 0, 0)): box(.032, .08, .04, WOOD, bev=.008)
    arc(.026, .004, GOLD2, 100, 260, (0, -.05, .31))
    cyl(.022, .22, MET2, (0, .0, .37), seg=14)
    box(.046, .03, .2, WOOD, (0, -.03, .37), bev=.006)
    with repere((-.024, .0, .3), (0, 0, -40)):
        cyl(.004, .045, ACIER, (0, 0, 0), (0, 90, 0), seg=8); sphere(.01, ACIER, (-.024, 0, 0))
    box(.058, .05, .23, WOOD, (0, -.028, .56), bev=.009)
    for z in (.5, .53, .56): box(.06, .03, .004, WOOD2, (0, -.03, z), bev=0)  # quadrillage
    with repere((0, .065, 0)):
        cyl(.014, .2, NOIR, (0, 0, .37), seg=12)
        cyl(.022, .05, NOIR, (0, 0, .25), seg=12, r2=.015); cyl(.02, .002, VERRE, (0, 0, .224), seg=12, bev=0)
        cyl(.016, .07, NOIR, (0, 0, .5), seg=12, r2=.026); cyl(.024, .002, VERRE, (0, 0, .536), seg=12, bev=0)
        cyl(.01, .016, GOLD2, (0, .018, .37), (90, 0, 0), seg=10)
        for z in (.31, .43): box(.03, .04, .015, MET, (0, -.025, z), bev=.003)
    cyl(.012, .46, MET, (0, .01, .72), seg=12, r2=.01)
    bouche(.951, .012, .01)
    arc(.012, .002, ACIER, 0, 360, (0, -.06, .6), (0, 90, 0), seg=8, segt=4)
    arc(.012, .002, ACIER, 0, 360, (0, -.09, .1), (0, 90, 0), seg=8, segt=4)

def mitrailleuse():  # mitrailleuse légère type M249
    box(.05, .12, .022, CAOUT, (0, -.02, .01), bev=.005)
    box(.055, .11, .18, MET, (0, -.015, .1), bev=.008)
    box(.04, .035, .14, DRK, (0, .05, .1), bev=.006)
    with repere((0, -.1, .28), (-15, 0, 0)): box(.036, .1, .046, CAOUT, bev=.007)
    arc(.03, .0045, MET, 100, 260, (0, -.06, .32))
    # boîte de culasse, couvercle d'alimentation avec rail, poignée de transport
    box(.08, .12, .36, MET2, (0, 0, .38), bev=.006)
    box(.075, .03, .22, MET, (0, .075, .32), bev=.005)
    rail(.22, .43, .092, larg=.02)
    for z in (.26, .32, .38): box(.082, .006, .006, NOIR, (0, .03, z), bev=0)
    box(.01, .04, .04, ACIER, (-.045, .03, .48), bev=.002)
    with repere((0, .11, .58)):
        box(.016, .03, .016, MET, (0, -.02, -.06)); box(.016, .03, .016, MET, (0, -.02, .06)); box(.02, .016, .14, CAOUT, (0, 0, 0), bev=.004)
    # caisse de munitions, bande de cartouches qui entre dans l'arme
    box(.13, .13, .15, OLIVE, (.08, -.09, .38), bev=.008)
    box(.132, .02, .152, OLIVE2, (.08, -.025, .38), bev=.004)
    box(.03, .008, .06, ACIER, (.15, -.09, .38), bev=.001)
    for i in range(6):
        with repere((.05 - i * .006, -.02 + i * .016, .38)):
            cyl(.006, .03, LAITON, (0, 0, 0), (0, 90, 0), seg=6, bev=0); box(.006, .012, .016, NOIR, (0, 0, 0), bev=0)
    # canon lourd, garde-main ajouré, cache-flamme, bipied
    box(.065, .075, .16, DRK, (0, .0, .63), bev=.006)
    for z in (.58, .61, .64, .67): box(.067, .02, .008, NOIR, (0, .012, z), bev=0)
    cyl(.018, .3, MET, (0, .01, .86), seg=12)
    box(.014, .05, .018, MET, (0, .045, .96), bev=.002)
    cyl(.02, .06, NOIR, (0, .01, 1.03), seg=12)
    bouche(1.061, .02, .01)
    with repere((0, -.03, .78)):
        box(.03, .02, .03, MET)
        for x in (.022, -.022): cyl(.007, .25, ACIER, (x, -.005, .12), seg=8)
        for x in (.022, -.022): box(.012, .01, .02, CAOUT, (x, -.005, .25), bev=.002)

def pistolet():  # pistolet de service type Glock
    with repere((0, -.03, -.004), (-15, 0, 0)):
        box(.03, .115, .046, CAOUT, (0, 0, 0), bev=.006)
        for y in (-.03, -.015, 0, .015): box(.032, .004, .03, '#101114', (0, y, .0), bev=0)
        box(.032, .012, .048, NOIR, (0, -.054, .002), bev=.003)  # talon du chargeur
    box(.028, .022, .16, CAOUT, (0, .012, .06), bev=.004)  # carcasse
    arc(.02, .0035, CAOUT, 95, 250, (0, .0, .055))
    box(.005, .018, .006, MET, (0, -.005, .055), (-15, 0, 0), bev=0)
    box(.024, .006, .03, NOIR, (0, .002, .12), bev=0)  # rail accessoire
    # culasse avec stries arrière, fenêtre d'éjection, organes de visée
    box(.03, .033, .19, MET2, (0, .037, .07), bev=.005)
    for z in (-.015, -.005, .005): box(.031, .028, .003, NOIR, (0, .037, z), bev=0)
    box(.002, .012, .03, NOIR, (-.0155, .045, .07), bev=0)
    box(.022, .008, .008, NOIR, (0, .057, -.015), bev=.001); box(.006, .008, .008, NOIR, (0, .057, .155), bev=.001)
    box(.003, .003, .002, '#f2f2f2', (0, .058, .1595), bev=0)
    bouche(.1655, .012, .035)

def revolver_or():  # revolver doré du chef de gang
    with repere((0, -.032, -.004), (-20, 0, 0)):
        box(.03, .11, .048, WOOD2, (0, 0, 0), bev=.008)
        sphere(.006, GOLD, (.016, .0, .0)); sphere(.006, GOLD, (-.016, .0, .0))
    box(.032, .045, .07, GOLD, (0, .02, .035), bev=.005)  # carcasse
    arc(.022, .0035, GOLD, 100, 255, (0, -.002, .045))
    box(.005, .02, .006, GOLD2, (0, -.002, .045), (-15, 0, 0), bev=0)
    box(.008, .022, .016, GOLD2, (0, .05, -.002), (-35, 0, 0), bev=.002)  # chien
    # barillet cannelé
    cyl(.026, .05, GOLD, (0, .02, .08), seg=12)
    for a in range(0, 360, 60): box(.005, .006, .042, GOLD2, (math.cos(math.radians(a)) * .025, .02 + math.sin(math.radians(a)) * .025, .08), (0, 0, a), bev=0)
    # canon à bande ventilée, éjecteur, guidon
    cyl(.012, .17, GOLD, (0, .03, .19), seg=12)
    box(.01, .012, .17, GOLD, (0, .045, .19), bev=.002)
    cyl(.006, .12, GOLD2, (0, .012, .165), seg=8)
    box(.006, .018, .012, GOLD, (0, .056, .27), bev=.001)
    bouche(.2755, .012, .03)

def taser():  # pistolet à impulsion électrique
    with repere((0, -.04, 0), (-15, 0, 0)): box(.03, .1, .045, '#1d1f24', bev=.006)
    box(.036, .045, .15, '#f4d35e', (0, .03, .07), bev=.006)
    box(.038, .05, .04, '#222', (0, .03, .16), bev=.004)
    for x in (.009, -.009): box(.008, .008, .004, '#ffef8a', (x, .03, .181), bev=0)
    box(.012, .012, .02, '#222', (0, -.005, .13), bev=.002)
    cyl(.004, .003, '#ff2020', (0, -.005, .1415), seg=8, bev=0)
    arc(.02, .0035, '#1d1f24', 95, 250, (0, .0, .05))

ARMES = { 'carabine': carabine, 'pm': pm, 'ak': ak, 'pompe': pompe, 'pompe_scie': pompe_scie, 'precision': precision,
          'chasse': chasse, 'mitrailleuse': mitrailleuse, 'pistolet': pistolet, 'revolver_or': revolver_or, 'taser': taser }

# ---------- export ----------
def exporter(nom, coll):
    dg = bpy.context.evaluated_depsgraph_get()
    palette, pos, col = [], [], []
    for ob in coll.objects:
        ev = ob.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
        hexa = ob.data.materials[0].name
        if hexa not in palette: palette.append(hexa)
        ci = palette.index(hexa); M = ob.matrix_world
        for t in me.loop_triangles:
            for i in t.vertices:
                v = M @ me.vertices[i].co; pos.extend((round(v.x, 5), round(v.y, 5), round(v.z, 5)))
            col.append(ci)
        ev.to_mesh_clear()
    os.makedirs(SORTIE, exist_ok=True)
    with open(os.path.join(SORTIE, nom + '.json'), 'w') as f: json.dump({ 'source': 'tools/blender/armes.py (Blender %s)' % bpy.app.version_string, 'palette': palette, 'pos': pos, 'couleur': col }, f, separators=(',', ':'))
    return len(col)

def vider():
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    for c in list(bpy.data.collections): bpy.data.collections.remove(c)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)

vider()
total = 0
colls = {}
for nom, fab in ARMES.items():
    COLL = bpy.data.collections.new(nom); bpy.context.scene.collection.children.link(COLL); colls[nom] = COLL
    fab()
    n = exporter(nom, COLL); total += n
    print('arme %-13s %5d triangles' % (nom, n))
print('total : %d triangles' % total)

# ---------- planches d'aperçu (Workbench) ----------
if APERCU:
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'BOTH'
    sh.show_object_outline = True; sh.object_outline_color = (0, 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = 1800, 1000; sc.render.film_transparent = False
    sc.world = sc.world or bpy.data.worlds.new('monde')
    sc.display.shading.background_type = 'VIEWPORT'; sh.background_color = (.16, .18, .22)
    # disposition : une arme par ligne, en deux colonnes
    noms = list(ARMES);
    for i, nom in enumerate(noms):
        col, lig = i % 2, i // 2
        for ob in colls[nom].objects: ob.location = (0, -lig * .32, col * 1.3)
    cam_d = bpy.data.cameras.new('cam'); cam_d.type = 'ORTHO'; cam_d.ortho_scale = 3.1
    cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
    def viser(pos, cible):
        z = (Vector(pos) - Vector(cible)).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x)
        m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = Vector(pos); cam.matrix_world = m
    os.makedirs(os.path.join(ICI, 'apercus'), exist_ok=True)
    centre = (0, -.62, 1.0)
    for vue, pos in (('cote_droit', (-3, -.62, 1.0)), ('cote_gauche', (3, -.62, 1.0)), ('trois_quarts', (-2.2, .6, -.6))):
        viser(pos, centre); sc.render.filepath = os.path.join(ICI, 'apercus', vue + '.png'); bpy.ops.render.render(write_still=True)
    print('aperçus écrits dans', os.path.join(ICI, 'apercus'))
