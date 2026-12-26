"""Intaglio on the west and east faces."""
def carve(rock):
    import bmesh
    brush=bpy.data.fonts.load(str(next(fonts.glob('*/AssetData/Xingkai.ttc'),font_path)))
    ochre=material('摩崖 · 石金',(.99,.62,.19),.82)
    recess=material('摩崖 · 錾口',(.043,.025,.012),.97)
    cinnabar=material('摩崖 · 朱印',(.92,.019,.005),.74)
    chalk=material('摩崖 · 留白',(.97,.79,.47),.85)
    cutters=[]
    def glyph(ch,u,y,w,h,face,seal=False,east=False):
        bpy.ops.object.text_add()
        o=bpy.context.object
        o.name='崖刻 · '+ch
        cu=o.data;cu.body=ch;cu.font=font if seal else brush
        cu.extrude=.03;cu.resolution_u=8
        bpy.ops.object.convert(target='MESH')
        bm=bmesh.new();bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(o.data);bm.free()
        vs=o.data.vertices
        lo,hi=[V([fn(v.co[k] for v in vs) for k in range(3)]) for fn in [min,max]]
        size=hi-lo
        o.data.materials.append(face);o.data.materials.append(recess)
        for f in o.data.polygons:
            f.material_index=0 if abs(f.normal.z)>.9 else 1
        for v in vs:
            a,b,c=v.co-(lo+hi)*.5
            H=y+b*h/size.y
            depth=(.007 if seal else .012)-(.002 if seal else .034)*(c/size.z+.5)
            x=-4.34+.15*H+depth
            right=u+a*w/size.x
            v.co=(-x,6.98+right,H) if east else (x,6.54-right,H)
        if not seal:cutters.append(o)
    for i,ch in enumerate('知易而行'):
        glyph(ch,0,-.012-.382*i,.345,.315,ochre)
    for col,text in enumerate(('共产党万岁','人民万岁')):
        for i,ch in enumerate(text):
            glyph(ch,.205-col*.41,.268-.356*i,.303,.299,ochre,east=True)
    # Recess the square seal; leave the pale characters below the outer stone.
    bpy.ops.mesh.primitive_cube_add()
    block=bpy.context.object
    block.data.materials.append(cinnabar);block.data.materials.append(recess)
    for f in block.data.polygons:f.material_index=int(abs(f.normal.x)<.9)
    for v in block.data.vertices:
        a,b,c=v.co
        H=-1.218+.098*c
        v.co=(-4.34+.15*H-.006+.016*a,6.85+.098*b,H)
    cutters.append(block)
    for i,ch in enumerate('知易'):
        glyph(ch,-.31,-1.174-i*.088,.15,.077,chalk,True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in cutters:o.select_set(True)
    bpy.context.view_layer.objects.active=block
    bpy.ops.object.join()
    mod=rock.modifiers.new('摩崖阴刻','BOOLEAN')
    mod.operation='DIFFERENCE';mod.object=block;mod.solver='EXACT'
    mod.material_mode='TRANSFER'
    bpy.context.view_layer.objects.active=rock
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(block,do_unlink=True)
    assert len(rock.data.materials)>=4
