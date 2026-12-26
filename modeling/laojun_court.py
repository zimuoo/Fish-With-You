"""A level stone approach to 南天门, in the same Y-up coordinates as the stair."""


def forecourt():
    bed = -1.90  # substrate.js bankLift, before the top course of soil pellets
    rand = random.Random(648)
    uniform = rand.uniform
    sandstone = pigment("庭院 · 暖灰麻石", "b1a68f", 0.20, 0.85)
    bluestone = pigment("庭院 · 青灰石", "79817a", 0.22, 0.88)

    def join_rings(batch, bottom, top):
        for i in range(len(top)):
            batch.face([bottom[i-1], top[i-1], top[i], bottom[i]])

    # Stagger the joints like running bond, with individually chipped corners,
    # small offsets in depth and a worn bevel catching the overhead light.
    def flag(left, right, back, front_z, mat):
        b = part("庭院 · 磨边汀步", mat)
        top = bed + uniform(0.075, 0.084)
        cuts = [uniform(0.018, 0.055) for _ in range(4)]

        def outline(inset, y):
            x0, x1 = left + inset, right - inset
            z0, z1 = back + inset, front_z - inset
            a, c, d, e = cuts
            return [(x0+a, y, z0), (x1-c, y, z0), (x1, y, z0+c),
                    (x1, y, z1-d), (x1-d, y, z1), (x0+e, y, z1),
                    (x0, y, z1-e), (x0, y, z0+a)]

        base = outline(0, bed - 0.06)
        rim = outline(0, top - 0.014)
        face = outline(0.012, top)
        b.face(base)
        join_rings(b, base, rim)
        join_rings(b, rim, face)
        # Project across the top, not down the riser. Offset each slab's grain.
        u, v = uniform(0, 1), uniform(0, 1)
        b.face(face[::-1], [(u+x*.93, v+z*.93) for x,_,z in face[::-1]])

    joints = [None, -0.17, 0.16, None, -0.09, 0.21]
    for i, seam in enumerate(joints):
        back = 1.135 + 0.295*i
        width = 0.535 + 0.009*i + uniform(-0.014, 0.014)
        edges = [-width, seam, width] if seam else [-width, width]
        # A short flared landing reaches the steps either side of the relief.
        if i < 2:
            outer = 1.21 if i == 0 else .91
            edges = [-outer, *edges, outer]
        for j, (left, right) in enumerate(zip(edges, edges[1:])):
            flag(left+0.008, right-0.008, back+uniform(0, 0.006), back+0.28,
                 (sandstone, granite, sandstone)[(i+j) % 3])

    def lantern(x, z):
        # Octagonal lotus foot, stone shaft, pierced bronze light chamber.
        def course(mat, profile, n=8):
            b = part("庭院 · 石灯", mat)
            previous = None
            for y, r in profile:
                ring = [(x+r*cos(tau*(i+.5)/n), bed+y, z+r*sin(tau*(i+.5)/n))
                        for i in range(n)]
                if previous:
                    join_rings(b, previous, ring)
                else:
                    b.face(ring)
                previous = ring
            b.face(previous[::-1])

        course(bluestone, [(-.05,.186),(.089,.186),(.106,.17),(.135,.168),(.164,.097)])
        course(granite, [(.16,.097),(.18,.092),(.197,.065),(.31,.058),
                         (.325,.088),(.368,.142),(.392,.142),(.396,.11)])
        course(bronze_shadow, [(.395,.114),(.412,.114)])
        course(lantern_core, [(.411,.096),(.555,.096)])
        course(bronze_shadow, [(.549,.113),(.571,.113)])
        for i in range(8):
            a = tau*(i+.5)/8
            px, pz = x+.099*cos(a), z+.099*sin(a)
            wtube(part("庭院 · 石灯", bronze_shadow), (px,bed+.41,pz),
                  (px,bed+.555,pz), .012, n=6)

        # Slender upswept tile canopy with ridges along all eight hips.
        roof = part("庭院 · 石灯", bluestone)
        profile = [(.109,.553,0),(.212,.553,.032),(.211,.57,.032),
                   (.152,.58,.011),(.098,.605,.004),(.045,.658,0)]
        rings = []
        for radius, y, lift in profile:
            ring = []
            for i in range(32):
                a = tau*(i+2)/32
                k = (i % 4 - 2)/2
                r = radius*cos(pi/8)/cos(k*pi/8)
                ring.append((x+r*cos(a),bed+y+lift*k*k,z+r*sin(a)))
            if rings:
                join_rings(roof, rings[-1], ring)
            rings.append(ring)
        for i in range(0,32,4):
            for start, end in zip(rings[2:],rings[3:]):
                wtube(part("庭院 · 石灯", granite), start[i], end[i], .009, n=5)
        course(granite, [(.652,.055),(.678,.047),(.685,.029),(.704,.038),
                         (.724,.034),(.753,.004)], 12)

    # Narrow sweeps of river pebbles edge the path and drift into the grass.
    gravel = [part("庭院 · 水磨卵石", mat) for mat in (sandstone, bluestone, granite, rock)]
    for sign in (-1,1):
        lantern(sign*1.30, 1.72)
        for i in range(165):
            z = uniform(1.17,2.87)
            edge = 1.21 if z < 1.46 else .91 if z < 1.75 else .54 + .027*(z-1.13)
            x = edge + uniform(.035,.16) + rand.random()**3*.22
            r = uniform(.018,.053)
            wstone(rand.choice(gravel), sign*x, bed+uniform(.019,.038), z,
                   r, .68*r, r*uniform(.74,1.35), 7, .16)
        for i in range(142):
            x = uniform(1.74,4.68)
            z = 2.36 + .21*sin(2.9*x+sign) + uniform(-.21,.21)
            r = uniform(.021,.069)
            wstone(rand.choice(gravel), sign*x, bed+.019, z, r, r*.66, r*.85, 7, .18)

    # Low clusters, each with one exposed face and smaller broken fragments.
    for x, z, width in [(-4.13,1.62,.42),(-3.10,2.14,.32),(-2.22,1.47,.32),
                        (-1.74,2.46,.25),(2.06,2.10,.37),(3.14,1.52,.44),
                        (3.44,2.47,.23),(4.39,1.97,.31)]:
        for i, (dx, dz, scale) in enumerate([(0,0,1),(-1,.36,.58),(.79,-.39,.44),(.58,.66,.33)]):
            r = width*scale
            mat = (rock if x < -2 or x > 3.5 else bluestone, lava, rock, charcoal)[i]
            wstone(part("庭院 · 卧石", mat), x+dx*width, bed+.012, z+dz*width,
                   r, r*uniform(.51,.74), r*.74, 11, .34)

    # Compact copper-red rosettes. Two curved surfaces meet at a raised midrib.
    leaves = [part("庭院 · 红椒草", material("椒草"+str(i), bytes_to_rgb(c)**2.2, .72))
              for i,c in enumerate(("893924","b04b28","c36f31"))]
    for x,z in [(-4.31,2.12),(-2.78,1.66),(-2.15,2.29), (1.72,2.18),
                (2.85,1.94),(3.94,2.21),(4.41,1.39)]:
        for _ in range(7):
            ox, oz = x+uniform(-.15,.15), z+uniform(-.12,.12)
            for i in range(11):
                angle = i*2.4 + uniform(-.26,.26)
                dx, dz = cos(angle), sin(angle)
                h = uniform(.2,.29) - .005*i
                reach = .056 + .013*i
                b = rand.choice(leaves)
                for j in range(6):
                    t = j/5
                    w = .002+.029*sin(pi*t)**.82
                    u = reach*t**1.45
                    y = bed-.025 + h*(1.53*t-.53*t*t) - i*.004*t**4
                    row = [(ox+dx*u-dz*w*k, y-abs(k)*w*.4, oz+dz*u+dx*w*k)
                           for k in (-1,0,1)]
                    if j:
                        for k in (0,1):
                            b.face([prev[k],row[k],row[k+1],prev[k+1]])
                    prev = row
