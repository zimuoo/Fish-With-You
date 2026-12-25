"""Articulated Monkey King aquarium figurine. Coordinates in tank space."""
import bpy, math, random
from math import sin,cos,pi,tau
from mathutils import Vector as V
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(76)
def rgb(h):
    return tuple((i/255)**2.2 for i in bytes.fromhex(h))+(1,)
gold='f6bb42'; edge='ffe193'; bronze='a0521d'; silk='c51624'; red='8d0b1b'
black='211728'; fur='b35817'; hair='ec9826'; skin='efaa77'; cream='fff2cb'
mat=bpy.data.materials.new('Painted enamel')
mat.use_nodes=True
bs=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
bs.inputs['Roughness'].default_value=.39
bs.inputs['Metallic'].default_value=.16
node=mat.node_tree.nodes.new('ShaderNodeVertexColor')
node.layer_name='Enamel'
mat.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
def joint(name,parent=None,pos=(0,0,0)):
    global group,xyz,faces,colors
    group=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)
    group.parent=parent
    x,y,z=pos
    group.location=(x,-z,y)
    xyz=[];faces=[];colors=[]
    return group
def finish():
    if not xyz:return
    mesh=bpy.data.meshes.new(group.name+' sculpture')
    mesh.from_pydata(xyz,[],faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    col=mesh.color_attributes.new(name='Enamel',type='FLOAT_COLOR',domain='POINT')
    col.data.foreach_set('color',colors)
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent=group
def grid(n,m,fn,tint):
    start=len(xyz)
    for i in range(n+1):
        for j in range(m):
            x,y,z=fn(i/n,j*tau/m)
            xyz.append((x,-z,y))
            colors.extend(rgb(tint(i/n,j) if callable(tint) else tint))
            if i:
                a=start+i*m+j;b=start+i*m+(j+1)%m
                faces.append((a-m,a,b,b-m))
def oval(p,r,c,rot=0,n=10):
    def pt(u,a):
        x,y,z=r[0]*sin(pi*u)*cos(a),-r[1]*cos(pi*u),r[2]*sin(pi*u)*sin(a)
        return p[0]+x*cos(rot)-y*sin(rot),p[1]+x*sin(rot)+y*cos(rot),p[2]+z
    grid(n,2*n,pt,c)
def stem(path,r,c,m=10):
    ps=list(map(V,path))
    if isinstance(r,(int,float)):r=[r]*len(ps)
    frames=[]
    normal=V((0,0,1))
    for i,p in enumerate(ps):
        tangent=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized()
        if abs(tangent.dot(normal))>.98:normal=V((1,0,0))
        side=tangent.cross(normal).normalized()
        normal=side.cross(tangent).normalized()
        frames.append((normal,side))
    def pt(u,a):
        i=round(u*(len(ps)-1))
        normal,side=frames[i]
        return ps[i]+r[i]*(normal*cos(a)-side*sin(a))
    grid(len(ps)-1,m,pt,c)
def band(y,w,d,h,c):
    grid(6,28,lambda u,a:((w+h*cos(tau*u))*cos(a),y+h*sin(tau*u),(d+h*cos(tau*u))*sin(a)),c)
def atlas(name,rough,metal):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(root/'modeling'/(name+'.png')))
    tex.image.pack()
    tree.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
    return m
face=atlas('king-face',.74,0)
armor=atlas('king-armor',.47,.34)
def surface(name,fn,material,n=30,m=64):
    verts=[];uv=[];polys=[]
    for i in range(n+1):
        for j in range(m):
            x,y,z,u,v=fn(i/n,tau*j/m)
            verts.append((x,-z,y));uv.append((u,v))
            if i:
                a=i*m+j;b=i*m+(j+1)%m
                polys.append((a-m,a,b,b-m))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],polys)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(polys))
    layer=mesh.uv_layers.new()
    layer.data.foreach_set('uv',[f for loop in mesh.loops for f in uv[loop.vertex_index]])
    mesh.materials.append(material)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent=group
def profile(values,t):
    x=min(.999999,t)*(len(values)-1)
    i=int(x);return values[i]+(values[i+1]-values[i])*(x-i)
def garment(name,ys,widths,depths,offset=(0,0,0),region=(0,1),flare=0):
    def cloth(t,a):
        cut=flare*max(0,1-2*t)
        w=profile(widths,t)
        d=profile(depths,t)
        seam=1+.026*sin(14*a+2*t)+.014*sin(21*a-3*t)
        return (offset[0]+cos(a)*w*seam,offset[1]+ys[0]+t*(ys[1]-ys[0])+cut*(.04*abs(cos(a))+.017*cos(8*a)),
                offset[2]+sin(a)*d*seam,.5+.49*cos(a),region[0]+(region[1]-region[0])*t)
    surface(name,cloth,armor)
hero=joint('Wukong')
torso=joint('Torso',hero)
garment('Lamellar cuirass',(.036,.323),[.097,.101,.105,.116,.138,.142,.095],[.07,.077,.078,.086,.093,.084,.068])
oval((0,.315,0),(.084,.09,.061),red)
oval((0,.355,0),(.055,.08,.048),fur)
for y,w,d,c,r in [(.065,.11,.082,black,.019),(.05,.118,.085,gold,.004),(.081,.116,.085,gold,.004),(.316,.084,.067,red,.011),(.333,.078,.059,red,.011)]:
    band(y,w,d,r,c)
for j in range(7):
    grid(6,56,lambda u,a:((.086+.006*cos(tau*u)+.005*sin(4*a+j*.45))*cos(a),
      .309+.0057*j+.006*sin(tau*u)+.007*sin(3*a+j*.37),
      (.079+.007*cos(tau*u)+.004*cos(5*a+j*.38))*sin(a)),[red,'a60d15',silk,'941620'][j%4])
for i in range(9):
    a=i*pi/8
    oval((.118*cos(a),.065,.098*sin(a)),(.009,.011,.007),gold,0,6)
for s in [-1,1]:
    grid(18,12,lambda u,a:(s*(.021+u*.023+.011*sin(6*u))+.014*cos(a),.324-u*(.092+s*.022),.093+.015*sin(3*u)+.004*sin(a)),silk)
    for i in range(4):
        stem([(s*(.08+.009*i),.05,0),(s*(.12+.009*i),-.059,-.018),(s*(.14+.008*i),-.142+.011*i,-.042)],[.024,.035,.015],red if i%2 else silk)
finish()
head=joint('Head',torso,(0,.358,.009))
def skull(t,a):
    # The frontal atlas landmarks drive both the sculpt and the projection.
    y=.155*t
    w=profile([.026,.046,.058,.063,.067,.068,.068,.063,.052,.034,.001],t)
    x=cos(a)*w
    u=.5+x/.143
    v=(.145-y)/.142
    def bulge(cx,cy,sx,sy):
        return math.exp(-((abs(u-.5)-cx)/sx)**2-((v-cy)/sy)**2)
    relief=.004*bulge(.175,.267,.147,.082)-.003*bulge(.174,.386,.10,.066)
    relief+=.007*bulge(0,.505,.082,.142)+.010*bulge(0,.59,.116,.081)+.004*bulge(.081,.602,.045,.044)
    relief+=.010*bulge(.205,.518,.123,.12)+.012*bulge(0,.753,.198,.13)
    relief+=.004*bulge(0,.805,.113,.025)-.003*bulge(0,.775,.12,.012)
    relief+=.007*bulge(0,.894,.115,.055)
    d=profile([.038,.06,.065,.066,.068,.071,.074,.073,.059,.032,.001],t)
    z=sin(a)*d+max(0,sin(a))**2*relief
    # Carry the makeup with the sculpt, keeping UVs at the original landmarks.
    front=max(0,sin(a))**2
    y+=front*(.005*bulge(.088,.301,.109,.072)-.002*bulge(.284,.32,.075,.078)
              +.003*bulge(0,.652,.052,.046)+.0017*bulge(.086,.608,.058,.071)
              +.005*bulge(.15,.772,.095,.076)+.002*bulge(.21,.489,.097,.068))
    x+=front*(u-.5)*(.029*bulge(0,.595,.128,.083)+.014*bulge(0,.767,.18,.076))
    if sin(a)<0:u=(.055+.031*cos(a)) if cos(a)<0 else (.945+.031*cos(a))
    return x,y,z,u,max(.005,min(.995,1-v))
surface('Facial anatomy',skull,face,96,144)
for s in [-1,1]:
    oval((s*.065,.064,-.008),(.015,.024,.012),'b87547')
    oval((s*.071,.064,.001),(.007,.016,.004),'86462a')
    for j in range(430):
        t=rng.uniform(.12,.75)
        a=rng.uniform(-.45,.73)
        x,y,z,*_=skull(t,a)
        length=rng.uniform(.008,.032)
        stem([(s*x,y,z),(s*(x+.005),y-length*.5,z-.002),(s*(x+.003),y-length,z-.007)],
             [.0008,.00061,.00004],rng.choice(['824118','602b12','a55a20','d79047']),4)
for j in range(240):
    x=rng.uniform(-.042,.042)
    y=.009+abs(x)*.45+rng.random()*.01
    z=.061-abs(x)*.47
    stem([(x,y,z),(x*1.08,y-.012,z+.004),(x*1.17,y-.026*rng.uniform(.83,1.42),z-.001)],
         [.00085,.00061,.00004],rng.choice(['844117','ac5923','683012','c28037']),4)
garment('Crown filigree',(.123,.176),[.069,.072,.068,.055,.029],[.076,.079,.071,.062,.035],region=(.48,.93))
for y,w,c in [(.122,.069,gold),(.13,.071,bronze),(.167,.045,gold)]:
    band(y,w,w+.007,.004,c)
for j in range(16):
    a=tau*j/16
    oval((.057*cos(a),.159,.064*sin(a)),(.006,.018,.006),gold,0,6)
for s in [-1,1]:
    stem([(s*.06,.12,.044),(s*.042,.121,.066),(s*.013,.12,.078),(0,.11,.079),(s*.011,.106,.079),(s*.016,.112,.079)],.0026,edge)
oval((0,.144,.079),(.014,.018,.008),gold)
oval((0,.144,.086),(.009,.014,.005),red)
finish()
for s,side in [(-1,'L'),(1,'R')]:
    joint('Plume'+side,head,(s*.048,.166,0))
    def arc(t):return (s*(.34*t+.036*sin(pi*t)),.53*sin(t*2.36),-.53*t*t)
    stem([arc(j/80) for j in range(81)],[.014-.012*j/80 for j in range(81)],lambda u,j: gold if u<.19 else black,9)
    for j in range(47):
        u=j/50
        for k in [-1,1]:
            p=V(arc(u));end=V(arc(u+.056))+V((k*.027*(1-u*.56),0,0))
            stem([p,end],[.006,.0003],gold if j<10 else 'cf995a' if j%5==0 else '42241d',5)
    finish()
    arm=joint('Arm'+side,torso,(s*.14,.286,0))
    oval((0,-.083,0),(.045,.108,.047),'aa6022')
    garment('Shoulder'+side,(-.09,.058),[.058,.067,.085,.074,.051,.013],[.062,.069,.091,.077,.056,.015],region=(.16,.99),flare=.42)
    for k in range(9):
        a=pi*k/8
        oval((.066*cos(a),-.053,.071*sin(a)),(.005,.006,.005),gold,0,5)
    finish()
    elbow=joint('Elbow'+side,arm,(0,-.171,0))
    oval((0,-.065,0),(.039,.107,.04),red)
    garment('Bracer'+side,(-.149,-.021),[.031,.034,.041,.044],[.033,.035,.042,.045],region=(0,.51))
    for y in [-.018,-.045,-.125,-.137]:band(y,.037,.038,.003,gold)
    finish()
    hand=joint('Hand'+side,elbow,(0,-.174,0))
    oval((0,0,0),(.034,.037,.033),skin)
    for j in range(4):
        oval(((j-1.5)*.017,-.023,.024),(.011,.029,.019),'db8954',0,6)
    oval((-s*.031,0,.031),(.017,.031,.014),skin,s*.6)
    finish()
    if s<0:
        joint('Staff',hand,(0,0,.014))
        stem([(0,-.753,0),(0,-.749,0),(0,.749,0),(0,.753,0)],[0,.016,.016,0],black,16)
        for k in [-1,1]:
            stem([(0,k*.468,0),(0,k*.471,0),(0,k*.753,0),(0,k*.761,0)],[.016,.021,.021,0],gold,16)
            for y in [.476,.497,.68,.71,.74]:band(k*y,.022,.022,.003,bronze)
        finish()
    leg=joint('Hip'+side,hero,(s*.061,0,0))
    oval((0,-.101,0),(.064,.144,.063),silk)
    garment('Fauld'+side,(-.146,.04),[.082,.074,.068,.065],[.09,.084,.078,.068],region=(.01,.46),flare=.45)
    finish()
    knee=joint('Knee'+side,leg,(0,-.23,0))
    oval((0,-.102,0),(.046,.134,.047),black)
    garment('Greave'+side,(-.18,-.008),[.035,.046,.051,.048],[.043,.051,.056,.05],region=(.02,.59))
    garment('Kneecap'+side,(-.068,.029),[.027,.053,.057,.05,.029],[.042,.056,.061,.061,.036],(0,0,.009),(.47,.99))
    for y in [-.061,-.077,-.174]:band(y,.046,.049,.003,gold)
    finish()
    joint('Foot'+side,knee,(0,-.215,0))
    oval((0,-.012,.019),(.041,.042,.068),black)
    stem([(0,-.016,-.034),(0,-.021,.037),(0,-.023,.079),(0,-.015,.104),(0,.001,.112)],[.024,.033,.027,.014,.002],'352324',20)
    oval((0,-.047,.033),(.043,.008,.083),'7f5330')
    for j in range(4):
        stem([(-.034,-.024,.026+j*.014),(0,.012-j*.003,.031+j*.014),(.034,-.024,.026+j*.014)],.002,bronze,6)
    finish()
    joint('Ribbon'+side,torso,(s*.061,.326,-.061))
    grid(32,10,lambda u,a:(s*(.105*u+.04*sin(5*u))+.045*cos(a),-.53*u,-.023-.122*u+.035*sin(8*u)+.003*sin(a)),silk)
    finish()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling'/'Wukong.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'wukong.glb'),export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_image_format='JPEG',export_jpeg_quality=94)
