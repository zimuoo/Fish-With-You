"""Lingyin's pierced censer and the pair of Wuyue stone stupas.

Profile measurements are in thousandths of the assembled height. Azimuth
zero looks towards the visitor. The workshop's batches use aquarium axes.
"""


class lyv_Form:
    def __init__(self, x, y, z, height, name):
        self.base = V((x, y, z))
        self.scale = height / 1000
        self.name = name

    def point(self, a, r, h, u=0):
        if self.name == '双檐铜香炉':
            a-=1.30  # handles either side of the incense offering, facing the walk
        return self.base + V((r*sin(a) + u*cos(a), h, r*cos(a) - u*sin(a))) * self.scale

    def metal(self, name, color, roughness, metallic=0, grain=.19):
        key = self.name + ' · ' + name
        mat = bpy.data.materials.get(key)
        if mat is None:
            mat = pigment(key, color, grain, roughness, metallic, streaks=.19)
        return part(self.name, mat)

    @staticmethod
    def connect(b, lower, upper):
        for i in range(len(lower)):
            quad = [lower[i-1], lower[i], upper[i], upper[i-1]]
            if quad[0] == quad[1]:
                b.face(quad[1:])
            elif quad[2] == quad[3]:
                b.face(quad[:3])
            else:
                b.face(quad)

    def turn(self, b, profile, sides=48):
        """Lathe, with opposing faces parallel to the front for octagonal work."""
        angles = [tau * (i-.5) / sides for i in range(sides)]
        previous = None
        for r, h in profile:
            ring = [self.point(a, r, h) for a in angles]
            if previous is not None:
                self.connect(b, previous, ring)
            previous = ring

    def petal(self, b, a, base, tip, width, relief):
        """Peaked lotus leaf with a folded midrib."""
        r, y = base
        dr, dy = tip[0]-r, tip[1]-y
        prev = None
        for t, breadth in [(0, .10), (.34, .94), (.62, 1), (.83, .54), (1, .05)]:
            radius = r+t*dr
            row = [self.point(a, radius + relief*breadth*k, y+t*dy, width*breadth*u)
                   for u, k in [(-1, 0), (-.43, .64), (0, 1), (.43, .64), (1, 0)]]
            if prev:
                for j in range(4):
                    b.face([prev[j], prev[j+1], row[j+1], row[j]])
            prev = row


def build_censer(x, y, z, height):
    """Two tiled hoods above open arches, on a tripod cast bronze body."""
    f = lyv_Form(x, y, z, height, '双檐铜香炉')
    p = f.point
    bronze = f.metal('烟熏铜', '48433b', .51, .36)
    raised = f.metal('磨亮纹饰', '716757', .38, .41)
    dark = f.metal('阴纹', '252521', .78, .18)
    gold = f.metal('鎏金宝珠', 'f5bf43', .31, .46, .31)
    stone = f.metal('青石托台', '918e7c', .89)

    # A raised half-round bead sweeps along a drawing on the cylinder.
    def bead(a, radius, path, thick, b=raised):
        prev = None
        for i, (u, h) in enumerate(path):
            left, right = path[max(i-1, 0)], path[min(i+1, len(path)-1)]
            dx, dy = right[0]-left[0], right[1]-left[1]
            k = thick / max(.01, sqrt(dx*dx + dy*dy))
            row = [p(a + (u-k*dy*t)/radius, radius+rise*thick, h+k*dx*t)
                   for t, rise in [(-1, -.26), (0, 1), (1, -.26)]]
            if prev:
                for j in range(2):
                    b.face([prev[j], prev[j+1], row[j+1], row[j]])
            prev = row

    def scroll(a, r, h, size, sign=1, u=0):
        path = []
        for i in range(15):
            theta = i * .56
            rad = size * (1 - .063*i)
            path.append((u+sign*rad*sin(theta), h-rad*cos(theta)))
        bead(a, r, path, .155*size)

    def roof(profile, n):
        # Concave pans and convex cover tiles. A round plugged terminal and
        # a hanging pointed drip alternate all around the mouth of each hood.
        r, h = profile[0]
        f.turn(bronze, profile, n)
        f.turn(dark, [(r*.58, h-19), (r-5, h-7), (r, h)], n)
        for i in range(n):
            a = tau*(i-.5)/n
            prev = None
            for R, H in profile:
                w = R*pi/n*.55
                row = [p(a, R, H + w*k, w*u) for u, k in
                       [(-1, -.12), (-.71, .69), (0, 1), (.71, .69), (1, -.12)]]
                if prev:
                    for j in range(4):
                        bronze.face([prev[j], prev[j+1], row[j+1], row[j]])
                prev = row
            tip = p(a, r+5, h+1.3)
            end = [p(a, r+3.1, h+1.3+5.5*cos(tau*j/8), 5.5*sin(tau*j/8))
                   for j in range(8)]
            for j in range(8):
                raised.face([end[j-1], end[j], tip])
            wtube(bronze, p(a, r-3, h+1.3), p(a, r+3.1, h+1.3), 5.6*f.scale, n=8)
            mid = a+pi/n
            bronze.face([p(mid, r, h, -7), p(mid, r+2, h-14), p(mid, r, h, 7)])
            wtube(bronze, p(mid, r*.66, h-18), p(mid, r-6, h-7), 3.5*f.scale, n=4)

    # Crown, petals, upper bell and two galleries of openwork brackets.
    f.turn(gold, [(0, 936), (35, 936), (35, 961), (34, 973), (29, 985),
                  (21, 993), (11, 998), (0, 1000)])
    f.turn(bronze, [(44, 836), (48, 843), (46, 850), (39, 855), (37, 872),
                    (22, 889), (24, 893), (28, 897), (23, 902), (28, 911),
                    (39, 924), (38, 939), (35, 945), (33, 943)])
    for i in range(16):
        f.petal(bronze, tau*i/16, (25, 906), (36, 948), 7.8, 14)
        f.petal(raised, tau*(i+.5)/16, (44, 854), (24, 889), 7, 6)
    f.turn(raised, [(43, 840), (49, 844), (48, 848), (43, 849)])
    roof([(179, 752), (154, 756), (130, 763), (106, 773), (86, 786),
          (68, 802), (55, 822), (47, 842)], 48)
    roof([(191, 598), (171, 602), (155, 608), (139, 618), (126, 632),
          (119, 648)], 52)
    f.turn(dark, [(117, 633), (119, 707), (115, 726), (122, 740)])
    f.turn(bronze, [(116, 641), (124, 646), (122, 651), (116, 653),
                    (118, 682), (125, 686), (124, 692), (116, 694)])
    for i in range(16):
        a = tau*i/16
        for h in (566, 709):
            for side in (-1, 1):
                wtube(bronze, p(a, 108, h), p(a, 143, h+19, side*18), 6*f.scale, n=4)
            wtube(bronze, p(a, 117, h-8), p(a, 119, h+23), 9*f.scale, n=4)
        for side in (-1, 1):
            scroll(a, 118, 669, 10, side, side*10)
        wtube(raised, p(a+pi/16, 118, 648), p(a+pi/16, 118, 688), 3*f.scale, n=4)

    # Open scalloped arches. The underside is visible through the openings.
    f.turn(dark, [(0, 487), (110, 487), (111, 584)])
    f.turn(bronze, [(115, 477), (118, 486), (118, 521), (121, 525),
                    (121, 532), (116, 536), (116, 552), (121, 557),
                    (121, 563), (112, 569), (109, 585)])
    for i in range(8):
        a = i*tau/8
        side = 118*pi/8
        # Flat lower ends of the arch bear on continuous corner piers.
        profile = [(-side, 344), (-32, 344), (-32, 438), (-30, 449), (-24, 455),
                   (-16, 458), (-9, 464), (0, 467), (9, 464), (16, 458), (24, 455),
                   (30, 449), (32, 438), (32, 344), (side, 344)]
        for j, (u, h) in enumerate(profile[:-1]):
            v, k = profile[j+1]
            start, end = a+u/118, a+v/118
            for R in (100, 118):
                if u != v:
                    bronze.face([p(start, R, h), p(end, R, k),
                                 p(end, R, 488), p(start, R, 488)])
            bronze.face([p(start, 118, h), p(end, 118, k),
                         p(end, 100, k), p(start, 100, h)])
        bead(a, 118, profile[1:-1], 2.7)
        for j in range(6):
            scroll(a+pi/8, 118, 357 + j*22, 11, (-1)**j)
        for j in range(4):
            scroll(a, 118, 504, 11.7, (-1)**j, (j-1.5)*23)
        for sign in (-1, 1):
            scroll(a, 118, 470, 11.5, sign, sign*31)

    # Flanged bowl, key-pattern band and withers of the three feet.
    f.turn(bronze, [(0, 137), (78, 137), (104, 145), (119, 156), (138, 179),
                    (150, 205), (156, 240), (157, 277), (161, 283), (161, 292),
                    (153, 296), (153, 326), (164, 330), (164, 339), (157, 343),
                    (143, 344), (141, 351), (135, 356), (128, 356), (122, 348),
                    (105, 347), (0, 346)])
    f.turn(raised, [(155, 271), (159, 272), (160, 275), (155, 278)])
    f.turn(dark, [(0, 347), (103, 348)])
    for i in range(24):
        a = i*tau/24
        # The lower petals wrap around the belly, growing from the foot
        # ring and rising to a pointed lunette just beneath the key fret.
        prev = None
        for r, h, breadth in [(117, 155, .1), (128, 166, .34), (138, 179, .67),
                              (144, 192, .91), (150, 205, 1), (153, 223, .94),
                              (156, 240, .78), (156, 252, .49), (157, 266, .05)]:
            row = [p(a+u*breadth*.123, r + breadth*k, h) for u, k in
                   [(-1, -1), (-.88, 2), (-.71, 1), (-.37, 3), (0, 6),
                    (.37, 3), (.71, 1), (.88, 2), (1, -1)]]
            if prev:
                for j in range(8):
                    mat = raised if j in (0, 7) else bronze
                    mat.face([prev[j], prev[j+1], row[j+1], row[j]])
            prev = row
        bead(a, 153, [(-20, 322), (16, 322), (16, 302), (-13, 302),
                      (-13, 315), (8, 315), (8, 309), (-6, 309)], 2)

    # A pair of heavy, hollow upturned ears. Build the curved section and
    # inlay together so the relief follows the rake of the handles.
    for a in (-pi/2, pi/2):
        profile = [(142, 227), (179, 233), (201, 283), (218, 354), (231, 361),
                   (231, 395), (208, 414), (190, 414), (170, 397), (156, 339),
                   (163, 324), (180, 333), (191, 381), (201, 382), (210, 371),
                   (200, 357), (183, 287), (166, 254), (146, 250)]
        for i, (r, h) in enumerate(profile):
            R, H = profile[i-1]
            bronze.face([p(a, R, H, -17), p(a, r, h, -17),
                         p(a, r, h, 17), p(a, R, H, 17)])
        for sign in (-1, 1):
            bronze.face([p(a, r, h, sign*17) for r, h in profile])
            ridge = [(155, 240), (172, 244), (192, 283), (209, 353), (220, 364),
                     (220, 390), (202, 403), (192, 403), (180, 390), (170, 344)]
            for (r, h), (R, H) in zip(ridge, ridge[1:]):
                wtube(raised, p(a, r, h, sign*17), p(a, R, H, sign*17), 3*f.scale, n=4)
    for i in range(3):
        a = tau*i/3
        prev = None
        for h, radius, width in [(47, 125, 24), (62, 123, 21), (84, 115, 14),
                                  (109, 111, 16), (135, 118, 24), (159, 124, 31),
                                  (180, 124, 23), (196, 121, 8)]:
            row = [p(a, radius + width*cos(tau*j/12), h, width*sin(tau*j/12))
                   for j in range(12)]
            if prev:
                f.connect(bronze, prev, row)
            prev = row
        for side in (-1, 1):
            scroll(a, 151, 159, 12, side, side*12)
        for toe in (-1, 0, 1):
            f.petal(raised, a+toe*.069, (149, 47), (132, 78), 6, 7)
    f.turn(stone, [(198, 0), (198, 14), (185, 20), (179, 32), (184, 38),
                   (184, 44), (180, 48), (0, 48)], 8)


def build_twin_pagoda(x, y, z, height):
    """One of the twin stone pagodas on the Mahavira Hall terrace.

    Lingyin Temple, https://www.lingyinsi.org/detail_22_13932.html
    Both surviving towers end at the ninth roof, without finials.
    """
    f = lyv_Form(x, y, z, height, '吴越双石塔')
    p = f.point
    stone = f.metal('风化白石', 'afa892', .91, grain=.29)
    worn = f.metal('石雕', 'cac1a8', .86, grain=.24)
    shade = f.metal('檐下', '827967', .94, grain=.30)
    door = f.metal('壸门', '625b50', .97, grain=.22)

    # Three carved courses, waist of the Sumeru throne, upturned lotus.
    f.turn(stone, [(175, 0), (175, 14), (168, 18), (167, 26), (153, 30),
                   (150, 36), (143, 51), (148, 56), (148, 63), (122, 74),
                   (122, 101), (137, 108), (135, 116), (132, 123),
                   (136, 133), (123, 137), (100, 137)], 8)
    f.turn(shade, [(129, 71), (129, 74), (123, 77), (123, 96), (128, 100)], 8)
    for i in range(8):
        a = i*pi/4
        for k in range(-2, 3):
            # Shallow mountain ridges along the lower ledge.
            u = k*21
            peak = p(a, 143, 58 - 7*(k%2), u)
            base = [p(a, r, h, u+offset) for r, h, offset in
                    [(136, 34, -14), (150, 36, 0), (136, 34, 14)]]
            stone.face([base[0], base[1], peak])
            worn.face([base[1], base[2], peak])
        for j in range(4):
            f.petal(worn, a+(j-1.5)*.197, (115, 101), (133, 134), 13, 12)

    # Both height and depth decrease at each floor. The first octagonal
    # wall's 110-unit corner radius gives the documented .97 m side length
    # at the tower's surviving height of 11.49 m.
    base = 135
    for level in range(9):
        factor = 1 - .051*level
        H = (1000-135) * factor / (9 - 36*.051)
        R = 110 * factor
        h = lambda v: base + v*H
        # Recesses between the gallery and the ceiling leave sharp shadow lines.
        f.turn(shade, [(1.07*R, h(0)), (1.14*R, h(.05)), (1.12*R, h(.053))], 8)
        f.turn(shade, [(R, h(.67)), (R, h(.687)), (1.19*R, h(.75)),
                       (1.38*R, h(.81))], 8)
        f.turn(stone, [(1.12*R, h(.053)), (1.21*R, h(.085)), (1.21*R, h(.129)),
                       (1.07*R, h(.16)), (R, h(.165)), (R, h(.614)),
                       (1.05*R, h(.62)), (1.07*R, h(.65)), (R, h(.67))], 8)
        # The last hipped roof closes to its eight ridges.
        crown = 0 if level == 8 else .965
        f.turn(stone, [(1.38*R, h(.81)), (1.52*R, h(.835)), (1.52*R, h(.872)),
                       (1.32*R, h(.90)), (crown*R, h(1.0))], 8)
        for face in range(8):
            a = face*tau/8
            c = a-pi/8
            # Projecting eave brackets and the engaged corner column.
            wtube(worn, p(c, R, h(.15)), p(c, R, h(.629)),
                  .054*R*f.scale, .044*R*f.scale, n=6)
            for u in (0, 1):
                az = a - pi*u/8
                wtube(worn, p(az, R*(.91+.08*u), h(.655)),
                      p(az, R*(1.25+.13*u), h(.799)), .059*R*f.scale, n=4)
                wtube(stone, p(az, 1.15*R, h(.767), -.136*R),
                      p(az, 1.15*R, h(.767), .136*R), .049*R*f.scale, n=4)
            # Shallow fluted pantiles in relief, capped by a raised hip.
            for k in range(-5, 6):
                # Continue across the turn in the roof pitch and merge into
                # the gallery of the next storey at the contracted end.
                prev = None
                for d, v in [(1.405, .872), (1.22, .90), (.924*crown, 1)]:
                    row = [p(a, d*R, h(v + rise*min(1, d)), (k+u)*.068*d*R)
                           for u, rise in [(-.28, -.003), (0, .024), (.28, -.003)]]
                    if prev:
                        for j in range(2):
                            quad = [prev[j], prev[j+1], row[j+1], row[j]]
                            worn.face(quad if d > 0 else quad[:3])
                    prev = row
            wtube(worn, p(c, 1.54*R, h(.906)),
                  p(c, (.96 if level < 8 else .019)*R, h(.976)), .025*R*f.scale, n=5)

            def relief(u, v, d=.941):
                return p(a, R*d, h(v), u*R)

            if face % 2 == 0:
                # Solid door leaves inside a lobed doorway, with centre seam.
                outline = [(-.16, .175), (-.16, .44), (-.13, .49), (-.065, .51),
                           (0, .561), (.065, .51), (.13, .49), (.16, .44), (.16, .175)]
                door.face([relief(u, v) for u, v in outline])
                for (u, v), (U, W) in zip(outline, outline[1:]):
                    wtube(worn, relief(u, v), relief(U, W), .018*R*f.scale, n=4)
                for u in (-.269, 0, .269):
                    wtube(stone, relief(u, .165), relief(u, .532 if not u else .61),
                          (.010 if not u else .024)*R*f.scale, n=4)
                if level < 4:
                    for u in (-.064, .064):
                        for v in (.25, .34, .429):
                            wtube(worn, relief(u, v), relief(u, v, .968),
                                  .018*R*f.scale, .005*R*f.scale, n=4)
            elif level == 1:
                # Closely spaced inscription columns on the second storey.
                for k in range(-4, 5):
                    shade.face([relief(k*.064+w, dy) for w, dy in
                                [(-.013, .23), (.013, .23), (.013, .56), (-.013, .56)]])
            else:
                # Small stone figures modeled as low relief under a nimbus.
                for k in (-1, 0, 1):
                    u = k*.202
                    v = .425 if k else .478
                    width = .058 if k else .088
                    halo = [relief(u+width*cos(tau*i/9), v+width*sin(tau*i/9))
                            for i in range(9)]
                    shade.face(halo)
                    for j in range(9):
                        worn.face([halo[j-1], halo[j], relief(u, v, 1.006)])
                    apex = relief(u, v-.10, 1.014)
                    robe = [relief(u+width*t, b) for t, b in
                            [(-1.21, .223), (1.21, .223), (.69, .289),
                             (.85, v-.047), (0, v-.018), (-.85, v-.047), (-.69, .289)]]
                    for j in range(len(robe)):
                        stone.face([robe[j-1], robe[j], apex])
        base += H
