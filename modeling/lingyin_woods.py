"""Camphor groves, a few autumn ginkgos and the evergreens on the valley walls.

A spray is a mesh of branching shoots carrying individual folded leaf blades.
The rising terrain and the planting plan use the same sampler.
"""
from mathutils import Quaternion

def woodland_garden():
    rng=random.Random(93857)
    U=rng.uniform
    leaf=material('云林枝叶 · 银杏与香樟',(1,1,1),.88)
    bark=part("山林树干 · 古樟",woodland)
    stems=part("雪松主干 · 银杏",woodland)
    # Linear RGB. Interior shoots sit in cool shade; the new growth at
    # the ends of each branch picks up a warmer, translucent green or ochre.
    palette=[(.039,.114,.043),(.067,.167,.036),(.118,.223,.047),
             (.032,.126,.066),(.29,.173,.032),(.445,.246,.029),(.36,.085,.018)]
    data={}
    holders={}
    grove=bpy.data.collections.new('云林 · 阔叶林')
    bpy.context.scene.collection.children.link(grove)

    def spray(variant,hero):
        # Keep leaf modelling independent from the seeded planting plan.
        U=random.Random(214+hero*75+variant*34).uniform
        canopy,detail=NeedleMesh(),NeedleMesh()
        blade_coords={canopy:{},detail:{}}
        ginkgo=variant in (4,5)
        wood=V((.098,.055,.025))
        base=V(palette[variant])
        sky=V((0,0,1))

        def blade(mesh,p,heading,length,tint):
            # Work in an orthogonal frame attached to the petiole. The
            # apex can twist independently as the blade hangs off the stem.
            side=sky.cross(heading).normalized()
            side=(side+heading.cross(side)*U(-.68,.68)).normalized()
            normal=heading.cross(side)
            twist=U(-.34,.34)
            arch=U(.047,.133)
            curl=U(.036,.195)
            def point(f,w,z,light):
                bend=4*f*(1-f)*arch-curl*f*f+twist*w*(f-.47)
                index=mesh.vertex(p+length*(heading*f+side*w+normal*(z+bend)),tint*light)
                # Rest coordinates measured from the petiole. The sign of
                # the third component distinguishes fan and pinnate veins.
                blade_coords[mesh][index]=(f-stalk,w,1 if ginkgo else -1)
                return index
            stalk=U(.25,.36) if ginkgo else U(.103,.171)
            heel=point(stalk,0,0,.73)
            mesh.faces.append((point(0,-.013,0,.42),heel,point(0,.013,0,.45)))
            if ginkgo:
                # Fan rays diverge from a common stalk, then pleat towards
                # two scalloped lobes. Vary the central cleft leaf by leaf.
                angle=U(.86,1.17)
                notch=U(.085,.235)
                lobes=24 if hero else 8
                # On the two near trees, raised secondary veins divide as
                # they approach the margin. Let the centre turn gold first
                # while retaining green at a few of the petioles.
                if hero:
                    heelTint=tint.lerp(V((.172,.228,.017)),U(.19,.74))
                    mesh.colors[heel]=(*heelTint,1)
                prev=heel
                for j in range(lobes+1):
                    t=2*j/lobes-1
                    a=t*angle
                    dip=notch*max(0,1-abs(t)*8)
                    r=(1-stalk)*U(.974,1.022)-dip
                    w=r*sin(a)
                    fold=.009*(-1)**j+.021*sin(9*t+twist*8)
                    edge=point(stalk+r*cos(a),w,.077*t*t+fold,1.08+.13*(-1)**j+U(-.11,.13))
                    if hero and j%4==0:
                        mid=point(stalk+.337*cos(a),.337*sin(a),.032*t*t+fold,.99+fold*5)
                        if j:
                            mesh.faces.extend(((heel,inner,mid),(inner,prev,mid),(mid,prev,edge)))
                        inner=mid
                    elif j:
                        mesh.faces.append((inner if hero else heel,prev,edge))
                    prev=edge
                return

            # Elliptical camphor blade, cupped about a paler midrib.
            width=U(.188,.26)
            bend=U(-.078,.078)
            fold=U(.033,.074)
            spans=((.135,.57),(.383,1),(.62,.85),(.822,.43)) if hero else ((.32,.94),(.666,.73))
            left=middle=right=heel
            for u,r in spans:
                f=stalk+u*(1-stalk)
                axis=bend*u*u
                ridge=point(f,axis,fold*r*.36,.93+.29*u)
                lo=point(f+U(-.033,.033),axis-r*width,-fold*r,.62+.39*u)
                hi=point(f+U(-.033,.033),axis+r*width,-fold*r*.82,.68+.39*u)
                if middle==heel:
                    mesh.faces.extend(((heel,ridge,hi),(heel,lo,ridge)))
                else:
                    mesh.faces.extend(((middle,ridge,hi,right),(middle,left,lo,ridge)))
                left,middle,right=lo,ridge,hi
            tip=point(1,bend,0,1.096)
            mesh.faces.extend(((middle,tip,right),(middle,left,tip)))

        # A tapered, slightly sinuous leader with staggered lateral shoots.
        # Every attachment is interpolated on a segment of the actual mesh.
        nodes=[V((.039*sin(i*1.25),.024*sin(i*1.98),i*.208)) for i in range(5)]
        for i in range(4):
            canopy.stem(nodes[i],nodes[i+1],.024-.005*i,.019-.005*i,wood)
        count=12 if hero else 10
        leaves=10 if hero else 9
        for j in range(count):
            phase=j*2.39996+U(-.34,.34)
            t=(j+.6)/count
            outward=V((cos(phase),sin(phase),0))
            across=sky.cross(outward)
            u=.37+3.6*t
            a=nodes[int(u)].lerp(nodes[int(u)+1],u%1)
            reach=U(.387,.583)*(1-.573*t)
            end=a+reach*outward+sky*U(.075,.228)
            joint=a.lerp(end,.52)+across*U(-.063,.063)+sky*U(-.07,.022)
            canopy.stem(a,joint,.011,.007,wood)
            canopy.stem(joint,end,.007,.0024,wood*1.24)
            shade=U(.74,1.16)*(.50+.39*t)
            for k in range(leaves):
                # A few widely spaced leaves retain the same silhouette
                # when the viewer backs away and the fine foliage is hidden.
                primary=k in (1,4,8)
                mesh=canopy if primary else detail
                f=.145+.85*(k+U(.1,.96))/leaves
                p=a.lerp(joint,2*f) if f<.5 else joint.lerp(end,2*f-1)
                azimuth=(-1)**k*U(.42,1.53)*(1-.49*f)
                heading=(outward*cos(azimuth)+across*sin(azimuth)+sky*U(-.48,.56)).normalized()
                length=U(.088,.151) if hero else U(.138,.226)
                length*=1.10 if primary else .92
                light=shade*U(.72,1.23)*(.76+.60*f)
                tint=V((base.x*U(.77,1.17),base.y,base.z*U(.83,1.29)))*light
                if hero and ginkgo:
                    # Change hue across a shoot, rather than applying the
                    # same yellow to every individual leaf in a spray.
                    tint.x*=.75+.31*f+.24*sin(phase)
                    tint.y*=.90+.27*t
                blade(mesh,p,heading,length,tint)
        label='云林枝叶_%d_%d'%(variant,hero)
        def build(mesh,name):
            data=mesh.build(name,leaf)
            coords=np.zeros((len(data.vertices),3),'f')
            for index,point in blade_coords[mesh].items(): coords[index]=point
            data.attributes.new('_BLADE','FLOAT_VECTOR','POINT').data.foreach_set('vector',coords.ravel())
            return data
        return build(canopy,label),build(detail,label+"_detail")

    # The gate, the ascending roofs and the two side wings. Keep a small
    # air gap below the eaves but allow crowns to overhang them from above.
    eaves=((2.11,-.08,1.305,.91),(1.91,2.32,3.44,.35),
           (3.10,2.07,3.20,.46),(3.41,3.88,5.23,.76),
           (2.12,3.79,5.24,1.88),(1.62,5.39,6.43,2.02),
           (1.24,6.50,7.34,2.32),(1.02,7.38,8.18,2.64))
    def room(p):
        return min(max(abs(p.x)-w,p.z+front,-p.z-back,p.y-height)
                   for w,front,back,height in eaves)

    def branchlet(p,axis,size,tone,hero):
        key=(tone,hero)
        front=p.z> -2.52
        if key not in data:data[key]=spray(*key)
        label=('溪边' if front else '山林')+('银杏' if tone in (4,5) else '香樟')+'_%d_%d'%(hero,tone)
        start=garden_position(p)
        # The container crops the stand to a finite forest on all four sides.
        size=min(size,(4.94-abs(start.x))*.82,(8.45-start.y)*.82,(4.99-start.z)*.82)
        # Leave room for shoots spreading *above* a roof. Their stalks
        # may be near the fascia even when the foliage opens clear of it.
        half=axis.normalized()*.54
        while size>=.032 and room(p+half*size)<.695*size:
            size*=.81
        if size<.032:return
        direction=V((axis.x,-axis.z,axis.y)).normalized()
        rot=direction.to_track_quat('Z','Y') @ Quaternion((0,0,1),U(0,tau))
        scale=(size*.94,size,size*U(.85,1.08))
        for name,mesh in zip((label,label+'_detail'),data[key]):
            if name not in holders:
                holders[name]=bpy.data.objects.new(name,None)
                grove.objects.link(holders[name])
            plant=bpy.data.objects.new('嫩枝',mesh)
            plant.parent=holders[name]
            plant.location=start
            plant.rotation_mode='QUATERNION'
            plant.rotation_quaternion=rot
            plant.scale=scale
            grove.objects.link(plant)

    def trunk_bark(batch,path,radii,sides,phase):
        # Furrows curve up the trunk. Vary both their depth and their
        # pigmentation on the same rings, so the shaded grooves follow
        # the actual relief all the way down to the exposed buttress roots.
        first=len(batch.xyz)
        axial_mesh(batch,path,radii,sides,phase)
        for j,center in enumerate(path):
            p=garden_position(center)
            for i in range(sides+1):
                k=first+j*(sides+1)+i
                a=i*tau/sides
                angle=a+phase+.031*sin(.27*j+4*a)
                groove=max(0,cos(17*angle+.87*sin(6*a)))**4
                seam=sin(angle*27-.23*j)
                fade=1-.073*groove+.022*seam
                batch.xyz[k]=tuple(p+(V(batch.xyz[k])-p)*fade)
                lichen=max(0,sin(5*a+.18*j)*cos(13*a-.47*j))
                value=.80-.39*groove+.11*seam+.12*sin(7*a+.31*j)
                batch.colors[k*4:k*4+4]=(.158*value+.035*lichen,.105*value+.044*lichen,
                                         .072*value+.026*lichen,1)

    def tree(x,y,z,h,tone,hero=False,bias=0):
        origin=V((x,y-.037,z))
        batch=stems if z> -2.52 else bark
        phase=U(0,tau)
        r=h*(.038 if hero else .033)
        leader=V((bias+.049*cos(phase),.808,.052*sin(phase)))
        def trunk(t):
            return origin+h*(leader*t+V((.031*sin(7*t+phase),0,.028*cos(8*t+phase)))*t)
        steps=51 if hero else 11
        path=[trunk(i/steps) for i in range(steps+1)]
        radii=[r*(.048+1.08*(1-i/steps)**1.2+.68*exp(-21*i/steps)) for i in range(steps+1)]
        if hero:trunk_bark(batch,path,radii,64,phase)
        else:axial_mesh(batch,path,radii,5,phase)
        if hero:
            for i in range(7):
                a=i*2.39
                root=V((cos(a),-.48,sin(a)))*r*U(2,4)
                axial_mesh(batch,[trunk(.21),trunk(.053)+root*.3,origin+root],[.63*r,.57*r,.082*r],6,a)
        n=14 if hero else 7
        for i in range(n):
            t=(i+.29)/n
            a=phase+i*2.4+U(-.24,.24)
            f=.29+t*.68
            lateral=V((cos(a),0,sin(a)))
            width=(.325 if hero else .39)*(1-.49*t)*U(.67,1.2)
            v=(lateral*width+up*(1-.64*t)*U(.26,.48))*h
            u=f*steps
            p=path[int(u)].lerp(path[int(u)+1],u%1)
            rr=r*(.48-.33*t)
            bow=V((.041*h*sin(a),.039*h,-.05*h*cos(a)))
            mid=p+v*.44+bow
            q=p+v
            if min(room(mid),room(q),room(mid.lerp(q,.5)))<rr:
                v.x*=.35
                v.z*=.35
                mid=p+v*.44+bow*.29
                q=p+v
                if min(room(mid),room(q))<rr:continue
            # Older branches form sweeping arcs under their own weight.
            # Place every young shoot on the sampled curve itself.
            if hero:
                bough=[]
                for j in range(10):
                    u=j/9
                    bow=mid-p.lerp(q,.5)
                    sag=up*(.019*h*sin(6*u+a)*sin(pi*u))
                    bough.append(p.lerp(q,u)+4*u*(1-u)*bow+sag)
                axial_mesh(batch,bough,[rr*(1-.93*j/9) for j in range(10)],9,a)
            else:
                bough=[p,mid,q]
                axial_mesh(batch,bough,[rr,.64*rr,.09*rr],3,a)
            for j in range(5 if hero else 2):
                direction=a+U(-1.65,1.65)
                b=(V((cos(direction),U(.06,1.31),sin(direction)))*.82+up*.47).normalized()
                k=(.48+.5*(j+U(.14,.91))/5) if hero else U(.635,.99)
                u=k*(len(bough)-1)
                c=bough[int(u)].lerp(bough[int(u)+1],u%1)
                tip=c+b*(.157*h*(1-.24*t))
                if hero and room(tip)<.037:continue
                if hero:
                    elbow=c.lerp(tip,.54)+(lateral*.013-up*.009)*h
                    axial_mesh(batch,[c,elbow,tip],[.32*rr,.17*rr,.0023],5,a)
                branchlet(c,b+lateral*.47,h*U(.165,.266) if hero else h*U(.255,.402),tone,hero)
                if hero:
                    branchlet(tip,b+up*.52,h*U(.169,.24),tone,hero)
            branchlet(q,v,h*(.243 if hero else .386),tone,hero)

    # Roots seated at the measured elevations of the separate limestone mesh.
    for position in [(-4.35,.229,.02,1.78,1,True,.13),(-3.89,.35,-.37,2.31,0,True,-.09),
                     (-2.8,.062,-1,1.94,2,True,-.13),
                     (2.72,slope(2.72,.76),-.76,3.16,5,True,.14),
                     (3.67,slope(3.67,.44),-.44,2.16,1,True,.09),
                     (1.804,-1.433,-1.809,2.84,2,True,.057),
                     (-1.804,-1.433,-1.79,2.61,5,True,-.047)]:
        tree(*position)

    # Dappled autumn colours break up the deep green at intervals along
    # the ascending terraces. The coarse ridgeline remains that of the DEM.
    for x,d,h,kind in [(4.07,1.76,3.36,'cedar'),(-3.69,1.96,2.94,'spire'),
                        (-4.18,3.55,3.18,'cedar'),(3.62,3.78,2.71,'spire'),
                        (-2.11,5.86,1.99,'grove'),(2.38,5.94,2.04,'grove'),
                        (3.11,6.79,1.46,'grove'),(-4.02,6.94,1.67,'grove')]:
        y=slope(x,d)-.054
        h=woodland_clearance(x,d,min(h,4.72-y))
        if h>.09:conifer(x,y,-d,h,kind,round(5380+d*103),-.039*x)
    for i in range(317):
        x,d=U(-4.81,4.81),U(.01,8.33)
        if (x<0 and d<1.55) or (0<x<2.84 and d<1.93):continue
        pad=max([half for j,(start,level,half,_) in enumerate(terraces)
                 if start-.048<d<(terraces[j+1][0] if j+1<len(terraces) else 8.13)+.01] or [0])
        if abs(x)<pad+.065:continue
        y=slope(x,d)
        h=U(.72,1.68)*(.68 if d>7.54 else 1)
        h=woodland_clearance(x,d,min(h,(4.63-y)*.82,1.59*(8.45-d)))
        if h<.21:continue
        tone=rng.choices(range(7),[24,30,20,19,7,5,3])[0]
        tree(x,y-.045,-d,h,tone)
    # Short, dense crowns behind the uppermost temple knit the ridge together.
    for i in range(56):
        x=-2.48+.089*i
        d=U(8.214,8.25)
        y=slope(x,d)
        h=woodland_clearance(x,d,min(U(.27,.392),.82*(4.89-y)))
        if h<.035:continue
        mountain_shoot((x,y-.04,-d),h,U(0,tau),i%3,lean=U(-.06,.06))
    for i in range(1850):
        x,d=U(-4.78,4.78),U(.27,8.33)
        if x<0 and d<1.6:continue
        if any(st-.05<d<(terraces[j+1][0] if j+1<len(terraces) else 8.16) and
               abs(x)<w+.058 for j,(st,lev,w,run) in enumerate(terraces)):continue
        y=slope(x,d)
        h=woodland_clearance(x,d,min(U(.088,.42),.75*(4.86-y),1.1*(8.45-d)))
        if h>.035:mountain_shoot((x,y-.021,-d),h,U(0,tau),i%3,young=i%5!=0,lean=U(-.38,.38))

    # Distribute tiny ferns only on real, outward-facing limestone shelves.
    # The bottom of every frond starts at a mesh vertex, not a bounding box.
    cliff=bpy.data.objects['飞来峰 · 冷泉溪石灰岩'].data
    for v in cliff.vertices:
        x,d,y=v.co
        if v.normal.z<.21 or y< -1.77 or x< -4.77 or R()>.067:continue
        if y<-.025 and -.12<d+.67*(x+3.45): continue
        if y<-.085 and ((-4.56<x<-3.42) or (-3.09<x<-2.49)) and y> -1.08:continue
        h=U(.028,.106)
        mountain_shoot((x,y,-d),h,U(0,tau),rng.randrange(3),young=True,lean=U(-.65,.45))
        if R()<.067:branchlet(V((x,y,-d)),V((.21,.8,.39)),h*1.43,2,False)


    # At the back glass, tall narrow firs follow the same saddle as the
    # elevation samples. Compress only the depth of these distant trees.
    for i in range(490):
        x,d=U(-4.57,4.57),U(8.235,8.389)
        floor_y=slope(x,d)-.059
        scale=woodland_clearance(x,d,min(U(.34,.81),4.89-floor_y))
        if scale<.035:continue
        position=V((x,d,floor_y))
        place_needles('fir',i%3,'W' if x<0 else 'E',position,
                      V((U(.009,.155)*(-1)**i,0,1)),0,
                      (scale,min(scale*.58,(8.446-d)*1.43),scale*.69))


def lianas_and_litter():
    # Ferns on the lip of the limestone, short ivy trails above the statues.
    rng=random.Random(207)
    U=rng.uniform
    ivy=[part('冷泉 · 垂萝',material('云林枝叶 · 藤萝%d'%i,c,.9)) for i,c in
         enumerate([(.039,.12,.022),(.078,.21,.042),(.14,.321,.051)])]
    cliff=bpy.data.objects['飞来峰 · 冷泉溪石灰岩'].data
    west=V((.83,.0,-.558))
    out=V((.558,0,.83))
    root=V((-3.45,0,.014))
    for v in cliff.vertices:
        x,d,y=v.co
        p=V((x,y,-d))
        if y<-.17 or v.normal.z<.22 or (p-root).dot(out)<.019 or U(0,1)>.094:continue
        if x< -4.76: continue
        progress=(p-root).dot(west)
        end=U(.05,.336)
        if -1.24<progress<-.707 or .37<progress<1.09:end=min(end,y+.27)
        if -.64<progress<-.02:end=min(end,y+.09)
        if end<.035:continue
        n=max(3,round(end*44))
        b=rng.choice(ivy)
        phase=U(0,6.28)
        for k in range(n):
            q=p+west*(.006*sin(k*.87+phase))+out*(.014-.018*k/n)-up*(end/n)
            wtube(b,p,q,.0022,n=3)
            length=(west*((-1)**k)-up*.84+out*.51)*U(.011,.024)
            mid=p+length*.57
            w=(west-up*((-1)**(k+1)))*length.length*.217
            b.face([p,mid+w,q+length,mid+out*.007])
            b.face([p,mid+out*.007,q+length,mid-w])
            p=q
    # Loose ginkgo leaves gathered at the edges of the courtyards.
    gold=[part("石坪 · 落叶",material("银杏落叶%d"%i,c,.94)) for i,c in
          enumerate([(.46,.15,.023),(.72,.38,.042),(.97,.57,.058)])]
    for _ in range(689):
        x=U(.43,1.96)*rng.choice((-1,1))
        d=U(.05,2.065)
        if (d>.27 and d<1) or (d>1.65 and abs(x)<.9):continue
        a=U(0,tau)
        p=V((x,-1.429+U(0,.003),-d))
        stem=V((cos(a),0,sin(a)))*U(.016,.045)
        v=V((-stem.z,0,stem.x))
        b=rng.choice(gold)
        heel=p+stem*.31+up*.0006
        b.face([p-.019*v,p+.019*v,heel])
        angle=U(.83,1.16)
        cleft=U(.099,.24)
        for k in range(13):
            a=angle*(k/6-1)
            r=U(.655,.704)-(cleft if k==6 else 0)
            tip=heel+(stem*cos(a)+v*sin(a))*r+up*(.0012+.002*a*a+.00043*(-1)**k)
            if k:b.face([heel,tip,previous])
            previous=tip
