"""Opaque conifer geometry for scenic tanks, in Blender Z-up coordinates.

A linked shoot contains a tapered woody axis, secondary twigs and spiral
whorls. Individual needles have a triangular section. The second mesh fills
in the finer needles on close approach, sharing the exact same twig axes.
"""
from mathutils import Matrix
from math import tanh, copysign

def tuck(t, limit):
    edge=limit-.55
    return t if abs(t)<=edge else copysign(edge+.55*tanh((abs(t)-edge)/.55),t)

def garden_position(p):
    x,y,z=p
    # Soft clearance at the front and side panes, without pulling the
    # trunks on the distant ridge forward to the depth of the forecourt.
    return V((tuck(x,4.94),tuck(-z,2.93) if z>0 else -z,y))

class NeedleMesh:
    def __init__(self):
        self.positions=[]
        self.colors=[]
        self.faces=[]
        self.count=0

    def vertex(self,p,c):
        self.positions.append(tuple(p))
        self.colors.append((*c,1))
        return len(self.positions)-1

    def stem(self,start,end,r1,r2,c):
        axis=(end-start).normalized()
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        k=len(self.positions)
        for p,r in ((start,r1),(end,r2)):
            for j in range(3):
                a=tau*j/3
                self.vertex(p+r*(cos(a)*u+sin(a)*v),c*(.74+.13*j))
        for j in range(3):
            a,b=k+j,k+(j+1)%3
            self.faces.append((a,b,b+3,a+3))

    def needle(self,p,d,r,c,curved,arching=False):
        # Three sides to the point. Close the base of short needles inside the
        # woody stem. Long needles arch gently out of a shared sheath.
        self.count+=1
        u=d.orthogonal().normalized()
        v=d.normalized().cross(u)
        shoulder=p
        if curved:
            root=self.vertex(p,c*.26)
            shoulder=p+d*(.19 if arching else .29)+V((0,0,d.length*.045))
        ring=[]
        for j in range(3):
            a=tau*j/3
            ring.append(self.vertex(shoulder+r*(cos(a)*u+sin(a)*v),
                                    c*(.68+.11*j if curved else .44+.08*j)))
        # Longer young tips curve away from the stem before narrowing.
        if arching:
            upper=[]
            for j in range(3):
                a=tau*j/3
                center=p+d*.71+V((0,0,d.length*.082))
                upper.append(self.vertex(center+r*.59*(cos(a)*u+sin(a)*v),c*1.13))
            for j in range(3):
                self.faces.append((root,ring[j],ring[j-1]))
                self.faces.append((ring[j-1],ring[j],upper[j],upper[j-1]))
            ring=upper
        tip=self.vertex(p+d,c*1.53+V((.026,.021,.001)))
        for j in range(3):
            a,b=ring[j-1],ring[j]
            self.faces.append((a,b,tip))
            if curved and not arching:self.faces.append((root,b,a))
        if not curved:self.faces.append(tuple(reversed(ring)))

    def build(self,name,mat):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.positions,[],self.faces)
        mesh.update()
        assert not mesh.validate() and len(mesh.vertices)>0,name
        mesh.materials.append(mat)
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        tint=mesh.color_attributes.new(name='NeedleLight',type='FLOAT_COLOR',domain='POINT')
        tint.data.foreach_set('color',np.asarray(self.colors,dtype='f').ravel())
        return mesh

def shoot_meshes(species,variant):
    cr=random.Random(891+variant*253+len(species)*11)
    U=cr.uniform
    base,fine=NeedleMesh(),NeedleMesh()
    brown=V((.143,.071,.027))
    green=V((.14,.341,.051) if species=='pine' else
            (.067,.284,.074) if species=='spire' else (.10,.286,.067))
    green*=(.76,1.01,1.24)[variant]
    # Axes use local +X as their heading. Needles grow around the stem,
    # never around a plane facing the viewer.
    def whorl(p,axis,length,num,light,spread):
        axis=axis.normalized()
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        phase=U(0,tau)
        for i in range(num):
            # Long pine needles occur in pairs. Cedar rosettes have short
            # shoots with a smaller pitch; cypress fans hug their axis.
            pitch=(i//2+(i%2)*.17) if pine else i
            a=phase+pitch*2.39996+U(-.25,.25)
            lateral=u*cos(a)+v*sin(a)
            d=(axis*U(.42,1.13)+lateral*spread*U(.56,1.14)).normalized()
            d*=length*U(.69,1.22)
            curved=i%5!=0
            w=length*U(.019,.037)*(1 if curved else 1.8)
            color=green*light*U(.66,1.24)*(1+.22*sin(a))
            # Sunlit terminal growth is warmer and more translucent.
            color+=V((.13,.116,.008))*max(0,light-.78)*U(.25,1.42)
            # Stagger the sheaths along the woody axis rather than growing
            # every needle from a single mathematical point.
            offset=(i//2 if pine else i)/num
            start=p-axis*(min(length*.27,.031)*offset)
            (fine if curved else base).needle(start,d,w,color,curved,
                                             curved and i%3==1 and light>.86)

    pine=species=='pine'
    cypress=species=='spire'
    small=species in ('grove','spire')
    lift=.096 if pine else .059 if cypress else -.24-U(0,.16)
    offset=U(-.075,.075)
    def rib(t):
        return V((t*.878,offset*sin(t*5),.19*t+lift*t*t))
    nodes=4 if small else 6
    for j in range(nodes):
        p,q=rib(j/nodes),rib((j+1)/nodes)
        base.stem(p,q,.014-.011*j/nodes,.014-.011*(j+1)/nodes,brown)
        whorl(p.lerp(q,.52),q-p,.129 if pine else .104,9,.55+.31*j/nodes,.82)
    n=6 if small else 8 if pine else 10
    for j in range(n):
        t=.12+.72*(j+U(-.22,.22))/n
        p=rib(t)
        side=(-1)**j
        extent=U(.31,.51)*(1-.56*t)
        axis=V((U(.55,.93),side*U(.54,.98),U(-.07,.56) if pine else U(-.28,.39)))
        axis=axis.normalized()*extent
        axis.z+=t*lift*.29
        s=p+axis*.53+V((0,0,.036))
        q=p+axis
        base.stem(p,s,.0086,.0057,brown)
        base.stem(s,q,.0061,.0028,brown)
        pairs=3 if small else 4
        for k in range(pairs):
            f=(k+.57)/pairs
            start,end,g=(p,s,2*f) if f<.5 else (s,q,2*f-1)
            size=(.197 if pine else .151 if cypress else .149)*U(.77,1.11)
            whorl(start.lerp(end,g),end-start,size,9,.52+.26*t+.38*f,
                  .44 if cypress else .94 if pine else 1.17)
        whorl(q,q-s,.176 if pine else .145,10,1.02+.23*t,.54)
    whorl(rib(1),rib(1)-rib(.91),.18,14,1.18,.56)
    return base,fine

def ridge_meshes(species,variant):
    # Build a full miniature tree for each mountain instance. Even the
    # smallest of the forest-floor seedlings has a solid spiral of needles.
    cr=random.Random(316+variant*91)
    U=cr.uniform
    base,fine=NeedleMesh(),NeedleMesh()
    stem=V((.071,.045,.021))
    seedling=species=='seedling'
    green=V((.09,.263,.036) if seedling else (.072,.238,.047))*U(.86,1.27)
    top=V((.89,U(-.07,.07),U(-.07,.07)))
    base.stem(V((0,0,0)),top,.027,.006,stem)
    count=19 if seedling else 26
    for j in range(count):
        t=(j+U(.23,.85))/count
        p=top*(.17+t*.82)
        a=2.39996*j+U(-.42,.42)
        radial=V((0,sin(a),cos(a)))
        d=radial*(.42-.32*t)*U(.65,1.21)+V((U(.08,.25) if seedling else U(-.12,.17),0,0))
        color=green*(.64+.4*t)*U(.75,1.21)
        if seedling:
            # Spread into irregular low tufts along the ledge.
            d.x+=U(.02,.23)
            base.needle(p,d,.024,color,False)
        else:
            base.stem(p,p+d,.014,.004,stem)
            for k in range(12):
                f=(k+.3)/12
                u=d.orthogonal().normalized()
                v=d.normalized().cross(u)
                b=k*2.4
                vein=(d.normalized()*.67+u*cos(b)+v*sin(b))*U(.069,.118)
                target=base if k%3==0 else fine
                target.needle(p+d*f,vein,.016 if target is base else .009,color*(.73+.42*f),False)
    return (base,) if seedling else (base,fine)

needle_materials={}
needle_models={}
needle_holders={}
needle_instances=[]

def place_needles(species,variant,region,p,dir,roll,scale):
    key=(species,variant)
    forest=species in ('seedling','fir')
    label='山林针叶' if region in ('W','E') else '雪松针叶'
    if key not in needle_models:
        if label not in needle_materials:
            needle_materials[label]=material(label+' · 实体',(1,1,1),.81)
        meshes=(ridge_meshes if forest else shoot_meshes)(*key)
        needle_models[key]=[(m.build(f'{label}_{species}{variant}_{i}',needle_materials[label]),m.count,
                             np.asarray(m.positions)) for i,m in enumerate(meshes)]
    x=dir.normalized()
    y=V((0,0,1)).cross(x)
    if y.length<.001:y=V((0,1,0))
    y.normalize()
    y=y*cos(roll)+x.cross(y)*sin(roll)
    rot=Matrix((x,y,x.cross(y))).transposed()
    scale=V(scale)
    if not forest and abs(p.x)+max(scale)*1.35>4.925:
        # Reduce only outward-facing sprays beside the glass. Their collars
        # stay fixed to their parent twig.
        row=np.array(rot[0])*np.array(scale)*(1 if p.x>0 else -1)
        extent=max((points@row).max() for _,_,points in needle_models[key])
        if extent>0:scale*=min(1,(4.935-abs(p.x))/extent)
    if min(scale)<.001:return
    for i,(mesh,count,_) in enumerate(needle_models[key]):
        name=f'{label}_{region}_{species}{variant}'+('_detail' if i else '')
        if name not in needle_holders:
            holder=bpy.data.objects.new(name,None)
            bpy.context.collection.objects.link(holder)
            needle_holders[name]=holder
        needle_instances.append((needle_holders[name],mesh,p,rot.to_quaternion(),scale,count))

def link_needles(name):
    # Blender's GPU instance export groups linked meshes by their empty parent.
    # Reuse the same local geometry at every distance and in both shadow passes.
    collection=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    for parent,mesh,p,q,scale,count in needle_instances:
        obj=bpy.data.objects.new('针簇',mesh)
        obj.parent=parent
        obj.location=p
        obj.rotation_mode='QUATERNION'
        obj.rotation_quaternion=q
        obj.scale=scale
        collection.objects.link(obj)
    bpy.context.view_layer.update()
    print('Conifer geometry:',len(needle_instances),'linked shoots,',
          sum(item[-1] for item in needle_instances),'individual needles')
