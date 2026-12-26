"""Beigaofeng. A conjectural seven-storey brick and timber pagoda.

The historical tower is lost. Six bays follow the related south peak tower.
Local coordinates within a bay are across, up from summit, and out from axis.
"""

def build_pagoda():
    def batch(label, mat): return part("北高峰塔 · "+label,mat)
    stone=batch("须弥座",ash)
    base=batch("束腰与台阶",slate)
    lime=batch("粉壁",pigment("塔身 · 石灰抹面","f2d7a0",.12,streaks=.58))
    beam=batch("朱柱与枋",pigment("塔身 · 朱砂漆","aa3f23",.15,streaks=.36))
    bracket=batch("斗拱与望板",cedar)
    railing=batch("平座勾栏",relief)
    green=batch("阑额",pigment("塔身 · 石青","335452",.14))
    dark=batch("格扇与檐椽",ebony)
    # Four paper panels with varying fibre density and light at the centre.
    # The same transmittance map filters the interior lamps at night.
    u,v=np.meshgrid(np.linspace(-1,1,128),np.linspace(-1,1,256))
    paper=np.hstack([a*np.exp(-.36*(u-b)**2-.61*(v+.135)**2)
                     for a,b in ((.95,.17),(.73,-.21),(.82,.08),(.62,-.11))])
    paper*=noise.normal(1,.037,paper.shape)
    pixels=np.repeat(paper[:,:,None],3,axis=2)
    pane=batch("灯窗",material("塔内灯窗",(.67,.361,.169),.76,pixels))
    roof=batch("筒瓦",tiles)
    grey=batch("滴水与垂脊",rim)
    gold=batch("鎏金刹与风铎",brass)
    bronze=batch("露盘",pigment("塔刹 · 青铜","916036",.17,.46,.48))
    center=V((SUMMIT_X,SUMMIT_Y,-SUMMIT_D))
    up=V((0,1,0))
    c=cos(pi/6)
    # Keep one face on the uphill path, and peg every corner to bedrock.
    def rad(a): return V((sin(a),0,cos(a)))
    def ring(mesh, profile, n=6, origin=center):
        rays=[rad((i-.5)*tau/n) for i in range(n)]
        for (y,r),(h,s) in zip(profile,profile[1:]):
            for i,b in enumerate(rays):
                a=rays[i-1]
                face=[origin+up*y+a*r,origin+up*y+b*r,origin+up*h+b*s,origin+up*h+a*s]
                mesh.face(face[:3] if s==0 else face)
    for j in range(6):
        v=center+rad((j+.5)*pi/3)*.645
        assert abs(v.y-slope(v.x,-v.z))<.005
    ring(base,[(-.058,.615),(.029,.615),(.029,.558),(.079,.53),(.089,.469)])
    ring(stone,[(.024,.639),(.047,.639),(.054,.631),(.054,.53),(.062,.546),
                (.077,.547),(.085,.501),(.104,.501),(.119,.548),(.136,.548),(.136,0)])
    # Small flight leading from the exposed rock up through the stone apron.
    for i in range(7):
        rise=.135-i*.024
        z=.413+.043*i
        wbox(base,center.x,SUMMIT_Y+(rise-.094)*.5,center.z+z,.208,rise+.094,.046)
        wbox(stone,center.x,SUMMIT_Y+rise-.004,center.z+z,.214,.009,.048)

    def bay(j,y,r,h,last,level):
        N=rad(j*pi/3)
        T=up.cross(N)
        wall=r*c
        eave=r*1.71
        def p(u,v,d): return center+N*d+T*u+up*(y+v)
        def block(m,x,b,z,w,t,d):
            a=p(x-w*.5,b-t*.5,z-d*.5)
            u,v,l=T*w,up*t,N*d
            m.face([a,a+v,a+u+v,a+u])
            m.face([a+l,a+l+u,a+l+u+v,a+l+v])
            for q,s in ((a,v),(a+v,u),(a+v+u,-v),(a+u,-u)):
                m.face([q,q+l,q+l+s,q+s])
        # Masonry core, corner posts, load-bearing bands and painted frieze.
        wallHeight=h*(.792 if last else .923)
        block(lime,0,wallHeight*.5-.009,wall-.018,r,wallHeight,.036)
        block(beam,0,.011,wall,r+.023,.022,.028)
        wtube(beam,p(-.50*r,0,wall),p(-.5*r,.61*h,wall),.051*r,.041*r,10)
        for z in (.038,.506):
            wtube(gold,p(-.5*r,h*z,wall),p(-.5*r,h*(z+.016),wall),.053*r,n=10)
        block(beam,0,.53*h,wall+.003,r+.033,.065*h,.038)
        block(green,0,.601*h,wall+.01,r+.049,.076*h,.035)
        block(gold,0,.565*h,wall+.028,r+.032,.009*h,.005)
        # Alternate openings and blind niches from one floor to the next.
        main=(j+level)%2==0
        w=r*(.54 if main else .386)
        lo=h*(.055 if main else .168)
        top=h*.486
        dh=top-lo
        block(bracket,0,(top+lo)*.5,wall+.005,w+.018,dh+.012,.018)
        slot=((j+level*3)%4)*.25
        pane.face([p((a-.5)*w,lo+dh*b,wall+.017) for a,b in ((0,0),(1,0),(1,1),(0,1))],
                  [(slot+.003+.244*a,.012+.976*b) for a,b in ((0,0),(1,0),(1,1),(0,1))])
        for k in range(-3,4):
            block(dark,k*w/6,(top+lo)*.5,wall+.019,
                  r*(.023 if k%3==0 else .011),dh+.006,.007)
        for t in (0,.19,.79,1):
            block(beam,0,lo+t*dh,wall+.019,w+.014,h*.017,.01)
        if main:
            block(beam,0,lo+.072*dh,wall+.018,w,.153*dh,.009)
            for k in (-1,1):
                block(railing,k*w*.25,lo+.09*dh,wall+.023,w*.41,.092*dh,.005)
                wtube(gold,p(k*.027*r,lo+.32*dh,wall+.021),p(k*.027*r,lo+.32*dh,wall+.028),.003,.0025)
        else:
            block(beam,0,lo-.012,wall+.018,w+.038,.013,.028)
        # Projecting double arms, purlin and spaced square rafters.
        for k in range(-2,3):
            u=k*r*.25
            for i in range(2):
                a=.615+i*.066
                block(bracket,u,a*h,wall+.09*r,r*(.072+.024*i),.06*h,r*(.29+.18*i))
                block(railing,u,(a+.025)*h,wall+(.21+.085*i)*r,r*(.17+.048*i),.033*h,.035*r)
            block(gold,u,.704*h,wall+.33*r,.043*r,.031*h,.015)
        block(beam,0,h*.717,wall+.306*r,r*1.38,.053*h,r*.079)
        # A walkable timber balcony with fine uprights and a double rail.
        if level:
            for t in (.076,.187):
                block(railing,0,h*t,1.177*r,1.368*r,.021*h,.021*r)
            for k in range(-4,4):
                u=k*r*.17
                post=k%2==0
                block(beam,u,.092*h,1.177*r,(.033 if post else .015)*r,h*(.23 if post else .19),.026*r)
                if post: block(gold,u,.213*h,1.177*r,r*.036,h*.018,.032*r)
        # Each course follows a catenary-like roof sweep. The corner rises
        # progressively across the hip, including the soffit and ridge tiles.
        def tile(u,t):
            a=(.095 if last else .91)*r
            reach=a+(eave-a)*t
            lift=.158*h*t**2.3*abs(u)**3.7
            v=h*(.706+(.386 if last else .286)*(1-t)**1.79)+lift
            return p(u*reach*.5,v,c*reach)
        courses=18 if level<4 else 15
        for k in range(courses):
            u=2*k/courses-1
            v=2*(k+1)/courses-1
            path=[tile(u,i/6) for i in range(7)]
            adj=[tile(v,i/6) for i in range(7)]
            off=up*(.053*h)
            for i in range(6):
                a,b=path[i:i+2]
                f,g=adj[i:i+2]
                roof.face([a,b,g,f])
                bracket.face([a-off,f-off,g-off,b-off])
                # Rounded covers overlap the troughs below. Leave the
                # underside open where the half-barrels bed into the clay.
                for t in range(4):
                    l=(T*cos(pi*t/4)+up*sin(pi*t/4))*.027*r
                    m=(T*cos(pi*(t+1)/4)+up*sin(pi*(t+1)/4))*.027*r
                    roof.face([a+l,a+m,b+m,b+l])
                if k==0:
                    wtube(grey,a+up*.009,b+up*.009,.038*r,n=7)
            a,f=path[-1],adj[-1]
            dark.face([a-off,f-off,f,a])
            wtube(grey,a-N*.007,a+N*.004,r*.026,n=8)
            wtube(roof,a+N*.004,a+N*.005,r*.026,.003*r,8)
            # Pendulous water drips alternate with the rounded tile ends.
            lip=(a+f)*.5+N*.001
            grey.face([a,f,lip-up*.041*r])
            wtube(bracket,path[2]-off,a-off,.017*r,n=4)
        # Hip crest, hung bronze wind bells and separate leaf clappers.
        tip=tile(-1,1)
        direction=(tip-tile(-1,.83)).normalized()
        wtube(grey,tip+up*.009,tip+up*.021+direction*.027,r*.033,r*.004)
        bell=tip-up*(h*.141)
        wtube(bronze,tip,bell,.0024,n=5)
        ring(gold,[(v*h,s*h) for v,s in [(-.061,.042),(-.049,.033),(-.024,.025),(-.013,.026),(-.005,.021),(0,.01)]],12,bell)
        ring(bronze,[(-.058*h,.04*h),(-.051*h,0)],12,bell)
        wtube(bronze,bell,bell-up*h*.109,.0015,n=4)
        gold.face([bell-up*h*.102,bell+(-up*.144+T*.024)*h,bell-up*h*.185,bell+(-up*.144-T*.024)*h])
        if not level:
            # Cut a gap in the low stone parapet above the front staircase.
            for k in range(-4,4):
                if not j and -1<=k<1: continue
                block(stone,(k+.5)*.075,.089,.521,.076,.015,.014)
                block(base,(k+.5)*.075,.055,.521,.076,.013,.024)
            for k in range(-4,4):
                if not j and not k: continue
                block(stone,k*.075,.076,.521,.017,.083,.017)
                block(stone,k*.075,.114,.521,.023,.009,.023)
                wtube(stone,p(k*.075,.118,.521),p(k*.075,.132,.521),.012,.004,8)

    y=.136
    for level,h in enumerate((.383,.328,.312,.297,.283,.269,.326)):
        r=.328*.926**level
        if level:
            ring(bracket,[(y-.038,r*1.11),(y-.021,r*1.35),(y-.009,r*1.41),(y,r*1.41),(y,0)])
            ring(railing,[(y-.02,r*1.425),(y-.007,r*1.425)])
        for j in range(6): bay(j,y,r,h,level==6,level)
        y+=h

    # Lotus pedestal, inverted bowl, seven diminishing metal disks, pearl.
    start=center+up*y
    def cast(m,profile): ring(m,profile,24,start)
    cast(bronze,[(-.023,.084),(.035,.074),(.047,.083),(.055,.081),(.072,.055),
                 (.087,.052),(.105,.035),(.119,.024),(.315,.009),(.391,.002),(.395,0)])
    cast(gold,[(.043,.084),(.049,.085),(.053,.082)])
    for i in range(7):
        y0=.113+i*.028
        r=.063-.005*i
        cast(gold,[(y0,.013),(y0+.002,r),(y0+.007,r),(y0+.013,.017)])
    cast(gold,[(.294,.009),(.3,.024),(.31,.013),(.32,.022),(.334,.026),(.344,.022),(.358,.007),(.376,.002)])
