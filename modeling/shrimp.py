"""Freshwater dwarf shrimp. Run with Blender -b --factory-startup -P modeling/shrimp.py."""
from pathlib import Path
exec((Path(__file__).parent/'build.py').read_text().split('def pigment(kind):')[0])
group=bpy.data.objects.new('Shrimp',None)
bpy.context.collection.objects.link(group)
shell,legs,claws,whiskers,paddles,organs,eyes,glints=[Surface() for i in range(8)]

def oval(mesh,c,r,n=8,m=12):
    def point(u,v):
        a=(u-.5)*pi;b=v*tau
        return (c[0]+r[0]*sin(a),c[1]+r[1]*cos(a)*cos(b),c[2]-r[2]*cos(a)*sin(b)),u,v
    mesh.grid(n,m,point)

def tube(mesh,points,r,s,n=10,m=7,flat=1):
    # Parallel transport keeps the longitudinal seam aligned on the antennae.
    prev=V((0,0,1))
    frames=[]
    for i in range(n+1):
        u=i/n
        tangent=(curve(points,min(1,u+.002))-curve(points,max(0,u-.002))).normalized()
        if abs(tangent.dot(prev))>.999:prev=V((0,1,0))
        a=prev.cross(tangent).normalized()
        prev=tangent.cross(a).normalized()
        frames.append((curve(points,u),a,prev))
    def pt(u,v):
        c,a,b=frames[round(u*n)]
        p=c+(a*flat*cos(v*tau)-b*sin(v*tau))*(r+(s-r)*u)
        return p,u,v
    mesh.grid(n,m,pt)

def rod(mesh,a,b,r,s):
    tube(mesh,[a,b],r,s,3,7)

# The pleon has six hinged plates. The second overlaps the first and third.
# Cross sections are given as x, dorsal line, ventral line, half-breadth.
profile=[(-.405,.152,.122,.017),(-.364,.18,.122,.027),
 (-.277,.235,.139,.043),(-.217,.266,.129,.055),(-.16,.285,.111,.065),
 (-.115,.287,.099,.071),(-.07,.279,.092,.073),(.004,.267,.099,.071),
 (.059,.271,.106,.076),(.129,.289,.104,.083),(.211,.304,.11,.08),
 (.257,.301,.119,.077),(.294,.296,.137,.069),(.317,.290,.164,.056),
 (.339,.278,.201,.045),(.361,.263,.224,.028),(.379,.247,.244,.002)]
section=np.array([curve(profile,i/500) for i in range(501)])
def dimensions(x):
    return [float(np.interp(x,section[:,0],section[:,j])) for j in (1,2,3)]
cuts=[-.405,-.295,-.23,-.179,-.119,-.047,.025,.379]
for i,(x0,x1) in enumerate(zip(cuts,cuts[1:])):
    def plate(u,v):
        a=tau*v
        h=cos(a)
        x=(1-u)*x0+u*x1
        # Oblique sutures and flared, rounded skirts.
        skew=.016*sin(a)**2-.01*h
        x+=skew*(min(1,(x+.405)*17) if x<.025 else max(0,1-7*(x-.025)))
        top,base,w=dimensions(x)
        # Match the circumference of the adjoining plate exactly, then raise
        # the chitin edge just ahead of the hinge to catch the strip light.
        rim=1+.035*exp(-((u-.082)/.06)**2) if 0<u<1 and i else 1
        pleura=(.008 if i==4 else .004)*sin(pi*u)**2 if i<6 else 0
        y=(top+base)/2+(top-base)*.5*h*rim-pleura*max(0,-h)
        z=-w*sin(a)*(1-.117*h)*rim
        if i==6 and h>.2:y+=.003*exp(-z*z/.000045)
        return (x,y,z),u,v
    shell.grid(36 if i==6 else 12,28,plate)

# Laterally compressed rostral blade continuous with the dorsal keel.
def crest(x):
    t=(x-.268)/.217
    return .304-.006*sin(t*pi)+.018*t*t
def rostrum(u,v):
    x=.268+.217*u
    h=(.076*(1-u)**1.15+.002)
    w=.034*(1-u)**2+.0014
    a=tau*v
    return (x,crest(x)-h*.5*(1-cos(a)),-w*sin(a)*(1-.48*cos(a))),u,v
shell.grid(40,22,rostrum)
for i in range(8):
    x=.316+.0195*i
    h=crest(x)
    rod(shell,(x,h-.004,0),(x+.011,h+.006-.00049*i,0),.0048,.00035)
for side in (-1,1):
    def p(x,y,z):return (x,y,z*side)
    # Short tapered peduncles, with a translucent collar around the eye.
    tube(shell,[p(.276,.258,.045),p(.303,.268,.059),p(.321,.278,.066)],.021,.014,12,12)
    oval(shell,p(.316,.277,.067),(.017,.015,.014),12,20)
    oval(eyes,p(.321,.28,.071),(.018,.016,.014),20,32)
    oval(glints,p(.325,.287,.081),(.0023,.0019,.0017),7,10)
    # Paired antennal scales bridge the cheek to the first antennal joint.
    def scale(u,v):
        w=sin(pi*u)**.72
        a=v*tau
        return p(.304+.149*u,.236+.065*u+.011*w*cos(a),.044+.014*u-side*.006*w*sin(a)),u,v
    shell.grid(22,12,scale)
    tube(shell,[p(.259,.202,.064),p(.317,.228,.057),p(.364,.254,.048),p(.451,.300,.057)],.005,.0011,20,7)
    oval(shell,p(.318,.196,.029),(.028,.029,.019))
    for j in range(3):
        x=.307+j*.012
        tube(claws,[p(x,.198,.028),p(x+.019,.172,.043),p(x+.036,.163+.007*j,.037),p(x+.048,.139+.014*j,.034)],.008,.001,12,7)
    tube(shell,[p(.322,.236,.03),p(.372,.259,.037),p(.418,.275,.041),p(.468,.298,.047)],.012,.0008,17,10,.83)
    # The outer flagella sweep low while the antennules branch upward.
    for k,pts in enumerate([
        [p(.331,.217,.04),p(.379,.216,.055),p(.504,.245,.096),p(.696,.214+.045*side,.151),p(.878,.083+.067*side,.201)],
        [p(.344,.26,.027),p(.421,.278,.034),p(.506,.342,.051),p(.634,.438+.042*side,.097)],
        [p(.368,.266,.032),p(.427,.276,.041),p(.532,.293+.019*side,.059),p(.689,.277+.046*side,.108)]
    ]):
        tube(whiskers,pts,.00182,.00041,32,7)
        rod(whiskers,pts[0],pts[1],.0054,.0023)
        oval(whiskers,pts[1],(.0038,.0033,.0035),6,8)
    # Three long walking legs plus two shorter feeding claws on each side.
    for i in range(3):
        x=.197-i*.058
        dx=.026*side*(1 if i%2 else -1)
        joints=[p(x,.14,.044),p(x-.018,.106,.072),p(x-.09+.024*i,.089,.09),
                p(x-.048-.039*i+dx,.032,.123),p(x-.011-.067*i+dx,.004,.136)]
        for j,(a,b) in enumerate(zip(joints,joints[1:])):
            r=[.009,.006,.0048,.0034][j]
            rod(legs,a,b,r,.001 if j==3 else r*.75)
            oval(legs,a,(r,r,r),5,7)
        rod(legs,joints[-1],p(joints[-1][0]+.009,.00035,.142),.0015,.00025)
    for i in range(2):
        x=.245-i*.042
        offset=.021*side+.027*i
        end=p(.373+offset,.037+.014*i,.067+.036*i)
        path=[p(x,.172,.046),p(x-.012,.112,.068),p(.312+offset,.123,.095),p(.332+offset,.078,.086),end]
        for j,(a,b) in enumerate(zip(path,path[1:])):
            rod(claws,a,b,.008-j*.00068,.005)
            oval(claws,a,(.007,.006,.006),5,7)
        for sign in (-1,1):
            tip=V(end)+V((.017,-.025,sign*.003))
            tube(claws,[end,V(end)+V((.012,-.009,sign*.007)),tip],.0044,.0013,6,6)
            for j in range(4):
                rod(claws,tip,tip+V((j*.003,-.007,sign*.004)),.00067,.00025)
    for i in range(4):
        a=.302-.014*i
        tube(claws,[p(a,.192,.014),p(a-.006,.143,.032),p(a+.026,.114,.034),p(a+.061,.119,.03)],.0065,.0011,10,6)
    for i in range(5):
        x=.024-.054*i
        y=dimensions(x)[1]+.022
        tube(paddles,[p(x,y,.024),p(x-.014,y-.029,.034),p(x-.061,y-.049,.023)],.012,.001,10,7,.79)
        for j in range(6):
            rod(paddles,p(x-.014-.005*j,y-.031-.003*j,.03),p(x-.031-.007*j,y-.057,.032),.00077,.00028)
# Thin overlapping, longitudinally ribbed uropods.
for k in range(-2,3):
    def fin(u,v):
        w=(v-.5)*2
        spread=.016*sin(pi*u)**.65*w
        return (-.372-.123*u+.009*abs(k)*u+.004*w*w,
            .147-.078*u+.013*sin(3*u)+.003*abs(k)+spread*k*.4+.001*cos(v*29),
            .034*k*(.19+.81*u)+spread),u,v
    shell.grid(13,14,fin)
    for j in range(4):
        tube(shell,[fin(u,j/3)[0] for u in [0,.33,.67,1]],.0012,.00039,8,5)

# Gut and hepatopancreas seen through clear and Rili shells.
tube(organs,[(x,dimensions(x)[0]-.026,0) for x in np.linspace(-.36,.266,15)],.0024,.006,42,7)
oval(organs,(.166,.216,0),(.086,.043,.045),12,16)
oval(organs,(.24,.238,0),(.041,.036,.038),10,14)
for s,name,color,r in [
    (shell,"Shell",(.83,.023,.009),.32),(legs,"Leg",(.98,.43,.15),.42),
    (claws,"Claw",(.87,.28,.08),.34),(whiskers,"Feeler",(.98,.52,.21),.4),
    (paddles,"Swimmer",(.92,.27,.05),.42),(organs,"Organ",(.28,.079,.021),.51),
    (eyes,"Eye",(.032,.019,.007),.29),(glints,"EyeGlint",(1,.97,.85),.1)]:
    ob=s.finish(name,material(name,color,r),group)
    if s==shell:ob.active_material.use_backface_culling=False
bpy.ops.wm.save_as_mainfile(filepath=str(root/"modeling"/"Shrimp.blend"),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/"public"/"shrimp.glb"),export_format='GLB',export_yup=True)
