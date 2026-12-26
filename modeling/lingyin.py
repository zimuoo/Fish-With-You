"""杭州 · 灵隐寺. Blender scene builder, tank coordinates X right, Y up, Z near."""
from pathlib import Path
import sys

exec(Path(__file__).with_name("build.py").read_text().split("def pigment(")[0])
noise = np.random.default_rng(326)
for module in ("scenic_mesh", "conifers", "lingyin_valley", "lingyin_gate",
               "lingyin_halls", "lingyin_vessels", "lingyin_grotto", "lingyin_woods",
               "lingyin_stream", "lingyin_pagoda"):
    path=root/"modeling"/(module+".py")
    exec(compile(path.read_text(),str(path),"exec"))

pave=pigment("庭石 · 方砖","978f7e",.18)
slate=pigment("灰岩","766f62",.21)
ash=pigment("条石","b5ada1",.14)
pale=pigment("望柱石","d1c9b7",.16)
shade=pigment("石缝","423e37",.22)
cedar=pigment("山门 · 榫木","492d20",.25,streaks=.7)
rosewood=pigment("山门 · 旧漆","74301f",.16,streaks=.47)
relief=pigment("山门 · 雕楣","935236",.21,streaks=.31)
ochre=pigment("山门 · 姜黄","ffb728",.12,streaks=.3)
ink=pigment("山门 · 墨书","161825",.085)
ebony=pigment("山门 · 青黑","292626",.16)
tiles=pigment("山门 · 黛瓦","515452",.21,.75,streaks=.25)
rim=pigment("山门 · 瓦灰","777770",.17)
brass=pigment("山门 · 铜饰","e8a849",.16,.43,.44)
tablet=pigment("山门 · 金地","ffba44",.17,.51,.23,streaks=.11)
paper=material("灯芯",(1,.81,.51),.38)

hillside()
stonework()
entrance()
build_halls()
build_censer(1.21,-1.43,-1.526,.883)
for side in (-1,1):
    build_twin_pagoda(side*1.66,-.47,-3.849,.91)
build_grotto()
build_stream()
woodland_garden()
lianas_and_litter()
build_pagoda()

for (name,m),batch in batches.items():
    if not batch.xyz:continue
    obj=batch.finish(name,m)
    if m==woodland:finish_wood(obj,batch)
link_needles("灵隐 · 松杉")
bpy.context.view_layer.update()

def inside_tank(point, ceiling):
    x,d,y=point
    return abs(x)<4.991 and -2.98<d<8.472 and -2.785<y<ceiling

for obj in bpy.context.scene.objects:
    if obj.type!="MESH": continue
    transform=obj.matrix_world
    ceiling=6.34 if obj.name.startswith('北高峰塔') else 5.08
    if all(inside_tank(transform @ V(corner),ceiling) for corner in obj.bound_box): continue
    for vertex in obj.data.vertices:
        p=transform @ vertex.co
        assert inside_tank(p,ceiling), (obj.name,tuple(p))

output=root/'public/lingyin.glb'
if '--staging' in sys.argv:
    output=root/'.local-artifacts/lingyin.raw.glb'
    output.parent.mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'modeling/Lingyin.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',export_gpu_instances=True,export_attributes=True,
                          export_copyright="Relief adapted from Mapzen Terrain Tiles. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.",
                          export_vertex_color='ACTIVE',export_yup=True,export_image_format='AUTO')
print('Exported Lingyin.blend and',output)
