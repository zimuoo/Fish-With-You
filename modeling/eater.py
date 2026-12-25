"""Golden algae grazer. Coordinates here are aquarium space (Y up)."""
from pathlib import Path
import bpy, numpy as np
from mathutils import Vector as V
from math import pi,sin,cos,sqrt,exp
# Reuse the mesh/material definitions without running the tank generation.
exec((Path(__file__).parent/'build.py').read_text().split('def pigment(kind):')[0])
group=bpy.data.objects.new('Eater',None)
bpy.context.collection.objects.link(group)
noise=np.random.default_rng(219)
s=Surface()
# Caudal peduncle to upper lip: x, dorsal height, ventral height, half width
shape=[(-.36,.134,.057,.00001),(-.352,.134,.057,.011),(-.315,.137,.059,.016),(-.23,.145,.056,.025),(-.12,.165,.048,.043),(.015,.188,.036,.061),(.104,.212,.028,.075),(.175,.222,.025,.083),(.236,.213,.022,.087),(.306,.194,.021,.087),(.35,.177,.020,.082),(.397,.149,.021,.073),(.433,.119,.017,.063),(.465,.087,.016,.049),(.488,.074,.018,.035),(.498,.061,.025,.022),(.5,.049,.044,.003),(.5,.046,.046,0)]
def skin(u,v):
    x,a,b,w=curve(shape,u)
    theta=tau*v
    h=-cos(theta)
    y=b+(a-b)*(.5+.5*h)
    z=w*sin(theta)*(1-.13*h)
    # Broad ventral plane and a recessed seat for the fleshy lip.
    y-=.011*exp(-((x-.162)/.156)**4)*exp(-(z/.048)**4)*max(0,-h)**2
    y+=.014*exp(-((x-.445)/.041)**4)*exp(-(z/.045)**4)*max(0,-h)**2
    # Slightly indented opercular fold and a fleshy snout
    fold=x-.307-.029*h-.036*h*h
    z*=1+.044*exp(-((fold-.008)/.012)**2)-.062*exp(-(fold/.005)**2)
    return (x,y,z),(x+.36)/.86,.5+.499*h
s.grid(160,96,skin)
# Join the ventral seam so the normals remain continuous under the pane.
s.faces=[tuple(k-96 if k%97==96 else k for k in face) for face in s.faces]
y,x=np.mgrid[-1:1:768j,-.36:.5:1536j]
def cloud(h,w):
    a=noise.normal(size=(h,w))
    b=np.array([np.interp(np.linspace(0,w-1,x.shape[1]),np.arange(w),r) for r in a])
    u=np.linspace(0,h-1.001,x.shape[0])
    i=u.astype(int)
    return b[i]+(b[i+1]-b[i])*(u-i)[:,None]
fuzz=.048*cloud(230,455)+.028*cloud(43,86)+.025*noise.normal(size=x.shape)
base=blend(np.array([.94,.47,.065]),[1.,.863,.074],.43+.72*y+.81*(x-.02)+.12*cloud(5,9))
base=blend(base,[1.,.955,.51],(y-.52)*1.56+fuzz)
base=blend(base,[1.,.826,.61],(-y-.44)*1.73+fuzz)
base=blend(base,[1.,.59,.14],(x-.38)*10)
fold=x-.307-.029*y-.036*y*y
base=blend(base,[.49,.139,.04],.85*np.exp(-(fold/.005)**2)*np.exp(-((y-.18)/.57)**2))
base=blend(base,[1.,.92,.48],np.exp(-((fold-.01)/.007)**2)*.78)
# Offset ranks of scales with a narrow pale edge and a wider shadow below
r=y*7.5+.44*np.sin(11*x)+.14*cloud(12,50)
u=(x*48+.5*(np.floor(r)%2)+.092*cloud(35,85))%1-.5
dist=(r%1)-.74+1.49*u*u
edge=np.exp(-(dist/.08)**2)-.59*np.exp(-((dist+.14)/.21)**2)
line=y+.079+.032*np.sin(x*14)+fuzz*.34
shade=1+(.153*edge+.037*cloud(28,70))*np.clip(-fold*30,0,1)+fuzz*.57-.102*np.exp(-(line/.057)**2)*np.clip(-fold*19,0,1)
shade+=.067*cloud(65,145)*np.clip((x-.29)*14,0,1)
# Subtle segment shadows along the pale centreline.
vent=np.clip((-y-.66)*3,0,1)*np.clip((.33-x)*15,0,1)
shade+=vent*(.021*np.sin(174*x+14*y)+.029*cloud(12,120))
base=blend(base,[1.,.72,.38],.52*vent)
# Soft pale ventral field with paired gill margins, fading into the golden flanks.
milk=np.clip((-y-.44)*2,0,1)*np.clip((x+.29)*6,0,1)*np.clip((.46-x)*10,0,1)
base=blend(base,[1.,.89,.691],milk*(.79+.06*cloud(12,34)))
gill=x-.293-.065*(y+1.)
shade+=milk*(-.27*np.exp(-(gill/.004)**2)+.15*np.exp(-((gill+.008)/.006)**2))
trunk=s.finish('EaterSkin',material('Marigold',(.91,.51,.04),.39,base*shade[...,None]),group)
opercula(group,trunk,skin,0,.009,True)
def oval(mesh,center,rad,d=12):
    mesh.grid(d,d*2,lambda a,b:((center[0]+rad[0]*sin(pi*a)*cos(tau*b),center[1]+rad[1]*cos(pi*a),center[2]-rad[2]*sin(pi*a)*sin(tau*b)),a,b))
def tube(s,path,radius,n=16,m=6):
    def point(a,b):
        o=path(a)
        axis=(path(min(a+.001,1))-path(max(a-.001,0))).normalized()
        e=axis.cross(V((0,1,0)) if abs(axis.y)<.94 else V((0,0,1))).normalized()
        f=e.cross(axis)
        return o+radius(a)*(e*cos(tau*b)+f*sin(tau*b)),a,b
    s.grid(n,m,point)
def translucent(name,color,a):
    m=material(name,color,.36)
    m.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=a
    m.surface_render_method='DITHERED'
    return m
mem=translucent('Amber silk',(.84,.59,.19),.305)
ray=translucent('Keratin rays',(1.,.79,.27),.79)
def fan(name,root,edge,n):
    sheet,lines=Surface(),Surface()
    def pt(u,v):
        a=curve(root,u);b=curve(edge,u)
        mid=(a+b)/2
        mid.x+=.01
        mid.y+=.001*sin(u*n*tau)
        mid.z+=.0028*cos(u*n*tau)
        return (1-v)**2*a+2*(1-v)*v*mid+v*v*b
    sheet.grid(n*5,12,lambda u,v:(pt(u,v),u,v))
    for i in range(n+1):
        tube(lines,lambda v:pt(i/n,v),lambda v:(.00215 if i==0 else .00136)*(1-.815*v),10,5)
        if 0<i<n:
            tube(lines,lambda v:pt((i+.4*v)/n,.47+.53*v),lambda v:.00059*(1-.76*v),6,4)
    sheet.finish('Fin'+name,mem,group)
    lines.finish('Ray'+name,ray,group)
fan('Caudal',[(-.34,.132,0),(-.348,.098,0),(-.34,.058,0)],[(-.494,.186,0),(-.482,.16,0),(-.462,.107,0),(-.47,.068,0),(-.5,.009,0)],18)
fan('Dorsal',[(.137,.192,0),(.036,.173,0),(-.108,.15,0)],[(.014,.301,0),(-.031,.285,.003),(-.088,.233,.007),(-.16,.195,.005),(-.184,.159,0)],11)
fan('Anal',[(-.155,.056,0),(-.208,.065,0)],[(-.232,.006,0),(-.276,.004,0),(-.264,.056,0)],7)
for side in [-1,1]:
    fan('Pectoral'+str(side),[(.305,.073,.078*side),(.28,.042,.051*side)],[(.237,.007,.155*side),(.202,.003,.146*side),(.174,.018,.117*side),(.153,.062,.097*side)],11)
    fan('Pelvic'+str(side),[(.017,.053,.042*side),(-.026,.049,.037*side)],[(-.056,.005,.09*side),(-.094,.004,.084*side),(-.125,.045,.071*side)],8)
eye,ring,pupil,glint,nostril=[Surface() for _ in range(5)]
for k in (-1,1):
    for obj,z,r,h in [(eye,.068,.025,.012),(ring,.075,.0208,.008),(pupil,.081,.012,.0058)]:
        oval(obj,(.392,.116,k*z),(r,r,h),18)
    oval(glint,(.397,.122,k*.086),(.0021,.0022,.00084),7)
    oval(nostril,(.453,.084,k*.038),(.0042,.002,.0019),7)
for obj,name,color,rough in [(eye,'Orbit',(.127,.044,.009),.43),(ring,'Iris',(.98,.65,.067),.26),(pupil,'Pupil',(.003,.002,.009),.17),(glint,'Reflex',(1.,.98,.87),.16),(nostril,'Nares',(.25,.084,.007),.49)]:
    if name=='Iris':
        v,u=np.mgrid[0:1:192j,0:1:192j]
        warp=np.arctan2(np.cos(pi*u),np.sin(pi*u)*np.cos(tau*v))
        reflect=.76+.15*np.sin(warp*67)+.075*np.cos(129*warp)+.1*noise.normal(size=v.shape)
        obj.finish('Eater'+name,material(name,color,rough,np.array([1.,.87,.18])*reflect[...,None]),group)
    else:obj.finish('Eater'+name,material(name,color,rough),group)
# Ventral mouth with an arched slit, muscular folds and a deformable pad
def mouth(u,v,lift):
    a=tau*v
    # A transverse oral slit and a broad, uneven caudal pad under the jaw.
    r,y=curve([(0,.016),(.25,.014),(.42,.009),(.50,.003),(.58,.002),
        (.66,.0035),(.75,.0004),(.84,0),(.93,.001),(.98,.0035),
        (1,.007),(.97,.016),(.87,.023),(.69,.033)],u)[:2]
    c,s=cos(a),sin(a)
    r*=1+.012*sin(7*a)+.009*cos(11*a+.3)+.005*sin(27*a)
    # Arch the opening and taper the two corners of the mouth.
    dx=.036*r*c*(.26+.74*r*r) + .005*(1-r*r)-.011*r*r*s*s
    # Dilate the internal slit without peeling the sealing ring off the pane.
    inner=max(0,1-(u/.39)**2)**2
    dx+=lift*.0055*inner*c*min(1,r*5)
    y+=lift*.003*inner
    dz=.055*r*s*(1-.124*c*r)
    y+=.00048*sin(28*a+1.24*sin(5*a)+.4*cos(7*a))*exp(-((u-.32)/.12)**2)
    return (.451+dx,max(0,y),dz),u,v

v,u=np.mgrid[0:1:512j,0:1:512j]
radial=np.cos(28*tau*v+.6*np.sin(5*tau*v)+.48*np.sin(16*u))
c=blend(np.array([.106,.039,.022]),[.673,.257,.156],(u-.125)*12)
c=blend(c,[1.,.674,.478],(u-.207)*7)
c=blend(c,[1.,.825,.618],(u-.386)*4)
c=blend(c,[.965,.555,.23],(u-.654)*3.2)
c*=(1+.046*radial*np.exp(-((u-.32)/.15)**2)-.15*np.exp(-((u-.397)/.04)**2)+.03*noise.normal(size=v.shape))[...,None]
inhaling_mesh(group,'SuckerLip',material('Papillose lip',(.94,.44,.09),.36,c),74,148,mouth)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling'/'Eater.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'eater.glb'),export_format='GLB',export_yup=True,export_image_format='AUTO')
