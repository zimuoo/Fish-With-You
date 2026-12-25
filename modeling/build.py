"""Build the editable freshwater specimen library and its glTF runtime copy."""
import bpy, numpy as np, random, os
from math import sin,cos,pi,exp,sqrt
from mathutils import Vector as V
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(241)
R=rng.random
tau=pi*2
def material(name,color,rough=.45,pixels=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    m.diffuse_color=(*color,1)
    bs.inputs['Base Color'].default_value=m.diffuse_color
    bs.inputs['Roughness'].default_value=rough
    if pixels is not None:
        h,w,_=pixels.shape
        im=bpy.data.images.new(name+' albedo',w,h,alpha=False)
        rgba=np.ones((h,w,4),np.float32)
        rgba[:,:,:3]=np.clip(pixels,0,1)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()
        node=m.node_tree.nodes.new('ShaderNodeTexImage')
        node.image=im
        node.location=(-480,220)
        m.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
    return m

# Grids are designed in tank coordinates and converted to Blender Z-up.
class Surface:
    def __init__(self):
        self.xyz=[];self.uv=[];self.faces=[]
    def grid(self,n,m,fn):
        for i in range(n+1):
            for j in range(m+1):
                p,u,v=fn(i/n,j/m)
                self.xyz.append((p[0],-p[2],p[1]))
                self.uv.append((u,v))
                k=len(self.xyz)-1
                if i*j:self.faces.append((k-m-2,k-1,k,k-m-1))
    def finish(self,name,mat,parent=None):
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.xyz,[],self.faces)
        data.update()
        layer=data.uv_layers.new()
        layer.data.foreach_set('uv',np.asarray([self.uv[l.vertex_index] for l in data.loops],dtype=np.float32).ravel())
        data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
        obj=bpy.data.objects.new(name,data)
        bpy.context.collection.objects.link(obj)
        obj.parent=parent
        data.materials.append(mat)
        return obj

def curve(points,u):
    f=u*(len(points)-1)
    i=min(int(f),len(points)-2)
    t=f-i
    a,b,c,d=[V(points[max(0,min(k,len(points)-1))]) for k in [i-1,i,i+1,i+2]]
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)))

def blend(a,b,t):
    t=np.clip(t,0,1)[...,None]
    return a*(1-t)+np.array(b)*t

def opercula(group,body,section,hinge,travel,grazer=False):
    """Fit paired flaps and the flexible lining to the original cheek UVs."""
    for lining in (False,True):
        poses=[]
        for lift in (0,1):
            mesh=Surface()
            for side in (-1,1):
                def point(a,b):
                    w=sin(pi*b)
                    angle=(b-.54)*.275
                    if grazer:
                        h=sin(tau*angle)
                        x=.307+.029*h+.036*h*h
                        lo,hi=.46,.66
                        for _ in range(14):
                            mid=(lo+hi)/2
                            if section(mid,.25)[0][0]<x:lo=mid
                            else:hi=mid
                        edge=mid
                        angle+=.25
                    else:
                        edge=hinge-.073*w+.014*(b-.5)
                    u=edge+(.038 if grazer else .073)*w*(1-a)
                    if lining:u=edge-.004*w*(1-a)
                    (x,y,z),tx,ty=section(u,angle)
                    gap=(.0011+travel*lift)*w
                    if lining:
                        z+=gap*a-.002*(1-a)
                    else:
                        z+=.00035+w*.0018*sin(pi*a)+gap*a*a
                    return (x,y,side*z),tx,ty
                mesh.grid(3 if lining else 12,32,point)
            poses.append(mesh)
        mat=material(group.name+'Branchial',(.092,.012,.016),.58) if lining else body.data.materials[0]
        obj=poses[0].finish(group.name+('GillSlit' if lining else 'Operculum'),mat,group)
        obj.shape_key_add(name='Basis')
        target=obj.shape_key_add(name='Exhale')
        target.data.foreach_set('co',np.asarray(poses[1].xyz,np.float32).ravel())

def inhaling_mesh(group,label,mat,n,m,point):
    poses=[]
    for lift in (0,1):
        mesh=Surface()
        mesh.grid(n,m,lambda u,v:point(u,v,lift))
        poses.append(mesh)
    obj=poses[0].finish(group.name+label,mat,group)
    obj.shape_key_add(name='Basis')
    key=obj.shape_key_add(name='Inhale')
    key.data.foreach_set('co',np.asarray(poses[1].xyz,np.float32).ravel())

def snout(group,section,mat,rows,sides,width,photo=False):
    # Replace the nose cap. Both meshes use the very same ring and atlas
    # coordinates at the join, including the mirrored underside of the head.
    name=group.name.removeprefix('Photo')
    up=name in ('Medaka','Guppy','Betta','Paradise','Cloud')
    carp=name in ('Comet','Ranchu','Butterfly','GoldBarb','Tiger')
    cut=.102 if photo else .958
    tip=0 if photo else 1
    body=Surface()
    body.grid(rows,sides,lambda u,v:section(cut+(1-cut)*u if photo else cut*u,v))
    trunk=body.finish(name+'Skin',mat,group)
    height=section(tip,0)[0][1]
    width=min(width,section(cut,0)[0][2]*.84)
    gape=max(.0056,width*(.49 if carp else .37))
    def edge(v,lift):
        c,s=cos(tau*v),sin(tau*v)
        upper=s>0
        # Fixed corners; the lower jaw rotates down and slightly back.
        y=height+(.002 if up else -.001 if carp else 0)
        y+=width*(.13 if up else -.045)*s*s
        y+=s*(.00042+gape*lift*(.29 if upper else .71))
        setback=.0012 if name in ('Ranchu','Parrot','Discus','Snakehead') else min(.008,width*.46)
        x=.325-setback*c*c
        x+=s*s*((.002 if carp else .0005)+lift*(.002 if upper else -.0008))
        return V((x,y,width*c))
    def cheek(u,v,lift):
        c,s=cos(tau*v),sin(tau*v)
        # Retain the original profile and its tangent on the cheek side.
        # The narrowing at the tip follows the relaxed jaw instead of a tube.
        rim=edge(v,lift)
        t=cut+(tip-cut)*u
        base,x,y=section(t,v)
        mix=u*u*(3-2*u)
        p=V(base).lerp(rim,mix)
        p.x=base[0]+(rim.x-.325)*mix
        roll=width*(.065 if carp else .042)*sin(pi*u**7)
        p+=V((roll*.55,roll*s,roll*c))
        if photo:
            _,x,y=section(cut+(tip-cut)*u*.91,v)
        else:
            y+=(.5-y)*mix*.86
        return p,x,y
    def throat(u,v,lift):
        p=edge(v,lift).lerp(V((.302,height-.002*lift,0)),u)
        return p,u,v
    inhaling_mesh(group,'Lip',mat,16,sides,cheek)
    inhaling_mesh(group,'Mouth',material(name+'Oral lining',(.021,.004,.006),.86),6,sides,throat)
    return trunk

def pigment(kind):
    y,x=np.mgrid[-1:1:512j,0:1:1024j]
    n=np.random.default_rng(kind)
    mottling=n.normal(0,.025,x.shape)+.02*np.sin(91*x+13*y)*np.cos(24*y)
    col=blend(np.array([.92,.88,.74]),[.18,.31,.29],(y+.52)*.73)
    if kind==0:
        col=blend(np.array([.91,.94,.95]),[.35,.44,.49],(y+.34)*.69)
        col=blend(col,[.82,.71,.41],(y+.2)*.66*(x>.56))
        for center,width in [(.057,.034),(.315,.068),(.565,.036),(.824,.032)]:
            dx=x-center+.065*y+.009*np.sin(y*8+center*24)+mottling*.11
            col=blend(col,[.021,.034,.046],(width*1.17-abs(dx))/(width*.49))
    if kind==1:
        # Four parallel blue bands taper at the gill cover and extend into the tail.
        col=blend(np.array([.98,.97,1]),[.71,.77,.94],(y+.42)*.8)
        track=y+.108*np.sin(5*x)-.064*np.cos(10*x)+mottling*.38
        cover=np.clip((.793+.089*y*y-.027*y-x+mottling*.34)*11,0,1)
        col=blend(col,[1.,.93,.68],.73*cover*(y>-.7))
        for row in [-.56,-.16,.245,.655]:
            col=blend(col,[.27,.32,.69],(.175-abs(track-row))*23*cover)
        col=blend(col,[.85,.29,.38],np.exp(-((x-.778)/.046)**2-((y+.26)/.39)**2)*.9)
    if kind==2:
        col=blend(np.array([.68,.70,.71]),[.12,.22,.26],(y+.28)*1.17)
        # Independently scalloped margins of the posterior chromatophore patch.
        upper=np.interp(x,[0,.15,.28,.41,.54,.59,1],[.56,.44,.095,-.03,-.18,-.37,-.42])
        lower=np.interp(x,[0,.12,.25,.32,.45,.54,.62,1],[-.98,-.94,-.82,-.76,-.63,-.52,-.29,-.28])
        grain=.033*np.sin(x*84+y*7)+.024*np.sin(x*133-y*4)+mottling*1.4
        scales=np.cos(201*x+2.6*np.sin(y*27))*.016
        margin=np.minimum(upper-y+grain,y-lower+scales+.042*np.cos(47*x)-grain*.65)
        pigment_depth=np.minimum(margin,(.589-x)*4.8+grain*2+scales)
        patch=np.array([.94,.055,.10])*(.92+.07*np.cos(19*x+2*y)+grain+scales)[...,None]
        col=blend(col,patch,.42+pigment_depth*5.6)
        mid=y-.193+.062*np.cos(x*6)+.009*np.sin(41*x)
        w=np.interp(x,[0,.253,.40,.73,.906,1],[0,0,.152,.159,.157,0])
        mask=np.clip((x-.25)*28,0,1)
        col=blend(col,[.14,.295,.56],(w+.091-abs(mid))*10*mask)
        shine=np.exp(-((mid+.024+.055*np.sin(8*x))/.09)**2)
        iridescence=np.stack([.024+.12*shine,.46+.39*shine+.056*np.sin(12*x),.84+.14*shine],axis=-1)
        col=blend(col,iridescence,(w+.03-abs(mid)+mottling*.53)*13*mask)
        flecks=n.random(x.shape)*.4+.3+.19*np.sin(291*x+12*y)*np.cos(71*y)
        col+=((flecks-.44)*.51*np.clip(5*(y-.38),0,1))[...,None]
    gill=x-(.76 if kind else .701)-.12*y*y+.035*y
    col*=1-.36*np.exp(-abs(gill)*202)[...,None]
    col+=.12*np.exp(-abs(gill+.015)*130)[...,None]
    row=y*(19 if kind==0 else 8)
    dx=(x*35+.5*(np.floor(row)%2))%1-.5
    edge=np.exp(-abs((row%1)-.72+dx**2*1.64)*12)
    col+=((edge-.18)*.185*(x<.72)+mottling)[...,None]
    return col

black=material('Pupil',(.002,.003,.004),.11)
glint=material('Cornea',(.93,1,1),.11)
for kind,name in enumerate(['Scalare','Danio','Neon']):
    group=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(group)
    group.location=(-.5,0,1.42-kind*.73)
    a=kind==0
    # Separate dorsal and ventral silhouettes, forehead, snout and narrow peduncle.
    top,belly,wide=[
      ([.046,.06,.116,.205,.268,.304,.312,.289,.258,.209,.14,.069,.016],
       [.044,.054,.128,.207,.252,.278,.283,.251,.211,.159,.097,.047,.009],
       [.012,.018,.027,.043,.06,.077,.088,.091,.086,.071,.049,.028,.004]),
      ([.028,.027,.031,.039,.049,.058,.064,.069,.068,.066,.058,.041,.009],
       [.025,.024,.029,.036,.044,.053,.062,.069,.073,.069,.06,.043,.009],
       [.008,.011,.018,.026,.033,.04,.046,.053,.056,.053,.044,.031,.003]),
      ([.031,.032,.038,.051,.064,.077,.086,.09,.091,.087,.078,.057,.015],
       [.029,.029,.035,.043,.058,.072,.083,.091,.092,.087,.074,.055,.014],
       [.009,.015,.021,.029,.042,.053,.061,.067,.065,.059,.05,.032,.003])
    ][kind]
    profile=list(zip(top,belly,wide))
    def section(u,v):
        hi,lo,w=curve(profile,u)
        s=sin(tau*v)
        if kind==1 and u>.87:
            hi+=.014*sin(pi*(u-.87)/.13);lo+=.012*sin(pi*(u-.87)/.13)
        z=w*cos(tau*v)
        cap=min(1,u*42,(1-u)*65)**.39
        return ((u-.5)*.65,s*(hi if s>0 else lo)*cap,z*cap),u,(s+1)*.5
    trunk=snout(group,section,material(name+'Scale',(.6,.6,.6),.32,pigment(kind)),72,36,.018 if a else .012)
    opercula(group,trunk,section,.735 if kind==0 else .802,.012 if kind==0 else .008)
    finmat=material(name+'Membrane',(.32,.34,.31))
    def fan(part,start,end,edge):
        f=Surface()
        def pt(u,v):
            base=V(start).lerp(V(end),u)
            tip=curve(edge,u)
            p=base.lerp(tip,v)
            p.z+=.005*sin(15*pi*u)*v+.017*sin(pi*v)
            p.x+=.024*sin(pi*v)
            return p,u,v
        f.grid(38,8,pt);f.finish(name+part,finmat,group)
    h=[.206,.094,.103][kind]
    if kind==2:
        fan("Tail",(-.317,.027,0),(-.317,-.027,0),[(-.317,.032,0),(-.419,.102,0),(-.434,.097,0),(-.403,.043,0),(-.37,0,0),(-.409,-.053,0),(-.434,-.102,0),(-.387,-.083,0),(-.317,-.031,0)])
    else:
        fan('Tail',(-.318,h*.19,0),(-.318,-h*.19,0),[(-.325,h*.26,0),(-.47,h*.91,0),(-.51,h,0),(-.473,h*.54,0),(-.449 if a else -.411,0,0),(-.477,-h*.55,0),(-.507,-h,0),(-.46,-h*.86,0),(-.325,-h*.21,0)])
    for k in [-1,1]:
        if a:
            fan('Dorsal' if k>0 else 'Anal',(.124,k*.18,0),(-.248,k*.044,0),[(.128,k*.17,0),(.043,k*.315,0),(-.09,k*.498,0),(-.408,k*.706,0),(-.21,k*.445,0),(-.215,k*.315,0),(-.248,k*.155,0),(-.274,k*.062,0)])
            whisker=Surface()
            whisker.grid(32,6,lambda u,v:((.131-.29*u**1.75,-.138-.53*u+.004*cos(v*tau)*(1-u),k*(.043+.077*u)+.005*sin(v*tau)*(1-u)),u,v))
            whisker.finish(name+'Filament'+str(k),glint,group)
        elif kind==2:
            if k>0:
                fan('Dorsal',(.01,.067,0),(-.108,.049,0),[(.01,.084,0),(-.109,.157,0),(-.123,.153,0),(-.111,.093,0),(-.082,.057,0)])
                fan('Adipose',(-.19,.036,0),(-.225,.032,0),[(-.19,.044,0),(-.22,.061,0),(-.242,.055,0),(-.224,.036,0)])
            else:
                fan('Anal',(-.065,-.059,0),(-.239,-.022,0),[(-.067,-.072,0),(-.164,-.144,0),(-.173,-.115,0),(-.233,-.039,0)])
        else:
            if k>0:fan('Dorsal',(.012,.056,0),(-.18,.026,0),[(.014,.07,0),(-.102,.119,0),(-.135,.112,0),(-.196,.041,0)])
            else:fan('Anal',(-.018,-.039,0),(-.25,-.02,0),[(-.023,-.068,0),(-.139,-.135,0),(-.203,-.091,0),(-.268,-.031,0)])
        w=wide[8]*.88
        if not a:
            fan('Pelvic'+str(k),(.056,-.069,k*.02),(.012,-.068,k*.02),[(.055,-.068,k*.02),(-.031,-.131,k*.04),(-.024,-.069,k*.02)])
            fan('Pectoral'+str(k),(.195,-.026,k*w),(.14,-.044,k*w),[(.171,-.03,k*w),(.09,-.118,k*(w+.054)),(.139,-.109,k*(w+.042)),(.173,-.029,k*w)])
        else:
            fan('Pectoral'+str(k),(.143,-.012,k*w),(.114,-.039,k*w),[(.13,-.021,k*w),(-.039,-.037,k*(w+.076)),(-.016,-.095,k*(w+.086)),(.089,-.048,k*w)])
    iris=material(name+'Iris',[(.92,.17,.026),(.53,.49,.24),(.074,.21,.24)][kind],.24)
    for mat,r,d in [(iris,1,0),(black,.68,.009),(glint,.155,.018)]:
        eyes=Surface()
        for k in [-1,1]:
            radius=[.04,.022,.028][kind]*r
            ex=[.202,.258,.261][kind]
            ey=[.051,.018,.008][kind]
            if mat==glint:ex+=.006;ey+=.009
            eyes.grid(12,20,lambda u,v:((ex+radius*sin(pi*u)*cos(tau*v),ey+radius*cos(pi*u),k*([.056,.036,.039][kind]+d+.012*sin(pi*u)*sin(tau*v)*r)),u,v))
        eyes.finish(name+mat.name,mat,group)

def tube(surface,points,r,n=18,m=6,bark=False):
    phase=R()*tau
    last=V((0,0,1))
    def cross(u,v):
        nonlocal last
        center=curve(points,u)
        tangent=(curve(points,min(1,u+.001))-curve(points,max(0,u-.001))).normalized()
        normal=tangent.cross(last).normalized()
        last=normal.cross(tangent).normalized()
        a=tau*v
        scale=1-.55*u
        if bark:
            q=a+.84*sin(u*4+phase)
            ribs=.12*sin(11*q+6*u)+.086*cos(19*q+u*11)+.13*sin(4*q+8*u)
            scale=(1-u*.987)**.79*(1+ribs+.09*cos(18*u)+.15*cos(6*q)+.035*(R()-.5))
        return center+(cos(a)*normal+sin(a)*last)*r*scale,u,v
    surface.grid(n,m,cross)

def veins(kind):
    v,u=np.mgrid[-1:1:512j,0:1:1024j]
    side_id=np.sign(v)
    v=abs(v)
    tones=[(.37,.695,.144),(.29,.64,.087),(.129,.42,.108),(.648,.147,.189),(.14,.54,.072),(.39,.712,.137)]
    rib=np.exp(-v*32)
    lines=2*pi*(u*(8+kind)-v*(.89+u*.78)+.069*np.sin(u*23))
    lines+=.47*side_id+.32*np.sin(v*5+u*13)+.6*v*v
    side=np.maximum(0,np.cos(lines))**16
    fine=np.maximum(0,np.cos(lines*3+.52*np.sin(39*u+13*v)))**8
    mottling=np.sin(34*u+4*v)*np.cos(11*v-6*u)*.052+.031*np.sin(95*u+23*v)*np.sin(34*v)
    dust=np.random.default_rng(kind).normal(0,.047,v.shape)
    shade=.52+.47*np.sin(u*2.14)+.27*rib+.09*side+.05*fine+mottling+.11*v**5+dust+.069*np.sin(21*u+5*v)*np.cos(12*v)
    return np.array(tones[kind])*shade[...,None]+(.075*rib+.025*side)[...,None]

for idx,species in enumerate(['Hydrocotyle','Rotala','Anubias','Ludwigia','Cryptocoryne','Carpet']):
    mat=material(species,(.11,.38,.045),.39,veins(idx))
    for variant in range(3):
        s=Surface()
        stalk=idx in (1,3)
        points=[(0,0,0),(R()*.08,.34,R()*.08),(.16*R()-.08,.67,.09*R()),(R()*.34-.17,1,.12*R())]
        if stalk:tube(s,points,.006)
        count=[4,20,7,18,9,9][idx]
        for j in range(count):
            a=j*2.399+R()*.51
            u=(j+.5)/count
            start=curve(points,u) if stalk else V((0,0,0))
            length=[.34,.195,.32,.174,.21,.128][idx]*(.67+R()*.56)
            width=length*[.61,.135,.387,.325,.254,.49][idx]
            height=[.077,.118,.176,.145,.61,.089][idx]*(.48+R()*.9)
            if idx in (0,2,5):
                h=[.97,.1,.22,.1,.1,.083][idx]*(.26+u*.78)
                base=(h*.26*cos(a),h,h*.26*sin(a))
                tube(s,[(0,-.025,0),(base[0]*.39,h*.55,base[2]*.42),base],.009 if idx!=5 else .005,8,4)
                start=V(base)
            # The two long-stemmed plants are stretched vertically in the tank.
            if stalk:
                height*=.46
                width*=1.18
            twist=(R()-.5)*(1.03 if idx==0 else 1.62)
            bend=R()-.5
            def blade(t,b):
                v=b*2-1
                angle=a+t*bend
                edge=sin(pi*t)**([.44,.86,.71,.67,.81,.53][idx])
                if idx==0:edge*=1+.061*cos(11*pi*t)
                if idx==2:edge*=1+.028*sin(6*pi*t+a)
                edge*=1+.024*sin(32*t+v*1.9+a)
                if idx==4:edge*=1+.14*sin(8*pi*t)
                w=v*width*edge
                along=t*length
                if idx==0:along-=length*.28*edge*(1-t)
                up=t*height+length*sin(pi*t)*(.102 if idx==0 else .22 if idx!=4 else .53)
                up+=w*(.19*v+twist*t+.092*sin(t*15+a))+.004*exp(-v*v*62)*edge
                up+=length*(.058*sin(t*pi*2+a)*t-.14*t**3*(1-u))
                if stalk:up*=.72
                if idx==4:up-=.18*t**4*(1-u)
                p=start+V((along*cos(angle)-w*sin(angle),up,along*sin(angle)+w*cos(angle)))
                return p,t,b
            s.grid(21 if idx in (0,2,4) else 10,12 if idx in (0,2,4) else 6,blade)
        specimen=s.finish(species+str(variant),mat)
        specimen.location=(-3.3+idx*1.32,1.5+variant*1.12,0)

# Waterworn root: a rotation-minimising frame follows the full spine.
# Split grain spirals gently around the cambium and branches emerge in flares.
wood=Surface()
radii=[]

wood_rng=random.Random(258)
W=wood_rng.random
def branch(points,r,depth):
    start=len(wood.xyz)
    phase=W()*tau
    offset=W()
    steps,sides=((122,88) if depth==2 else (38,26) if depth else (22,12))
    prior=V((0,0,1))
    # Breaks occur at different diameters. Keep the torn lip irregular,
    # then roll it back into recessed end grain rather than a needle.
    stub=(.135 if depth==2 else .39)+.17*offset
    # Bend the final internode twice, with a shorter change of direction
    # where the branch snapped. Follow the new centreline for the normals.
    controls=points
    points=list(map(V,points))
    end=points.pop()
    prev=points[-1]
    axis=(end-prev).normalized()
    across=axis.cross(V((0,0,1))).normalized()
    bend=across*cos(phase)+axis.cross(across)*sin(phase)
    elbow=bend*min(.16,(end-prev).length*.36)
    points.extend([prev.lerp(end,.53)+elbow*.52,prev.lerp(end,.82)+elbow*.32,end+elbow*.69])
    bias=.24+.46*abs(sin(phase))
    for i in range(steps+1):
        t=i/steps
        c=curve(points,t)
        axis=(curve(points,min(1,t+.002))-curve(points,max(0,t-.002))).normalized()
        n=axis.cross(prior).normalized()
        prior=n.cross(axis).normalized()
        taper=stub+(1-stub)*(1-t)**1.08
        wear=max(0,(t-.72)/.28)**2
        taper*=1-.26*wear
        flare=(1+1.12*exp(-t*5.7)) if depth<2 else 1
        swell=1+min(1,r*6)*(.073*sin(17*t+phase)+.032*sin(44*t))
        radii.append(((c.x,-c.z,c.y),r*taper*flare))
        twist=.32*sin(8*t+phase)+.16*cos(t*17+phase)
        for j in range(sides+1):
            angle=tau*j/sides
            a=angle+twist
            # Deep rounded cavities, eroded ridges and narrow axial splits.
            split=(.5+.5*cos(7*a+.76*sin(4*a+phase)+1.9*t))**8
            split*=.62+.34*sin(17*t+3*a+phase)
            ribs=.11*sin(3*a+phase)+.085*cos(5*a+4*t)+.037*sin(13*a+phase+8*t)
            relief=.018*cos(21*a+9*t+phase)+.012*sin(49*t+17*a)
            radius=r*taper*flare*swell*(1+.51*ribs+relief-.11*split-.29*wear*max(0,cos(3*a+phase))**4)
            out=n*cos(angle)+prior*sin(angle)
            tear=bias*sin(a+phase)+.24*cos(3*a-phase)+.11*sin(9*a+phase)-.47*max(0,cos(3*a+phase))**14
            point=c+out*radius+axis*(wear*tear*r*stub*1.68)
            # Turn outer rootlets smoothly back inside the four glass panes.
            if abs(point.x)>4.42:
                point.x=(4.42+.48*np.tanh((abs(point.x)-4.42)/.48))*(1 if point.x>0 else -1)
            if point.z < -1.58:point.z=-1.58-.34*np.tanh((-1.58-point.z)/.34)
            if point.z > .26:point.z=.26+.16*np.tanh((point.z-.26)/.16)
            if point.y < -2.52:point.y=-2.52-.18*np.tanh((-2.52-point.y)/.18)
            wood.xyz.append((point.x,-point.z,point.y))
            wood.uv.append((.008+.98*t,j/sides+offset+twist/tau))
            k=len(wood.xyz)-1
            if i*j:wood.faces.append((k-sides-2,k-1,k,k-sides-1))
    wood.faces.append(tuple(range(start,start+sides)))
    ring=len(wood.xyz)-sides-1
    # Work from the bounded rim so the centre cannot project past the glass.
    c=sum((V((x,y,-z)) for x,z,y in wood.xyz[ring:ring+sides]),V((0,0,0)))/sides
    for layer,fraction in enumerate((.91,.72,.45,.17,.0)):
        for j in range(sides+1):
            x,z,y=wood.xyz[ring+j]
            edge=V((x,y,-z))
            angle=tau*j/sides
            recessed=(.031 if layer==0 else -.76*(1-fraction))+.029*cos(5*angle)*fraction
            point=c.lerp(edge,fraction)+axis*(r*stub*recessed)
            wood.xyz.append((point.x,-point.z,point.y))
            wood.uv.append((.68+.08*fraction*cos(angle),offset+.31*fraction*sin(angle)))
            k=len(wood.xyz)-1
            if j:wood.faces.append((k-sides-2,k-1,k,k-sides-1))
    if not depth:return
    points=controls
    for j in range(8 if depth==2 else 2):
        t=.13+(.76*((j+W())/8) if depth==2 else W()*.57)
        base=curve(points,t)
        axis=(curve(points,t+.03)-base).normalized()
        a=tau*(j*.382+phase+.08*W())
        lateral=axis.cross(V((0,0,1))).normalized()
        out=lateral*cos(a)+lateral.cross(axis)*sin(a)
        length=(.71+W()*.58) if depth==2 else .27+.25*W()
        end=base+length*(out*(.55+.45*W())+axis*(.47+.56*W()))
        end.z=min(.55,end.z)
        end.y=min(1.95,max(-2.41,end.y))
        d=end-base
        flare=out*(.08+.21*W())*length
        hook=V((W()-.45,W()-.56,W()-.5))*length*.39
        childrad=r*(1-t)**.74*(.24+.31*W())
        lengthScale=min(1,.32+childrad*7.5)
        d*=lengthScale
        end=base+d
        branch([base,base+d*.23+axis*length*.14+flare*lengthScale*.53,base+d*.69+hook*lengthScale,end,end+d*.14-hook*.22],max(.052,childrad),depth-1 if childrad>.077 else 0)

branch([(-2.37,-2.45,-.36),(-1.69,-1.31,-.42),(-.72,-.54,-.68),(.38,-.074,-.73),(1.25,.87,-.99),(2.42,1.55,-1.32)],.69,2)
branch([(-2.11,-2.19,-.39),(-1.63,-1.32,-.24),(-1.91,-.32,-.49),(-1.64,.38,-.68),(-1.31,1.35,-1.17)],.399,2)
branch([(-1.95,-1.74,-.19),(-.64,-1.33,-.212),(.38,-1.48,-.19),(1.44,-1.07,-.32),(2.79,-.32,-.67),(3.38,.33,-1.06)],.434,2)
branch([(-1.77,-1.56,-.35),(-2.49,-.72,-.41),(-3.47,.12,-.61),(-4.18,1.42,-.93)],.294,2)
branch([(-1.77,-1.51,-.14),(-1.12,-1.83,.42),(-.23,-2.17,.71),(.4,-2.29,1.18)],.23,2)
# Seamless tangential wood texture. Warp fine fibres around old growth knots.
v,u=np.mgrid[0:1:1024j,0:1:1536j].astype(np.float32)
noise=np.random.default_rng(2112)
def field(x,y,w,h):
    grid=noise.normal(size=(h,w)).astype(np.float32)
    a,b=(x*w)%w,(y*h)%h
    i,j=a.astype(int)%w,b.astype(int)%h
    f,g=a-np.floor(a),b-np.floor(b)
    f*=f*(3-2*f);g*=g*(3-2*g)
    return ((1-g)*((1-f)*grid[j,i]+f*grid[j,(i+1)%w])+g*((1-f)*grid[(j+1)%h,i]+f*grid[(j+1)%h,(i+1)%w]))
z=v+.019*field(u,v,6,4)+.006*field(u,v,17,13)+.001*field(u,v,75,66)
knots=np.zeros_like(v)
for x,y in [(.32,.18),(.51,.69),(.64,.37),(.75,.88),(.16,.54),(.53,.04)]:
    dy=(v-y+.5)%1-.5
    rr=np.sqrt(((u-x)/.049)**2+(dy/.036)**2)
    z+=dy*1.34*np.exp(-rr*rr*.48)
    knots+=(.18*np.cos(24*rr)-.16)*np.exp(-2*rr*rr)-.57*np.exp(-rr*rr*23)
cloud=field(u,z,10,17)
grain=.18*cloud+.13*field(u,z,12,57)+.128*field(u,z,21,146)+.099*field(u,z,41,319)
cracks=np.clip((field(u,z,8,109)-1.03)*2,0,1)
pits=np.clip((field(u,v,209,145)-1)*1.6,0,1)
fibres=field(u,z,52,390)
checks=np.clip((field(u,z,20,168)-.93)*2,0,1)*np.clip(.58+field(u,v,11,23),0,1)
tone=np.clip(.70+.36*grain+.46*knots-.21*cracks-.22*pits+.059*noise.normal(size=u.shape)+.058*field(u,v,73,94)+.082*fibres-.31*checks,.14,1.21)
timber=tone[...,None]*np.array([.46,.312,.218])+(np.maximum(0,tone-.8)**2)[...,None]*np.array([.091,.24,.22])
# Weld the whole root mass before weathering. A separate source retains
# the longitudinal UV field through the voxel union.
import bmesh
source=wood.finish('Fibre guides',material('Heartwood',(.15,.067,.022),.76,timber))
bm=bmesh.new()
bm.from_mesh(source.data)
bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.000005)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
bm.to_mesh(source.data)
bm.free()
log=source.copy()
log.data=source.data.copy()
log.name=log.data.name='Bogwood'
bpy.context.collection.objects.link(log)
bpy.context.view_layer.objects.active=log
log.select_set(True)
log.data.remesh_voxel_size=.016
log.data.use_remesh_preserve_volume=False
bpy.ops.object.voxel_remesh()
def apply_modifier(kind,**settings):
    mod=log.modifiers.new(kind,kind)
    for key,value in settings.items():setattr(mod,key,value)
    bpy.ops.object.modifier_apply(modifier=mod.name)
apply_modifier('SMOOTH',factor=.73,iterations=4)
# Remove isolated remnants under the voxel threshold.
bm=bmesh.new()
bm.from_mesh(log.data)
seen=set()
loose=[]
for vertex in bm.verts:
    if vertex in seen:continue
    part=[vertex]
    seen.add(vertex)
    for vert in part:
        for e in vert.link_edges:
            other=e.other_vert(vert)
            if other not in seen:
                seen.add(other)
                part.append(other)
    if len(part)<700:loose.extend(part)
if loose:bmesh.ops.delete(bm,geom=loose,context='VERTS')
bm.to_mesh(log.data)
bm.free()
log.data.update()

def vectors(field):
    data=np.empty(len(log.data.vertices)*3,np.float32)
    log.data.vertices.foreach_get(field,data)
    return data.reshape(-1,3)

# Continuous noise in object space crosses every UV island and fork.
lattice=noise.normal(size=(73,73,73)).astype(np.float32)
def weather(coords,rate):
    p=coords*rate
    base=np.floor(p).astype(np.int32)
    f=p-base
    f=f*f*(3-2*f)
    out=np.zeros(len(p))
    for i in range(8):
        corner=np.array([i&1,(i>>1)&1,(i>>2)&1])
        idx=(base+corner)%73
        out+=lattice[tuple(idx.T)]*np.prod(np.where(corner,f,1-f),axis=1)
    return out
xyz=vectors('co')
normal=vectors('normal')
stain=weather(xyz,3.4)
pockets=np.clip((weather(xyz,7.3)+.36*stain-.64)*1.3,0,1)
chips=np.clip((weather(xyz,19.1)-.63)*1.45,0,1)
rough=weather(xyz,31)
# A given cavity depth would completely cut across the small twigs.
from mathutils.kdtree import KDTree
tree=KDTree(len(radii))
for i,(center,radius) in enumerate(radii):tree.insert(center,i)
tree.balance()
thickness=np.array([radii[tree.find(co)[1]][1] for co in xyz])
strength=np.clip((thickness-.023)*6,.075,1)
loss=(.008*weather(xyz,10.6)-.039*pockets**2-.013*chips+.0035*rough)*strength
log.data.vertices.foreach_set('co',(xyz+normal*loss[:,None]).astype(np.float32).ravel())
log.data.update()
apply_modifier('SMOOTH',factor=.49,iterations=2)
apply_modifier('DECIMATE',ratio=min(1,58000/len(log.data.vertices)))
log.data.update()
if not log.data.uv_layers:log.data.uv_layers.new()
apply_modifier('DATA_TRANSFER',object=source,use_loop_data=True,data_types_loops={'UV'},loop_mapping='POLYINTERP_NEAREST')
bpy.data.objects.remove(source,do_unlink=True)
data=log.data
data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
xyz=vectors('co')
normal=vectors('normal')
# Local concavity darkens sheltered wood. Pale mineral deposits survive
# on raised ridges while water-darkened hollows break up the grain.
edges=np.empty(2*len(data.edges),np.int32)
data.edges.foreach_get('vertices',edges)
a,b=edges.reshape(-1,2).T
src,dst=np.r_[a,b],np.r_[b,a]
d=xyz[dst]-xyz[src]
curv=np.sum(normal[src]*d,axis=1)/np.maximum(.0001,np.linalg.norm(d,axis=1))
shade=np.bincount(src,curv)/np.maximum(1,np.bincount(src))
scour=np.clip(-shade*2.7,0,.38)
stain=weather(xyz,3.4)
pockets=np.clip((weather(xyz,7.3)+.36*stain-.64)*1.3,0,1)
lichen=np.clip(.43*weather(xyz,4.6)+.28*weather(xyz,17)+normal[:,2]*.43-.27,0,.78)
tone=np.clip(.86-.22*stain+.125*weather(xyz,12.7)+.089*weather(xyz,34)-.37*pockets-2.7*shade,.18,1.55)
rgba=np.column_stack((tone*(1-.19*lichen),tone*(1+.32*lichen+scour*.38),tone*(1+.21*lichen+scour*.82),np.ones(len(xyz))))
tint=data.color_attributes.new(name='Oxidation',type='FLOAT_COLOR',domain='POINT')
tint.data.foreach_set('color',rgba.astype(np.float32).ravel())
print('Weathered bogwood:',len(data.vertices),'vertices',len(data.polygons),'faces')
log.location=(0,5.9,2.35)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling'/'Freshwater.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'freshwater.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True,export_image_format='AUTO')
