"""Laojunshan foreground pailou. Shared world-space batches with laojunshan.py.
The lower gate's grey tiles separate its silhouette from the gilded summit.
"""

def nantianmen_archway():
    gate_terrace_and_lions()
    z = -.55
    base = -1.39
    slate = pigment("山门 · 青灰琉璃","344951",.18,.48,streaks=.38)
    glaze = pigment("山门 · 筒瓦脊","556a70",.15,.39,streaks=.36)
    vermilion = pigment("山门 · 丹漆","b33519",.14,.52,streaks=.43)
    azurite = material("山门 · 石青", (.038, .105, .186), .64)
    green = material("山门 · 孔雀绿", (.024, .212, .193), .63)
    leaf = pigment("山门 · 贴金","ffcd68",.08,.38,.18)
    plaque = pigment("山门 · 漆匾","0f1d29",.11,.59,streaks=.25)

    def batch(m):
        return part("南天门 · 木石构", m)

    def block(m, x, y, w, h, d, off=0):
        wbox(batch(m), x, y, z+off, w, h, d)

    def rod(m, a, b, r, r2=None, n=6):
        wtube(batch(m), a, b, r, r2, n)

    def rim(m, x, y, offset, r, thickness, n=24):
        ring = [(x+r*cos(i*tau/n), y+r*sin(i*tau/n), z+offset) for i in range(n)]
        for a, b in zip(ring, ring[1:]+ring[:1]):
            rod(m, a, b, thickness, n=4)

    # Stone shoes, stepped lotus pedestals, tapered lacquer columns and collars.
    for x in [-2.58,-1.16,1.16,2.58]:
        large = abs(x)<2
        r = .123 if large else .106
        top = 1.14 if large else .62
        for y,w,h,d,m in [
            (.05,.46,.10,.84,granite),(.126,.42,.052,.78,limestone),
            (.205,.36,.109,.704,granite),(.278,.407,.036,.75,limestone),
            (.31,.36,.03,.70,hanbaiyu)
        ]:
            block(m,x,base+y,w,h,d)
        for sign in (-1,1):
            for m,w,h,o in [(stepstone,.278,.075,.355),(limestone,.238,.055,.362)]:
                block(m,x,base+.205,w,h,.009,sign*o)
            # Drum-shaped stone braces with concentric carved border.
            off=sign*.30
            centre=V((x,base+.464,z+off))
            for radius,width,m in [(.143,.067,granite),(.125,.074,limestone),(.099,.078,granite),(.091,.082,limestone)]:
                for side in (-1,1):
                    end=centre+V((side*width,0,0))
                    rod(m,centre,end,radius,n=24)
                    rod(m,end,end+V((side*.002,0,0)),radius,0,24)
            block(limestone,x,base+.391,.13,.135,.29,.2*sign)
        for lo,hi,r1,r2,m in [(.312,.37,1.38,1.31,granite),(.37,.409,1.25,1.45,hanbaiyu),
                                (.409,.46,1.45,1.06,limestone),(.46,.484,1.1,1.1,bronze_gold)]:
            rod(m,(x,base+lo,z),(x,base+hi,z),r1*r,r2*r,20)
        wtube(part("南天门 · 楹柱",vermilion),(x,base+.455,z),(x,top,z),r,r*.90,24)
        for y in [base+.49,base+.528,top-.72,top-.67,top-.08]:
            rr=r*(1.02-.10*(y-base-.46)/(top-base-.46))
            rod(bronze_gold,(x,y,z),(x,y+.015,z),rr,rr,24)

    # Bracket clusters: projecting blocks carry the eave purlin, transverse
    # arms are stepped back on the lower courses to catch grazing shadows.
    def brackets(cx,y,w,d):
        count=round(w/.27)
        for s in (-1,1):
            for n in range(count+1):
                x=cx+w*(n/count-.5)
                for j,m in enumerate([green,azurite,vermilion]):
                    h=y-.198+j*.052
                    off=s*(.128+j*.053)
                    block(m,x,h,.078+j*.042,.041,.16+j*.045,off)
                    for side in (-1,1):
                        block(bronze_gold if j==0 else cyan,x+side*(.032+j*.019),h+.027,.039,.022,.038,off+s*(.057+j*.025))
                    block(timber,x,h+.012,.04,.048,d*(.43+j*.19))
                    block(leaf,x,h+.009,.026,.021,.008,s*d*(.215+j*.095))
            block(timber,cx,y-.066,w+.25,.056,.06,s*d*.4)
            block(vermilion,cx,y-.061,w+.26,.024,.016,s*(d*.4+.03))

    def roof(cx,y,w,d,h):
        # The four slopes meet on identical swept hip curves. Reproduce
        # the concave tile pans, convex cover tiles and exposed eave ends.
        ridge=w*.5-d*.39
        for sign in (-1,1):
            for end in (False,True):
                def pt(u,v):
                    a=sign if end else u
                    b=u if end else sign
                    rise=h*(.23*v+.77*v**1.86+.39*abs(u)**4.6*(1-v)**1.46)
                    return V((cx+a*((1-v)*w*.5+v*ridge),y+rise,z+b*d*.5*(1-v)))
                n=round((d if end else w)/.049)
                for i in range(n):
                    u=2*i/n-1
                    for j in range(6):
                        a,b=pt(u,j/6),pt(u+2/n,j/6)
                        c,f=pt(u+2/n,(j+1)/6),pt(u,(j+1)/6)
                        batch(slate).face([a,b,f] if end and j==5 else [a,b,c,f])
                        if not end or j<5:
                            rod(glaze,a,f,.011,.010,5)
                        if i==0 or (not end and i==n-1):
                            if not end:
                                r,t=(a,f) if i==0 else (b,c)
                                rod(glaze,r,t,.033,n=7)
                                lift=V((0,.026,0))
                                rod(bronze_gold,r+lift,t+lift,.010)
                        if j==0:
                            for m,dy,rad in [(slate,-.017,.027),(timber,-.048,.019),(bronze_gold,-.066,.005)]:
                                offset=V((0,dy,0))
                                rod(m,a+offset,b+offset,rad,n=5)
                            outer=V((sign,0,0) if end else (0,0,sign))
                            tip=a+outer*.028
                            rod(glaze,a,tip,.017,n=7)
                            rod(bronze_gold,tip,tip+outer*.004,.012,0,7)
                            # Actual curved soffit hides the backs of the tiles.
                            rise=V((0,.053,0))
                            batch(timber).face([a-rise,b-rise,pt(u+2/n,.41)-rise,pt(u,.41)-rise])
                if end:continue
                for side in (-1,1):
                    e=pt(side,0)
                    horn=e+V((side*.08,.123,sign*.043))
                    rod(glaze,e,horn,.037,.004)
                    rod(bronze_gold,e+V((0,.035,0)),horn,.013,.002)
                    wind_bell("南天门",e-V((0,.044,0)),1.5)
                    for k in range(4):
                        crest=pt(side,.12+.093*k)
                        rod(bronze_gold,crest,crest+V((side*.014,.076-.005*k,0)),.017,.009)
        block(glaze,cx,y+h+.014,2*ridge,.072,.088)
        block(bronze_gold,cx,y+h+.048,2*ridge,.013,.098)
        for s in (-1,1):
            horn=V((cx+s*ridge,y+h,z))
            elbow=horn+V((s*.06,.089,0))
            rod(glaze,horn,elbow,.056,.035,10)
            rod(bronze_gold,elbow,elbow+V((-s*.044,.068,0)),.033,.005)
            rod(bronze_gold,horn,horn+V((-s*.12,.014,0)),.036,.012)

    def caisson(cx, y, w, h, off, n):
        # Polychrome lozenges and raised gold bosses on a continuous beam.
        block(azurite,cx,y,w,h,.019,off)
        for s in (-1,1):
            block(leaf,cx,y+s*h*.43,w,h*.058,.007,off+.012)
            block(green,cx,y+s*h*.34,w,h*.081,.007,off+.012)
        for i in range(n):
            x=cx+(i-(n-1)*.5)*w/n
            p=[(x+a*w/n,y+b*h,off+z+.012)
               for a,b in [(-.48,0),(-.25,-.27),(.25,-.27),(.48,0),(.25,.27),(-.25,.27)]]
            batch(green if i%2 else indigo).face(p)
            for a,b in zip(p,p[1:]+p[:1]):
                rod(ivory,a,b,.004,n=4)
            rod(leaf,(x,y,z+off+.012),(x,y,z+off+.026),h*.113,h*.055,8)
            for j in range(8):
                a=j*pi/4
                rod(leaf,(x+.012*cos(a),y+.012*sin(a),z+off+.015),
                    (x+.046*cos(a),y+.027*sin(a),z+off+.017),.005,.002,4)
            for side in (-1,1):
                rim(ivory,x+side*w/n*.294,y,off+.018,.014,.003,9)

    def brace(x,y,side,L):
        # Continuous curved profile: a pierced bracket over each opening.
        curve=[(0,0),(1,0),(.96,-.14),(.72,-.15),(.68,-.28),
               (.51,-.31),(.28,-.54),(.26,-.69),(.12,-.76),(.12,-.95),(0,-1)]
        for depth in (-.068,.068):
            pts=[(x+side*L*a,y+L*b*.86,z+depth) for a,b in curve]
            batch(vermilion).face(pts)
            if depth>0:
                for a,b in zip(pts[1:-1],pts[2:]):
                    rod(bronze_gold,a,b,.007)
                for a,b,r in [(.29,-.27,.123),(.53,-.162,.061),(.134,-.53,.069)]:
                    rim(leaf,x+side*L*a,y+b*L*.86,.072,r*L,.006,16)
                    scroll=[]
                    for j in range(17):
                        u=j/16
                        d=r*L*(.82-.72*u)
                        scroll.append((x+side*(L*a+cos(8*u)*d),y+b*L*.86+sin(8*u)*d,z+.078))
                    for start,end in zip(scroll,scroll[1:]):
                        rod(leaf,start,end,.004,n=4)
        for a,b in zip(curve,curve[1:]+curve[:1]):
            batch(timber).face([(x+side*L*p,y+L*q*.86,z+t)
                                for (p,q),t in [(a,-.068),(b,-.068),(b,.068),(a,.068)]])

    def taiji(x,y):
        # Two nested arcs form the S-divider between the black and white fish.
        def disc(m,dx,dy,r,off):
            ring=[(x+dx+r*cos(tau*i/32), y+dy+r*sin(tau*i/32), z+off) for i in range(32)]
            batch(m).face(ring)
        disc(plaque,0,0,.116,.132)
        radius=.090
        half=[(x+radius*sin(i*pi/24),y+radius*cos(i*pi/24),z+.134) for i in range(25)]
        batch(leaf).face(half)
        for side,m,spot in [(-1,plaque,leaf),(1,leaf,plaque)]:
            disc(m,0,side*radius/2,radius/2,.136)
            disc(spot,0,side*radius/2,radius*.117,.139)
        rim(bronze_gold,x,y,.133,.113,.009)
        for i in range(8):
            a=i*pi/4
            for k in range(3):
                r=.129+.013*k
                segments=[(-.04,.04)] if (i>>k)&1 else [(-.04,-.009),(.009,.04)]
                for u,v in segments:
                    rod(leaf,(x+r*cos(a)-u*sin(a),y+r*sin(a)+u*cos(a),z+.114),
                        (x+r*cos(a)-v*sin(a),y+r*sin(a)+v*cos(a),z+.114),.0037,n=4)

    def bay(cx,w,y):
        large = cx==0
        h=.508 if large else .321
        yc=y-.29-h/2
        lower=yc-h/2-.084
        for side in (-1,1):
            brace(cx+side*(w/2-.102),lower-.058,-side,.52 if large else .338)
        block(timber,cx,lower,w,.16,.26)
        block(timber,cx,y-.263,w+.14,.086,.32)
        caisson(cx,lower,w-.19,.134,.13,7 if large else 5)
        # Shadowed backing, inset lacquer, carved side panels, stepped frame.
        block(vermilion,cx,yc,w-.08,h,.164)
        pw=1.56 if large else .91
        for side in (-1,1):
            for j in range(4):
                x=cx+side*(pw/2+.054+(w-pw-.27)*j/7)
                block(leaf if j%2 else timber,x,yc,.015,h-.016,.016,.087)
        block(timber,cx,yc,pw+.07,h+.032,.218)
        block(plaque,cx,yc,pw,h,.036,.123)
        for k in (-1,1):
            block(bronze_gold,cx,yc+k*(h/2-.006),pw,.023,.021,.147)
            block(bronze_gold,cx+k*(pw/2-.011),yc,.023,h,.021,.147)
            block(leaf,cx,yc+k*(h/2-.035),pw-.076,.006,.009,.145)
            block(leaf,cx+k*(pw/2-.038),yc,.006,h-.069,.009,.145)
            for r in (-1,1):
                block(leaf,cx+k*(pw/2-.071),yc+r*(h/2-.067),.066,.009,.013,.148)
                block(leaf,cx+k*(pw/2-.097),yc+r*(h/2-.051),.009,.039,.013,.148)
        txt="山君老" if large else ("源道" if cx<0 else "境仙")
        lettering("老君山金匾" if large else "南天门侧匾",cx,yc,z+.148,pw*.846,h*.93,txt,leaf)
        if large:
            for k in (-1,1):
                taiji(cx+k*.946,yc)
        else:
            # Turned red lantern, brass ribs and pendant below each side bay.
            top=lower-.16
            rod(bronze_gold,(cx,lower,z),(cx,top,z),.006)
            hoops=[(0,.042),(.024,.071),(.074,.097),(.144,.097),(.193,.07),(.217,.041)]
            for (a,r),(b,q) in zip(hoops,hoops[1:]):
                rod(ribbon_red,(cx,top-a,z),(cx,top-b,z),r,q,16)
                for i in range(8):
                    u=tau*i/8
                    rod(bronze_gold,(cx+r*cos(u),top-a,z+r*sin(u)),(cx+q*cos(u),top-b,z+q*sin(u)),.003,n=4)
            for a in [0,.209]:
                rod(bronze_gold,(cx,top-a,z),(cx,top-a-.016,z),.052,n=12)
            rod(vermilion,(cx,top-.22,z),(cx,top-.349,z),.014,.027)
        depth=1.13 if large else .868
        brackets(cx if large else cx*1.06,y,w if large else 1.25,depth)
        # Side eaves finish over the column, clear of the centre plaque.
        roof(cx if large else cx*1.09,y,3.34 if large else 1.78,depth,.409 if large else .302)

    bay(0,2.32,1.31)
    for side in (-1,1):
        bay(1.87*side,1.42,.659)


def relief_ramp(y0, z0):
    """Inclined granite slab along the centre of the ceremonial approach."""
    carve=part("南天门 · 丹陛云纹",granite)
    border=part("南天门 · 丹陛压边",granite)
    field=part("南天门 · 丹陛",granite)
    def point(x,t,lift=0):
        return V((x,y0+.22-.42*t+lift,z0+.52+1.15*t))
    def slab(m,lo,hi,bottom,top):
        v=[point(x,t,h) for x in (lo,hi) for t in (0,1) for h in (bottom,top)]
        for f in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
            m.face([v[i] for i in f])
    slab(field,-.354,.354,-.086,0)
    for s in (-1,1):
        slab(border,.322*s,.37*s,-.09,.031)
        slab(carve,.295*s,.31*s,.001,.014)
        for j in range(5):
            t=.112+j*.19
            # A scrolling ruyi cloud mirrored around the central ridge.
            chain=[]
            for i in range(28):
                u=i/27
                theta=2.25*pi*u
                r=.067*(1-.83*u)
                chain.append(point(s*(.201-r*sin(theta)),t+r*cos(theta)*.86,.012))
            chain[:0]=[point(s*(.022+.17*u),t-.058+.116*u*u,.012) for u in (0,.25,.50,.75)]
            for a,b in zip(chain,chain[1:]):
                wtube(carve,a,b,.009,n=6)
            wtube(carve,point(s*.033,t+.009,.006),point(s*.087,t+.082,.012),.014,.003,6)
