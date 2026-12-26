# 草缸模型

Freshwater.blend 是 Blender 5.0 的可编辑模型库，包含三种鱼、六种水草各三株和一组沉木。颜色贴图已打包进文件。场景中的摆放用于查看单个模型。网页从 public/freshwater.glb 加载模型，按物体名称查找网格，使用根节点下的局部坐标。

在项目根目录运行以下命令可以重新生成模型库和网页资产。会覆盖这两个文件，手动修改过的模型请先另存。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P modeling/build.py
```

手动建模后也可直接从 Blender 导出 glTF Binary 到 public/freshwater.glb，保留名称和层级，启用 Y Up 和 UV。鱼的头朝 Blender +X，背朝 +Z。鱼群运动和鳍膜透明度在 fish.js 中计算，种植和水流摆动在 roots.js 中处理。网页灯光和镜头位于 main.js。

运行 `npm run dev` 查看鱼缸。

## 新增鱼种

collection.py 从 build.py 共用网格与材质函数，运行后生成 Collection.blend 和 public/collection.glb，覆盖对应文件。调整 Blender 源文件时保留各组名称，catalog.js 中名称顺序关联本地存储的数量。启动默认端口的开发服务后，用 `node modeling/thumbs.cjs` 通过 Playwright 和 Chrome 重新渲染面板缩略图。

正面视角直接使用 WebGL 抗锯齿渲染，optics.js 控制底泥气泡。管理面板不设固定数量上限，生物数量增加会影响渲染性能。数量保存在浏览器当前来源的 localStorage 中。

## 照片鱼体

首次重建前运行 `node modeling/unpack-textures.mjs`，从 public/photo-fish.glb 无损取出贴图。photos.py 使用 danio.png 和 skirt.png 建立横截面与 UV 坐标，生成 PhotoFish.blend 和 public/photo-fish.glb。与 build.py 共用网格函数，运行方式相同。GLB 内含两张完整原图。侧面照片投影到两侧，背面厚度、转身角度与鳍的曲率为估算值。照片着色和脊柱弯曲在 photo.js 中，摆尾频率与速度控制在 fish.js 中。

原色和蓝斑马鱼有独立鱼身，红、绿斑马鱼使用条纹鱼身变色。六色天使各有独立鱼身，粉色使用红衣天使变色。天使鱼共享红衣天使的鳍，其他斑马鱼共享条纹斑马鱼的鳍，蓝斑马鱼除外。银神仙和埃及神仙不属于这组鱼。

## 贴壁生物和沉木

用上面的 Blender 命令分别运行 modeling/snail.py 和 modeling/eater.py，可重新生成 Snail.blend、Eater.blend 和对应的 public/snail.glb、public/eater.glb。运行时使用 Three.js 的 Y 轴朝上，吻部朝 +X。苹果螺的腹足中心为原点，触角各自以根部为旋转中心。金苔鼠以局部坐标 (0.451, 0, 0) 的吸盘口中心为接触点。

grazers.js 在前玻璃内侧放置两个卷尖叶片，前两只螺沿叶片中脉和玻璃来回爬行，额外添加的螺在玻璃上活动。吸附动作使用预设路线，未模拟所有生物之间的碰撞。

沉木由 build.py 的 branch 生成。Bogwood 的顶点色控制裂缝与表层色差，roots.js 在朝上的树皮表面采样种植莫丝。

金苔鼠从正面玻璃转到一侧，沿侧壁下行，在前景底泥上停留后回到正面。下一趟镜像到另一侧。吸盘口取样 substrate.js 的 floor 高度并预留表面泥粒高度。苹果螺缸内比例由 catalog.js 控制，特写独立取景。

## 黑壳虾

运行 Blender 脚本 modeling/shrimp.py 生成可编辑模型 modeling/Shrimp.blend 和网页模型 public/shrimp.glb。虾头朝 +X，足底为 y=0。各色共用同一个网格，运行时 shrimp.js 按模型静止坐标生成原色、极火、香吉士和红琉璃的外壳色斑。保留 Shell、Eye、Feeler、Organ、Claw、Leg、Swimmer 网格前缀以便分配材质和动作。

面板中搜索“虾”可单独调节四种数量。旧配置在剩余容量内加入默认的 2 只原色、2 只极火、1 只香吉士和 1 只红琉璃。虾在前景底泥和两个固定叶面区域取食。

## 鱼群带动水草

wake.js 将鱼的逐帧位移、转身与尾拍输入三维网格，在鱼尾附近叠加局部偏移，再通过阻尼弹簧回正。roots.js 和 meadow.js 在颜色和深度渲染中采样同一体纹理。grazers.js 的两片大叶使用同一网格的三线性采样，按叶面坐标移动虾和螺。该效果为实时近似，不进行流体求解。

## 循环泵

pump.js 用 Three.js 构建右侧磁吸循环泵，叶轮与静态护罩分开。右上角设置中的四档流量保存在 aquarium.pump，默认为标准。wake.js 在鱼群尾流的网格中叠加从右往左的上层射流和反向底流。garden.js 添加红色阔叶丛、细叶草和叶端气泡。叶端气泡是视觉模拟，未计算溶氧或光合作用。

## 灵山寺水景环境

沿用鱼模型的 Surface 网格与材质工具。三券山门以用户提供的 740 × 1068 像素正面照片为坐标基准，朱墙、联廊和前阶参考另一张仰视照片，进深按微景观估算。以下命令会重建 modeling/Lingshan.blend 和压缩版 public/lingshan.glb。手工修改请另存。省略 `-- --staging` 时 Blender 会直接写出未压缩的 public/lingshan.glb。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P modeling/lingshan.py -- --staging
npx --yes @gltf-transform/cli@4.5.1 optimize .local-artifacts/lingshan.raw.glb .local-artifacts/lingshan.glb --compress meshopt --texture-compress webp --simplify false --join false --palette false --instance false
cp .local-artifacts/lingshan.glb public/lingshan.glb
```

网页首次选择灵山寺时加载 GLB。

conifers.py 生成曲干松、雪松和柏树的主干、侧枝与枝梢位置。conifer_needles.py 在 Blender 中生成带三角截面的独立松针、嫩芽和后山林木，颜色写入顶点。灵山寺和老君山的松柏从主干到针尖都不使用贴图，无需烘焙。修改后分别重建两个场景。导出时请保留顶点色、对象名与 EXT_mesh_gpu_instancing，这样 Blender 的链接副本可以合批绘制。名称以 _detail 结尾的对象补充近处细针，远处仍绘制实体枝叶。

三块题匾和上下彩梁均由 Blender 生成实体网格。重建时使用 macOS 字体资源中的 Baoli.ttc，缺少时使用宋体。已导出的模型无需安装字体。

两种环境共用鱼群、水泵、CO₂、水面和水草泥，缸体从 Z=3 延伸到 Z=-8.5。lingshan_ridge.py 在 lingshan.py 内运行，负责后方山体、石拱桥、林木、登塔石阶与七层八角塔。塔的形制及山体布局为艺术推定。使用 cliff.png 作为岩壁纹理。

lingshan_hall.py 在左峰台地上生成重檐大雄宝殿，采用推定的七开间布局。后山底座须留在水草泥实心层内，避免侧面露岩。右侧前后双泵共用流量设置。

lingshan_skybridge.py 从大殿前阶跨谷接入塔院西侧，桥形属艺术创作。

lingshan_carving.py 将行楷「知易而行」及朱印凹刻在大殿西崖上。优先使用 macOS 行楷 Xingkai.ttc，缺少时回退至山门字体。

东崖采用右起双列行楷。山门前景水草由 meadow.js 随水流动态生成。

## 洛阳 · 老君山

主脚本 laojunshan.py 组装牌楼、峰林、金顶道观、台基和天桥。laojun_gate.py 生成四柱三间的入口和丹陛，laojun_relief.py 生成峰林地形、断岩、折返石阶和沿崖栈道。十里画屏的山脊和步道参考[景区介绍](https://www.laojunshan.cn/nd.jsp?id=1015)，比例、路径、匾额和建筑配色按缸景重新设计。平面坐标用 X 和向后为正的 D，竖直高度为 Y。山道坐标同时决定坡面开槽和石阶位置。

laojun_court.py 生成南天门前的石板路、两侧石灯、卧石、卵石和红椒草。庭院在 Three.js 世界坐标中采用 Y = -1.90 的泥面基准，Z 向前为正。调整石板或平台宽度时，需同步检查 meadow.js 中的草丛留白。运行时以“庭院”前缀识别依附底泥的装饰，移除水草泥时一并隐藏。

laojun_lions.py 用 Blender 自带的 openvdb 模块生成两尊石狮，已在 Blender 5.3.1 验证。以承台顶面为原点，局部坐标每 1000 单位对应缩放前的一个场景单位。石狮、足下绣球或幼狮为连续网格，红绸和承台独立。导出前检查连通性，并把雕刻凹槽和承台接触阴影写入顶点色。修改压缩参数时需保留顶点色和对象名。

老君山与灵山寺共用上面的松柏生成脚本。laojunshan.py 按南天门两侧的岩石表面修剪低枝，laojun_relief.py 在山脊和崖壁布置林木。

在项目根目录执行以下命令重建可编辑的 modeling/Laojunshan.blend 和压缩版 public/laojunshan.glb。生成时沿用项目的 macOS 字体资源和 cliff.png。行楷不可用时牌匾回退到宝隶或宋体。省略 -- --staging 会直接输出未压缩的模型。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P modeling/laojunshan.py -- --staging
npx --yes @gltf-transform/cli@4.5.1 optimize .local-artifacts/laojunshan.raw.glb .local-artifacts/laojunshan.glb --compress meshopt --texture-compress webp --simplify false --join false --palette false --instance false
cp .local-artifacts/laojunshan.glb public/laojunshan.glb
```

保留对象名和材质名，以便运行时识别岩层、水流中的枝叶和灯光。

## 杭州 · 灵隐寺

在控制面板的「生态缸」下选择「杭州 · 灵隐寺」。lingyin.py 通过 Blender 5.3.1 生成可编辑的 Lingyin.blend 和独立的 lingyin.glb。使用老君山也调用的 scenic_mesh.py 批量构建网格与材质。重建需要项目现有的 macOS 字体、cliff.png 和 Blender 随附的 OpenVDB。

### 布局和取舍

- 按[灵隐寺简介](https://lingyinsi.org/detail_747.html)和[殿堂介绍](https://www.lingyinsi.org/detail_44_7946.html)，lingyin_halls.py 将天王殿、大雄宝殿、药师殿、直指堂和华严殿沿坡布置，另建钟鼓楼与两座配殿。为在正面看清中轴，建筑进深和殿间距经过压缩，前方飞来峰的临溪崖壁移至左前侧。中门留有鱼道。对应的路径和高度限制在 swim-route.js 与 arowana-route.js。
- 山门、深色铜香炉、崖壁三尊像和林间屋顶的外观参考用户提供的四张照片。lingyin_tablet.json 保存第三张照片中匾额墨迹的轮廓点，单位为十分之一像素。lingyin_gate.py 校正透视倾斜后在金匾上拉伸出墨书。lingyin_vessels.py 按[双石塔图录](https://www.lingyinsi.org/detail_22_13932.html)生成八面九层塔身，细小经文和人物化为刻线与浅浮雕。
- lingyin_grotto.py 构建湿润的石灰岩溶洞，选取[布袋弥勒](https://www.lingyinsi.com/detail_43_1694.html)和相邻两尊坐像。凿龛、造像由体素曲面生成，衣纹和洞壁随光线产生明暗。lingyin_stream.py 用溪床和驳岸表现[冷泉溪](https://tidenews.com.cn/news.html?id=3010992)的走势，溪水与鱼缸共用水体。桥形和踏步为适应缸体做过调整。隐藏水草泥时同步隐藏这些以「庭院」命名的构件。
- lingyin_pagoda.py 在左侧主峰建立七层楼阁塔。[灵隐寺的考证](https://www.lingyinsi.org/detail_46_19694.html)记载北高峰塔早期有七层，推测为砖木混合结构，原塔已毁。六角平面、层间平座和塔刹借鉴[杭州南高峰塔的考古资料](https://hznews.hangzhou.com.cn/chengshi/content/2018-10/17/content_7082276_0.htm)。塔身配色、檐饰与灯窗为场景设计。塔基在北高峰局部整平，塔刹顶高 6.324，灵隐寺双灯升至 7.35，切出该场景时复位。
- lingyin_woods.py 按坡面高度种植，香樟有卷边和中脉，银杏有分裂的扇状叶，松杉复用 conifers.py 的立体松针。远近景均使用实体网格。导出时保留顶点色、实例、`_detail` 后缀和 `_BLADE` 属性。后者记录每片叶相对于叶柄的坐标和叶形，scenic-light.js 据此计算细脉，距离较远时滤除细线。
- 月夜模式下，塔内灯窗、殿阁窗纸和山门纱灯随灯光切换。檐下、石阶和造像按光源位置计算局部亮度，山雾也随昼夜调整。修改塔位或层高时，需同步调整 scenic-light.js 中的窗光位置、main.js 中的近景镜头。

### 高程数据

lingyin_relief.csv 源于 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的 [Terrarium 高程瓦片 13/6828/3373](https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/6828/3373.png)，取第 165 至 255 列、第 56 至 143 行，从 0 计数，含两端。高程单位为米，瓦片在当地的采样间隔约 16.5 米。解码式为 256 × R + G + B / 256 − 32768。以[寺院附近](https://mapcarta.com/N1218588822)为锚点，lingyin_valley.py 对区域格网旋转、双线性采样，并压缩远处山脊的距离。中轴院落作阶地整形，缸壁处收坡，溪谷和溶洞另行雕刻。适用于鱼缸微缩展示，不能作为测绘成果。

Terrain adapted from Mapzen Terrain Tiles. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. [数据署名说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

### 重建

在项目根目录运行以下命令。重建会覆盖本场景的 Blender 源模型和网页模型。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P modeling/lingyin.py -- --staging
npx --yes @gltf-transform/cli@4.5.1 optimize .local-artifacts/lingyin.raw.glb .local-artifacts/lingyin.glb --compress meshopt --texture-compress webp --simplify false --join false --palette false --instance false
cp .local-artifacts/lingyin.glb public/lingyin.glb
```
