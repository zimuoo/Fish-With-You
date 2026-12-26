"""Lingshan gate. Gate proportions based on the reference photograph, using the original garden coordinates.
X right, Y down the photograph, D towards visitor. Depth is inferred."""
from pathlib import Path
exec(Path(__file__).with_name('build.py').read_text().split('def pigment(')[0])
S=.0139
def world(p):return ((p[0]-388)*S,(340-p[1])*S-1.39,p[2]*S-.21)
# Stretch the gate about the paving datum, leaving the land and lamp clearance fixed.
def gate_point(v):
    return (v[0]*1.11,v[1]*1.12,(v[2]+1.39)*1.10-1.39)
noise=np.random.default_rng(474)
def pigment(name,hexcolor,grain=.12):
    c=np.array(bytes_to_rgb(hexcolor))
    # multiscale mottling in texture space
    n=np.zeros((512,512))
    for f in [8,32,128,512]:
        p=noise.normal(size=(f,f))
        for axis in [0,1]:
            p=np.apply_along_axis(lambda a:np.interp(np.arange(512)*f/512,np.arange(f+1),np.r_[a,a[0]]),axis,p)
        n+=p*.5
    return material(name,(1,1,1),.84,c*(1+n[:,:,None]*grain))
def bytes_to_rgb(h):return np.array(list(bytes.fromhex(h)))/255
rock=pigment('花岗岩','716e65',.115)
moss=pigment('苔藓','515e2d',.18)
granite=pigment('浅灰石板','a6a198',.069)
clay=pigment('丹墙','ff4217',.038)
limestone=pigment('白石','ede4db',.052)
tile=pigment('琉璃瓦','bf6324',.09)
timber=pigment('檐下木构','322e2b',.18)
blue=pigment('石青','275490')
red=pigment('朱漆','ff3812')
gold=pigment('脊饰','e6aa42')
soil=pigment('土层','443629',.32)
class Batch(Surface):
    def face(self,pts,uv=None):
        k=len(self.xyz)
        for i,p in enumerate(pts):
            x,y,z=world(p);self.xyz.append((x,-z,y))
            self.uv.append(uv[i] if uv else ((p[0]+p[2]*.44)/45,(p[1]+p[2]*.55)/45))
        self.faces.append(tuple(range(k,k+len(pts))))
    def finish(self,name,m):
        obj=super().finish(name,m)
        obj.data.polygons.foreach_set('use_smooth',[False]*len(obj.data.polygons))
        return obj
batches={}
def part(name,m):return batches.setdefault((name,m),Batch())
def box(b,x,y,z,w,h,d):
    p=[(x+i*w/2,y+j*h/2,z+k*d/2) for k in [-1,1] for j in [-1,1] for i in [-1,1]]
    for f in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:b.face([p[i] for i in f])
def tube(b,a,e,r,t=None,n=7):
    a,e=V(a),V(e);l=(e-a).normalized()
    u=l.orthogonal().normalized();v=l.cross(u)
    def ring(i):return u*cos(tau*i/n)+v*sin(tau*i/n)
    for i in range(n):
        j,k=ring(i),ring(i+1)
        b.face([a+j*r,a+k*r,e+k*(t or r),e+j*(t or r)])
# Exact front stations from the reference, including taper at the outer corners.
wall=part('山门 · 收分墙身',clay);arch=part('山门 · 石券',limestone)
joint=part('山门 · 石券',granite)
def wedge(batch,back,front):
    batch.face(front)
    for i in range(len(back)):
        batch.face([back[i-1],back[i],front[i],front[i-1]])

# Radially cut voussoirs with a weathered recessed joint and a bevel on
# both arrises. The intrados stays at the original clear opening radius.
for x,r,cy in [(245,29,290),(388,40,289),(531,29,289)]:
    inner=r-8
    def pt(k,R,z):return (x-R*cos(pi*k/48),cy-R*sin(pi*k/48),z)
    for j in range(48):
        for z in [0,-53]:
            a,c=pt(j,r,z),pt(j+1,r,z)
            wall.face([a,c,(c[0],234,z),(a[0],234,z)])
            joint.face([pt(j,r,z),pt(j,inner,z),pt(j+1,inner,z),pt(j+1,r,z)])
        arch.face([pt(j,inner,0),pt(j,inner,-53),pt(j+1,inner,-53),pt(j+1,inner,0)])
    for side in [-1,1]:
        box(joint,x+side*(r-4),(340+cy)/2,-26.5,8,340-cy,53)
    for z,out in [(0,1),(-53,-1)]:
        blocks=17 if x==388 else 13
        for i in range(blocks):
            key=i==blocks//2
            def ring(R,depth,margin):
                return [pt((i+margin+(1-2*margin)*j/4)*48/blocks,R,z+out*depth) for j in range(5)]
            outer=r+(1.65 if key else .36)
            profile=[(0,inner,outer,.009),(.97,inner,outer,.009),
                     (2.14 if key else 1.49,inner+.52,outer-.43,.033)]
            for depth,lo,hi,gap in profile:
                arc=[ring(R,depth,gap) for R in (lo,hi)]
                if depth:
                    for before,after in zip(prev,arc):
                        for j in range(4):
                            arch.face([before[j],before[j+1],after[j+1],after[j]])
                    for j in (0,4):
                        arch.face([prev[0][j],prev[1][j],arc[1][j],arc[0][j]])
                prev=arc
            for j in range(4):
                arch.face([arc[0][j],arc[1][j],arc[1][j+1],arc[0][j+1]])
        for side in [-1,1]:
            for i in range(5):
                def course(depth,inset):
                    return [(x+side*(inner+rad),cy+(340-cy)*t/5+gap,z+out*depth)
                            for rad in (inset,8.36-inset)
                            for t,gap in ((i,.08+inset*.28),(i+1,-.08-inset*.28))]
                def quad(depth,inset):
                    a,b,c,d=course(depth,inset)
                    return [a,b,d,c]
                wedge(arch,quad(0,0),quad(.97,0))
                wedge(arch,quad(.97,0),quad(1.49,.49))
for a,c in [(163,216),(274,348),(428,502),(560,613)]:
    box(wall,(a+c)/2,287,-26.5,c-a,106,53)
    if a==163:a-=35
    if c==613:c+=35
    box(part('台基',rock),(a+c)/2,336,-26.5,c-a,8,56)
    for i in range(4):
        box(part('台基',granite),a+(i+.5)*(c-a)/4,335.2,-26.5,(c-a)/4-.31,4.42,57)
    for yy,hh,dd in [(331.7,1.4,58),(338.9,2.2,59)]:
        box(part('台基',rock),(a+c)/2,yy,-26.5,c-a,hh,dd)
# Recessed gates beneath the three stone arches.
iron=material('铁栅',(.038,.023,.016),.59)
for x,r in [(245,21),(388,32),(531,21)]:
    if x==388:continue
    grille=part('门栅',iron)
    for k in range(-10,11):
        X=x+r*k/10
        top=319-(1-(k/10)**2)*(9 if x==388 else 4)
        tube(grille,(X,340,-9),(X,top,-9),.46,n=6)
        tube(grille,(X,top,-9),(X,top-2.1,-9),.95,.04,n=6)
    for y in [323,334]:box(grille,x,y,-8.5,r*2,1.2,1.15)
    for a in [-1,0,1]:box(grille,x+r*a*.95,328,-8.4,1.48,24,1.55)
for sign,x in [(-1,163),(1,613)]:
    for z in [0,-53]:wall.face([(x,234,z),(x+sign*37,340,z),(x,340,z)])
    wall.face([(x,234,0),(x,234,-53),(x+sign*37,340,-53),(x+sign*37,340,0)])
box(part('墙帽',pigment('墙帽石','efc779',.04)),388,231,-26,454,7,60)
box(part('墙帽',rock),388,234.8,-26,454,1.25,58)
box(part('墙帽',timber),388,227.5,-23,452,1.65,66)
box(part('墙帽',gold),388,228.7,-26,455,.86,62)
box(part('通檐',blue),388,211,-29,434,33,44)
def roof(label,x,y,z,w,d,h):
    pans=part(label+' · 筒瓦',tile);edge=part(label+' · 戗脊',gold);wood=part(label+' · 檐口',timber)
    down=V((0,1,0))
    ridge=w*.32
    for side in [-1,1]:
        for end in [False,True]:
            outward=V((side,0,0) if end else (0,0,side))
            across=V((0,0,1) if end else (1,0,0))
            # Sweep each hip once. All four slopes share the very same corner
            # curve and the upper ends of the gables close on the ridge.
            def p(u,v):
                a,b=(side,u) if end else (u,side)
                rise=h*(.19*v+.81*v**1.88+.44*u**6*(1-v)**1.56)
                return V((x+a*w*.5*(1-.36*v),y-rise,z+b*d*.5*(1-v)))
            n=round((d if end else w)/2.56)
            for i in range(n):
                u=i*2/n-1;du=2/n
                strip=[p(u,j/6) for j in range(7)]
                other=[p(u+du,j/6) for j in range(7)]
                for j in range(6):
                    a,c,e,f=strip[j],other[j],other[j+1],strip[j+1]
                    pans.face([a,c,e,f] if not end or j<5 else [a,c,f])
                    if not i:continue
                    # Half cylinders follow the diminishing tile pitch toward
                    # the ridge, with no invisible lower shells inside the roof.
                    def half(k):
                        r=.76*(1-k/6*(.98 if end else .36))
                        return [strip[k]+across*(r*cos(q*pi/3))-down*(r*sin(q*pi/3)) for q in range(4)]
                    a1,a2=half(j),half(j+1)
                    for k in range(3):pans.face([a1[k],a2[k],a2[k+1],a1[k+1]])
                a,c=strip[0],other[0]
                # Deep soffit and fascia, trimmed with a narrow bronze bead.
                for b,dy,r in [(wood,1.03,1.41),(wood,2.94,.95),(edge,2.36,.22)]:
                    off=down*dy+outward*(1.18 if b is edge else 0)
                    tube(b,a+off,c+off,r,n=5)
                wood.face([a+3*down,c+3*down,other[2]+3*down,strip[2]+3*down])
                if i%2==1:
                    tube(wood,a+3.42*down,strip[2]+3.49*down,.62,n=4)
                if i:
                    # Round end tiles and gilded bosses alternate with pointed drips.
                    tip=a+outward*1.59
                    tube(pans,a,tip,.82,n=7)
                    edge.face([tip+across*(.79*cos(q*tau/7))+down*(.79*sin(q*tau/7)) for q in range(7)])
                mid=(a+c)/2+outward*1.43
                pans.face([mid-across*1.04,mid+across*1.04,mid+down*1.35])
            if end:continue
            for sign in [-1,1]:
                for j in range(6):
                    a,b=p(sign,j/6),p(sign,(j+1)/6)
                    tube(pans,a,b,1.78,n=7)
                    tube(edge,a-down*1.5,b-down*1.5,.48,n=5)
                tip=p(sign,0)
                elbow=tip+V((sign*1.92,-2.04,side*1.4))
                tube(pans,tip,elbow,1.85,1.28)
                tube(edge,elbow,elbow+V((sign*.3,-2.84,side*.74)),1.31,.09)
                # Small ridge beasts in descending order at the four corners.
                for k in range(4):
                    foot=p(sign,.095+k*.081)-down*1.11
                    head=foot+V((sign*.83,-2.08-.23*k,side*.54))
                    tube(edge,foot,head,1.21,.75,6)
                    tube(edge,head,head+V((sign*.61,.21,side*.94)),.76,.16,5)
                    tube(edge,foot,foot+V((-sign*.74,-1.6,-side*.89)),.71,.09,5)
    box(pans,x,y-h,z,ridge*2,3.68,3.66)
    tube(edge,(x-ridge,y-h-1.85,z),(x+ridge,y-h-1.85,z),.71)
    for s in [-1,1]:
        a=V((x+s*ridge,y-h,z))
        b=a+V((s*1.52,-3.58,0))
        tube(pans,a,b,2.64,1.97,8)
        tube(edge,b,b+V((-s*1.75,-2.7,0)),1.99,.19,7)
        tube(edge,b,b+V((-s*4.1,1.62,0)),1.29,.34,6)
    box(wood,x,y+6,z,w*.84,9,d*.78)
    for yy,mm,hh in [(4.76,blue,2.38),(6.1,gold,.52),(9.73,blue,1.35)]:
        box(part(label+' · 斗拱',mm),x,y+yy,z,w*.84+1.42,hh,d*.78+1.45)
roof('连廊',388,190,-39,487,79,13)
# Replace the small photographic crops with relief lettering and carved beams.
fonts=Path('/System/Library/AssetsV2/com_apple_MobileAsset_Font7')
font_path=next(fonts.glob('*/AssetData/Baoli.ttc'),Path('/System/Library/Fonts/Supplemental/Songti.ttc'))
font=bpy.data.fonts.load(str(font_path))
ivory=pigment('匾心 · 象牙白','ffdc85',.018)
ink=material('题字 · 朱砂',(.62,.029,.004),.56)
indigo=pigment('彩画 · 群青','172963',.04)
cyan=pigment('彩画 · 石绿','66b5be',.04)
def lettering(name,x,y,z,w,h,text,metal=ink):
    cell=w/len(text)
    for i,ch in enumerate(text):
        bpy.ops.object.text_add()
        ob=bpy.context.object;ob.name=name+' · '+ch
        cu=ob.data;cu.body=ch;cu.font=font;cu.resolution_u=10
        cu.extrude=.011;cu.bevel_depth=.002;cu.bevel_resolution=1
        cu.materials.append(metal)
        bpy.ops.object.convert(target='MESH')
        verts=ob.data.vertices
        low=V([min(v.co[j] for v in verts) for j in range(3)])
        high=V([max(v.co[j] for v in verts) for j in range(3)])
        scale=min(cell*.83/(high.x-low.x),h*.78/(high.y-low.y))
        for v in verts:
            p=v.co-(low+high)*.5
            v.co=(p.x*scale*S,-(p.z*scale+.32)*S,p.y*scale*S)
        X,Y,Z=world((x+cell*(i+.5-len(text)/2),y,z))
        ob.location=(X,-Z,Y)
def band(x,y,z,w,h):
    box(part('彩梁',indigo),x,y,z,w,h,.75)
    for sign in [-1,1]:
        box(part('金线',gold),x,y+sign*h*.455,z+.45,w,.34,.27)
        box(part('青线',cyan),x,y+sign*h*.363,z+.45,w,.32,.25)
    # Faceted lozenges, paired scrolls and a gilt central cartouche.
    for k in range(-2,3):
        X=x+k*w*.19
        for m,t in [(cyan,1),(gold,.66)]:
            path=[(X+a*w*.079*t,y+b*h*.31*t,z+.54) for a,b in [(-1,0),(-.57,-1),(.57,-1),(1,0),(.57,1),(-.57,1)]]
            for a,b in zip(path,path[1:]+path[:1]):tube(part('锦枋',m),a,b,.175,n=5)
        for j in range(8):
            a=j*pi/4
            tube(part('团花',ivory),(X,y,z+.62),(X+cos(a)*1.52,y+sin(a)*1.26,z+.62),.14,.31,5)
def plaque(x,y,w,text,name):
    width=w-7
    top=y+18
    h=24 if w>90 else 18
    center=top+12+h/2
    box(part('匾底',blue),x,(226+top)/2,11.95,width,226-top,.83)
    box(part('匾框',timber),x,center,12.58,width,h+2.3,1)
    box(part('匾心',ivory),x,center,13.15,width-2,h,.44)
    for sign in [-1,1]:
        box(part('匾框描金',gold),x,center+sign*(h/2+.16),13.43,width-1,.53,.39)
        box(part('匾框描金',gold),x+sign*(width/2-.8),center,13.43,.47,h,.39)
    lettering(name,x,center,13.39,width*.73 if w>90 else width-6,h,text)
    band(x,top+5.5,12.54,width,10.5)
    band(x,center+h/2+5.6,12.54,width,9.6)
    start=center+h/2+10.5
    for k in range(-10,11):
        box(part('裙板',indigo),x+k*width/22,(start+225)/2,12.42,.42,225-start,.46)
for x,y,w,W,text in [(245,158,66,112,'心會'),(388,144,106,155,'山靈'),(531,158,66,112,'物無')]:
    name='门楼 '+str(x)
    box(part(name,blue),x,(226+y)/2,-19,w,226-y,61)
    plaque(x,y,w,text,name)
    band(x,y+11,12,w,10)
    # The outer posts land on stone shoes. Recessed grille work wraps
    # around the side and rear elevations, visible from the ends of the tank.
    box(part(name,timber),x,226.35,-19,w+9,2.35,73)
    for s in [-1,1]:
        X=x+s*w/2
        for Z in (12,-49):
            tube(part(name+' · 楹柱',red),(X,226,Z),(X,y, Z),4.2,3.6,20)
            for a in [y+19,211,222]:
                tube(part(name+' · 柱箍',gold),(X,a,Z),(X,a-.87,Z),4.29,n=20)
            tube(part(name,granite),(X,227,Z),(X,223,Z),5.62,4.9,16)
            tube(part(name,limestone),(X,223,Z),(X,222,Z),5.31,4.36,16)
        box(part(name,timber),X,(y+244)/2,-18.5,1.6,206-y,51)
        for j in range(-7,8):
            box(part(name,red),X+s*1.02,(y+244)/2,-18.5+j*3.32,1.35,206-y,1.12)
        for t in (y+19,y+24,216,222):
            box(part(name,gold),X+s*1.63,t,-18.5,.58,.63,51)
    box(part(name,indigo),x,(y+244)/2,-50,w-7,206-y,1.4)
    for j in range(-8,9):
        box(part(name,red),x+j*(w-9)/16,(y+244)/2,-51,1.2,206-y,1.4)
    for t in (y+19,y+24,216,222):
        box(part(name,gold),x,t,-51.8,w-7,.63,.65)
    # Crossed bearing arms, graduated blocks and gilt projecting noses
    # carry the eave above the painted beam without masking its inscription.
    for j in range(-3,4):
        a=x+j*w/6
        box(part(name+' · 翘昂',indigo),a,y+15,15.8,5,3.8,8)
        for level,mat in enumerate((blue,cyan,blue)):
            yy=y+13.6-level*3.12
            zz=18.6+level*3.69
            half=2.62+level*1.19
            box(part(name+' · 翘昂',mat),a,yy,zz,half*2,1.88,3.36)
            box(part(name+' · 翘昂',indigo),a,yy-.58,zz-1,2.31,2.63,10.25)
            box(part(name+' · 描金',gold),a,yy-.58,zz+4.18,1.52,1.36,.45)
            for sign in [-1,1]:
                box(part(name+' · 翘昂',blue),a+sign*half,yy-1.13,zz,2.03,2.21,3.73)
        box(part(name+' · 描金',gold),a,y+14.2,20.72,2.36,.52,.38)
    for yy in [y+17,225]:
        box(part(name+' · 匾框',timber),x,yy,13,w-5,1.3,1.9)
    roof(name,x,y,-16,W,96 if x==388 else 82,16 if x==388 else 14)
for a,c in [(173,210),(280,331),(445,496),(565,603)]:
    band((a+c)/2,208,-5,c-a,12)
    for j in range(1,11):
        box(part('连廊格栅',indigo),a+j*(c-a)/11,220,-6.48,1.34,11,1.85)
    for yy in (214.1,225.3):
        box(part('连廊额枋',gold),(a+c)/2,yy,-5.65,c-a,.64,1.81)
    for j in range(4):
        X=a+(j+.5)*(c-a)/4
        for k,mat in enumerate((indigo,blue,cyan)):
            box(part('连廊斗拱',mat),X,200.8-2.83*k,-4,3.8+1.83*k,2.62,7.62+2*k)
        box(part('连廊斗拱',gold),X,197.6,1.02,2.7,1.66,.73)
for s in [-1,1]:
    for a in (172,290):
        X=388+s*(388-a)
        tube(part('连廊立柱',red),(X,227,2),(X,197,2),3.8,3.45,14)
    # Return the end bays around both corners. From the side of the tank
    # the gallery is seen behind the cedar trunks, underneath the hip roof.
    X=388+s*217
    for z in (-7,-29,-51):
        tube(part('连廊立柱',red),(X,227,z),(X,198,z),2.76,2.36,12)
        tube(part('连廊柱础',granite),(X,227,z),(X,224,z),3.14,2.89,12)
        for yy in (202,222):
            tube(part('连廊立柱',gold),(X,yy,z),(X,yy-1,z),2.81,n=12)
        for k,m in enumerate((blue,indigo,cyan)):
            box(part('连廊斗拱',m),X+s*(1+k*1.9),201-2.5*k,z,6+3*k,2.38,6+2.1*k)
    for z in (-18,-40):
        box(part('连廊侧窗',timber),X+s*.58,212,z,1.51,24,18)
        for j in range(-3,4):
            box(part('连廊窗棂',red),X+s*1.53,213,z+2.34*j,.74,19,.81)
        for yy in (204,208,218,222):
            box(part('连廊窗棂',gold),X+s*1.89,yy,z,.42,.39,18.1)
    for yy,m,h in [(201,indigo,4.12),(203,gold,.61),(223,blue,2.2)]:
        box(part('连廊侧梁',m),X,yy,-29,4.5,h,46)
for b in batches.values():
    b.xyz=[gate_point(v) for v in b.xyz]
for ob in bpy.context.scene.objects:
    ob.location=gate_point(ob.location)
    ob.scale=(1.11,1.12,1.10)
# Keep a narrow band of contact shade where plaster meets stone. Bake it
# in vertex colours so the tint stays in place when the water moves.
def plaster_shade(obj):
    import bmesh
    data=obj.data
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=5,use_grid_fill=True)
    bm.to_mesh(data)
    bm.free()
    rgba=[]
    for v in data.vertices:
        x=v.co.x/(S*1.11)+388
        y=340-(v.co.z+1.39)/(S*1.10)
        gap=min(sqrt((x-a)**2+max(0,cy-y)**2)-r for a,r,cy in
                ((245,29,290),(388,40,289),(531,29,289)))
        wet=exp(-max(0,332-y)/12)
        shade=(1-.35*exp(-max(0,gap)/3))*(1-.39*exp(-max(0,y-235)/6))
        rgba.extend((shade*(1-.34*wet),shade*(1-.41*wet),shade*(1-.23*wet),1))
    data.color_attributes.new(name='墙根与檐影',type='FLOAT_COLOR',domain='POINT').data.foreach_set(
        'color',np.asarray(rgba,dtype=np.float32))

# Garden and approach. Individual cut stones and planted foreground.
# The stair flights share landings with inclined cream stone panels.
stepstone=pigment('青灰踏步','807668',.096)
inlay=pigment('米黄石','d6bf93',.088)
def flight(x,width,blocks):
    # Each block has a sloping front arris and a recessed joint below it.
    joints=part('踏步砂浆',rock)
    tread=part('踏步',stepstone)
    for j in range(12):
        y=340+j*2.33
        z=22+j*7.55
        box(joints,x,y+19.35,z-.48,width,38,7.61)
        edges=[x-width*.5+width*i/blocks+(3*(-1)**j if 0<i<blocks else 0)
               for i in range(blocks+1)]
        for left,right in zip(edges,edges[1:]):
            profile=[(-3.82,0),(3.48,0),(3.82,.33),(3.82,2.19),(-3.82,2.19)]
            ends=[[(X,y+h,z+d) for d,h in profile] for X in (left+.066,right-.066)]
            for i in range(5):
                tread.face([ends[0][i-1],ends[0][i],ends[1][i],ends[1][i-1]])
            for end in ends:tread.face(end)
for i in range(-10,11):
    for j in range(-6,1):
        box(part('铺地',granite),388+27*i,356,8+21*j,26.86,32,20.75)
for s in [-1,1]:
    flight(388+s*165,81,3)
    for lo,hi in [(66,125),(206,271)]:
        for k in range(2):
            z=18+k*45.3
            y=339+k*13.98
            def slab(b,left,right,y0,d):
                p=[(388+s*a,y0+v*13.98+h,z+v*45.3) for h in (0,d) for v in (0,1) for a in (left,right)]
                for f in [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
                    b.face([p[i] for i in f])
            slab(part('陛石边框',stepstone),lo,hi,y,38)
            slab(part('陛石',inlay),lo+3,hi-3,y-.9,1.25)
            box(part('陛石横档',stepstone),388+s*(lo+hi)/2,y-.76,z+1,hi-lo,1.7,2.4)
flight(388,132,5)
def stone(b,x,y,z,w,h,d,n=13,rag=.19):
    phase=R()*6
    def p(i,j):
        a=tau*i/n;t=pi*j/(n//2)
        k=1+sin(t)*rag*(sin(a*3+t+phase)*.56+sin(a*7-t*3)*.29+.24*cos(a*12+t*7))
        return (x+w*(cos(a)*sin(t)*k+.19*cos(t)),y+h*cos(t)*k,z+d*sin(a)*sin(t)*k)
    for i in range(n):
        for j in range(n//2):
            q=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)]
            b.face(q[1:] if not j else q[:3] if j==n//2-1 else q)
# Keep the established seed sequence of the tree canopy.
for _ in range(1850*4+270):R()
# Oval leaves in paired sprays. Local axes keep petioles on the branch.
leafmats=[material('林冠 '+str(i),bytes_to_rgb(c)**2.2,.84) for i,c in enumerate(['162f23','23432a','335531','466b32','607d31','87a041'])]
def spray(p,u,tone,count=7):
    side=u.cross(V((0,1,.1))).normalized()
    roll=R()-.5
    side=(side+V((0,roll*2,0))).normalized()
    for j in range(count):
        v=j/(count-1)
        t=p+u*v
        direction=(u.normalized()*(.45+.6*v)+side*(-1 if j%2 else 1)+V((0,R()*.8-.36,0))).normalized()
        length=(4.2+R()*3.1)*(1-.26*v)
        vein=direction*length
        width=direction.cross(V((0,1,roll))).normalized()*length*(.226+R()*.084)
        tip=t+vein
        mid=t+vein*.49
        m=leafmats[min(5,max(0,tone+rng.choice([-1,0,0,1])))]
        part('细叶',m).face([t,mid-width,tip,mid+width])
def crown(x,y,z,r,hue,count):
    for j in range(count//7):
        a=R()*tau
        origin=V((x,y,z))+V((cos(a),R()-.55,sin(a)))*r*R()*.71
        spray(origin,V((cos(a),-.9*R(),sin(a)))*r*.57,hue)
exec(Path(__file__).with_name("conifers.py").read_text())
def tree(x,y,z,h,kind='grove'):
    # Preserve this garden's original photo-space seeds and proportions.
    conifer(*world((x,y,z)),h*S,kind,round(x*73+z*31+h))

for s in [-1,1]:
    for i in range(9):
        if i<2:continue
        x=388+s*(13+i*35)
        stone(part('后山',rock),x,363,-144,44,14+R()*13,38,18,.31)
        if i%2==0:tree(x,344,-109,92+R()*56)
        for j in range(7):crown(x,332-j*9,-141,21,1+j//4,156)
    for i in range(33):
        z=-123+R()*243
        offset=266+R()*51
        size=39+(143-z)*R()*.54
        # Rock shoulders under the trees, with the trunks clear above the bank.
        size=min(size,25+50*max(0,min(1,-z/128)))
        stone(part('峰石',rock),388+s*offset,369,z,32,size,41,20,.34)
    for offset,depth,height,kind in [(306,-95,201 if s<0 else 218,'spire'),
                                     (284,28,255 if s<0 else 220,'cedar'),
                                     (282,109,129 if s<0 else 150,'pine')]:
        tree(388+s*(offset+R()*7),365,depth,height,kind)
    for i in range(90):
        x=388+s*(128+R()*194);z=94+R()*103;h=6+R()*25
        stone(part('苔石',moss if R()<.54 else rock),x,375,z,12+R()*16,h,16,14,.29)
        crown(x,374-h,z,13,rng.randint(2,4),147)
# Vesicular scoria along the bank. Dark cavities are baked into the albedo.
def scoria():
    y,x=np.mgrid[:512,:512]
    rgb=np.clip(noise.normal(.94,.14,(512,512)),.55,1.35)
    for i in range(1380):
        cx,cy=noise.integers(0,512,2)
        r=2+noise.random()**3*11
        iy,ix=np.mgrid[-15:16,-15:16]
        d=np.hypot(ix,iy*1.27)/r
        rgb[(cy+iy)%512,(cx+ix)%512]*=1-.84*np.exp(-2*d*d)+.32*np.exp(-15*(d-1)**2)*np.sign(iy)
    return material('多孔玄武岩',(1,1,1),.94,rgb[:,:,None]*bytes_to_rgb('834b39'))
lava=scoria()
charcoal=pigment('黑火山岩','393432',.31)
def bank(s):
    for i in range(76):
        z=82+R()*135
        x=388+s*(128+R()*211)
        r=5+R()**2*13
        stone(part('火山石',lava if R()<.57 else charcoal),x,369,z,r,r*(.69+R()*.57),r*.83,10,.38)
    for j in range(19):
        z=99+j*6.5
        x=388+s*(121+R()*10)
        r=11+R()*7
        stone(part('池岸',lava if R()<.46 else charcoal),x,369,z,r,12+R()*9,11,13,.34)
    for i in range(46):
        z=116+R()*107
        x=388+s*(76+R()*34)
        r=2+R()*6
        stone(part('池底火山石',charcoal if R()<.69 else lava),x,396,z,r,r*.76,r,8,.38)
for side in [-1,1]:
    bank(side)
    # Loose scoria breaks up the front rim without covering the aquasoil.
    for offset in [148,229,312]:
        for i in range(11):
            x=388+side*(offset+R()*29-14)
            z=201+R()*19
            r=4+R()*8
            stone(part('火山石',lava if i%3 else charcoal),x,365+R()*3,z,r,r*.92,r*.91,11,.39)

exec(Path(__file__).with_name("lingshan_ridge.py").read_text())
exec(Path(__file__).with_name("lingshan_hall.py").read_text())
exec(Path(__file__).with_name("lingshan_skybridge.py").read_text())
garden_stone=material('林下岩层',(.71,.79,.64),.97)
texture=garden_stone.node_tree.nodes.new('ShaderNodeTexImage')
texture.image=bpy.data.images.load(str(root/'modeling/cliff.png'),check_existing=True)
garden_stone.node_tree.links.new(texture.outputs['Color'],garden_stone.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
for (name,m),b in batches.items():
    if name in ('峰石','后山'):
        m=garden_stone
        b.uv=[((x+.43*y)*.82,(z+.49*y)*.82) for x,y,z in b.xyz]
    obj=b.finish(name,m)
    if m==clay:plaster_shade(obj)
    if m==woodland:finish_wood(obj,b)
    if name in ['峰石','后山','苔石','池岸','火山石','池底火山石','溪谷砾石']:
        import bmesh
        bm=bmesh.new();bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
        # Cut in Blender Z-up space, just inside the pane and below the soil.
        for axis,limit,sign in [(2,-2.735,1),(0,-4.96,1),(0,4.96,-1),(1,-2.96,1),(1,8.46,-1)]:
            if all((v.co[axis]-limit)*sign>=0 for v in bm.verts):continue
            normal=V((0,0,0));normal[axis]=sign
            plane=V((0,0,0));plane[axis]=limit
            result=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=plane,plane_no=normal,clear_inner=True,dist=1e-6)
            edges=[e for e in result['geom_cut'] if isinstance(e,bmesh.types.BMEdge) and e.is_boundary]
            if edges:bmesh.ops.holes_fill(bm,edges=edges,sides=0)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(obj.data);bm.free()
        obj.data.polygons.foreach_set('use_smooth',[True]*len(obj.data.polygons))
link_needles('灵山寺松柏')
for obj in bpy.context.scene.objects:
    if obj.type=='MESH':
        low=min((obj.matrix_world@V(v)).z for v in obj.bound_box)
        assert low>=-2.79,(obj.name,low)
import sys
output=root/'public/lingshan.glb'
if '--' in sys.argv and '--staging' in sys.argv[sys.argv.index('--')+1:]:
    output=root/'.local-artifacts/lingshan.raw.glb'
    output.parent.mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling/Lingshan.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',export_gpu_instances=True,export_vertex_color="ACTIVE",export_yup=True,export_image_format='AUTO')
