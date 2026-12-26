"""Limestone recesses above Lengquan, with three selected carvings from the reference.

Local sculpting coordinates are in thousandths of a tank unit. The cliff faces
diagonally into the stream, so it is legible from both the tank and the footpath.
"""
import bmesh
import openvdb as vdb

# Use the same round-nosed gouges as the stone lions. The local namespace
# keeps the guardian placement and material names out of this scene.
_lyg_tools = {"np": np}
exec((root / 'modeling/laojun_lions.py').read_text(), _lyg_tools)
_lyg_axis = np.array([[cos(.592), 0, sin(.592)], [0, 1, 0], [-sin(.592), 0, cos(.592)]])
_lyg_centre = np.array([-3.45, 0, .014])


def _lyg_world(points):
    return np.asarray(points) @ _lyg_axis.T * .001 + _lyg_centre


class _LygStone(_lyg_tools["LionStone"]):
    def __init__(self, lo, hi, pitch):
        self.origin = np.asarray(lo, 'f')
        self.step = pitch
        self.grid = np.full(np.ceil((np.asarray(hi)-self.origin)/pitch).astype(int)+1, 160., 'f')

    def plane(self, y):
        levels = self.origin[1]+self.step*np.arange(self.grid.shape[1])
        np.maximum(self.grid, y-levels[None, :, None], out=self.grid)

    def shade(self, p, n, cliff):
        # Occlusion sampled in the unsimplified stone field. Cavities in the
        # limestone are far deeper than the cut lines in a robe.
        ijk = (p-self.origin)/self.step
        e = np.zeros(len(p), 'f')
        total = np.zeros_like(e)
        hi = np.asarray(self.grid.shape) - 1
        for k in range(24):
            y = (k+.5)/12-1
            d = np.array([sqrt(1-y*y)*cos(k*2.39996), y, sqrt(1-y*y)*sin(k*2.39996)], 'f')
            w = np.maximum(0., (n*d).sum(axis=1))
            cover = np.zeros_like(e)
            for length, gain in [(2.4,1.), (5,.93), (10,.82), (20,.64), (42,.44)]:
                pos = np.rint(ijk+d*length).astype('i')
                sample = self.grid[tuple(np.clip(pos, 0, hi).T)]
                outside = ((pos < 0) | (pos > hi)).any(axis=1)
                cover = np.maximum(cover, gain*np.where(outside, 0, np.clip(.48-sample/self.step,0,1)))
            e += w*cover
            total += w
        light = (1-e/np.maximum(total,.01)).clip(0,1)
        u, y, v = p.T
        if cliff:
            # Moss collects on wet, sky-facing shelves, thinning into grey
            # lichen on vertical surfaces and giving way to dark cave walls.
            pockets = (.19*np.sin(.012*u+.005*y) + .16*np.cos(.019*v+.013*u+.003*y)
                       + .12*np.sin(.051*u-.026*y+.037*v)+.09*np.cos(.11*u+.032*y+.081*v))
            wet = .62*n[:,1] + pockets + .18*np.sin(.003*y+.1) + .4*light
            moss = np.clip((wet-.46)*3.6,0,1)[:,None]
            lime = np.array([1.4, 1.47, 1.46])*(.85+.31*light[:,None])
            shade = lime*(1-moss)+moss*np.array([.57,1.27,.24])*(.88+.75*pockets[:,None])
            shade *= (.082+1.21*light**2.3)[:,None]
            shade *= np.clip(1+(v+80)*.001, .49, 1)[:,None]
        else:
            shade = np.repeat((.055+.99*light**2.85)[:,None],3,axis=1)
            shade *= (.62+.38*np.clip(y/36,0,1))[:,None]
            shade *= (.56+.44*np.clip((v+72)/154,0,1))[:,None]
        return np.column_stack((shade, np.ones(len(p)))).astype('f')

    def carve(self, label, mat, budget, offset=(0,0,0), scale=1, cliff=False):
        field = self.grid
        for axis in range(3):
            assert np.min(field.take([0,-1], axis=axis)) > 0, (label,"field overflow",axis)
        volume = vdb.FloatGrid(background=12.)
        volume.gridClass = vdb.GridClass.LEVEL_SET
        volume.copyFromArray(np.minimum(field,12.))
        xyz, tris, quads = volume.convertToPolygons(adaptivity=.038)
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata((xyz*self.step+self.origin).tolist(), [], tris.tolist()+quads.tolist())
        mesh.update()
        obj = bpy.data.objects.new(label, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        smooth = obj.modifiers.new("磨蚀", "SMOOTH")
        smooth.factor, smooth.iterations = (.23, 1) if cliff else (.44, 2)
        bpy.ops.object.modifier_apply(modifier=smooth.name)
        dec = obj.modifiers.new("石纹与衣褶", "DECIMATE")
        dec.ratio = min(1., budget / (len(tris)+2*len(quads)))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)
        mesh = obj.data
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        # Remove isolated grains and buried air pockets.
        seed = max(bm.verts,key=lambda vert: vert.co.z)
        keep, stack = {seed}, [seed]
        while stack:
            for edge in stack.pop().link_edges:
                a,b = edge.verts
                for v in (a,b):
                    if v not in keep:
                        keep.add(v)
                        stack.append(v)
        chips = [v for v in bm.verts if v not in keep]
        assert len(chips) < len(bm.verts)*(.16 if cliff else .025), (label, "disconnected",len(chips))
        if chips:
            bmesh.ops.delete(bm, geom=chips, context='VERTS')
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        points = np.empty((len(mesh.vertices),3),'f')
        normals = np.empty_like(points)
        mesh.vertices.foreach_get('co', points.ravel())
        mesh.vertices.foreach_get('normal', normals.ravel())
        rgba = self.shade(points, normals, cliff)
        color = mesh.color_attributes.new(name="Patina", type='FLOAT_COLOR', domain='POINT')
        color.data.foreach_set('color',rgba.ravel())
        uv = mesh.uv_layers.new()
        coords = (points[:,:2]+points[:,2:3]*np.array([.61,-.55]))*(.0014 if cliff else .0028)
        loops = np.empty(len(mesh.loops),'i')
        mesh.loops.foreach_get('vertex_index', loops)
        uv.data.foreach_set('uv',coords[loops].astype('f').ravel())
        world = _lyg_world(points*scale+np.asarray(offset))
        world[:,2] *= -1
        mesh.vertices.foreach_set('co', world[:, [0,2,1]].astype('f').ravel())
        mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons),bool))
        mesh.materials.append(mat)
        mesh.update()
        print(label, len(mesh.polygons), "faces")
        return obj


def _lyg_karst(mat):
    # Start with a jointed bank. The wide overhangs are dissolved from
    # underneath; the three smaller man-made recesses are cut afterwards.
    stone = _LygStone((-1620,-2310,-1390), (1700,760,440), 16)
    mass, line = stone.mass, stone.stroke
    for x, z, w, h, depth in [
        (-1030,-202,380,-42,348),(-615,-315,444,229,456),(-293,-429,401,418,520),
        (46,-343,355,255,476),(361,-380,418,147,520),(681,-298,395,-39,421),
        (953,-370,391,91,470),(1230,-356,244,-221,411),(203,-752,735,55,344)
    ]:
        # Broad foot broken up by fluted vertical ribs.
        body, u, y, v = stone.region(np.array([x-w-140,-2310,z-depth-140]),
                                    np.array([x+w+140,h+180,z+depth+130]))
        d = ((np.abs((u-x)/w)**3.6 + np.abs((v-z)/depth)**3.6
              + (np.maximum(0,(y-h+630)/630))**3.6)**(1/3.6)-1)*min(w,depth)
        stone.combine(body,d,45,False)
    rng = np.random.default_rng(163)
    for _ in range(38):
        x = rng.uniform(-1220,1290)
        v = rng.uniform(-35,71)
        top = rng.uniform(-310,180)-abs(x+160)*.084
        r = rng.uniform(54,153)
        line([(x,-1100,v,r*.67),(x+rng.uniform(-90,90),top-260,v-37,r),
              (x+rng.uniform(-70,70),top,v-145,r*.45)],27)
    # Larger arched openings, solution chimneys, scalloped erosion and
    # channels that pass right through to the back of the rock.
    for x,y,z,rx,ry,rz in [
        (-1134,-1650,41,191,290,380), (-728,-1670,-40,247,360,860),
        (-121,-1487,80,234,273,597), (446,-1690,-70,267,350,1250),
        (909,-1574,5,130,280,585), (1155,-1426,-31,136,200,305),
        (275,-309,37,88,164,184),(-45,-137,20,66,133,174),
        (1118,-446,93,83,129,176), (-337,-1149,62,110,109,180),
    ]:
        mass((x,y,z),(rx,ry,rz),36,True)
    for k in range(59):
        x = rng.uniform(-1300,1350)
        y = rng.uniform(-1820,-1180)
        r = rng.uniform(41,92)
        mass((x,y,rng.uniform(31,174)), (r,r*rng.uniform(.75,2.3),r*1.6),18,True)
    # Weathering and fracture sets at three scales. Compute in slices to keep
    # memory bounded even when the rest of the scene is already in Blender.
    u,y,v = [(np.arange(n,dtype='f')*stone.step+o) for o,n in zip(stone.origin,stone.grid.shape)]
    U,V = u[:,None],v[None,:]
    for j, h in enumerate(y):
        s = stone.grid[:,j,:]
        f = np.sin(.008*U+.003*h+.007*V)
        g = np.cos(.017*V-.005*h+.014*U)
        t = np.sin(.034*U-.018*h-.016*V+.68*g)
        seams = np.maximum(0.,1-abs(np.sin(.009*U-.0025*h+.007*V+.3*g))/.19)**2
        seams += .76*np.maximum(0.,1-abs(np.cos(.003*U+.007*h+.006*V+.25*f))/.14)**2
        s += (28*f+19*g+13*t+29*seams+8*np.sin(.061*U+.019*h+.043*V+1.7*t)
              +5*rng.normal(size=s.shape))
        # Keep the ragged back and corners clear of the glazing.
        x = U*_lyg_axis[0,0] + V*_lyg_axis[0,2]
        z = U*_lyg_axis[2,0] + V*_lyg_axis[2,2]
        edge = np.maximum(np.maximum(-x-1370,x-1308),np.maximum(-z-1540,z-880))
        np.maximum(s, edge+8*g+7*t, out=s)
    # Cut a vertical half-barrel arch and a flat seat into each recess.
    for x, base, w, top, back in [
        (-962,-1010,258,-119,-238),(-348,-810,315,50,-291),(715,-1046,401,-235,-320)
    ]:
        field,u,y,v = stone.region(np.array([x-w-80,base-80,back-80]),
                                  np.array([x+w+80,top+80,440]))
        arch = np.sqrt((u-x)**2+np.maximum(0,y-top+w)**2)-w
        gouge = np.maximum(arch, np.maximum(base-y,back-v))
        gouge += 5*np.sin(u*.038+v*.018+y*.024)+3*np.cos(u*.093-y*.05)
        stone.combine(field,gouge,19,True)
    stone.plane(-2230)
    return stone.carve('飞来峰 · 冷泉溪石灰岩',mat,92200,cliff=True)


def _lyg_head(stone, center, size, smiling):
    """Lay out eyelids, cheeks and smile in one local face frame."""
    def point(x,y,z):
        return np.asarray(center)+np.asarray([x,y,z])*size

    def mass(x,y,z,a,b,c,blend=6,cut=False):
        stone.mass(point(x,y,z),np.array([a,b,c])*size,blend*size,cut)

    def line(*path, blend=3, cut=False):
        stone.stroke([(*point(x,y,z),r*size) for x,y,z,r in path],blend*size,cut)

    mass(0,12,-9,85 if smiling else 80,100,85,12)
    mass(0,-21,5,80 if smiling else 72,73,72,13)
    mass(0,-66,36,52 if smiling else 40,30,43,14)
    mass(0,-36,65,48,26,18,12)
    for side in (-1,1):
        def trace(*nodes, **kw):
            line(*[(side*x,y,z,r) for x,y,z,r in nodes],**kw)
        # Long lobes with a pierced inner concha.
        x = 85 if smiling else 79
        mass(side*x,-9,2,17,37,16)
        mass(side*(x-4),-48,3,13,26,13)
        mass(side*(x+3),-6,15,9,25,10,3,True)
        trace((x-4,6,14,3),(x-1,-10,10,5),(x-5,-21,15,4))
        # Brow bones with curved incisions for the downcast or laughing eyes.
        mass(side*32,3,72,23,11,11,4,True)
        trace((8,16,75,4),(21,24,74,5),(34,27,69,4),(54,22,57,3),(62,13,47,2))
        mass(side*33,1,63,21,10,11,3)
        if smiling:
            mass(side*49,-18,48,27,24,22,7)
            trace((14,-2,70,2),(24,2,71,3),(35,3,71,3.2),(44,2,68,2.7),(52,0,62,1.5),cut=True)
            trace((15,-25,83,1),(23,-24,78,2),(35,-27,74,2.4),(40,-35,68,1.4),cut=True)
        else:
            mass(side*43,-22,43,26,23,21,9)
            trace((14,3,74,1.5),(26,-4,74,3.5),(38,-5,73,3.5),(51,1,64,2.1),cut=True)
        mass(side*11,-14,79,8,7,9,3)
    line((0,16,72,7),(0,-7,83,8),(0,-13,86,10),blend=6)
    for s in (-1,1):
        mass(s*10,-19,87,3.6,3.5,5,2,True)
    if smiling:
        # A scooped, open smile with a separate ridge for the lip.
        line(*[(x,-44+11*(x/36)**2,84-11*(x/36)**2,10-7*(x/36)**2)
               for x in range(-36,37,6)],cut=True)
        line(*[(x,-55+12*(x/30)**2,80-5*(x/30)**2,5-2*(x/30)**2)
               for x in range(-30,31,6)])
        line((-19,-32,78,3),(0,-34,81,3),(19,-32,78,3))
    else:
        line((-19,-39,78,2),(-8,-37,81,4),(0,-39,84,4),(8,-37,81,4),(19,-39,78,2))
        line((-19,-39,78,2),(-9,-41,81,3),(0,-42,84,4),(9,-41,81,3),(19,-39,78,2),cut=True)
        mass(0,-48,79,15,5,6)
        mass(0,22,77,5,5,3,2)
        # Rows of stone curls wrapping the rounded ushnisha.
        mass(0,90,-12,52,37,51,13)
        for k,(h,r,count) in enumerate([(46,76,23),(63,72,22),(80,61,18),
                                        (96,48,15),(111,33,10),(120,15,6)]):
            for i in range(count):
                a = (i+k*.5)*tau/count
                mass(sin(a)*r,h-17*(1-cos(a)),cos(a)*r-9,11,12,12,4)


def _lyg_budai(mat):
    # The Song Maitreya leans onto a sack instead of sitting at attention.
    # His bare right foot is planted below the raised knee. The other leg
    # lies across the plinth, partly hidden by the fall of the kasaya.
    s = _LygStone((-395,-120,-295),(395,640,355),2.45)
    mass, line = s.mass, s.stroke
    mass((0,138,-60),(246,143,168),19)
    mass((-5,249,-18),(184,149,136),27)
    mass((2,173,86),(147,132,121),22)
    mass((-12,355,5),(111,73,95),14)
    for side in (-1,1):
        mass((side*80-8,289,62),(86,46,68),15)
        mass((side*78-9,278,128),(8,6,7),3)
        line([(side*24,257,140,2),(side*59,249,122,4),(side*105,251,109,3)],2,True)
        mass((side*151,261,-45),(65,102,90),24)
        line([(side*22,340,79,6),(side*57,326,95,7),(side*94,316,90,3)],5)
    mass((0,153,204),(8,5,7),4,True)
    # Knotted bag and drapery under the right elbow.
    mass((-235,90,-74),(112,103,143),14)
    mass((-257,153,-52),(59,60,94),9)
    line([(-148,290,-27,67),(-224,207,-31,59),(-228,214,50,42),
          (-205,238,109,37)],11)
    mass((-192,246,137),(51,28,36),7)
    line([(-155,238,126,12),(-149,226,139,11),(-150,213,145,7)],4)
    for k in range(4):
        line([(-169-15*k,254-2*k,148,12),(-168-15*k,247,174,10),
              (-166-15*k,222,182,8)],3)
        line([(-308-k*5,128,-75,8),(-335+k*5,93,-42,8),(-315+k*6,27,-45+k*12,4)],6)
    mass((-179,158,123),(67,105,73),10)
    line([(-181,197,120,55),(-181,109,155,47),(-169,48,162,36)],8)
    mass((-165,25,195),(49,26,64),8)
    for j in range(5):
        mass((-135-15*j,22,240-j*4),(11-j*.85,13,23),3)
    # Other arm falls loosely over the turned-out knee.
    mass((211,93,32),(112,109,122),14)
    mass((191,250,-7),(96,89,110),13)
    mass((148,295,14),(74,66,68),16)
    for k in range(4):
        line([(120+13*k,354-4*k,53,5),(147+18*k,323-6*k,82,9),
              (165+22*k,291-7*k,98,9),(167+22*k,259-5*k,112-2*k,8),
              (160+17*k,238-6*k,119-5*k,5)],6)
        line([(137+18*k,273-9*k,91,5),(155+21*k,246-12*k,110,6),
              (169+20*k,227-12*k,114-7*k,9),(180+22*k,211-13*k,107-4*k,7)],6)
    line([(145,319,57,26),(173,270,81,32),(179,238,93,28),(184,210,94,24)],9)
    for k in range(4):
        line([(109+19*k,348-3*k,76,4),(139+18*k,314-6*k,91,6),
              (152+21*k,275-3*k,114,7),(170+22*k,244-4*k,119-3*k,6),
              (175+23*k,219-5*k,124-5*k,4)],2.5,True)
    line([(163,308,42,53),(189,292,42,52),(227,232,36,51)],12)
    line([(172,252,-39,65),(243,210,16,57),(215,207,101,43),
          (172,174,153,37)],11)
    mass((158,164,163),(39,27,35),6)
    line([(178,179,173,13),(143,184,193,11),(130,176,189,8)],5)
    for j in range(4):
        line([(147+12*j,160,181-j*3,10),(138+12*j,141,185-j*3,10),
              (132+13*j,134,173-j*3,7)],2.4)
    line([(223,87,60,70),(152,59,131,53),(76,49,158,43),(-7,32,182,29)],10)
    mass((6,29,184),(61,29,38),6)
    for j in range(5):
        mass((-42+5*j,48-j*6,203-10*j),(14,9,9),2)
    for i in range(31):
        a = tau*i/31
        mass((162+39*sin(a),111+70*cos(a),172+10*cos(a)),(7.4,8,7.5),2.3)
    for j in range(4):
        # Gathering pleats over the left arm and knee, then under the belly.
        line([(107+9*j,338-3*j,20,7),(142+16*j,309-7*j,57,10),
              (157+18*j,266-9*j,74+4*j,8),(184+15*j,230-8*j,91,6)],6)
        line([(207+21*j,177-9*j,111,9),(245+17*j,132-12*j,146-12*j,10),
              (230+16*j,79-18*j,153-11*j,9),(179+16*j,25,151-9*j,6)],5)
        line([(-125,120-j*18,155,6),(-68,67-j*12,166+4*j,7),
              (15,51-j*11,159+4*j,8),(89,86-j*14,139,6)],4)
        line([(-171,296-13*j,19,7),(-194,262-10*j,39,11),
              (-217,249-10*j,38,7),(-232,221-10*j,24,6)],6)
    line([(-90,365,65,8),(-56,326,111,12),(-16,322,123,13),(28,329,105,12),(81,357,57,8)],6)
    _lyg_head(s,(-17,436,70),1.065,True)
    s.plane(0)
    s.carve('飞来峰 · 宋布袋弥勒',mat,44300,(707,-1050,-93),1.015)


def _lyg_seated(mat, lotus):
    s = _LygStone((-294,-78,-257), (294,702,277),2.58)
    mass, line = s.mass, s.stroke
    h = 0 if lotus else 108
    mass((0,h+121,-52),(146,118,128),14)
    mass((0,h+233,-42),(134,122,108),19)
    mass((0,h+336,-16),(56,79,59),15)
    for side in (-1,1):
        def fold(*nodes, **kw):
            line([(side*x,y+h,z,r) for x,y,z,r in nodes],**kw)
        fold((100,280,-41,56),(134,200,-23,43),(146,142,42,38),
             (81,110,104,32),(24,103,132,21),blend=9)
        mass((side*33,h+105,134),(38,18,21),5)
        fold((53,114,147,8),(34,127,137,9),(23,134,126,6),blend=4)
        for j in range(4):
            fold((49,111-j*6,147,5),(31,112-j*6,156,5),(11,109-j*5,150,4),blend=2)
            fold((78+j*12,329-6*j,0,8),(107+j*11,290-12*j,32,9),
                 (128+9*j,217-j*12,34,10),(140+11*j,128-12*j,38,7),
                 (175+8*j,83-j*9,28,7),blend=5)
        if lotus:
            mass((side*137,62,45),(79,60,93),9)
            fold((159,62,55,55),(101,51,124,48),(55,34,148,34),(3,27,154,24),blend=9)
            for j in range(4):
                fold((194,74-j*12,82,4),(147,61-j*13,141,7),(97,74-j*15,166,7),
                     (47,78-j*17,152,5),(17,69-j*14,144,3),blend=4)
        else:
            fold((110,40,-34,67),(111,36,96,65),(119,-22,105,57),
                 (116,-73,130,41),blend=7)
            mass((side*110,18,148),(46,21,64),8)
            for j in range(4):
                fold((144-j*22,67,155,8),(152-j*27,29,159,9),
                     (140-j*22,-27,160,10),(152-j*20,-66,159,6),blend=4)
        fold((0,329,39,2),(31,332,32,3),(47,339,9,1.4),cut=True)
    # One shoulder covered. The concentric hem follows the abdomen.
    for i in range(5):
        line([(-110,194+h-i*15,22,4),(-44,203+h-i*17,59,6),
              (21,221+h-i*18,68,6),(66,254+h-i*19,54,8),
              (98,321+h-i*21,25,6)],6)
    if not lotus:
        mass((0,137,87),(148,46,60),8)
        for k in range(4):
            line([(-159,93+6*k,129,5),(-94,61+10*k,172,8),
                  (-32,55+11*k,149,7),(46,76+10*k,142,6),
                  (127,132+12*k,144,4)],6)
        mass((-20,84,117),(116,49,26),6)
    _lyg_head(s, (0,h+433,14), .923, False)
    s.plane(0)
    if lotus:
        s.carve("飞来峰 · 结跏趺坐像",mat,31300,(-348,-706,-42),1.15)
    else:
        s.carve("飞来峰 · 倚坐像",mat,25900,(-961,-1014,-40),1.095)


def _lyg_lotus(mat):
    b = part("飞来峰 · 仰莲座",mat)
    def polar(r,y,a):
        return _lyg_world((-348+r*sin(a),y,-66+r*.83*cos(a)))
    profile = [(251,-838),(275,-817),(279,-805),(268,-797),(268,-786),
               (275,-767),(260,-736),(254,-726),(280,-720),(278,-702),(0,-702)]
    for i in range(56):
        for j,(r,y) in enumerate(profile[1:]):
            before = profile[j]
            p,q = i*tau/56,(i+1)*tau/56
            panel = [polar(*before,p),polar(*before,q),polar(r,y,q)]
            if r:
                panel.append(polar(r,y,p))
            b.face(panel)
    for k in range(20):
        def petal(t,m):
            a = k*tau/20+sin(pi*t)**.53*m*.171
            r = 258+sin(pi*t)*(32-21*m*m+8*cos(m*pi*2))
            return polar(r,-784+65*t,a)
        for i in range(6):
            for j in range(6):
                t,m = i/6,j/3-1
                panel = [petal(t,m), petal(t,m+1/3),petal(t+1/6,m+1/3),petal(t+1/6,m)]
                b.face(panel[1:] if i == 0 else panel[:3] if i == 5 else panel)


def build_grotto():
    # The khaki calcite skin is warmer on frequently handled carvings.
    cliff = material("林下岩层",(1,1,1),.85)
    tex = cliff.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(root/'modeling/cliff.png'), check_existing=True)
    tex.image.pack()
    cliff.node_tree.links.new(tex.outputs["Color"],cliff.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    stone = pigment("灵鹫山 · 石像", "b7a994", .17, .78)
    _lyg_karst(cliff)
    _lyg_seated(stone,False)
    _lyg_seated(stone,True)
    _lyg_budai(stone)
    _lyg_lotus(pigment("灵鹫山 · 仰莲", "918a79", .16, .84))
