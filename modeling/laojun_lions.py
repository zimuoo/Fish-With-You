"""Carve both guardians in local coordinates. +Y is up, +Z faces the viewer.
The top of the lotus plinth is Y=0. One unit here is 0.001 before placement.
Blender's bundled OpenVDB produces a closed mesh from the sculpting field.
"""
import openvdb as vdb


class LionStone:
    def __init__(self):
        self.step = 2.5
        self.origin = np.array([-264, -30, -348], np.float32)
        extent = np.array([528, 774, 696])
        self.grid = np.full(np.ceil(extent/self.step).astype(int)+1, 80., np.float32)

    def region(self, lo, hi):
        u = np.maximum(0, np.floor((lo-self.origin)/self.step).astype(int))
        v = np.minimum(self.grid.shape, np.ceil((hi-self.origin)/self.step).astype(int)+1)
        sub = self.grid[tuple(slice(a,b) for a,b in zip(u,v))]
        x,y,z = [np.arange(a,b,dtype='f')*self.step+c for a,b,c in zip(u,v,self.origin)]
        return sub, x[:,None,None], y[None,:,None], z[None,None,:]

    @staticmethod
    def combine(field, d, blend, cut):
        # Polynomial roundovers at the joins, with the same tool run in
        # reverse for scooped eye sockets, scroll channels and toe grooves.
        fillet = np.maximum(0., blend-np.abs(field+d if cut else field-d))**2/(4*blend)
        field[:] = np.maximum(field, -d)+fillet if cut else np.minimum(field, d)-fillet

    def mass(self, centre, radii, blend=8, cut=False):
        c,r = np.asarray(centre,dtype="f"), np.asarray(radii,dtype="f")
        pad = r+blend+9
        field,x,y,z = self.region(c-pad,c+pad)
        u,v,w = (x-c[0])/float(r[0]), (y-c[1])/float(r[1]), (z-c[2])/float(r[2])
        # First-order distance so the edge rounds have consistent width
        # on the short and long axes of a flattened form.
        norm = np.maximum(.0001,np.sqrt(u*u+v*v+w*w))
        grad = np.sqrt((u/r[0])**2+(v/r[1])**2+(w/r[2])**2)
        self.combine(field, (norm-1)*norm/np.maximum(grad,norm/max(r)), blend, cut)

    def stroke(self, nodes, blend=4, cut=False):
        # Round, closed, tapered strokes. Adjacent pieces overlap at the
        # joints so wrists, hocks, whiskers and even toe tips stay solid.
        for a,b in zip(nodes,nodes[1:]):
            p,q = np.asarray(a[:3],dtype='f'), np.asarray(b[:3],dtype='f')
            r, t = a[3], b[3]
            pad = max(r,t)+blend+8
            field,x,y,z = self.region(np.minimum(p,q)-pad,np.maximum(p,q)+pad)
            x,y,z = x-p[0], y-p[1], z-p[2]
            axis = q-p
            u = np.clip((axis[0]*x+axis[1]*y+axis[2]*z)/max(axis@axis,1e-6),0,1)
            d = np.sqrt((x-u*axis[0])**2+(y-u*axis[1])**2+(z-u*axis[2])**2)
            self.combine(field, d-(r+u*(t-r)), blend, cut)

    def shade(self, points, normals):
        # Trace short hemisphere rays through the original stone. Baking this
        # after reduction keeps the dark recesses readable in the small tank.
        indices = (points-self.origin)/self.step
        occ = np.zeros(len(points),'f')
        total = np.zeros_like(occ)
        nx,ny,nz = self.grid.shape
        for i in range(44):
            y = (i+.5)/22-1
            a = i*2.399963
            r = sqrt(1-y*y)
            direction = np.array([cos(a)*r,y,sin(a)*r],dtype='f')
            weight = np.maximum(0., np.sum(normals*direction,axis=1))
            shadow = np.zeros_like(occ)
            for distance, strength in [(3,1.),(6,.95),(10,.89),(16,.78),(26,.62),(43,.45)]:
                p = np.rint(indices+distance*direction*(3/self.step)).astype(np.int32)
                x,y,z = p.T
                outside = (x<0)|(x>=nx)|(y<0)|(y>=ny)|(z<0)|(z>=nz)
                sample = self.grid[x.clip(0,nx-1), y.clip(0,ny-1), z.clip(0,nz-1)]
                depth = np.clip(.48-sample*.23,0,1)
                shadow = np.maximum(shadow, np.where(outside,0.,depth*strength))
            total += weight
            occ += shadow*weight
        exposure = 1-occ/np.maximum(total,.01)
        # Muted mineral undertone, slightly warmer towards the foot.
        v = (.024+.81*exposure**2.65) * (.50+.50*np.clip(points[:,1]/31,0,1))
        # Preserve a dark inner iris and a polished central boss. The soft
        # edge keeps the stone grain visible under changing aquarium lights.
        x,y,z = points.T
        eye = np.hypot(np.abs(x)-66, y-536)
        iris = np.clip((16-eye)/4,0,1)*np.clip((z-232)/7,0,1)
        v *= 1-.76*iris
        v *= 1-.4*np.clip((459-y)/12,0,1)*np.clip((y-412)/9,0,1)*np.clip((211-z)/20,0,1)
        return np.stack([v, .982*v, .935*v, np.ones_like(v)],axis=1)

    def finish(self, label, rotation, pivot, scale):
        field = self.grid
        # Plane the underside of the carving to meet the top slab.
        y = self.origin[1]+self.step*np.arange(field.shape[1])
        np.maximum(field, -y[None,:,None]-.9, out=field)
        for i in range(3):
            assert np.min(field.take([0,-1],axis=i))>0, (label,"sculpt exceeds grid",i)
        grid = vdb.FloatGrid(background=12.)
        grid.gridClass = vdb.GridClass.LEVEL_SET
        grid.copyFromArray(np.minimum(field,12.))
        pts,tris,quads = grid.convertToPolygons(adaptivity=.046)
        pts = pts*self.step+self.origin
        data = bpy.data.meshes.new(label)
        data.from_pydata(pts.tolist(), [], tris.tolist()+quads.tolist())
        data.update()
        obj = bpy.data.objects.new(label,data)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        # Relax the sampling grid, then simplify in local units so tiny
        # scrolls get more triangles than broad cheeks or smooth flanks.
        smooth = obj.modifiers.new("石面磨光", "SMOOTH")
        smooth.factor, smooth.iterations = .51, 2
        bpy.ops.object.modifier_apply(modifier=smooth.name)
        dec = obj.modifiers.new("保留刀口", "DECIMATE")
        dec.ratio = min(1., 64000/(len(tris)+2*len(quads)))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)
        data = obj.data
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        # Connectedness is checked on the mesh actually sent to the tank.
        # Discard tiny chips sealed inside the cut relief.
        seen = {min(bm.verts,key=lambda v: v.co.y)}
        stack = list(seen)
        while stack:
            v = stack.pop()
            for e in v.link_edges:
                other = e.other_vert(v)
                if other not in seen:
                    seen.add(other)
                    stack.append(other)
        chips = [v for v in bm.verts if v not in seen]
        assert len(chips) < len(bm.verts)*.005, (label, "detached carving",len(chips))
        if chips:
            bmesh.ops.delete(bm,geom=chips,context="VERTS")
        bm.to_mesh(data)
        bm.free()
        data.update()
        pts = np.empty((len(data.vertices),3),'f')
        normals = np.empty_like(pts)
        data.vertices.foreach_get('co',pts.ravel())
        data.vertices.foreach_get('normal',normals.ravel())
        assert (normals*pts).sum() > 0, label
        colors = self.shade(pts,normals)
        attr = data.color_attributes.new(name="StoneAO",type='FLOAT_COLOR',domain='POINT')
        attr.data.foreach_set("color",colors.ravel())
        uv = data.uv_layers.new()
        # Continuous, oblique mapping avoids seams across brow and shoulders.
        coords = (pts[:,:2]+pts[:,2:3]*np.array([.37,.51]))*.0023
        loops = np.empty(len(data.loops),'i')
        data.loops.foreach_get('vertex_index',loops)
        uv.data.foreach_set('uv',coords[loops].astype('f').ravel())
        world = pts@rotation.T*scale+pivot
        world[:,2] *= -1
        data.vertices.foreach_set('co',world[:,[0,2,1]].astype('f').ravel())
        data.polygons.foreach_set('use_smooth',np.ones(len(data.polygons),bool))
        data.materials.append(hanbaiyu)
        data.update()
        print(label, len(pts), "connected vertices;",len(data.polygons),"faces")


def lion_frame(stone, inner, male):
    lump, stroke = stone.mass, stone.stroke
    # Upright breast, haunches set back, weight distributed through the
    # wrists and folded hind legs. The lifted paw bears on the ball or cub.
    lump((0,135,-110),(144,153,158),23)
    stroke([(0,166,-108,129),(0,257,-47,141),(0,343,15,145),(0,436,53,129)],26)
    lump((0,270,39),(137,145,117),22)
    for side in (-1,1):
        def line(*nodes,blend=8,cut=False):
            stroke([(side*x,y,z,r) for x,y,z,r in nodes],blend,cut)

        lump((side*127,113,-114),(86,122,135),16)
        line((137,156,-56,66),(162,117,-105,49),(145,43,-143,49),blend=18)
        lump((side*148,35,-32),(64,46,102),13)
        for j in range(4):
            lump((side*(102+j*30),25,43-abs(j-1)*8),(19,27,36),4)
        line((156,301,8,44),(134,318,53,68),(120,248,79,62),blend=18)
        lifted = side==inner
        wrist = (172 if male else 144) if lifted else 37
        if lifted:
            line((124,269,72,60),(134,220,83,50),(113,wrist+22,150,44),
                 (105,wrist,176,43),blend=14)
        else:
            line((121,273,68,61),(132,196,74,49),(127,108,115,44),
                 (125,53,131,47),blend=15)
        x0 = 105 if lifted else 126
        z0 = 188 if lifted else 162
        lump((side*x0,wrist-5,z0),(66,44,65),12)
        for j in range(4):
            toe = (j-1.5)
            x = x0+toe*33
            z = z0+53-abs(toe)*9
            lump((side*x,wrist-13,z),(20,31,34),3)
            line((x,wrist-6,z+25,11),(x+1,wrist-16,z+36,8),
                 (x+2,wrist-31,z+35,2),blend=2)
        # Slender flame-shaped ridges along the outer wrist and haunch.
        line((158,110+(wrist-47)*.81,117,6),(172,165+(wrist-47)*.51,94,13),
             (187,206+(wrist-47)*.32,61,12),(192,246,49,4),blend=7)
        line((187,131,-45,5),(201,148,-76,10),(203,151,-125,11),
             (191,137,-164,8),(181,113,-171,3),blend=4)
        # Chisel a returning cloud scroll into the outer flank.
        groove = []
        for a in np.linspace(0,1,28):
            angle = a*1.25*tau+.22
            radius = 68-58*a
            yy,zz = radius*sin(angle),radius*cos(angle)
            xx = 127+86*sqrt(1-(yy/122)**2-(zz/135)**2)
            groove.append((xx,113+yy,-114+zz,5+2*sin(a*pi)))
        line(*groove,blend=1.9,cut=True)
    # Folded tail rises behind the spine, ending in a chased flame tuft.
    stroke([(0,68,-238,36),(-inner*61,78,-254,29),(-inner*108,119,-249,28),
            (-inner*105,164,-246,28),(-inner*64,195,-254,29),(0,212,-261,31),
            (inner*46,200,-254,26),(inner*75,176,-239,20)],7)
    for k in (-1,0,1):
        stroke([(inner*4,213+k*12,-278,9),(inner*38,213+k*14,-273,13),
                (inner*73,194+k*16,-264,14),(inner*108,160+k*14,-250,11),
                (inner*116,124+k*12,-247,4)],3)


def lion_mane(stone):
    # Under the overlapping locks the mane must meet the nape, including
    # at the narrow rear of the skull when viewed from behind the gate.
    stone.mass((0,485,23),(169,162,143),12)
    # Each lock has a curved base and a returning spiral tapering towards
    # its centre. Orient the spiral in the tangent plane of the skull.
    def scroll(c, normal, r, twist, phase):
        n = V(normal).normalized()
        u = n.cross(V((0,1,0))).normalized()
        v = n.cross(u)
        stone.mass(c,(r*.97,r*.97,r*.97),r*.22)
        path = []
        for i in range(29):
            t = i/28
            a = phase + twist*t*tau*1.24
            d = 1.04-.97*t
            p = V(c)+(u*cos(a)+v*sin(a))*(r*d)+n*(r*(.47+.59*(1-d*d)))
            path.append((*p,r*(.13+.115*sin(pi*t)**.65)))
        stone.stroke(path,2.4)

    # A full fan crowns the head, opening below the jaw.
    for i in range(13):
        a = (i-6)*.382
        x,y = sin(a),cos(a)
        scroll((174*x,497+160*y,99+14*y),(.64*x,.59*y,1),
               34 if i in (0,6,12) else 32, -1 if x<0 else 1, a+.35)
    # Stagger the side and nape curls to break up the silhouette.
    for row,(height,rx,rz,r,count) in enumerate([
        (607,124,106,34,7),(552,157,138,37,8),(488,171,153,40,9),
        (416,169,151,39,9),(362,151,158,32,8),
    ]):
        for j in range(count):
            a = pi*(j/(count-1)-.5) + .049*(-1)**row
            x,z = sin(a),-cos(a)
            cy = height + 8*cos(3*a+row)
            scroll((rx*x,cy,40+rz*z),(x,(height-471)*.005,z),
                   r,1 if j<count/2 else -1, a+.54*row)
    for k in (-1,0,1):
        scroll((k*61,629,35),(k*.43,1,-.4),34,1 if k<0 else -1,k*.8)
    for side in (-1,1):
        # Large folded ears and their scooped conchae flank the brow.
        stone.stroke([(side*126,560,97,34),(side*171,594,110,38),
                      (side*196,614,100,26),(side*211,628,86,6)],9)
        stone.mass((side*177,601,141),(28,26,26),5,True)
        stone.stroke([(side*152,579,139,6),(side*173,590,126,8),
                      (side*197,613,122,4)],4)


def lion_face(stone, male):
    lump, stroke = stone.mass, stone.stroke
    lump((0,493,71),(176,162,169),19)
    lump((0,511,144),(149,124,91),18)
    lump((0,424,161),(127,67,76),15)
    lump((0,398,205),(96,44,67),13)
    # Wide openwork mouth, slightly different expression on the pair.
    gap = 36 if male else 26
    lump((0,438,253),(104,gap,81),8,True)
    for side in (-1,1):
        def line(*nodes,blend=5,cut=False):
            stroke([(side*x,y,z,r) for x,y,z,r in nodes],blend,cut)
        # Cheeks flare back into the mane. An opened corner and raised lip
        # give the jaw a curved silhouette even from the side.
        lump((side*112,471,161),(52,58,51),8)
        line((94,425,210,21),(119,453,190,24),(115,478,185,18),blend=9)
        line((47,415 if not male else 404,249,11),(82,424,229,12),
             (99,451,216,10),(104,470,207,4))
        # Recess the sockets before setting the stone eyes and the lids.
        lump((side*71,538,227),(50,40,54),5,True)
        lump((side*70,535,211),(35,31,33),4)
        # Hooded upper lid and a fine ring around the convex stone pupil.
        line((31,529,231,6),(48,544,240,8),(71,556,234,9),(95,558,211,9),
             (107,548,204,7),(121,550,187,3),blend=3)
        line((34,525,228,5),(50,512,226,7),(74,506,221,8),(96,514,212,8),
             (108,533,200,6),blend=3)
        line(*[(66+14*cos(a),536+14*sin(a),241,3.4)
               for a in np.linspace(0,tau,23)],blend=1.2,cut=True)
        lump((side*66,536,240),(11,11,9),2)
        # S-shaped eyebrows roll over the forehead and turn at the temple.
        line((15,552,231,9),(37,567,233,15),(75,586,220,18),
             (106,584,197,19),(129,567,179,17),(131,551,176,13),
             (118,546,184,10),(115,555,191,5))
        line((26,579,222,4),(51,595,220,8),(87,609,199,9),(126,602,178,4))
        line((99,504,208,6),(122,514,196,10),(142,539,170,9),(153,542,149,4))
        # Double scrolls turning from muzzle to the sideburn.
        line((54,490,245,14),(83,475,247,18),(100,470,238,12),
             (120,480,216,10),(129,493,198,8),(123,500,194,3))
        line((104,422,212,7),(131,433,193,12),(148,458,177,10),
             (157,490,157,5))
        line((119,400,182,4),(150,415,162,10),(167,437,146,8),(167,452,151,3))
        lump((side*42,484,241),(49,32,42),7)
        # Whisker pits and ridges above the upper lip.
        for x,y,z in [(42,483,282),(59,478,279),(52,468,276)]:
            lump((side*x,y,z),(4,4,5),1.5,True)
        # Tusks taper into the opening, never through the opposing jaw.
        line((69,465,252,12),(68,450,254,10),(63,437,252,7),
             (57,429 if male else 435,247,2),blend=2)
        line((80,416,229,10),(78,430,237,7),(76,439,238,2),blend=2)
        # Swept, incised chin tufts.
        line((92,401,214,10),(88,385,223,14),(70,364,222,12),
             (50,355,209,4),blend=5)
        for j in range(3):
            x = 11+19*j
            line((x,390,257-j*5,9),(x,370+j*3,248-j*4,12),
                 (x-4,347+j*4,237-j*3,8),(x-8,336+j*6,219-j*3,3),blend=3)
    # Arched bridge, flared nares, carved nostril hollows, split lip.
    lump((0,537,222),(29,60,29),7)
    lump((0,508,263),(52,23,30),6)
    for side in (-1,1):
        lump((side*48,505,261),(23,18,24),4)
        lump((side*43,501,281),(12,7,18),2.5,True)
        stroke([(side*8,518,288,4),(side*28,523,282,6),(side*48,518,275,6),
                (side*61,512,271,4)],3)
        # The carved flame on the forehead follows the skull's compound curve.
        stroke([(side*3,563,235,5),(side*15,585,226,9),(side*38,603,211,10),
                (side*49,622,183,8),(side*37,634,169,4)],4)
        stroke([(side*10,590,222,3),(side*28,608,206,4),(side*42,619,189,3)],2,True)
    stroke([(0,496,283,4),(0,483,276,5),(0,466,271,4)],2,True)
    for j in range(-2,3):
        lump((j*16,456+abs(j)*2,250),(8,12,10),2)
    lump((0,409 if male else 418,222),(46,12,37),4)
    stroke([(0,420 if male else 429,215,3),(0,420 if male else 429,246,3)],2,True)
    stroke([(0,572,231,6),(0,599,222,10),(0,616,201,10),(0,634,173,3)],3)
    lion_mane(stone)


def lion_attributes(stone, inner, male):
    lump, stroke = stone.mass, stone.stroke
    if male:
        # The woven bands follow great circles. A six-lobed central boss
        # stands out from the weave on the forward face of the ball.
        c = V((inner*105,68,209))
        lump(c,(71,71,71),4)
        for ax in (0,1,2):
            a = tau*ax/3
            n = V((cos(a),sin(a),.16))
            u,v = V((-sin(a),cos(a),0)),V((0,0,1))
            for d in (-8,8):
                path = []
                for t in np.linspace(0,tau,43):
                    p = u*(71*cos(t))+v*(71*sin(t))+n*d
                    if p.z > 45:
                        if path:
                            stroke(path,1.4)
                            path = []
                        continue
                    path.append((*(c+p),5.4))
                stroke(path,1.4)
        for r,amplitude in [(55,0),(32,12)]:
            path=[]
            for a in np.linspace(0,tau,61):
                rad = r+amplitude*cos(6*a)
                p = c+V((cos(a)*rad,sin(a)*rad,sqrt(71*71-rad*rad)))
                path.append((*p,5.6))
            stroke(path,1.5)
        lump(c+V((0,0,72)),(12,12,8),3)
    else:
        # Reclining cub, face turned up, paws curled against the lioness.
        lump((inner*100,47,176),(68,51,83),9)
        lump((inner*139,55,237),(56,56,54),7)
        for s in (-1,1):
            x = inner*139+s*23
            lump((x,66,283),(12,12,11),3,True)
            lump((x,65,279),(8,8,9),2)
            lump((inner*139+s*41,94,247),(16,19,16),3)
            lump((inner*139+s*42,97,258),(10,11,10),2,True)
            lump((inner*139+s*10,45,285),(15,11,15),3)
            stroke([(inner*74+s*22,32,210,14),(inner*66+s*22,30,235,16),
                    (inner*60+s*21,46,255,15)],4)
        lump((inner*139,53,296),(10,6,7),2)
        lump((inner*139,32,286),(14,5,11),2,True)
        for i in range(9):
            a = (i-4)*.56
            lump((inner*139+sin(a)*51,56+cos(a)*48,255),(13,13,14),4)
        stroke([(inner*73,42,164,13),(inner*33,29,147,12),
                (inner*24,43,174,9),(inner*45,56,196,12)],4)

    # A chased bell, hanging loop and flattened apron below the knot.
    stroke([(0,280,151,13),(0,232,158,13),(0,204,157,13)],4)
    lump((0,196,155),(37,37,34),4)
    stroke([(37*cos(i*tau/24),194,155+34*sin(i*tau/24),5) for i in range(25)],2)
    stroke([(-29,181,180,4),(0,180,185,4),(29,181,180,4)],2,True)


def carve_guardian(label, cx, base_y, cz, facing_sign, male, s):
    angle = -.14*facing_sign
    rotation = np.array([[cos(angle),0,sin(angle)],[0,1,0],[-sin(angle),0,cos(angle)]])
    pivot = np.array([cx,base_y+.33*s,cz])
    stone = LionStone()
    lion_frame(stone,-facing_sign,male)
    lion_face(stone,male)
    lion_attributes(stone,-facing_sign,male)
    lion_plinth(label,stone,rotation,pivot,.001*s)
    lion_silk(label,stone,rotation,pivot,.001*s)
    stone.finish(label+" · 石雕",rotation,pivot,.001*s)


def lion_plinth(label, stone, rotation, pivot, scale):
    # Sample the actual footing above each point on the cap. A small
    # bevel around the rim separates the top from the lotus mouldings.
    nx,nz = 35,45
    x,z = np.meshgrid(np.linspace(-239,239,nx),np.linspace(-309,309,nz))
    cap = np.stack((x.ravel(),np.zeros(x.size),z.ravel()),axis=1)
    shade = np.ones(len(cap))
    for height, reach, depth in [(8,20,.84),(18,33,.68),(45,59,.43),(85,83,.26)]:
        local = cap@rotation
        local[:,1] += height
        u,v,w = np.rint((local-stone.origin)/stone.step).astype('i').T
        dist = stone.grid[u.clip(0,stone.grid.shape[0]-1),v,w.clip(0,stone.grid.shape[2]-1)]
        shade *= 1-depth*np.clip(1-dist/reach,0,1)**1.4
    shade = .12+.86*shade
    vertices = cap.tolist()
    faces = [(i,i+nx,i+nx+1,i+1) for i in range(len(cap)-nx) if (i+1)%nx]
    sides = [list(range(nx)),list(range(nx-1,nx*nz,nx)),
             list(range(nx*nz-1,nx*nz-nx-1,-1)),list(range(nx*(nz-1),-1,-nx))]
    edge = [i for side in sides for i in side[:-1]]
    for y in (-6,-30):
        rim = cap[edge]*np.array([245/239,1,315/309])
        rim[:,1] = y
        k = len(vertices)
        vertices.extend(rim.tolist())
        prev = edge if y == -6 else list(range(k-len(edge),k))
        for i in range(len(edge)):
            j = (i+1)%len(edge)
            faces.append((prev[i],prev[j],k+j,k+i))
    faces.append(tuple(range(k,len(vertices))))
    batch = Surface()
    world = np.asarray(vertices)*scale+pivot
    batch.xyz = [(x,-z,y) for x,y,z in world]
    batch.faces = faces
    batch.uv = [(x*1.5,z*1.5+y*.4) for x,y,z in world]
    obj = batch.finish(label+" · 承台",hanbaiyu)
    obj.data.polygons.foreach_set('use_smooth',np.zeros(len(faces),bool))
    attr = obj.data.color_attributes.new(name="Contact",type="FLOAT_COLOR",domain="POINT")
    color = np.ones((len(vertices),4),'f')
    color[:len(shade),:3] = shade[:,None]
    attr.data.foreach_set('color',color.ravel())


def lion_silk(label, stone, rotation, pivot, scale):
    # A single pleated band sits over the shoulders. Sample the carved
    # neck along radial lines so the cloth follows its varying cross-section.
    silk = Surface()
    dye = []
    def patch(n,m,fn):
        offset = len(silk.xyz)
        for i in range(n+1):
            for j in range(m+1):
                u,v = i/n,j/m
                p,tint = fn(u,v)
                x,y,z = rotation@p*scale+pivot
                silk.xyz.append((x,-z,y))
                silk.uv.append((u,v))
                dye.append((tint,tint,tint,1))
                if i*j:
                    k = offset+i*(m+1)+j
                    silk.faces.append((k-m-2,k-1,k,k-m-1))
    def sash(u,v):
        a = u*tau
        y = 278+26*sin(a/2)**2+20*sin(a)**2+(v-.5)*39
        radius = np.arange(235,48,-2)
        ray = np.stack([sin(a)*radius,np.full_like(radius,y),16+cos(a)*radius],axis=1)
        idx = np.rint((ray-stone.origin)/stone.step).astype('i')
        d = stone.grid[tuple(idx.T)]
        # Interpolate the zero crossing rather than snapping to a voxel.
        k = np.argmax(d<0)
        r = radius[k]-d[k]+6.5+2.3*cos(v*tau*2+2*sin(a*4))
        return (sin(a)*r,y,16+cos(a)*r),.83+.20*cos(v*tau*2)
    patch(108,8,sash)
    for side in (-1,1):
        def tail(u,v):
            w = (v-.5)*(21+15*u)
            x = side*(24+74*u+14*sin(tau*u)+w)
            y = 281-76*u-11*sin(u*pi)+w*.66+14*abs(v-.5)*u**6
            z = 175+48*u+10*sin(pi*u)+7*sin(tau*u+v*4)
            return (x,y,z), .75+.20*sin(pi*v)
        patch(20,7,tail)
    # Folded loops of a tied cloth rosette. Each layer returns to a
    # gathered centre; darker valleys between loops survive web lighting.
    for layer,(r,n,depth) in enumerate([(58,11,0),(45,9,16),(30,7,31),(17,5,41)]):
        for k in range(n):
            def petal(u,v):
                f = v*2-1
                a = tau*k/n+.51*layer+f*pi/n*1.33+.21*sin(pi*u)
                rad = (r+3*sin(4*k+layer))*sin(pi*u)**.75*(1-.18*f*f)
                z = 164+depth+21*(1-cos(pi*u))+sin(pi*u)*(9*cos(4*f)+4*sin(k))
                return (rad*cos(a),278+rad*sin(a),z),.31+1.11*sin(pi*u)**.7*(1-.23*f*f)
            patch(12,7,petal)
    obj = silk.finish(label+" · 祈福绸结", ribbon_red)
    tint = obj.data.color_attributes.new(name="Folds",type="FLOAT_COLOR",domain="POINT")
    tint.data.foreach_set('color', np.asarray(dye,dtype="f").ravel())
