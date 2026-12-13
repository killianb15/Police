# Retravaille les personnages dans Blender : chaque pièce d'origine (tools/blender/persos_source/<id>.json, écrit par
# tools/modeles3d/persos_export.mjs) est soudée puis chanfreinée, et des détails sont modélisés par-dessus
# (boucles, coutures, poches, lacets, semelles crantées, rails de casque, coudières, montres, revers de veste…).
# Usage : "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup --python tools/blender/persos.py [-- apercu]
# Sortie : tools/modeles3d/persos_blender/<id>.json  { palette: [[hex, matière|null]], os: { nom: { indice: [x,y,z,…] } } }
# Toutes les coordonnées sont celles du jeu (Y en haut, le personnage regarde +Z), dans le repère de chaque os au repos.
import bpy, bmesh, json, os, sys, math, glob
from mathutils import Matrix, Vector

ICI = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ICI, 'persos_source')
OUT = os.path.normpath(os.path.join(ICI, '..', 'modeles3d', 'persos_blender'))
APERCU = 'apercu' in sys.argv
DEG = math.pi / 180

def shade(h, p):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    n = int(h, 16); r, g, b = n >> 16, (n >> 8) & 255, n & 255
    f = lambda v: max(0, min(255, round(v * (1 + p / 100) if p < 0 else v + (255 - v) * p / 100)))
    return '#%02x%02x%02x' % (f(r), f(g), f(b))

def norm(h):
    h = h.lower()
    return '#' + ''.join(c * 2 for c in h[1:]) if len(h) == 4 else h

def rot(r):  # convention three.js : Euler 'XYZ' en degrés, M = Rx·Ry·Rz
    return Matrix.Rotation(r[0] * DEG, 4, 'X') @ Matrix.Rotation(r[1] * DEG, 4, 'Y') @ Matrix.Rotation(r[2] * DEG, 4, 'Z')

class Perso:
    def __init__(self, d):
        self.d = d; self.s = d['spec']; self.pieces = []  # {os, col, mat, bm}
    def ajouter(self, os_, col, mat, bm): self.pieces.append({'os': os_, 'col': norm(col), 'mat': mat, 'bm': bm})
    def box(self, os_, w, h, d, col, p, r=(0, 0, 0), mat=None):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(p) @ rot(r) @ Matrix.Diagonal((w, h, d, 1)), verts=bm.verts)
        self.ajouter(os_, col, mat, bm)
    def cyl(self, os_, rh, rb, h, col, p, r=(0, 0, 0), seg=8, mat=None):  # axe Y, comme CylinderGeometry
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=rb, radius2=rh, depth=h)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(p) @ rot(r) @ Matrix.Rotation(-90 * DEG, 4, 'X'), verts=bm.verts)
        self.ajouter(os_, col, mat, bm)
    def boule(self, os_, rayon, col, p, ech=(1, 1, 1), mat=None):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=rayon)
        bmesh.ops.transform(bm, matrix=Matrix.Translation(p) @ Matrix.Diagonal((*ech, 1)), verts=bm.verts)
        self.ajouter(os_, col, mat, bm)

# ---------- pièces d'origine ----------
def importer(P):
    for pc in P.d['pieces']:
        bm = bmesh.new(); pos = pc['pos']
        for t in range(0, len(pos), 9):
            vs = [bm.verts.new((pos[t + 3 * k], pos[t + 3 * k + 1], pos[t + 3 * k + 2])) for k in range(3)]
            try: bm.faces.new(vs)
            except ValueError: pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6)
        P.ajouter(pc['os'], pc['couleur'], None, bm)

def recolorer(P, os_, avant, apres, mat):
    for pc in P.pieces:
        if pc['os'] == os_ and pc['col'] == norm(avant): pc['col'] = norm(apres); pc['mat'] = mat

# ---------- détails ----------
def details(P):
    s = P.s; sc = s['sc']; camp = s['camp']; ident = s['id']
    tenue, pants, bottes = s['tenue'], s['pantalon'], s['bottes']
    manche = s.get('manche') or tenue; gants = s.get('gants') or s['peau']; gilet = s.get('gilet')
    police, ennemi, civil = camp == 'police', camp == 'ennemi', camp == 'civil'
    costume = s.get('cravate') and ident in ('directeur', 'chef_gang')
    jean = not police and not costume
    metal = '#d4af37' if ident == 'chef_gang' else '#9aa1aa'
    B, C = P.box, P.cyl

    # --- ceinture : boucle, passants ; poches et coutures du pantalon ---
    B('hanches', .05, .034, .012, metal, (0, .08, .118), mat='metal')
    B('hanches', .028, .014, .006, '#2a2c30', (0, .08, .124), mat='metal')
    for x in (-.1 * sc, .1 * sc):
        B('hanches', .014, .05, .008, shade(pants, -12), (x, .07, .116), mat='tissu')
        B('hanches', .014, .05, .008, shade(pants, -12), (x, .07, -.116), mat='tissu')
    if jean or costume:
        for x in (-1, 1):
            B('hanches', .075, .007, .005, shade(pants, 22), (x * .11 * sc, .025, .111), (0, 0, x * -38), mat='jean')
            B('hanches', .08, .075, .006, shade(pants, -14), (x * .075, -.01, -.112), mat='jean')
            B('hanches', .082, .006, .007, shade(pants, 22), (x * .075, .027, -.113), mat='jean')
        B('hanches', .006, .085, .005, shade(pants, 18), (.018, -.01, .111), mat='jean')
    # couture extérieure des jambes, poche cargo (police)
    for c, x in (('G', 1), ('D', -1)):
        B('cuisse_' + c, .006, .36, .006, shade(pants, 16 if jean else -22), (x * .073 * sc, -.22, 0), (0, 0, -x * 3), mat='jean' if jean else 'tissu')
        B('tibia_' + c, .006, .27, .006, shade(pants, 16 if jean else -22), (x * .055 * sc, -.15, 0), (0, 0, -x * 2.3), mat='jean' if jean else 'tissu')
    if police:
        B('cuisse_G', .03, .12, .11, shade(pants, -10), (.082 * sc, -.2, 0), (0, 0, -3), mat='tissu')
        B('cuisse_G', .036, .028, .116, shade(pants, -22), (.085 * sc, -.135, 0), (0, 0, -3), mat='tissu')
        B('cuisse_G', .008, .012, .03, '#9aa1aa', (.1 * sc, -.14, 0), mat='metal')

    # --- chaussures : semelle crantée, bout renforcé, languette et lacets, col de la tige ---
    semelle = shade(bottes, -25)
    if ennemi: recolorer(P, 'pied_G', semelle, '#d6d4cc', 'caoutchouc'); recolorer(P, 'pied_D', semelle, '#d6d4cc', 'caoutchouc')
    else: recolorer(P, 'pied_G', semelle, semelle, 'caoutchouc'); recolorer(P, 'pied_D', semelle, semelle, 'caoutchouc')
    lacet = '#f1f1ee' if ennemi else '#2a2b2f'
    cran = '#a9a7a0' if ennemi else shade(bottes, -50)
    for c in ('G', 'D'):
        pd = 'pied_' + c
        B(pd, .126, .011, .286, shade(bottes, -42) if not ennemi else '#c4c2ba', (0, -.022, .055), mat='caoutchouc')
        for z in (-.07, -.03, .01, .05, .09, .13, .17):
            B(pd, .126, .012, .018, cran, (0, -.055, z), mat='caoutchouc')
        B(pd, .114, .05, .05, shade(bottes, 12), (0, -.006, .152), mat='cuir')
        B(pd, .045, .01, .13, shade(bottes, 8), (0, .037, .1), (-4, 0, 0), mat='cuir')
        for z in (.06, .09, .12):
            B(pd, .064, .008, .012, lacet, (0, .043, z), (0, 18, 0), mat='tissu'); B(pd, .064, .008, .012, lacet, (0, .043, z + .004), (0, -18, 0), mat='tissu')
        B(pd, .104, .022, .085, shade(bottes, -30), (0, -.012, -.055), mat='caoutchouc')  # talon
        tb = 'tibia_' + c
        if civil:
            C(tb, .057, .057, .02, shade(pants, -12), (0, -.268, 0), seg=10, mat='tissu')  # ourlet du pantalon
        else:
            C(tb, .071, .071, .022, shade(bottes, -15), (0, -.266, 0), seg=10, mat='cuir')
            B(tb, .036, .13, .01, shade(bottes, 8), (0, -.34, .062), mat='cuir')
            for k in range(4): B(tb, .05, .007, .012, lacet, (0, -.29 - k * .03, .066), mat='tissu')
        if police:  # genouillère : nervures
            for y in (-.005, -.05): B(tb, .1, .012, .012, '#2a2b30', (0, y, .1), mat='polymere')
            B(tb, .135, .014, .135, '#141518', (0, -.07, .005), mat='sangle')

    # --- mains : jointures ou doigts séparés, poignets ---
    for c, x in (('G', 1), ('D', -1)):
        mn, ab = 'main_' + c, 'avantbras_' + c
        if civil:
            for dx in (-.0175, 0, .0175): B(mn, .003, .047, .048, shade(s['peau'], -18), (dx, -.1, .018), (25, 0, 0), mat='peau')
        else:
            B(mn, .074, .016, .02, '#2a2d33' if police else shade(gants, 15), (0, -.085, .043), (25, 0, 0), mat='polymere' if police else 'cuir')
            B(mn, .08, .02, .056, shade(gants, -20), (0, -.012, .005), mat='cuir')
        # poignet de manche
        C(ab, .049, .049, .022, '#f4f6f8' if costume else shade(manche, -14), (0, -.25, 0), seg=8, mat='tissu')
        if police:  # coudière
            B(ab, .08, .07, .03, '#1b1b1f', (0, -.005, -.05), mat='polymere')
            B(ab, .086, .014, .07, '#141518', (0, -.035, -.02), mat='sangle')
    # montre au poignet gauche
    if ident in ('chef', 'negociateur', 'directeur', 'chef_gang', 'employe', 'braqueur_fusil', 'vigile'):
        bracelet = '#d4af37' if ident == 'chef_gang' else '#222326' if not civil else '#6b4423'
        C('avantbras_G', .051, .051, .016, bracelet, (0, -.272, 0), seg=10, mat='metal' if ident == 'chef_gang' else 'cuir')
        B('avantbras_G', .01, .028, .028, '#c9ccd1' if ident != 'chef_gang' else '#d4af37', (.052, -.272, 0), mat='metal')
    if police:  # poche de manche droite
        B('bras_D', .016, .07, .06, shade(manche, -12), (-.066 * sc, -.1, 0), (0, 0, 2), mat='tissu')
        B('bras_D', .018, .02, .062, shade(manche, -24), (-.067 * sc, -.065, 0), (0, 0, 2), mat='tissu')

    # --- torse ---
    zt = .12 * sc + .001  # devant de la tenue
    if gilet:
        zg = .145 * sc
        for y in (-.095, -.065, -.035): B('torse', .4 * sc, .012, .006, shade(gilet, -28), (0, y, zg + .003), mat='sangle')  # MOLLE devant
        for y in (.1, .13, .16): B('torse', .38 * sc, .012, .006, shade(gilet, -28), (0, y, -zg - .003), mat='sangle')  # MOLLE dos
        for x in (-1, 1): B('torse', .006, .2, .2 * sc, shade(gilet, -12), (x * (.23 * sc + .003), -.02, 0), mat='sangle')  # rabats latéraux
        B('torse', .1, .022, .03, shade(gilet, -32), (0, .268, -zg + .01), mat='sangle')  # poignée d'extraction
        if police: C('torse', .006, .006, .08, '#111111', (.165, .22, .16 * sc), seg=5, mat='polymere')  # antenne de la radio
    elif s.get('capuche'):  # sweat à capuche : poche kangourou, cordons
        B('colonne', .22, .1, .008, shade(tenue, -10), (0, .04, .1 * sc + .004), mat='tissu')
        B('colonne', .22, .008, .01, shade(tenue, -22), (0, .09, .1 * sc + .005), mat='tissu')
        for x in (-.035, .035):
            C('torse', .004, .004, .13, '#e8e8e8', (x, .19, .125), seg=4, mat='tissu')
            B('torse', .012, .02, .012, '#bdbdbd', (x, .12, .126), mat='polymere')
    elif ennemi and not costume:  # blouson : fermeture éclair, col
        B('torse', .007, .3, .005, '#8a8f96', (0, .12, zt + .002), mat='metal')
        B('colonne', .007, .26, .005, '#8a8f96', (0, .1, .1 * sc + .003), mat='metal')
        for x in (-1, 1): B('torse', .07, .05, .03, shade(tenue, -14), (x * .065, .285, .075), (-15, 0, -x * 10), mat='tissu')
        B('colonne', .3 * sc, .025, .2 * sc + .01, shade(tenue, -16), (0, -.02, 0), mat='tissu')  # bas élastique
    if costume:  # veste : revers, boutons
        for x in (-1, 1): B('torse', .06, .22, .008, shade(tenue, -18), (x * .07, .13, zt + .003), (0, 0, x * 12), mat='tissu')
        for y in (.06, .14): B('colonne', .016, .016, .006, '#1a1a1a', (0, y, .1 * sc + .004), mat='polymere')
    if civil and not costume:  # chemise / chemisier : boutons, col
        for y in (.0, .07, .14): B('colonne', .012, .012, .005, shade(tenue, -25), (0, y, .1 * sc + .003), mat='polymere')
        if not s.get('cravate'):
            for x in (-1, 1): B('torse', .07, .04, .01, shade(tenue, -8), (x * .045, .27, .1), (-20, 0, -x * 25), mat='tissu')
    if ident == 'vigile':  # épaulettes, poche de poitrine
        for x in (-1, 1): B('torse', .1, .012, .05, shade(tenue, -22), (x * .18, .272, 0), mat='tissu')
        B('torse', .08, .07, .006, shade(tenue, -10), (-.1, .12, zt + .003), mat='tissu')
        B('torse', .082, .02, .008, shade(tenue, -20), (-.1, .155, zt + .004), mat='tissu')
    if ident == 'chef_gang':  # chaîne en or bien visible
        for i in range(-4, 5):
            if abs(i) < 1: continue
            t = abs(i) / 4; B('torse', .014, .014, .01, '#d4af37', (math.copysign(.03 + .05 * t, i), .22 - .14 * (1 - t), zt + .006), (0, 0, 45), mat='metal')
        B('torse', .03, .035, .01, '#d4af37', (0, .07, zt + .02), (0, 0, 45), mat='metal')

    # --- tête ---
    tete = s.get('tete')
    if tete in ('casque', 'casque_lourd', 'casque_medic', 'casque_lampe', 'casque_cagoule'):
        lourd = tete in ('casque_lourd', 'casque_cagoule'); r, base = (.152, .2) if lourd else (.138, .195)
        col = s.get('casque') or ('#141518' if tete == 'casque_cagoule' else '#232a36' if tete == 'casque_lourd' else '#2b3446')
        for x in (-1, 1):
            B('tete', .012, .018, .13, shade(col, -25), (x * (r + .004), base + .012, -.01), mat='polymere')  # rails latéraux
            for z in (-.05, 0, .05): B('tete', .014, .008, .006, shade(col, -40), (x * (r + .006), base + .012, z), mat='polymere')
            B('tete', .008, .1, .012, '#141518', (x * .106, .12, .04), (-10, 0, x * 16), mat='sangle')  # jugulaire
        a = 24; B('tete', .065, .045, .012, shade(col, 14), (0, base + .045, -(r * 1.08 * .91) - .004), (a, 0, 0), mat='sangle')  # velcro arrière
        if tete != 'casque':  # support de vision nocturne
            B('tete', .05, .036, .016, '#1b1c1f', (0, base + .09, r * 1.08 * .6), (-55, 0, 0), mat='metal')
            B('tete', .02, .02, .03, '#2a2b30', (0, base + .07, r * 1.08 * .72 + .01), (-40, 0, 0), mat='metal')
    elif tete in ('casquette', 'casquette_inv'):
        col = s.get('casque') or ('#3d4a32' if tete == 'casquette_inv' else '#1f2740')
        B('tete', .02, .012, .02, shade(col, -22), (0, .296, 0), mat='tissu')
        for x in (-1, 1): B('tete', .006, .07, .11, shade(col, -15), (x * .03, .27, 0), (0, 0, x * -12), mat='tissu')
    elif tete == 'cheveux':
        hc = s['cheveux']
        for x, dc in ((-.045, 10), (0, -8), (.045, 6)):
            B('tete', .045, .022, .17, shade(hc, dc), (x, .283 - abs(x) * .25, -.005), (6, 0, -x * 140), mat='cheveux')

def construire(P):
    # chanfrein des arêtes vives (angle > 50° : les facettes des cylindres et sphères restent telles quelles)
    for pc in P.pieces:
        bm = pc['bm']
        if not bm.verts: continue
        xs = [v.co for v in bm.verts]
        dims = [max(c[i] for c in xs) - min(c[i] for c in xs) for i in range(3)]
        w = min(.007, .14 * min(d for d in dims if d > 1e-5) if any(d > 1e-5 for d in dims) else 0)
        if w >= .0012:
            bm.normal_update()
            vives = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > 50 * DEG]
            if vives: bmesh.ops.bevel(bm, geom=vives, offset=w, segments=1, profile=.5, affect='EDGES', clamp_overlap=True)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])

def exporter(P):
    palette, idx, sortie, n = [], {}, {}, 0
    for pc in P.pieces:
        cle = (pc['col'], pc['mat'])
        if cle not in idx: idx[cle] = len(palette); palette.append([pc['col'], pc['mat']])
        dst = sortie.setdefault(pc['os'], {}).setdefault(str(idx[cle]), [])
        for f in pc['bm'].faces:
            for v in f.verts: dst.extend(round(c, 5) for c in v.co)
            n += 1
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, P.d['id'] + '.json'), 'w') as fh: json.dump({'source': 'tools/blender/persos.py', 'palette': palette, 'os': sortie}, fh, separators=(',', ':'))
    return n

def srgb_lin(h):
    h = norm(h); c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]

def objet_apercu(P, decal, nom):
    me = bpy.data.meshes.new(nom); bm = bmesh.new(); couleur = bm.loops.layers.color.new('col')
    for pc in P.pieces:
        o = Vector(P.d['os'][pc['os']]); lin = srgb_lin(pc['col'])
        for f in pc['bm'].faces:
            try: nf = bm.faces.new([bm.verts.new(v.co + o) for v in f.verts])
            except ValueError: continue
            for l in nf.loops: l[couleur] = lin
    bm.to_mesh(me); me.color_attributes.active_color = me.color_attributes['col']; ob = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world = Matrix.Translation(decal) @ Matrix.Rotation(90 * DEG, 4, 'X')  # Y du jeu -> Z de Blender
    return ob

fichiers = sorted(glob.glob(os.path.join(SRC, '*.json')))
persos = []
for f in fichiers:
    with open(f) as fh: P = Perso(json.load(fh))
    importer(P); details(P); construire(P)
    print('%-18s %5d triangles' % (P.d['id'], exporter(P))); persos.append(P)

if APERCU:
    for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = False
    sc.render.resolution_x, sc.render.resolution_y = 2400, 1600
    for groupe, (debut, fin) in (('apercu_persos_a', (0, 9)), ('apercu_persos_b', (9, 18))):
        for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
        lot = persos[debut:fin]
        for i, P in enumerate(lot):
            objet_apercu(P, Vector(((i - (len(lot) - 1) / 2) * .62, 0, .05)), P.d['id'])
            o2 = objet_apercu(P, Vector(((i - (len(lot) - 1) / 2) * .62, 0, -1.85)), P.d['id'] + '_dos')
            o2.matrix_world = o2.matrix_world @ Matrix.Rotation(180 * DEG, 4, 'Y')
        cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 5.9; cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam)
        cam.location = (0, -10, 0); cam.rotation_euler = (90 * DEG, 0, 0); sc.camera = cam
        sc.render.filepath = os.path.join(ICI, 'apercus', groupe + '.png'); bpy.ops.render.render(write_still=True)
        print('aperçu :', sc.render.filepath)
