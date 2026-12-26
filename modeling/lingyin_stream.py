"""Lengquan's gravel channel, the approach bridge and the path below Feilai.

The channel is a change in substrate within the aquarium. There is just
one water surface, shared with the fish.
"""


def build_stream():
    rng = random.Random(3952)
    uniform = rng.uniform

    def surface(name, color, grain=.24, rough=.85):
        label = '庭院 · ' + name
        return part(label, pigment(label, color, grain, rough))

    bed = surface('冷泉溪床', '173f42', .34, .62)
    pebbles = [
        surface('碧石', '2e7371', .32, .53),
        surface('青玉', '569791', .27, .46),
        surface('乌石', '244f50', .31, .54),
        surface('水磨石', '75a39a', .33, .56),
    ]
    slate = surface('溪岸页岩', '626059', .35)
    bank = surface('苔岸', '5f6742', .39)
    schist = surface('溪岸青石', '858677', .32)
    granite = surface('石拱桥', 'aba799', .20)
    pale = surface('勾栏', 'd2cbb8', .19)
    ashlar = surface('石券', '908f82', .25)
    paving = surface('步道方石', 'b2a48e', .24)
    seams = surface('石缝', '403e37', .32)

    # Hermite interpolation preserves the bends at the foot of the grotto.
    way = [(-4.73, 2.06), (-4.15, 1.89), (-3.15, 1.42), (-2.26, 1.10),
           (-1.42, 1.15), (-.60, 1.37), (0, 1.39), (.60, 1.42),
           (1.70, 1.75), (2.65, 1.60), (3.37, 1.23), (4.15, 1.12), (4.74, 1.46)]

    def channel(x):
        i = 0
        while i < len(way)-2 and x > way[i+1][0]:
            i += 1
        a, b, c, d = [way[min(len(way)-1, max(0, j))] for j in range(i-1, i+3)]
        run = c[0]-b[0]
        t = max(0, min(1, (x-b[0])/run))
        start = (c[1]-a[1])*run/(c[0]-a[0])
        end = (d[1]-b[1])*run/(d[0]-b[0])
        center = b[1]+(c[1]-b[1])*t*t*(3-2*t) + t*(1-t)*((1-t)*start-t*end)
        width = .376+.044*sin(3.28*x)+.025*cos(7*x)+.013*cos(10*x)
        taper = min(1, max(.25, (4.79-abs(x))*2.25))
        return center, width*sqrt(taper)

    def depth(x, t):
        return -1.849 + .022*t*t + .005*sin(x*9+6*t) + .003*sin(33*x-12*t)

    # Open bottom skirts intersect the soil, including the lower bank near
    # the mountain. No glass plane or luminous proxy over the gravel.
    prev = None
    for i in range(177):
        x = -4.73 + i*9.47/176
        center, width = channel(x)
        row = [(x, -2.14, center-width)]
        for j in range(11):
            t = (j-5)/5
            row.append((x, depth(x, t), center+t*width))
        row.append((x, -2.14, center+width))
        if prev:
            for j in range(len(row)-1):
                bed.face([prev[j], prev[j+1], row[j+1], row[j]])
        if i in (0, 176):
            bed.face(row)
        prev = row

    def rock(b, x, y, z, a, h, c, angle, n, irregular=.18):
        # Flattened, staggered rings give the small river pebbles polished
        # facets and leave the broken schist on the bank more angular.
        axis = [(cos(tau*j/n)*uniform(1-irregular, 1+irregular),
                 sin(tau*j/n)*uniform(1-irregular, 1+irregular)) for j in range(n)]
        tilt = uniform(-.25, .25)
        prev = None
        for elevation, size, offset in [(-1, .72, -.14), (.29, 1, 0), (.90, .51, .09)]:
            row = []
            for u, v in axis:
                dx = (u*size+offset)*a
                dz = v*size*c
                dy = (elevation + tilt*u + irregular*uniform(-.46, .46))*h
                row.append((x+cos(angle)*dx-sin(angle)*dz, y+dy,
                            z+sin(angle)*dx+cos(angle)*dz))
            if prev:
                for j in range(n):
                    b.face([prev[j-1], row[j-1], row[j], prev[j]])
            else:
                b.face(row)
            prev = row
        b.face(row[::-1])

    # Staggered gravel, mostly fine, rounded pieces with scattered light
    # quartz and bigger stones set into the edges of deeper pools.
    for i in range(141):
        x0 = -4.68+i*.0667
        _, w = channel(x0)
        n = max(1, round(2*w/.057))
        for j in range(n):
            x = x0+uniform(-.018, .018)+.016*(j%2)
            center, width = channel(x)
            t = 2*(j+uniform(.22, .78))/n-1
            z = center+t*width
            r = uniform(.024, .046)
            b = rng.choice(pebbles+[pebbles[0], pebbles[2]])
            if abs(t) > .72 and rng.random() < .44:
                b = rng.choice((slate, schist, bank))
                r *= 1.32
            rock(b, x, depth(x, t)-.006, z, 1.16*r, r*.58, .86*r,
                 uniform(-.77, .77), 5)

    for side in (-1, 1):
        x = -4.65
        while x < 4.66:
            center, width = channel(x)
            a = uniform(.06, .156)
            if abs(x) > .60:
                z = center+side*(width+uniform(.002, .080))
                rock(rng.choice([slate, slate, bank, schist]), x, -1.854,
                     z, a, uniform(.078, .132), a*.72, uniform(-.85, .85), 8, .29)
                if rng.random() < .76:
                    rock(rng.choice([slate, schist, bank]), x, -1.849, z-side*.105,
                         a*.65, a*.54, a*.53, uniform(-1, 1), 6, .26)
            x += a*1.47
    for x in (-4.68, 4.68):
        center, width = channel(x)
        for j in range(-2, 3):
            rock(rng.choice([slate, bank, schist]), x, -1.85, center+width*j/2,
                 .083, uniform(.095, .15), .112, 0, 7, .29)

    def slab(b, top, height, bevel=.006):
        """Bevel the top edge without changing the footprint."""
        face = [V(c) for c in top]
        center = sum(face, V((0, 0, 0)))/len(face)
        cap = [v+(center-v).normalized()*bevel for v in face]
        mid = [v-V((0, bevel, 0)) for v in face]
        base = [v-V((0, height, 0)) for v in face]
        b.face(cap)
        for j in range(len(face)):
            b.face([mid[j-1], mid[j], cap[j], cap[j-1]])
            b.face([base[j-1], base[j], mid[j], mid[j-1]])
        b.face(base[::-1])

    # A segmental arch of individually cut voussoirs and a slightly
    # projecting keystone. The channel remains open from bank to bank.
    def deck(z):
        return -1.589-.238*((z-1.39)/.91)**2

    def vault(angle, outer=False):
        return (1.39+(.693 if outer else .64)*sin(angle),
                -1.945+(.302 if outer else .250)*cos(angle))

    count = 23
    for i in range(count):
        a = pi*(i/count-.5)
        b = a+pi/count
        edge0, h0 = vault(a)
        edge1, h1 = vault(b)
        seams.face([(-.57, h0, edge0), (.57, h0, edge0), (.57, h1, edge1), (-.57, h1, edge1)])
        for s in (-1, 1):
            upper = [vault(t, True) for t in (a, b)]
            lower = [vault(t) for t in (a, b)]
            ring = upper+lower[::-1]
            x = s*.568
            ashlar.face([(x, yy, zz) for zz, yy in upper] +
                        [(x, deck(zz)-.018, zz) for zz, yy in upper[::-1]])
            raised = s*(.61 if i == count//2 else .596)
            joint = [(zz, yy) for zz, yy in
                     [vault(a+.004, True), vault(b-.004, True), vault(b-.004), vault(a+.004)]]
            seams.face([(x, yy, zz) for zz, yy in ring])
            face = [(raised, yy, zz) for zz, yy in joint]
            slab_mat = pale if i == count//2 else (granite if i%4 else ashlar)
            slab_mat.face(face)
            for j in range(4):
                slab_mat.face([face[j-1], face[j], (x, joint[j][1], joint[j][0]),
                               (x, joint[j-1][1], joint[j-1][0])])

    for s in (-1, 1):
        z = 1.39 + s*.785
        wbox(ashlar, 0, -1.978, z, 1.136, .286, .245)
        wbox(granite, 0, -1.882, z, 1.212, .096, .268)
        abutment = [(.661, -1.898), (.661, deck(.729)-.041),
                    (.901, deck(.489)-.041), (.901, -1.898)]
        for side in (-1, 1):
            ashlar.face([(side*.565, h, 1.39+s*d) for d, h in abutment])
    # Staggered joints along the deck; two narrow continuous edge courses.
    for i in range(19):
        z = .48+i*1.82/19
        end = z+1.82/19
        spans = [-.596, -.514, -.18, .18, .514, .596] if i%2 else [-.596, -.514, 0, .514, .596]
        for j, (l, r) in enumerate(zip(spans, spans[1:])):
            b = pale if j in (0, len(spans)-2) else (ashlar if (i+j)%5 == 0 else granite)
            top = [(x, deck(zz), zz) for x, zz in
                   [(l, z), (l, end-.001), (r-.001, end-.001), (r-.001, z)]]
            slab(b, top, .051, .0034)

    # Balusters match the stone gallery above. Preserve clearance over the
    # parapet for the lower fish lane, even at the crown of the arch.
    def post(x, y, z, size=1):
        wbox(granite, x, y+.061*size, z, .037, .157*size, .037)
        wbox(pale, x, y+.015*size, z, .051, .036*size, .051)
        wbox(pale, x, y+.133*size, z, .049, .018*size, .049)
        rock(pale, x, y+.151*size, z, .019, .019*size, .019, 0, 8, .028)

    for s in (-1, 1):
        x = s*.554
        for j in range(9):
            z = .503 + j*.222
            post(x, deck(z), z)
            if j:
                for height, radius in [(.032, .013), (.105, .010)]:
                    wtube(pale, (x, deck(z-.222)+height, z-.222),
                          (x, deck(z)+height, z), radius, n=8)
                for k in range(1, 4):
                    zz = z-.0555*k
                    wbox(granite, x, deck(zz)+.064, zz, .012, .076, .012)

    # Broad apron near the glass, fanning out to the width of the steps.
    for i in range(4):
        z = 2.298+i*.147
        edges = [-.64, -.32, 0, .32, .64] if i%2 else [-.64, -.22, .22, .64]
        for l, r in zip(edges, edges[1:]):
            h = -1.825 - .007*i+uniform(-.003, .003)
            slab(rng.choice((ashlar, granite, paving)),
                 [(u*(1+.034*i), h, v) for u, v in
                  [(l, z), (l, z+.144), (r-.004, z+.144), (r-.004, z)]], .125)

    # Lower walk hugs the diagonal rock face, turning onto a short spur
    # which reaches the foot of the main stair on the temple side.
    def walk(x):
        return .374 - .558/.83*(x+3.21)

    def path(start, end, n, radius, rail):
        dx, dz = end[0]-start[0], end[1]-start[1]
        length = sqrt(dx*dx+dz*dz)

        def at(t, u, y):
            return (start[0]+t*dx-u*dz/length, y, start[1]+t*dz+u*dx/length)

        for i in range(n):
            t, v = i/n, (i+1)/n
            slab(seams, [at(a, b, -1.826) for a, b in
                         [(t, radius), (v, radius), (v, -radius), (t, -radius)]], .325)
            center = (-1)**i*radius*.32
            edges = [-radius, -.79*radius, center, .79*radius, radius]
            for j, (l, r) in enumerate(zip(edges, edges[1:])):
                b = ashlar if j in (0, 3) else rng.choice((paving, paving, granite))
                h = -1.798+uniform(-.003, .003)
                slab(b, [at(a, off, h) for a, off in
                         [(t, r-.002), (v-.001, r-.002), (v-.001, l), (t, l)]],
                     .046, .004)
        if rail:
            for i in range(10):
                t = i/12
                u = radius-.026
                post(*at(t, u, -1.80), 1.12)
                if i:
                    for h in (-1.753, -1.679):
                        wtube(granite, at((i-1)/12, u, h), at(t, u, h), .009, n=7)

    path((-4.31, walk(-4.31)), (-2.236, walk(-2.236)), 17, .218, True)
    path((-2.65, .031), (-2.28, .345), 4, .181, False)
    path((-2.34, .345), (-.829, .448), 11, .182, False)
    path((-.885, .448), (-.596, .604), 2, .140, False)
