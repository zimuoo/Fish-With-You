"""Project the supplied lateral photographs onto closed section meshes."""
import bpy,numpy as np,random
from pathlib import Path
from mathutils import Vector as V
from math import asin,sin,cos,pi,exp
exec(Path(__file__).with_name('build.py').read_text().split('def pigment(')[0])
def atlas(name):
    mat=material(name,(1,1,1),.72)
    im=bpy.data.images.load(str(root/'modeling'/(name+'.png')))
    im.pack()
    node=mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image=im
    node.location=(-450,200)
    mat.node_tree.links.new(node.outputs['Color'],mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return mat
danio=atlas('danio')
skirt=atlas('skirt')
# Each station is (x, dorsal edge, ventral edge) in the unmodified source image.
profiles={
'Danio':[(473,670,670),(470,665,676),(461,655,681),(447,644,686),(427,632,686),(401,620,680),(375,611,672),(350,601,663),(320,595,646),(290,591,628),(267,586,617),(244,583,611)],
'Azure':[(929,634,634),(926,629,640),(916,620,645),(896,605,647),(874,594,644),(844,580,637),(812,568,625),(783,556,608),(751,545,591),(718,536,571),(687,523,555),(664,517,541)],
'Scarlet':[(689,162,162),(693,155,170),(707,145,185),(727,132,195),(750,114,203),(775,101,210),(807,96,212),(837,100,208),(865,107,196),(895,112,175),(923,118,152),(946,120,143)],
'Lemon':[(676,457,457),(683,450,469),(707,435,492),(732,416,501),(765,404,511),(797,400,515),(827,406,511),(851,413,500),(878,420,479),(911,429,456),(939,430,451)],
'Berry':[(682,740,740),(687,730,749),(707,718,768),(732,699,780),(765,687,788),(793,687,790),(820,691,784),(852,698,769),(883,705,748),(908,708,731),(923,710,728)],
'Violet':[(391,323,323),(396,314,334),(414,305,351),(435,289,366),(462,274,378),(488,269,384),(518,271,385),(550,278,373),(580,288,352),(611,295,328),(644,298,320)],
'Apple':[(390,600,600),(396,593,610),(417,583,631),(440,564,639),(471,553,651),(499,551,654),(527,557,653),(557,565,635),(587,575,615),(611,584,604),(630,585,604)],
'Jade':[(391,865,865),(396,856,877),(416,847,893),(442,828,905),(471,814,916),(504,811,918),(533,815,913),(562,820,895),(595,829,869),(625,834,855),(642,835,854)]}
eyes=[(462,670,6),(909,636,7),(716,159,14),(708,458,12),(702,737,12),(410,323,12),(420,600,11),(410,864,12)]
# Polar pigment bands under the glossy cornea, shared across colour morphs.
def iris(name,colour):
    y,x=np.mgrid[-1:1:320j,-1:1:320j]
    r=np.hypot(x,y)
    a=np.arctan2(y,x)
    grain=np.random.default_rng(47).normal(0,.04,r.shape)
    fibres=.09*np.sin(97*a+3*r)+.07*np.sin(157*a-7*r)+grain
    ring=np.clip((r-.59)*60,0,1)*np.clip((.99-r)*8,0,1)
    gold=(.58+1.45*fibres+.09*np.cos(20*r)+.32*y)*ring
    return material(name,(1,1,1),.21,gold[:,:,None]*colour+[.04,.038,.05])
silver=iris('Silver iris',[.96,.9,.72])
bronze=iris('Copper iris',[1,.76,.55])
inside=material('Branchial lining',(.055,.007,.011),.65)
for idx,(name,stations) in enumerate(profiles.items()):
    zebra=idx<2
    parent=bpy.data.objects.new('Photo'+name,None)
    bpy.context.collection.objects.link(parent)
    parent.location=(idx%2*1.3,0,-idx//2*.85)
    mat=danio if zebra else skirt
    width=1024 if zebra else 1032
    head=stations[0][0];tail=stations[-1][0]
    L=abs(head-tail);scale=.65/L
    ex,ey,er=eyes[idx]
    def section(u,v):
        x,top,bot=curve(stations,u)
        s=sin(tau*v)
        y=(bot+top)/2-(bot-top)*s/2
        q=(x-head)/(tail-head)
        r=(bot-top)/2
        # Interpolate the lateral line so camera tilt isn't baked into the swimming pose.
        mid=(stations[-1][1]+stations[-1][2])*.5
        offset=(stations[0][1]-mid)*(1-q)
        elevation=(mid+offset-y)*scale
        d2=((x-ex)**2+(y-ey)**2)/er**2
        depth=scale*r*(.62 if zebra else .46)*cos(tau*v)
        depth*=1+.14*exp(-((q-.21)/.038)**2)
        depth+=.003*exp(-d2*1.25)*cos(tau*v)
        depth*=1+.21*exp(-((q-.095)/.093)**2)
        depth+=.011*cos(tau*v)*sin(pi*min(1,u*6))**.63
        cap=min(1,(1-u)*40)
        # Keep eye and gill details away from the highly curved nose.
        tx=x+(3.6 if zebra else -1.5)*exp(-d2*.26)
        return (.325-.65*q,elevation*cap,depth*cap),tx/width,1-y/966
    trunk=snout(parent,section,mat,100,48,.012 if zebra else .016,True)
    # Fit each socket to the same cross sections as the cheek.
    eyeshell=Surface()
    for side in (-1,1):
        def ocular(r,t):
            dx=r*cos(tau*t);dy=side*r*sin(tau*t)
            x=ex-(3.6 if zebra else -1.5)+er*1.14*dx
            y=ey-er*1.14*dy
            lo,hi=0,1
            for _ in range(16):
                mid=(lo+hi)/2
                if (curve(stations,mid)[0]-x)*(tail-head)<0:lo=mid
                else:hi=mid
            _,top,bot=curve(stations,mid)
            v=asin(max(-.999,min(.999,(bot+top-2*y)/(bot-top))))/tau
            (px,py,z),_,_=section(mid,v)
            dome=er*scale*(.36*(1-r*r)+.032)
            return (px,py,side*(z+dome)),.5+.5*dx,.5+.5*dy
        eyeshell.grid(10,48,ocular)
    eyeshell.finish(name+'Cornea',silver if zebra else bronze,parent)
    # Paired translucent propulsive fins. UV coordinates span rays and reach.
    for side in [-1,1]:
        def paddle(a,b):
            reach=(.112 if zebra else .155)*b*(.44+.56*sin(pi*a)**.52)
            return (.178-.028*a-reach,-.009-.033*a-reach*(.18+.49*a),side*((.034 if zebra else .052)+reach*.66+.012*sin(pi*a)*sin(pi*b))),a,b
        flipper=Surface()
        flipper.grid(24,9,paddle)
        flipper.finish(name+'Paddle'+str(side),mat,parent)
    # Identical topology at rest and at full excursion for editable shape keys.
    def breathing_mesh(label,material,key,patches):
        poses=[]
        for lift in (0,1):
            mesh=Surface()
            for n,m,fn in patches:
                mesh.grid(n,m,lambda a,b:fn(a,b,lift))
            poses.append(mesh)
        obj=poses[0].finish(name+label,material,parent)
        obj.shape_key_add(name='Basis')
        target=obj.shape_key_add(name=key)
        target.data.foreach_set('co',np.asarray(poses[1].xyz,np.float32).ravel())

    # Sample the cheek directly, retaining its photographic UV coordinates.
    # The posterior free edge overhangs a recessed branchial membrane.
    def cover(side,lining):
        def point(a,b,lift):
            w=sin(pi*b)
            u=(.261 if zebra else .296)+.023*b+.046*w-(1-a)*.062*w
            v=(b-.55)*.29
            (x,y,z),tx,ty=section(u,v)
            gap=(.0015+.009*lift)*a*a*w
            if lining:
                z+=gap-.0005
                x-=(.002+.0025*lift)*w
            else:
                z+=gap+.0035*w*sin(pi*a)+.00045
            return (x,y,side*z),tx,ty
        return point
    for lining in (False,True):
        breathing_mesh('GillSlit' if lining else 'Operculum',inside if lining else mat,
                       'Exhale',[(14,32,cover(s,lining)) for s in (-1,1)])
    # Root and free-edge landmarks, sampled along fin rays; separate moving membranes.
    def fin(label,start,end,edge,side=0):
        def point(u,v):
            x,y=V(start).lerp(V(end),u).lerp(curve(edge,u),v)
            if idx==1:
                q=(x-929)/(664-929)
                h=(634-105*q-y)*.65/265
            elif zebra:
                q=(x-473)/(244-473)
                h=(670-73*q-y)*.65/229
            else:
                q=(x-689)/257
                h=(162-30*q-y)*.65/257
            # Sink roots into each body, leaving the free margin movable.
            h*=.58+.42*v if label!='Tail' else 1
            if label=='Tail':q-=.052*(1-v)
            return (.325-.65*q,h,side*(.042+.032*v)+(.005*sin(27*u)+.0014*sin(14*tau*u))*v),x/width,1-y/966
        surf=Surface();surf.grid(46,12,point);surf.finish(name+label,mat,parent)
    if idx==1:
        fin('Tail',(665,518),(664,542),[(661,517),(627,477),(608,463),(617,504),(586,533),(625,539),(663,542)])
        fin('Dorsal',(780,550),(730,539),[(777,548),(742,519),(731,517),(731,540)])
        fin('Anal',(752,597),(687,552),[(748,598),(719,608),(706,606),(688,557)])
        fin('Pelvic',(842,635),(816,626),[(835,637),(810,641),(813,635)])
    elif zebra:
        fin('Tail',(251,586),(251,612),[(244,584),(220,556),(201,544),(192,546),(198,581),(174,607),(179,619),(207,616),(246,612)])
        fin('Dorsal',(347,602),(300,596),[(345,594),(335,572),(319,566),(300,571),(300,592)])
        fin('Anal',(316,644),(260,616),[(313,650),(297,657),(276,647),(259,621)])
        fin('Pelvic',(358,666),(329,651),[(356,674),(347,683),(332,677),(329,659)])
    else:
        fin('Tail',(935,121),(935,144),[(945,118),(983,91),(1012,76),(972,134),(1015,202),(986,177),(946,145)])
        fin('Dorsal',(807,102),(865,112),[(810,94),(847,47),(872,49),(884,82),(860,105)])
        fin('Anal',(834,205),(931,145),[(842,210),(884,255),(904,246),(928,181),(932,151)])
        fin('Pelvic',(794,207),(817,208),[(796,215),(842,226),(821,215)])
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling'/'PhotoFish.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'photo-fish.glb'),export_format='GLB',export_yup=True)
