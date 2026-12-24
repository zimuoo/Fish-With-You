"""Orange planispiral aquarium snail. Blender Z-up converted from tank space."""
import bpy
import numpy as np
from math import cos,sin,exp,sqrt,pi,tau
from mathutils import Vector as V
from pathlib import Path
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
snail=bpy.data.objects.new("Snail",None)
bpy.context.collection.objects.link(snail)
rng=np.random.default_rng(172)
def native(p):return (p[0],-p[2],p[1])

def material(name,color,rough=.4,normal=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    bs=tree.nodes.get("Principled BSDF")
    bs.inputs["Roughness"].default_value=rough
    def image(a,label,raw=False):
        h,w,_=a.shape
        im=bpy.data.images.new(name+" "+label,w,h,alpha=False)
        if raw:im.colorspace_settings.name='Non-Color'
        rgba=np.ones((h,w,4),np.float32)
        rgba[:,:,:3]=np.clip(a,0,1)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()
        tex=tree.nodes.new("ShaderNodeTexImage")
        tex.image=im
        tex.location=(-660,-215 if raw else 180)
        return tex.outputs[0]
    if isinstance(color,tuple):bs.inputs["Base Color"].default_value=(*color,1)
    else:tree.links.new(image(color,"pigment"),bs.inputs["Base Color"])
    if normal is not None:
        bump=tree.nodes.new("ShaderNodeNormalMap")
        bump.location=(-280,-180)
        tree.links.new(image(normal,"relief",True),bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"],bs.inputs["Normal"])
    return m

def surface(name,mat,n,m,fn,pivot=(0,0,0),reverse=False):
    xyz=[];uv=[];faces=[]
    for i in range(n+1):
        for j in range(m+1):
            u,v=i/n,j/m
            xyz.append(native(V(fn(u,v))-V(pivot)))
            uv.append((u,v))
            k=len(xyz)-1
            if i*j:
                f=(k-m-2,k-1,k,k-m-1)
                faces.append(f[::-1] if reverse else f)
    data=bpy.data.meshes.new(name)
    data.from_pydata(xyz,[],faces)
    data.update()
    layer=data.uv_layers.new()
    layer.data.foreach_set("uv",np.asarray([uv[l.vertex_index] for l in data.loops],np.float32).ravel())
    data.polygons.foreach_set("use_smooth",[True]*len(faces))
    data.materials.append(mat)
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    obj.parent=snail
    obj.location=native(pivot)
    return obj

def mix(a,b,t):
    t=np.clip(t,0,1)[...,None]
    return np.array(a)*(1-t)+np.array(b)*t
def normals(x,y):
    a=np.stack([x,y,np.ones_like(x)],axis=-1)
    return .5+.5*a/np.linalg.norm(a,axis=2)[...,None]

# Growth increments follow the expanding mantle; ridges bend around the umbilicus.
v,u=np.mgrid[0:1:512j,0:1:2048j]
a=tau*v
phase=2*pi*(39*u+92*np.exp(4*(u-1))+.36*np.sin(a*2+u*3)+.09*np.cos(23*a+u*12))
phase+=.47*np.sin(phase*.29)+.23*np.cos(phase*.487)
groove=np.power(.5+.5*np.cos(phase),5)
grain=rng.normal(0,1,u.shape)
vein=np.cos(118*a+.62*np.sin(phase*.06))
pigment=mix([.60,.305,.089],[1,.285,.061],(u-.76)*5.7)
pigment+=np.exp(-((u-.76)/.081)**2)[...,None]*[.12,.105,.048]
pigment+=np.cos(a*3+u*4)[...,None]*[.032,.033,.014]
pigment*= (1.025+.056*np.sin(phase*.12)+.043*vein+.064*grain+.033*np.cos(phase*2)-.124*groove)[...,None]
pigment+=np.clip((grain-1.4)*.21,0,.26)[...,None]
pigment=mix(pigment,[1,.61,.267],(u-.997)*400)
relief=normals(.094*np.sin(phase)+.104*np.sin(phase*2)+.03*grain,.031*vein+.018*grain)
shell=material("Burnished amber",pigment,.29,relief)
def spiral(u,v):
    t=(u-1)*tau*3.75
    theta=-.38-t
    r=.346*exp(.187*t)
    w=r*(.553+.018*sin(t*1.9)+.018*sin(4*t+.4))
    w*=1+.005*sin(t*72)+.024*exp(-((1-u)*530)**2)
    a=theta+.47*exp(t*1.9)
    x=-.185+r*cos(theta)+w*cos(a)*cos(tau*v)
    y=.219+r*sin(theta)+w*sin(a)*cos(tau*v)
    z=-w*.895*sin(tau*v)*(1+.022*cos(tau*v))
    return x,y,z
surface("Whorls",shell,548,66,spiral)
rim=material("Calcified edge",(1,.44,.088),.32)
def lip(u,v):
    p=V(spiral(1,u))
    return p+V((.006*cos(u*tau)*cos(v*tau),.0055*sin(v*tau),-.006*sin(u*tau)*cos(v*tau)))
surface("Peristome",rim,80,10,lip)

# A flattened sole, mantle under the opening and a granular, tapering snout.
v,u=np.mgrid[0:1:384j,0:1:512j]
grain=rng.normal(0,1,u.shape)
cells=np.sin(154*u+np.sin(37*v))*np.cos(102*v+np.cos(32*u))
skin=mix([.71,.134,.032],[1,.51,.155],.44+.19*cells+.17*grain+.12*np.sin(v*tau))
flesh=material("Papillae",skin,.42,normals(.073*grain,.065*cells))
# Transverse folds and a two-tone rim on the ventral surface visible through glass.
dist=np.abs(np.sin(v*tau))
pad=mix(skin,[1,.71,.35],.14-.38*np.cos(v*tau))
wave=2*pi*(21*u+.56*dist**2+.125*np.sin(29*u))
welt=np.exp(-((dist-.801)/.046)**2)
pad*= (1+.044*np.sin(wave)+.09*welt-.13*np.exp(-((dist-.68)/.085)**2))[...,None]
sole=material("Apricot foot",pad,.44,normals(.053*np.cos(wave)+.018*grain,.048*welt+.018*cells))
def foot(u,v):
    t=cos(v*tau)
    w=sin(pi*u)**.65
    edge=.0016*sin(58*u+v*tau)
    return (-.382+.764*u,.087*w*max(0,(t+.34)/1.34),(.101+edge)*w*sin(tau*v)*(1-.4*t))
surface("Foot",sole,74,40,foot,reverse=True)
def oval(name,c,rad,mat):
    def fn(u,v):
        return (c[0]-rad[0]*cos(u*pi),c[1]+rad[1]*sin(u*pi)*cos(tau*v),c[2]+rad[2]*sin(u*pi)*sin(tau*v))
    return surface(name,mat,20,32,fn,reverse=True)
oval("Nucleus",(-.185,.219,0),(.009,.009,.009),flesh)
oval("Mantle",(.147,.067,0),(.170,.066,.140),flesh)
oval("Head",(.274,.065,0),(.085,.058,.097),flesh)
eye=material("Eyespot",(.022,.004,.002),.14)
tent=material("Honey feelers",mix(skin,[1,.76,.44],u**.5),.35)
for side,label in [(-1,"Left"),(1,"Right")]:
    oval("Snout"+label,(.336,.028,.025*side),(.056,.026,.034),sole)
    oval("Optic"+label,(.29,.083,.084*side),(.03,.026,.027),flesh)
    oval("Spot"+label,(.305,.091,.106*side),(.006,.006,.006),eye)
    pivot=(.307,.084,.073*side)
    def axis(u):
        return V((.307+(.241-.018*side)*u,.084+.025*sin(4.9*u)-.017*u+side*.024*u,.073*side+side*(.14*u+.028*sin(pi*u))))
    def feeler(u,v):
        p=axis(u)
        d=(axis(u+.001)-axis(u-.001)).normalized()
        a=d.cross(V((0,1,0))).normalized()
        b=a.cross(d)
        r=.002+.013*(1-u)**3+.002*exp(-((u-.986)/.028)**2)
        return p+r*(a*cos(tau*v)+b*sin(tau*v))
    surface("Tentacle"+label,tent,42,12,feeler,pivot)
bpy.ops.wm.save_as_mainfile(filepath=str(root/"modeling"/"Snail.blend"),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/"public"/"snail.glb"),export_format="GLB",export_yup=True)
