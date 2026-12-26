"""Shared pine, cedar and cypress geometry. Coordinates in tank units:
X right, Y up, Z towards the viewer. Both scene builders provide part()."""
exec(Path(__file__).with_name("conifer_needles.py").read_text())
woodland=material('雪松裂皮',(1,1,1),.96)
up=V((0,1,0))

def axial_mesh(batch, path, radii, sides, phase=0):
    # Parallel transport the cross section; this avoids cracks at the elbows.
    axis=(path[1]-path[0]).normalized()
    u=axis.orthogonal().normalized()
    if not hasattr(batch,"colors"):batch.colors=[]
    previous=None
    for j,center in enumerate(path):
        axis=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
        u=(u-axis*u.dot(axis)).normalized()
        v=axis.cross(u)

        ring=[]
        for i in range(sides+1):
            a=i*tau/sides
            r=radii[j]*(1+.093*sin(a*5+phase)+.063*cos(a*3+phase+j*.38))
            p=center+r*(u*cos(a)+v*sin(a))
            ring.append(len(batch.xyz))
            batch.xyz.append(tuple(garden_position(p)))
            batch.uv.append((0,0))
            light=.76+.19*sin(a*5+phase)+.18*cos(a*3+phase+j*.38)+.11*sin(1.6*j+a*13)
            batch.colors.extend((.19*light,.109*light,.058*light,1))
            if previous and i:
                batch.faces.append((previous[i-1],ring[i-1],ring[i],previous[i]))
        previous=ring
    batch.faces.append(tuple(reversed(previous[:-1])))

def conifer(x,y,z,h,kind,seed,lean_x=None,clear=None):
    cr=random.Random(int(seed))
    U=cr.uniform
    pine=kind=='pine'
    spire=kind=='spire'
    show=kind!='grove'
    detail_bark=show and not spire
    ridge=z < -2.65
    trunk=part('山林树干' if ridge else '雪松主干',woodland)
    branches=part('山林侧枝' if ridge else '雪松侧枝',woodland)
    region=('W' if x<0 else 'E') if ridge else ('L' if x<0 else 'R')
    def shoot(p,ray,size,attached=True):
        direction=V((ray.x,-ray.z,ray.y))
        # Draw the growth parameters even for pruned shoots so cutting a
        # low branch does not reshuffle the rest of the crown.
        variant,roll=cr.randrange(3),U(-.83,.83)
        scale=V((size,size*U(.74,1.17),size*U(.78,1.16)))
        if not attached:return
        if clear:
            axis=ray.normalized()*size
            if not all(clear(p+axis*t,size*.14) for t in (0,.45,.9)):return
        place_needles(kind,variant,region,garden_position(p),direction,roll,scale)
    origin=V((x,y,z))
    sign=1 if x<0 else -1
    phase=U(0,tau)
    lean=V((U(-.024,.024),0,U(-.04,.04)))
    if lean_x is not None:
        lean.x+=lean_x
    elif pine:
        lean.x+=sign*.13
    # The trunk's curve is fixed. Each new whorl gets its own azimuth.
    leader_phase=phase
    def leader(t):
        if pine:
            offset=V((sign*(.056*sin(9*t)-.031*sin(t*5)),0,.052*sin(7*t)))
        else:
            offset=V((.015*sin(6*t+leader_phase),0,.009*sin(9*t+leader_phase)))*t
        return origin+h*((up+lean)*t+offset)
    radius=h*(.034 if pine else .022)
    segments=36 if show else 16
    ts=[i/segments for i in range(segments+1)]
    axial_mesh(trunk,[leader(t) for t in ts],
               [radius*(.023+(1-t)**1.27+.56*exp(-23*t)) for t in ts],22 if show else 9,phase)
    if show:
        for i in range(6):
            a=phase+i*2.4
            extent=V((cos(a),0,sin(a)))*radius*U(2.6,4.6)
            axial_mesh(trunk,[leader(.076),origin+extent*.42+up*radius,origin+extent-up*radius*1.9],
                       [radius*.7,radius*.48,.00306],6,a)

    # Separate the old, spreading garden pines from the taller cedars behind.
    if pine:levels=(.25,.36,.47,.58,.65,.75,.83,.91,.96)
    elif spire:levels=(.16,.22,.29,.35,.42,.46,.51,.58,.64,.70,.75,.81,.85,.89,.94,.98)
    elif show:levels=(.19,.24,.32,.39,.44,.49,.55,.615,.68,.72,.77,.83,.87,.91,.95)
    else:levels=(.18,.33,.47,.62,.74,.87)
    for t in levels:
        phase+=U(1.4,2.8)
        count=cr.randint(3,4) if pine else cr.randint(5,6) if show else 4
        spread=h*(.388 if pine else .17 if spire else .31)
        spread*=(1-t)**(.3 if pine else .56)*U(.86,1.11)
        for i in range(count):
            a=phase+tau*(i+U(-.14,.14))/count
            start=leader(t+U(-.027,.027))
            reach=spread*U(.73,1.13)
            # Leave room for the glass, the projecting eaves and neighbouring trees.
            if abs(x)>3.61:
                reach*=1-.24*max(0,-sign*cos(a))
                if z>-.21 and sin(a)<-.5:reach*=.73
                if pine:reach*=1-.21*max(0,sign*cos(a))
            forward=V((cos(a),0,sin(a)))
            lateral=V((-sin(a),0,cos(a)))
            slope=(U(.04,.24) if pine else U(.36,.75) if spire else U(-.26,.09))+t**6*.36
            bow=U(-.04,.23) if not spire else -.11
            kink=U(-.089,.092)
            def bough(f):
                return start+reach*(forward*f+lateral*(kink*sin(f*4))+
                    up*(slope*f-bow*f*(1-f)+.044*sin(6*f)))
            r=min(radius*(1-t)**.71*.77,reach*(.047 if pine else .026))
            segments=8 if detail_bark else 4
            fractions=[i/segments for i in range(segments+1)]
            path=[bough(f) for f in fractions]
            end=segments
            if clear:
                for k,p in enumerate(path):
                    if not clear(p,r):
                        end=k-1
                        break
            if end>0:
                axial_mesh(branches,path[:end+1],
                           [r*(1-.9*f) for f in fractions[:end+1]],6 if show else 4,phase)
            # Alternate lateral shoots around the curved bough. The bases
            # are interpolated from the actual woody geometry, including the
            # softened outer edge beside the side glass.
            laterals=7 if detail_bark else 4 if spire else 3
            for j in range(laterals):
                f=.175+(.76/laterals)*(j+U(-.19,.19))
                side=(-1)**j
                phi=a+side*U(.54,1.37)
                size=reach*U(.58,.9)*(1.17-.44*f)+.0299
                tilt=U(.11,.46) if pine else U(.45,1.06) if spire else U(-.19,.28)
                ray=V((cos(phi),tilt,sin(phi)))
                u=f*segments
                idx=int(u)
                p=path[idx].lerp(path[idx+1],u-idx)
                shoot(p,ray,size,idx<end)
            shoot(path[-1],forward+up*(slope+U(.02,.19)),reach*.51+.032,end==segments)
    for j in range(9):
        a=phase+j*2.4
        shoot(leader(.875+j*.014),V((cos(a),.63 if pine else 1.42,sin(a))),h*(.094-j*.005))

def mountain_shoot(foot,height,angle,variant,young=False,lean=0):
    x,y,z=foot
    p=V((x,-z,y))
    ray=V((lean+.09*sin(angle),.11*cos(angle),1))
    species='seedling' if young else 'fir'
    place_needles(species,variant,'W' if x<0 else 'E',p,ray,angle,(height,)*3)


def finish_wood(obj,batch):
    data=obj.data
    data.polygons.foreach_set('use_smooth',[True]*len(data.polygons))
    assert len(batch.colors)==4*len(batch.xyz),obj.name
    tint=data.color_attributes.new(name='Skylight',type='FLOAT_COLOR',domain='POINT')
    tint.data.foreach_set('color',np.asarray(batch.colors,dtype=np.float32))
