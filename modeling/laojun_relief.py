"""Laojun granite relief. X across the glass, D positive towards the back.
Shared elevations are the *walking* surface; cut the stone below these lines.
Loaded from laojunshan.py with the scene material and mesh helpers.
"""

# The top landing meets the eleventh step of the summit, not its retaining wall.
ASCENT = [
    (0., 5.45, 1.876), (0., 5.22, 1.72), (-.49, 5.02, 1.33),
    (-.31, 4.74, 1.11), (.52, 4.42, .47), (.48, 4.16, .27),
    (-.31, 3.83, -.32), (0., 3.42, -.74), (0., 2.95, -1.10),
]
# Turn along the cliff towards the east pavilion, with a short open span
# over the gully. The approach is deliberately narrower than the main stair.
WALK = [
    (.52, 4.42, .47), (.87, 4.23, .51), (1.16, 4.25, .54),
    (1.69, 4.45, .54), (2.08, 4.28, .55), (2.26, 4.12, .64),
    (2.54, 4.03, .71), (2.84, 4.09, .74), (3.17, 4.04, .75),
    (3.49, 4.21, .81), (3.78, 4.27, .83), (3.94, 4.51, .86),
    (3.83, 4.76, .99), (3.73, 4.99, 1.17), (3.67, 5.26, 1.35),
    (3.51, 5.46, 1.486),
]


def sculpt(X, D, band, smooth):
    # Interleaved outcrops defined by three joint sets. Each peak has its
    # own planes; close neighbours share a fault direction and a talus apron.
    broad, medium, fine = band(7), band(24), band(85)
    x = X + .104*broad + .032*medium
    d = D + .108*band(8) + .036*band(28)
    h = -2.16 + .055*broad + .025*medium
    def spur(cx, cd, top, width, length, strike, notch=.0):
        nonlocal h
        u = (x-cx + strike*(d-cd))/width
        v = (d-cd - .25*strike*(x-cx))/length
        radius = np.maximum.reduce([abs(u+.14*v), abs(v-.18*u), abs(.62*u+.61*v)])
        # Bedding is gently inclined at the top and gives way to vertical
        # joints, then a gentler debris slope rather than an ellipsoid.
        stress = .23*u - .17*v + .115*medium
        r = np.maximum(0., radius + .04*medium)
        profile = np.interp(r, [0,.39,.58,.73,1.12,1.35,1.94,2.7],
                            [0,.16,.42,.96,2.88,3.22,4.18,5.4])
        cuts = notch*np.maximum(0,1-abs((u-.11*v)*5.2+.19*medium))
        h = np.maximum(h, top-profile + stress.clip(-.38,.24) - cuts)
    # Broken skyline behind the three temples
    for peak in [
        (-3.9,7.14,1.69,.69,.98,-.14,.21),(-3.34,7.54,2.26,.63,.73,.25,.36),
        (-2.58,7.43,2.43,.48,.89,.28,.18),(-2.05,7.38,1.74,.46,.86,.23),
        (-1.47,7.09,1.94,.58,.92,-.15),(.18,7.01,2.03,1.71,1.14,.12),
        (1.69,7.45,1.62,.62,.89,.22),(2.44,7.47,1.96,.53,.73,-.28,.23),
        (3.06,7.28,2.18,.66,.91,.23,.38),(3.89,6.81,1.65,.83,1.09,.24),
        # Foreground stone fins below the isolated summits
        (-2.85,5.39,1.51,1.18,1.15,-.1),(-3.87,5.53,1.19,.74,1.23,.19,.29),
        (-4.18,4.59,.64,.49,.73,.14),(-3.42,4.23,1.16,.53,.66,-.29,.36),
        (-3.11,3.83,.37,.48,.57,-.26),(-2.63,4.5,.66,.57,.77,.16,.35),
        (-2.24,4.13,-.04,.34,.52,-.1),(-2.17,5.03,1.06,.44,.6,-.16),
        (2.83,5.51,1.42,1.09,1.35,.08),(3.38,4.83,1.28,.72,.83,.14),
        (3.98,5.74,1.56,.56,.91,.24,.27),(4.28,5.15,1.08,.37,.66,-.14),
        (2.32,4.84,1.35,.53,.78,.29),(2.75,4.36,1.09,.64,.64,-.17,.24),
        (3.48,3.54,-.28,.68,.64,.11),(2.02,3.81,-.48,.46,.58,-.19),
        (-.81,5.62,1.79,.58,.92,.21,.23),(.85,5.33,1.5,.59,.84,.24,.32),
        (-.76,4.61,.83,.46,.62,-.17),(.84,4.67,.8,.46,.53,-.09),
    ]:
        spur(*peak)
    # Central ridge under the switchbacks; split on both sides to leave air
    # beneath the two high bridges. The western ravine runs farther upstream.
    ramp = np.interp(d,[2.6,3.05,3.92,4.48,5.37,6.1],[-2.1,-1.2,-.31,.44,1.65,2.02])
    h=np.maximum(h,ramp - 4.75*np.maximum(abs(x)-(.21+.12*(D-3)),0) + .13*medium)
    for sign in (-1,1):
        centre = 1.54 + .14*np.sin(d*2.35+sign) + .048*medium
        cut = smooth((.59-abs(sign*x-centre))/.42)*smooth((6.29-.18*sign-d)/.78)
        h -= cut*np.maximum(0,h-(-.98+.11*medium+.21*broad))

    # Fractures in two frequency bands. Move the cliff face itself rather
    # than drawing dark lines across a projected photographic texture.
    seams = abs(np.sin(17.2*x+5.1*d+.44*medium))
    cracks = abs(np.sin(9.6*d-6.7*x+.54*broad))
    joint = np.maximum(0,1-seams/.35)**2+.61*np.maximum(0,1-cracks/.29)**2
    h += .044*fine+.039*band(130)-.17*joint
    h = np.clip(h,-2.14,2.47)

    # The retaining walls have their own thickness, so stop the rock short
    # of the parapet and vary the amount of stonework exposed on each face.
    footprint = np.zeros_like(h)
    for cx,cd,hw,hl,top in [(0,6.95,1.43,.96,2.08),(-2.78,5.35,.71,.67,1.50),(2.82,5.5,.70,.66,1.40)]:
        gap = np.maximum(abs(X-cx)-hw,abs(D-cd)-hl)
        inside = smooth((.035-gap)/.18)
        apron = smooth((.45-gap+.046*medium)/.57)
        rim = top-.37+.12*broad+.13*medium-.12*joint
        h = np.maximum(h, -2.18+(np.minimum(top-.08,rim)+2.18)*apron)
        h -= inside*np.maximum(0,h-top+.09+.15*abs(medium))
        h -= smooth((.155-gap)/.14)*np.maximum(0,h-top+.08)
        footprint = np.maximum(footprint,smooth((.08-gap)/.115))

    # Footing for the projecting flight at the main temple
    apron = smooth((.59-abs(X))/.24)*smooth((D-5.19)/.24)*smooth((6.11-D)/.14)
    h += apron*(np.minimum(2.08,1.82+.74*(D-5.45))-h)

    # Cut the paths by nearest segment. Don't backfill the free span.
    trail = np.zeros_like(h)
    for path,half in [(ASCENT,.162),(WALK,.107)]:
        best = np.full_like(h,100.)
        height = np.zeros_like(h)
        for (ax,ad,ay),(bx,bd,by) in zip(path,path[1:]):
            u=np.clip(((X-ax)*(bx-ax)+(D-ad)*(bd-ad))/((bx-ax)**2+(bd-ad)**2),0,1)
            gap=np.hypot(X-ax-u*(bx-ax),D-ad-u*(bd-ad))
            height=np.where(gap<best,ay+(by-ay)*u,height)
            best=np.minimum(best,gap)
        mix=smooth((half+.15-best)/.173)
        grade=height-.064
        if path is WALK:
            grade=np.minimum(h,grade)
        h+=mix*(grade-h)
        trail=np.maximum(trail,mix)
    edge=smooth((4.84-abs(X))/.54)*smooth((8.35-D)/.48)*smooth((D-2.65)/.54)
    h=-2.21+(h+2.21)*edge
    return h, footprint,trail,broad,medium,fine,joint


def walkways():
    for route, half, name in [(ASCENT,.134,"朝圣石阶"),(WALK,.085,"十里画屏 · 栈道")]:
        deck=part(name,granite)
        stringer=part(name+" · 承梁",stepstone)
        baluster=part(name+" · 立柱",limestone if route is ASCENT else timber)
        rail=part(name+" · 扶手",timber if route is ASCENT else lacquer_red)
        # Common mitres avoid gaps and duplicated posts at the bends.
        sides=[]
        for p,q in zip(route,route[1:]):
            sides.append(V((q[1]-p[1],0,q[0]-p[0])).normalized())
        def corner(i):
            a,b=sides[max(0,i-1)],sides[min(i,len(sides)-1)]
            return (a+b)/max(.53,1+a.dot(b))
        for point in route[1:-1]:
            x,d,y=point
            wbox(stringer,x,y-.072,-d,2*half,.12,2*half)
            if route is ASCENT:
                wbox(deck,x,y-.031,-d,2*half,.062,2*half)
        if route is WALK:
            for idx in (1,4):
                x,d,y=route[idx]
                wbox(stringer,x,(y-2.29)*.5,-d,.18,y+2.23,.21)
                wbox(deck,x,y-.18,-d,.22,.074,.23)
        for index, ((x,d,y),(ex,ed,ey)) in enumerate(zip(route,route[1:])):
            vx,vd,vy=ex-x,ed-d,ey-y
            length=sqrt(vx*vx+vd*vd)
            start,end=corner(index),corner(index+1)
            def pos(t,s=0,lift=0):
                return V((x+t*vx,y+vy*t+lift,-d-t*vd))+s*start.lerp(end,t)
            steps=max(3,round(max(length/.043,abs(vy)/.031)))
            for k in range(steps):
                corners=[pos(f/steps,side,drop+vy*(k+.5-f)/steps)
                         for drop in (0,-.09) for side in (-half,half) for f in (k,k+1.018)]
                for face in [(0,1,3,2),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3),(4,6,7,5)]:
                    deck.face([corners[k] for k in face])
            n=max(1,round(length/.156))
            for side in (-1,1):
                w=side*(half-.011)
                if route is ASCENT and index==4 and side==-1: continue
                for i in range(n+1):
                    if i==n and index+2<len(route): continue
                    t=i/n
                    wtube(baluster,pos(t,w,-.044),pos(t,w,.112),.009,.008,6)
                    if route is WALK and i<n and index not in (1,2,3):
                        # Along increasing X the mountain is on the -Z side.
                        # Seat cantilevers well inside the rock.
                        if side==1:
                            wtube(stringer,pos(t,w,-.07),pos(t,-.43,-.07),.024,n=6)
                            wtube(stringer,pos(t,w,-.07),pos(t,-.47,-.56),.021,n=6)
                for ht,r in [(.056,.004),(.104,.008),(-.078,.023)]:
                    wtube(rail if ht>0 else stringer,pos(0,w,ht),pos(1,w,ht),r,n=6)
            if route is WALK and index in (1,2,3):
                # Continuous voussoirs between both rock abutments.
                def half_arch(t):
                    f=(index-1+t)/3
                    return -.102-1.24*(2*f-1)**2
                for i in range(12):
                    a,b=i/12,(i+1)/12
                    pts=[pos(t,w,half_arch(t)-dy) for dy in (0,.078)
                         for w in (-.083,.083) for t in (a,b)]
                    for f in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
                        deck.face([pts[k] for k in f])
                    if i%4==0:
                        for s in (-1,1):
                            wtube(stringer,pos(a,s*.06,-.06),pos(a,s*.06,half_arch(a)-.03),.017,n=5)


def cliff_fins(mat):
    """Separate leaning granite slabs expose the broken edges of the main ridges."""
    gen = np.random.default_rng(8443)
    rnd = gen.uniform
    face = part("十里画屏 · 断岩", mat)
    # A family of cracked slabs climbing towards each summit, each rooted
    # under the soil. Leave both bridge openings and the stairwell clear.
    for x,d,y,w,depth,lean in [
        (-3.98,3.85,.84,.29,.36,.15),(-3.71,3.72,.43,.24,.37,.26),
        (-3.39,3.81,.23,.21,.32,.16),(-2.93,3.77,.61,.21,.33,-.13),
        (-2.61,3.63,-.03,.19,.28,-.15),(-2.15,4.31,.91,.15,.36,-.23),
        (-1.99,4.56,.35,.15,.28,-.21),(-1.07,5.43,1.15,.18,.36,.21),
        (-.96,4.65,.57,.21,.27,.21),(.97,5.35,1.43,.195,.35,-.13),
        (1.11,4.97,.95,.16,.19,-.13),(1.99,4.89,1.1,.12,.21,.16),
        (3.56,3.51,-.13,.31,.34,.11),(4.07,3.64,.34,.24,.36,-.18),
        (4.42,4.34,1.09,.19,.32,-.13),(4.29,5.48,1.68,.21,.34,-.08),
        (4.27,6.42,1.32,.25,.42,.03),(-4.42,5.25,1.21,.18,.32,.12),
    ]:
        for count in range(3):
            scale=1-count*.23
            height=y-count*rnd(.21,.45)
            cx=x+(count-1)*.7*w
            cd=d-count*depth*.53
            joints=[(rnd(-.05,.05),rnd(-.05,.05)) for _ in range(9)]
            rings=[]
            for t,span in [(0,1.25),(.28,1.13),(.54,1.03),(.65,1.07),(.72,.91),
                           (.87,.84),(.96,.77),(1,.48)]:
                ring=[]
                for i,(u,v) in enumerate([(-.87,-.71),(-.54,-1),(.12,-.94),(.68,-.86),
                                            (.98,-.32),(.81,.66),(.48,.95),(-.68,.79),(-1,.25)]):
                    a,b=joints[i]
                    px=cx+(u*span+a+rnd(-.095,.095))*w*scale+lean*(t-.72)
                    pd=cd+(v*span+b+rnd(-.09,.09))*depth*scale+.13*(t-.74)
                    py=-2.25+(height+2.25)*t+(a+.063*u+.036*v+rnd(-.032,.032))*t
                    ring.append((px,py,-pd))
                rings.append(ring)
            for lower,upper in zip(rings,rings[1:]):
                for j in range(9):
                    pts=[lower[j-1], lower[j],upper[j], upper[j-1]]
                    face.face(pts, [((x+.54*z)*.69,(y-.16*z)*.69) for x,y,z in pts])
            face.face(rings[-1])
            # Dwarf trees along ledges, never suspended off the cliff.
            for _ in range(gen.integers(0,8)):
                root=V(rings[-1][gen.integers(9)])
                root.y-=.023
                size=rnd(.089,.207)
                a=rnd(0,tau)
                form, age = gen.integers(0,2,2)
                mountain_shoot(root,size*1.16,a,int(form+age),
                               young=size<.135,lean=lean*.68)
