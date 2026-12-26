"""White stone cloud bridge. Start on the lowest hall step, finish at the west gate of the pagoda."""
def cloud_bridge():
    def plan(t):
        a=1-t
        return (-1.78*a*a*(1+2*t)+3*.37*a*t*t+1.685*t**3,
                5.73*a**3+3*4.42*a*a*t+6.25*t*t*(3-2*t))
    def level(t):
        return 2.02-0.953*t+.59*sin(pi*t)
    def point(t,w,y):
        x,d=plan(t)
        a,b=plan(t-.0001);c,e=plan(t+.0001)
        L=sqrt((c-a)**2+(e-b)**2)
        return V((388+(x+w*(e-b)/L)/S,340-(y+1.39)/S,(.21-d+w*(c-a)/L)/S))
    def span(mat,a,b,width,top,base,shift=0):
        pts=[point(t,w+shift,f(t)) for f in (top,base) for w in (-width,width) for t in (a,b)]
        for face in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
            mat.face([pts[i] for i in face])
    arch=part('仙桥 · 玉石拱券',limestone)
    stone=part('仙桥 · 石阶',granite)
    seam=part('仙桥 · 青灰石',stepstone)
    rail=part('仙桥 · 雕栏',ivory)
    cap=part('仙桥 · 莲花柱头',gold)
    def soffit(t):
        return level(t)-.24-1.24*(2*t-1)**2
    for i in range(96):
        a=i/96;b=(i+1)/96
        span(seam,a,b,.157,level,lambda t:level(t)-.065)
        span(stone,a,b,.153,lambda t:soffit(t)+.132,soffit)
        for side in [-1,1]:
            for off in [.008,.124]:
                tube(arch,point(a,side*.154,soffit(a)+off),point(b,side*.154,soffit(b)+off),.006/S,n=6)
            if i%2==0:
                tube(seam,point(a,side*.154,soffit(a)+.014),point(a,side*.154,soffit(a)+.118),.002/S,n=4)
        y=level((a+b)/2)
        span(stone,a,b,.18,lambda t:y+.012,lambda t:y-.039)
        if i%6==0 or i<7 or i>89:
            span(stone,a,b,.135,lambda t:level(t)-.04,lambda t:soffit(t)+.09)
        for s in [-1,1]:
            for w,dy,r,m in [(.159,.038,.72,arch),(.159,.136,.83,arch),(.159,.148,.23,cap),(.151,-.055,.5,rail)]:
                tube(m,point(a,w*s,level(a)+dy),point(b,w*s,level(b)+dy),r,n=8)
            if i%2==0:
                tube(arch,point(a,.159*s,level(a)+.025),point(a,.159*s,level(a)+.137),.52,n=6)
    for i in range(17):
        t=i/16
        for s in (-1,1):
            def pillar(m,u,v,r,q):
                tube(m,point(t,s*.159,level(t)+u),point(t,s*.159,level(t)+v),r,q,8)
            pillar(arch,-.006,.18,1.55,1.2)
            pillar(cap,.174,.196,1.6,.72)
            pillar(arch,.196,.218,1.28,.12)
            if i%4==0:
                pillar(part('仙桥 · 灯柱',red),.19,.323,.64,.64)
                pillar(cap,.32,.345,2.7,1.83)
                pillar(part('仙桥 · 灯芯',ivory),.345,.41,1.75,1.92)
                pillar(part('仙桥 · 灯檐',timber),.41,.441,3.15,.63)
                pillar(cap,.44,.465,.7,.1)
    for a,b in [(0,.065),(.96,1)]:
        span(seam,a,b,.16,lambda t:soffit(t)+.1,lambda t:-1.8)
cloud_bridge()
