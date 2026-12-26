"""Blender rear landscape. X across tank, D measured back from original centre.
Runs inside lingshan.py, using its material library and mesh batches."""
exec(Path(__file__).with_name("lingshan_carving.py").read_text())
def ridge():
    nx,nd=300,184
    x=np.linspace(-4.84,4.84,nx+1)
    d=np.linspace(2.91,8.35,nd+1)
    X,D=np.meshgrid(x,d)
    gen=np.random.default_rng(829)
    R=gen.random
    def band(n):
        rows=gen.standard_normal((n,n*2))
        rows=np.array([np.interp(x,np.linspace(x[0],x[-1],len(row)),row) for row in rows])
        return np.array([np.interp(d,np.linspace(d[0],d[-1],n),row) for row in rows.T]).T
    # A folded watershed: irregular spurs share a backbone rather than
    # intersecting separate radial hills. Advect the drainage noise downhill.
    broad,medium,fine=band(6),band(22),band(72)
    warp=X+.18*broad+.046*medium
    behind=D+.13*band(8)+.032*fine
    def smooth(v):
        t=np.clip(v,0,1)
        return t*t*(3-2*t)
    spine=7.25+.44*np.sin(warp*1.34)+.14*broad
    rise=np.interp(warp,[-6,-4.6,-3.9,-3,-2.22,-1.15,-.35,.58,1.5,2.45,3.65,4.4,5.8],
                   [1.8,2.6,3.65,3.31,4.44,4.18,3.52,2.81,3.04,3.86,4.07,3.39,2.23])
    flank=np.abs(behind-spine)
    h=rise-.74*flank-.13*flank**2
    spurs=1.27+.5*np.sin(warp*2.2+behind*1.15)+.39*broad
    h+=spurs*smooth((spine-behind)/2.8)
    h+=.92*np.exp(-((behind-4.78+.34*warp)**2)/.39)*smooth((-warp+.63)/1.86)
    pre=h.copy()
    # Erode converging drainage channels; preserve asymmetric rocky shoulders.
    for _ in range(7):
        slopes=[np.roll(h,k,axis=j)-h for j in (0,1) for k in (-1,1)]
        erosion=sum(np.maximum(v-.082,0)-np.maximum(-v-.082,0) for v in slopes)*.148
        h[1:-1,1:-1]+=erosion[1:-1,1:-1]
    h+=.14*(pre-h)+.086*medium-.092*abs(band(39))+.042*fine+.021*band(122)
    h=-1.89+h
    h=np.maximum(-2.12,np.minimum(h,1.92)+.46*np.tanh(np.maximum(0,h-1.92)*1.85))
    # Expose the aquasoil along the rear and sides of the glass.
    edge=smooth((4.84-abs(X))/.78)*smooth((8.35-D)/.68)*smooth((D-2.91)/1.17)
    h=-2.21+(h+2.21)*edge
    terrace=np.maximum(abs(X+1.78)-1.57,abs(D-7.02)-.91)
    seat=smooth((.42-terrace)/.44)
    h=h*(1-seat)+seat*2.15
    tx,td,base=2.06,6.25,1.01
    dist=np.hypot(X-tx,D-td)
    weight=smooth((1.05-dist)/.64)
    h=h*(1-weight)+base*weight
    # Open the ravine beneath the arch, preserving both landings.
    gorge=smooth((D-4.4)/.63)*smooth((6.96-D)/.78)*smooth((X+2.22)/.67)*smooth((1.77-X)/.7)
    h-=gorge*np.maximum(0,h-(.08+.14*medium+.07*fine))
    h+=smooth((.39-np.hypot(X+1.78,D-5.76))/.23)*(1.93-h)
    route=[(tx,td-.36,base+.056),(tx,td-.63,.88),(2.66,5.35,.61),(1.94,5.09,.28),
           (2.61,4.72,-.07),(2.24,4.41,-.35),(1.46,4.52,-.47),(.97,4.16,-.72),
           (.34,4.05,-.82),(0,3.86,-.98),(0,3.61,-1.08)]
    trail=np.zeros_like(h)
    for (ax,ad,ay),(bx,bd,by) in zip(route,route[1:]):
        u=np.clip(((X-ax)*(bx-ax)+(D-ad)*(bd-ad))/((bx-ax)**2+(bd-ad)**2),0,1)
        gap=np.hypot(X-ax-u*(bx-ax),D-ad-u*(bd-ad))
        mix=np.clip((.312-gap)/.21,0,1)
        h+=mix*(ay+(by-ay)*u-.043-h)
        trail=np.maximum(trail,mix)
    # Dress just the writing surface, fading into the rough stone at its edges.
    patch=smooth((.81-abs(D-6.63))/.29)*smooth((.327-abs(X+4.43))/.162)
    h+=patch*((X+4.34)/.15-h)
    east=smooth((.86-abs(D-6.98))/.29)*smooth((.327-abs(X-4.43))/.162)
    h+=east*((4.34-X)/.15-h)
    patch=np.maximum(patch,east)
    # Rock outcrops follow the steepest sections of the ridge. Lower slopes
    # carry warmer greens, with a cool aerial tint at the back.
    dz,dx=np.gradient(h,d,x)
    slope=np.hypot(dx,dz)
    cliff=np.clip((slope+.34*medium-1.65)*.9,0,1)
    green=np.array([.05,.105,.038])*(1+.17*medium+.16*fine)[:,:,None]
    rock_tint=np.array([.184,.168,.136])*(1+.11*broad+.15*fine)[:,:,None]
    c=green+(rock_tint-green)*cliff[:,:,None]
    haze=.31*np.clip((D-4)/4.5,0,1)**1.65
    c=c*(1-haze[:,:,None])+haze[:,:,None]*[.28,.4,.47]
    # Bake local occlusion into the valley floor.
    shade=np.zeros_like(h)
    for j in (2,5,11):
        for axis in [0,1]:
            shade+=np.maximum(0,np.roll(h,j,axis)+np.roll(h,-j,axis)-2*h)/j
    c*=np.exp(-shade*1.8)[:,:,None]
    data=bpy.data.meshes.new('灵山 · 山谷')
    vertices=np.stack([X,D,h],axis=-1).reshape(-1,3).tolist()
    colors=np.clip(c.reshape(-1,3),0,1).tolist()
    faces=[]
    stride=nx+1
    for j in range(nd):
        for i in range(nx):
            k=j*stride+i
            faces.extend([(k,k+1,k+stride),(k+stride,k+1,k+stride+1)])
    # The perimeter falls to bed level, without protruding through the glass.
    ring=list(range(stride))+[j*stride+nx for j in range(1,nd+1)]+[nd*stride+i for i in reversed(range(nx))]+[j*stride for j in reversed(range(1,nd))]
    first=len(vertices)
    for k in ring:
        vertices.append([*vertices[k][:2],-2.68]);colors.append([.017,.013,.009])
    for i,k in enumerate(ring):
        faces.append((ring[i-1],first+(i-1)%len(ring),first+i,k))
    data.from_pydata(vertices,[],faces);data.update()
    obj=bpy.data.objects.new('灵山 · 连峰与峡谷',data)
    bpy.context.collection.objects.link(obj)
    # Oblique strata continue across steep cliffs and the exposed cut sides.
    uv=data.uv_layers.new()
    # Project each face on its dominant plane to preserve the scale of the
    # fractures on steep faces and horizontal shelves.
    coords=np.asarray(vertices)
    uvdata=[]
    for face in data.polygons:
        axis=int(np.argmax(np.abs(face.normal)))
        a,b=((1,2),(0,2),(0,1))[axis]
        for k in face.vertices:
            pt=coords[k]
            uvdata.extend(((pt[a]+.13*pt[b])*.61,(pt[b]-.13*pt[a])*.61))
    uv.data.foreach_set('uv',np.asarray(uvdata,dtype='f'))
    cliff_material=material('山体岩层',(1,1,1),.94)
    tex=cliff_material.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(root/'modeling/cliff.png'))
    tex.image.pack()
    cliff_material.node_tree.links.new(tex.outputs['Color'],cliff_material.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    data.materials.append(cliff_material)
    colors=np.clip(np.array(colors)*[3.9,4.15,4.45],0,1)
    rgba=np.column_stack((colors,np.ones(len(colors)))).astype('f')
    data.color_attributes.new(name='坡面',type='FLOAT_COLOR',domain='POINT').data.foreach_set('color',rgba.ravel())
    data.polygons.foreach_set('use_smooth',[True]*len(faces))
    carve(obj)
    def pos(x,d,y):return V((388+x/S,340-(y+1.39)/S,(.21-d)/S))
    # Solid masonry abutments, individually jointed voussoirs and parapet rails.
    bridge=part('山溪石拱桥',stepstone)
    rail=part('石桥望柱',granite)
    coping=part('石桥压顶',limestone)
    def bridgeBox(b,x,d,y,w,l,H):
        box(b,*pos(x,d,y),w/S,H/S,l/S)
    def deck(u):return -1.39+.31*u+.18*sin(pi*u)
    def intrados(u):return -2.12+.31*u+.65*sqrt(max(0,1-(2*u-1)**2))
    for i in range(40):
        u=i/40;v=(i+1)/40
        a,b=1.66+1.95*u,1.66+1.95*v
        for side in (-1,1):
            railX=side*.205
            for m,y0,y1,Y0,Y1,out in [(bridge,intrados(u)+.09,intrados(v)+.09,deck(u),deck(v),0),
                                      (rail,intrados(u),intrados(v),intrados(u)+.09,intrados(v)+.09,.012)]:
                xx=railX+side*out
                m.face([pos(xx,a,y0),pos(xx,b,y1),pos(xx,b,Y1),pos(xx,a,Y0)])
            if i%4==0 or i==39:
                q=v if i==39 else u
                D0=1.66+1.95*q;Y=deck(q)
                bridgeBox(rail,railX,D0,Y+.091,.035,.035,.19)
                bridgeBox(coping,railX,D0,Y+.192,.046,.046,.024)
                stone(coping,*pos(railX,D0,Y+.222),1.4,1.6,1.4,8,.025)
            for ht in (.065,.152):
                tube(rail,pos(railX,a,deck(u)+ht),pos(railX,b,deck(v)+ht),.72,n=6)
        bridge.face([pos(-.214,a,intrados(u)),pos(.214,a,intrados(u)),pos(.214,b,intrados(v)),pos(-.214,b,intrados(v))])
        for side in (-1,1):
            q=rail if i%6==0 else bridge
            q.face([pos(0,a,deck(u)),pos(.22*side,a,deck(u)),pos(.22*side,b,deck(v)),pos(0,b,deck(v))])
    for d0,top in [(1.65,-1.39),(3.61,-1.08)]:
        bridgeBox(bridge,0,d0,(top-2.28)/2,.51,.18,top+2.28)
    for k in range(9):
        bridgeBox(rail,0,1.02+k*.075,-1.54,.54,.076,.30)
    for k,(px,pd,py) in enumerate(route):
        bridgeBox(bridge,px,pd,py-.112,.176,.176,.224)
    # Irregular river rock and low vegetation beneath the bridge.
    for _ in range(440):
        px=R()*5.6-2.8
        pd=1.83+R()*1.39
        width=2+R()**2*7
        bankY=-2.33+(2+pd/1.5)*(.069+.092*(1-exp(-.54*(px-.52)**2)))
        stone(part('溪谷砾石',rock if R()<.5 else charcoal),*pos(px,pd,bankY+.013),width,width*.64,width*.89,7,.31)
        if abs(px)>.54 and R()<.31:crown(*pos(px,pd,bankY+.04),9,2,63)
    for j in range(6):
        bridgeBox(bridge,0,3.61+j*.05,-1.68,.24,.064,1.15+j*.041)
    occupied=np.zeros_like(h,dtype=bool)
    fir_rng=random.Random(1739)
    for _ in range(21600):
        i,j=gen.integers(6,nx-6),gen.integers(6,nd-6)
        if patch[j,i]>.04 or terrace[j,i]<.10 or h[j,i]<-1.63 or trail[j,i]>.42 or dist[j,i]<.46 or slope[j,i]>1.98 or h[j,i]>2.32:continue
        a=tau*R();size=(.057+R()*.122)*(1.21-.36*min(1,max(0,h[j,i]/2)))
        foot=pos(x[i],d[j],h[j,i]-.025)
        # Low upright seedlings cluster on soil pockets below the older pines.
        if fir_rng.random()<.31:
            mountain_shoot(world(foot),size*1.26,a,int((i+j)%3),True)
        # Reserve space on each ledge for a taller tree above the shrubs.
        # Keep the stair landings, bridge, inscriptions and hall terrace clear.
        if (slope[j,i]>1.49 or occupied[j,i] or dist[j,i]<.72 or terrace[j,i]<.32
            or np.max(trail[j-5:j+6,i-5:i+6])>.05 or abs(x[i])>4.08
            or (abs(x[i]+1.78)<.57 and d[j]>5.12)
            or fir_rng.random()>.145):continue
        height=fir_rng.uniform(.18,.43)
        r=round(height*11)
        occupied[j-r:j+r+1,i-r:i+r+1]=True
        mountain_shoot(world(foot),height,a,int((i+j*7)%3))
    # Seven separate octagonal bays on a stone terrace. Depth and elevation
    # are scenic approximations, not measured architectural dimensions.
    def polar(radius,i,y):
        a=(i+.5)*pi/4
        return pos(tx+radius*cos(a),td+radius*sin(a),base+y)
    def drum(label,m,y,r,H,r2=None,n=8):
        b=part(label,m)
        for i in range(n):
            a=i*8/n;k=(i+1)*8/n
            p=polar(r,a,y);q=polar(r,k,y);u=polar(r2 or r,k,y+H);v=polar(r2 or r,a,y+H)
            b.face([p,q,u,v]);b.face([v,u,polar(0,0,y+H)])
    slate=pigment('塔瓦','425061',.1)
    cream=pigment('塔墙','f2ddba',.04)
    drum('塔院',rock,-.14,.412,.175)
    drum('塔院',granite,.035,.423,.022)
    for (ax,ad,ay),(bx,bd,by) in zip(route,route[1:]):
        vx,vd=bx-ax,bd-ad
        length=sqrt(vx*vx+vd*vd)
        count=int(max(length/.039,(ay-by)/.023))
        for i in range(count):
            corners=[pos(ax+vx*u/count+side*vd/length,ad+vd*u/count-side*vx/length,ay+(by-ay)*i/count-drop)
                for drop in [0,.19] for side in [-.074,.074] for u in [i,i+1.04]]
            for f in [(0,1,3,2),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]:
                part('登塔石阶',granite).face([corners[k] for k in f])
    for i in range(24):
        if i in (10,11,12,13,17,18):continue
        j=i/3
        tube(part('石栏',limestone),polar(.397,j,.055),polar(.397,j,.114),.45,n=5)
        tube(part('石栏',limestone),polar(.397,j,.101),polar(.397,j+1/3,.101),.29,n=5)
    for level in range(7):
        y=.057+level*.173
        r=.192-level*.012
        label='宝塔 · 第%d层'%(level+1)
        drum(label,cream,y,r,.123)
        drum(label,red,y,r+.008,.012)
        drum(label,gold,y+.011,r+.013,.004)
        drum(label,red,y+.101,r+.01,.022)
        drum(label,timber,y+.123,r+.028,.012)
        drum(label,gold,y+.135,r+.031,.008)
        for i in range(8):
            tube(part(label,red),polar(r,i,y),polar(r,i,y+.115),.55,n=6)
            def window(t,z):return polar(r+.002,i,y+z).lerp(polar(r+.002,i+1,y+z),t)
            part(label,iron).face([window(.32,.012),window(.68,.012),window(.68,.078),window(.32,.078)])
            for u in [.30,.70]:
                tube(part(label,timber),window(u,.009),window(u,.086),.27,n=5)
            for u in [.4,.5,.6]:
                tube(part(label,gold),window(u,.013),window(u,.078),.085,n=4)
            for v in [.055,.069,.081]:
                tube(part(label,red),window(.28,v),window(.72,v),.15,n=5)
            for j in range(12):
                def tilepoint(k,t):
                    rad=(r+.082)*(1-t)+(.019 if level==6 else r-.017)*t
                    tip=.037*abs(k/6-1)**4*(1-t)
                    return polar(rad,i,y+.128+tip+(.108 if level==6 else .047)*t*t).lerp(polar(rad,i+1,y+.128+tip+(.108 if level==6 else .047)*t*t),k/12)
                for k in range(3):
                    a,b=k/3,(k+1)/3
                    part(label,slate).face([tilepoint(j,a),tilepoint(j+1,a),tilepoint(j+1,b),tilepoint(j,b)])
                    tube(part(label,slate),tilepoint(j,a),tilepoint(j,b),.126,n=4)
                    if j==0:tube(part(label,gold),tilepoint(j,a),tilepoint(j,b),.26,n=5)
                tube(part(label,gold),tilepoint(j,0),tilepoint(j+1,0),.22,n=5)
    for i in range(8):
        tube(part('塔檐风铃',gold),polar(.269,i,.164),polar(.269,i,.127),.065,n=4)
        tube(part('塔檐风铃',gold),polar(.269,i,.127),polar(.269,i,.112),.35,.67,n=6)
    drum('塔刹',gold,1.32,.028,.211,.002)
    for j in range(6):drum('塔刹',gold,1.35+j*.023,.042-j*.0047,.011)
ridge()
