"""Hangzhou Lingyin's five ascending halls, pavilions and side wings.

References for the front inscriptions, bay counts and roof forms:
https://www.lingyinsi.org/detail_44_7946.html and the supplied aerial view.
The forecourt openings are widened and the transverse depth compressed for
the aquarium. All dimensions here are in the tank's Y-up coordinate system.
"""


def build_halls():
    from pathlib import Path

    framing = pigment("香樟木", "49261e", .21, .78, streaks=.46)
    red = pigment("髹朱木柱", "963728", .095, .56, streaks=.30)
    lime = pigment("杏黄灰墙", "f5ad32", .081, .94, streaks=.49)
    stone = pigment("青石柱础", "a59f91", .16, .89)
    white = pigment("粉壁", "efdbb0", .08)
    tile = pigment("青灰筒瓦", "54585b", .18, .77, streaks=.32)
    ridge = pigment("瓦脊封头", "777572", .16, .84)
    slate = pigment("瓦沟", "3a4046", .15, .91)
    gilt = pigment("贴金", "f5c66a", .14, .48, metallic=.26)
    board = pigment("黑漆匾", "1b1a18", .12, .6)
    warm = pigment("内檐窗纸", "cb8b43", .1, .82)
    vermilion = pigment("槅扇", "71251d", .12, .69, streaks=.45)
    shaded = material("殿内暗处", (.019, .012, .009), .92)
    silk = pigment("绛纱宫灯", "d2451f", .10, .71)
    fonts = Path("/System/Library/AssetsV2/com_apple_MobileAsset_Font7")
    font_path = next(fonts.glob("*/AssetData/Xingkai.ttc"),
                     Path("/System/Library/Fonts/Supplemental/Songti.ttc"))
    hand = bpy.data.fonts.load(str(font_path), check_existing=True)

    def plaque(chinese, x, y, z, w, h):
        # Cast the gold characters in a single mesh per calligraphic
        # panel. Chinese inscriptions on these lintels run from right to left.
        plate = part("题匾 · 漆地", board)
        lip = part("题匾 · 贴金", gilt)
        wbox(plate, x, y, z - .016, w, h, .032)
        for s in (-1, 1):
            wbox(lip, x + s * w * .489, y, z, h*.033, h*.96, .006)
            wbox(lip, x, y + s*h*.465, z, w*.975, h*.034, .006)
        lettering = part("题匾 · "+chinese, gilt)
        cell = w * .90 / len(chinese)
        curve = bpy.data.curves.new("匾额字模", "FONT")
        curve.font, curve.resolution_u = hand, 4
        curve.fill_mode = 'FRONT'
        ob = bpy.data.objects.new("匾额字模", curve)
        bpy.context.collection.objects.link(ob)
        for i, ch in enumerate(reversed(chinese)):
            curve.body = ch
            ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
            mesh = ev.to_mesh()
            u = [p.co.x for p in mesh.vertices]
            v = [p.co.y for p in mesh.vertices]
            midx, midy = (min(u)+max(u))*.5, (min(v)+max(v))*.5
            base = x + (i + .5 - len(chinese)*.5)*cell
            factor = min(.89*cell / (max(u)-min(u)), .757*h / (max(v)-min(v)))
            pts = [(base+(a-midx)*factor, y+(b-midy)*factor, z+.0036)
                   for a, b in zip(u, v)]
            for p in mesh.polygons:
                lettering.face([pts[k] for k in p.vertices])
            ev.to_mesh_clear()
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.curves.remove(curve)

    def eaves(x, y, z, w, d, rise, inside, hero, tower):
        """A continuous corner sweep shared by adjacent runs of rolled tiles.

        A lower skirt terminates inside the upper storey's window drum.
        A top skirt ends at the foot of a vertical timber gable, with the
        two long slopes continuing to the glazed main ridge.
        """
        cap = part("歇山 · 瓦垄", tile)
        pan = part("歇山 · 瓦底", slate)
        edge = part("歇山 · 垂戗脊", ridge)
        wood = part("檐下 · 封檐板", framing)
        trim = part("檐下 · 连檐", red)
        top = inside is None
        width, depth = w*.5, d*.5
        if top:
            gable = width * (.62 if tower else .73)
            knee = .59
            innerx, innerz = gable, depth*(1-knee)
        else:
            innerx, innerz = inside[0]*.486, inside[1]*.47
            knee = 1.
        flare = min(w*.047, d*.153) * (1. if top else .88)
        size = min(.028, .019*d+.005)
        up = V((0, 1, 0))
        for end in (False, True):
            for sign in (-1, 1):
                out = V((sign, 0, 0) if end else (0, 0, sign))
                across = V((0, 0, 1) if end else (1, 0, 0))

                def p(u, t):
                    a, b = (sign, u) if end else (u, sign)
                    f = min(t/knee, 1.)
                    h = rise*t*(.35+.65*t) + flare*(u**10)*((1.-f)**2)
                    if top:
                        # Resolve the transition from the hip to the straight
                        # gable without a kink in the long barrel tile runs.
                        f += f*f*(1-f)
                    return V((x+a*(width+(innerx-width)*f), y+h,
                              z+b*(depth+(innerz-depth)*t/knee)))

                # Front tile noses are capped with half-round clay ends.
                # Use a coarser run of ribs on the back-facing slope.
                close = hero and not end and sign == 1
                count = max(9, round((d if end else w) / (.029 if close else .041)))
                spans = 4 if close else 3
                times = [knee*j/spans for j in range(spans+1)]
                if top and not end:
                    times.extend([(knee+1)*.5, 1.])
                roll = .172 * (d if end else w)/count
                for k in range(count+1):
                    u = 2*k/count - 1.
                    run = [p(u, t) for t in times]
                    if k:
                        for a,b,c,e in zip(last, run, run[1:], last[1:]):
                            pan.face((a,b,c,e))
                        a, b = last[0], run[0]
                        wood.face((a,b,b-up*size*1.65,a-up*size*1.65))
                        c, e = a+out*.001-up*size*1.24, b+out*.001-up*size*1.24
                        trim.face((c,e,e-up*size*.28,c-up*size*.28))
                        soffit = last[0]-up*size*1.65, run[0]-up*size*1.65
                        a0, b0 = (p(v, .45*knee)-up*size*1.48 for v in (u-2/count,u))
                        wood.face((*soffit,b0,a0))
                        if (close or hero and end) and k%2 == 0:
                            wtube(wood, b0, soffit[1], size*.29, n=5)
                            wtube(edge, soffit[1], soffit[1]+out*.004, size*.176, n=5)
                    last = run
                    if k in (0,count):
                        if end:
                            continue
                        # Pitched verge and swept ridges share their ends.
                        run[0] += (out+across*u)*.006 + up*.014
                        for a,b in zip(run,run[1:]):
                            wtube(edge,a+up*size*.46,b+up*size*.46,size*.59,n=7)
                        continue
                    profile = [(1,0),(.53,.92),(-.53,.92),(-1,0)] if close else [(1,0),(0,1.09),(-1,0)]
                    for j,c in enumerate(run):
                        r = roll * (1 - (1-(innerz/depth if end else innerx/width))*min(1,times[j]/knee))
                        arc = [c+r*(across*a+up*b) for a,b in profile]
                        if j:
                            for a,b,e,f in zip(prev, prev[1:], arc[1:], arc):
                                cap.face((a,b,e,f))
                        else:
                            cap.face(arc)
                            if close:
                                wtube(edge, c+up*r*.2, c+up*r*.2+out*.005, roll*1.05, n=6)
                        prev = arc

        if not top:
            return
        # Raked bargeboards and inset ochre triangular screens below the ridge.
        for s in (-1,1):
            side = x+s*innerx
            for t in (-1,1):
                seq = [V((side, y+rise*v*(.35+.65*v), z+t*depth*(1-v)))
                       for v in (knee,(knee+1)*.5,1.)]
                for a, b in zip(seq,seq[1:]):
                    part("歇山 · 山花", lime).face((a,b,(side,y,b.z),(side,y,a.z)))
                    wtube(wood, a-up*.022,b-up*.022, .024, n=6)
            wbox(wood,side,y+.53*rise,z,.034,.86*rise,.024)

        r = min(w*.015, .043)
        for mat, lift, radius in ((edge, .08, r), (cap, .77, r*.60)):
            wtube(mat, (x-innerx,y+rise+r*lift,z),(x+innerx,y+rise+r*lift,z),radius,n=8)
        for s in (-1,1):
            # Grey ceramic chiwen, upturned tails at either end of the ridge.
            pts = [V((x+s*(innerx+r*dx),y+rise+r*dy,z))
                   for dx,dy in ((-1.6,.1),(-.15,.34),(.52,1.11),(.77,2.05),(.44,2.60))]
            for i,(a,b) in enumerate(zip(pts,pts[1:])):
                wtube(edge, a, b, r*(1.15-.21*i), r*(.94-.21*i),n=7)

    def lamps(x, y, z, h):
        b = part("殿前 · 纱灯", silk)
        g = part("殿前 · 灯托", gilt)
        for r, s, a, t in [(.21,.30,0,.13),(.30,.33,.13,.29),(.33,.33,.29,.46),
                           (.33,.30,.46,.60),(.30,.21,.60,.73)]:
            wtube(b, (x,y-a*h,z), (x,y-t*h,z), h*r, h*s, n=12)
        for t in (0,.68):
            wtube(g,(x,y-t*h,z),(x,y-(t+.07)*h,z),h*.234,n=12)
        wtube(g,(x,y,z),(x,y+.30*h,z),.004,n=5)
        wtube(b,(x,y-.76*h,z),(x,y-h,z),h*.036,h*.070,n=6)

    def building(label, x, floor_y, z, width, depth, height, bays, tiers, sign, upper=""):
        gate = label == "天王殿"
        main = label == "大雄宝殿"
        tower = label in ("钟楼","鼓楼")
        close = gate or main
        tier_heights = ([.678,.834] if gate else [.406,.618,.793] if main else
                        [.473,.757] if tiers==2 else [.674])
        boards = part("殿阁 · 梁架", framing)
        cinnabar = part("殿阁 · 立柱", red)
        stonework = part("殿阁 · 须弥座", stone)
        lattice = part("殿阁 · 槅扇", vermilion)
        walls = part(label+" · 黄墙", lime)
        sill = part("殿阁 · 檐枋", white)
        dark = part("殿阁 · 阴影", shaded)
        glass = part("殿阁 · 窗纱", warm)
        nail = part("殿阁 · 门钉", gilt)
        dims = [(width*(1.-.129*i), depth*(1.-.141*i)) for i in range(tiers)]
        datum = floor_y
        for level,((w,d),fraction) in enumerate(zip(dims,tier_heights)):
            y = floor_y + height * fraction
            up = level > 0
            cap = level == tiers-1
            h = y - datum
            width_wall = w*(.8 if up else .824)
            depth_wall = d*(.62 if up else .59)
            face = z+depth_wall*.5
            wall_l, wall_r = x-width_wall*.5, x+width_wall*.5
            # Seven unequal bays for the principal halls. The gateway's
            # central through-span remains 1.08 wide clear of both jambs.
            opening = 1.18 if gate and not up else 1.22*width_wall/bays
            nb = (bays-1)//2
            step = (width_wall-opening)/(2*nb)
            stops = [wall_l+i*step for i in range(nb+1)]+[x+opening*.5+i*step for i in range(nb+1)]
            cr = min(.041, w * .0155) * (.66 if up else 1.)
            head = y - min(.14*h,.101)
            base = datum + min(.04,.054*h)
            passage = gate and not up
            if passage:
                for s in (-1,1):
                    wbox(stonework, x+s*(width_wall+opening)*.25, (datum+base)*.5,z,
                         (width_wall-opening)*.5+.116,base-datum,depth_wall+.16)
            elif not up:
                wbox(stonework,x,(datum+base)*.5,z,width_wall+.117,base-datum,depth_wall+.16)
            if not passage:
                wbox(boards if up else walls,x,(base+head)*.5,z,width_wall,head-base,depth_wall)
            else:
                for s in (-1,1):
                    wbox(walls,x+s*(width_wall+opening)*.25,(head+base)*.5,z,
                         (width_wall-opening)*.5,head-base,depth_wall)
                    wbox(boards,x+s*opening*.5,(head+base)*.5,z,.04,head-base,depth_wall)
            wbox(boards,x,(head+y)*.5,z,width_wall+.10,y-head,depth_wall+.097)
            if up:
                wbox(sill,x,datum+.035,z,width_wall+.046,.032,depth_wall+.055)
            for cx in stops:
                for t in (-1,1):
                    cz = z+t*(depth_wall*.5+cr*.61)
                    wtube(cinnabar, (cx,base,cz),(cx,head+.01,cz),cr,cr*.86,n=11)
                    if not up:
                        wtube(stonework,(cx,base-.014,cz),(cx,base+.055,cz),cr*1.33,cr*1.27,n=10)
                        wtube(stonework,(cx,base+.047,cz),(cx,base+.069,cz),cr*1.47,cr*1.18,n=10)
                    # The corbel stack flares in both directions to meet the
                    # plate carrying the rafters above each post.
                    for j in range(3 if t==1 else 1):
                        length = cr*(2.45+j*1.8)
                        wbox(boards if j%2 else cinnabar, cx,head+(y-head)*(.06+.315*j),
                             cz+t*(.012+.012*j),length,(y-head)*.31,cr*(2.33+j*.65))
                    if t==1 and not up:
                        # Stepped arms reaching from the post to the extended
                        # eave. Leave the clear opening for the central span.
                        for s in (-1,1):
                            if passage and abs(cx-x)<.61 and s*cx<0:
                                continue
                            wtube(boards, (cx,head-.065,cz+.006),
                                  (cx+s*cr*2.31,head+.035,cz+.055),
                                  cr*.42, cr*.65, n=5)
                        wtube(boards,(cx,head-.021,cz),(cx,head+.052,z+d*.451),
                              cr*.62,cr*.44,n=5)
            for j,(a,b) in enumerate(zip(stops,stops[1:])):
                if passage and j==nb:
                    continue
                cx = (a+b)*.5
                gap = b-a-1.91*cr
                panel_b = base + (.094*h if up else 0.)
                panel_h = head-panel_b
                if not up and (j==0 or j==bays-1) and bays>=5:
                    # The two small round-headed passages in the ochre end bays.
                    radius = min(.107, gap*.37)
                    shoulder = base+.28*h
                    wbox(dark,cx,(shoulder+base)*.5,face+.007,radius*2,shoulder-base,.01)
                    for s in (-1,1):
                        wbox(boards,cx+s*(radius+.0085),(shoulder+base)*.5,face+.009,
                             .017,shoulder-base,.018)
                    for i in range(14):
                        def ap(t,r):
                            return (cx+r*cos(t*pi/14),shoulder+r*sin(t*pi/14),face+.012)
                        dark.face([(cx,shoulder,face+.012),ap(i,radius),ap(i+1,radius)])
                        boards.face([ap(i,radius),ap(i+1,radius),ap(i+1,radius+.017),ap(i,radius+.017)])
                    continue
                center = j==nb or (bays==7 and abs(j-nb)==1)
                mid = panel_b + .5*panel_h
                wbox(dark,cx,mid,face+.005,gap,panel_h,.012)
                panes = 4 if center and not up else 2
                for p in range(panes):
                    pw = gap/panes
                    u = a+.955*cr+(p+.5)*pw
                    wh = panel_h * (.79 if up else .59)
                    wy = panel_b+panel_h*(.50 if up else .64)
                    wbox(lattice,u,mid,face+.016,pw*.965,panel_h*.99,.017)
                    wbox(glass if up or not center else dark,u,wy,face+.028,pw*.78,wh,.01)
                    if not up:
                        wbox(boards,u,panel_b+.182*panel_h,face+.026,pw*.81,.243*panel_h,.006)
                        wbox(cinnabar,u,panel_b+.18*panel_h,face+.031,pw*.69,.214*panel_h,.006)
                        if center:
                            wbox(nail,u-pw*.31,panel_b+.30*panel_h,face+.034,.012,.017,.01)
                    for offset in (-.184,.184):
                        wbox(lattice,u+offset*pw,wy,face+.034,.006,wh,.005)
                    div = 5 if close and not up else 3
                    for row in range(1,div):
                        wbox(boards,u,wy+wh*(row/div-.5),face+.035,pw*.84,.009,.005)
            for s in (-1, 1):
                # Rear and end elevation timberwork keep the side views legible.
                for j in (-1,0,1):
                    wtube(cinnabar,(x+s*width_wall*.5,base,z+j*depth_wall*.26),
                          (x+s*width_wall*.5,head,z+j*depth_wall*.26),cr*.62,n=8)
                if not up:
                    offset = .633 if main else opening*.5+.41*step
                    lamps(x+s*offset,head-.07,face+.116,min(.177,h*.235))
            if not up and sign:
                ph = .134 if gate else .185 if main else h*.198
                # The nave is viewed from above the first roof. Hang the
                # board clear of the fascia between the two lanterns.
                cy = y - .084 if gate else head - ph*(.52 if main else .14)
                plaque(sign,x,cy,face+.123,ph*len(sign)*1.36,ph)
            if level==1 and upper:
                ph = min(.16, h*.6)
                plaque(upper,x,datum+.43*h,face+.078,ph*len(upper)*1.37,ph)
            if tower and up:
                # Balustrade between the two overhanging roofs.
                for t in (-1,1):
                    cz=z+t*depth_wall*.64
                    for a in (.028,.153):
                        wbox(cinnabar,x,datum+a,cz,width_wall+.083,.019,.019)
                    for k in range(11):
                        wbox(cinnabar,x+width_wall*(k/10-.5),datum+.09,cz,.014,.151,.014)
            inside = None if cap else (dims[level+1][0]*.80,dims[level+1][1]*.62)
            rise = floor_y+height-y-min(w*.041,.113) if cap else height*(tier_heights[level+1]-fraction)*.44
            eaves(x,y,z,w,d,rise,inside,close,tower)
            datum = y + rise*.81

    building("天王殿",0,-1.13,-2.88,3.69,1.,1.38,7,2,"靈鷲飛來","雲林禪寺")
    building("大雄宝殿",0,-.47,-4.52,4.12,1.31,2.25,7,3,"大雄寶殿","妙莊嚴域")
    building("药师殿",0,.46,-5.91,3.12,.91,1.46,7,2,"藥師殿")
    building("直指堂",0,1.01,-6.92,2.34,.73,1.21,5,2,"直指堂","藏經樓")
    building("华严殿",0,1.48,-7.78,1.92,.70,1.06,5,2,"華嚴殿","華藏世界")
    for s in (-1,1):
        building("钟楼" if s==1 else "鼓楼",2.52*s,-1.13,-2.64,1.03,1.03,1.49,3,2,
                 "鐘樓" if s==1 else "鼓樓")
        building("东配殿" if s==1 else "西配殿",2.76*s,-.47,-4.55,1.16,1.22,1.13,3,1,"")
