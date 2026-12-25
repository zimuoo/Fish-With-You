# 草缸模型

Freshwater.blend 是 Blender 5.0 的可编辑模型库，包含三种鱼、六种水草各三株和一组沉木。颜色贴图已打包进文件。场景中的摆放用于查看单个模型。网页从 public/freshwater.glb 加载模型，按物体名称查找网格，使用根节点下的局部坐标。

在项目根目录运行以下命令可以重新生成模型库和网页资产。会覆盖这两个文件，手动修改过的模型请先另存。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P modeling/build.py
```

手动建模后也可直接从 Blender 导出 glTF Binary 到 public/freshwater.glb，保留名称和层级，启用 Y Up 和 UV。鱼的头朝 Blender +X，背朝 +Z。鱼群运动和鳍膜透明度在 fish.js 中计算，种植和水流摆动在 roots.js 中处理。网页灯光和镜头位于 main.js。

运行 npm run dev 查看鱼缸。npm test 以每秒 60 步模拟 120 秒，检查转速、水平边界和鱼体中心间距。它不测量 GPU 帧率，也不检测鳍尖与水草的接触。开发服务位于 localhost:5173 时可运行 node tests/browser/check.cjs 进行 Chrome 截图检查。

## 新增鱼种

collection.py 从 build.py 共用网格与材质函数，运行后生成 Collection.blend 和 public/collection.glb，覆盖对应文件。调整 Blender 源文件时保留各组名称，catalog.js 中名称顺序关联本地存储的数量。启动开发服务后用 node modeling/thumbs.cjs 重新渲染面板缩略图。用 node tests/browser/stock-check.cjs 检查增减、搜索、刷新、特写、手机视口与键盘关闭。

正面视角直接使用 WebGL 抗锯齿渲染，optics.js 控制底泥气泡。管理面板不设固定数量上限，生物数量增加会影响渲染性能。数量保存在浏览器当前来源的 localStorage 中。

## 照片鱼体

首次重建前运行 `node modeling/unpack-textures.mjs`，从 public/photo-fish.glb 无损取出贴图。photos.py 使用 danio.png 和 skirt.png 建立横截面与 UV 坐标，生成 PhotoFish.blend 和 public/photo-fish.glb。与 build.py 共用网格函数，运行方式相同。GLB 内含两张完整原图。侧面照片投影到两侧，背面厚度、转身角度与鳍的曲率为估算值。照片着色和脊柱弯曲在 photo.js 中，摆尾频率与速度控制在 fish.js 中。

原色和蓝斑马鱼有独立鱼身，红、绿斑马鱼使用条纹鱼身变色。六色天使各有独立鱼身，粉色使用红衣天使变色。天使鱼共享红衣天使的鳍，其他斑马鱼共享条纹斑马鱼的鳍，蓝斑马鱼除外。银神仙和埃及神仙不属于这组鱼。

## 贴壁生物和沉木

用上面的 Blender 命令分别运行 modeling/snail.py 和 modeling/eater.py，可重新生成 Snail.blend、Eater.blend 和对应的 public/snail.glb、public/eater.glb。运行时使用 Three.js 的 Y 轴朝上，吻部朝 +X。苹果螺的腹足中心为原点，触角各自以根部为旋转中心。金苔鼠以局部坐标 (0.451, 0, 0) 的吸盘口中心为接触点。

grazers.js 在前玻璃内侧放置两个卷尖叶片，前两只螺沿叶片中脉和玻璃来回爬行，额外添加的螺在玻璃上活动。吸附动作使用预设路线，未模拟所有生物之间的碰撞。打开本地开发服务后运行 node tests/browser/grazer-check.cjs 可在 Chrome 中检查全景、侧面、特写、增减和恢复播放。

沉木由 build.py 的 branch 生成。Bogwood 的顶点色控制裂缝与表层色差，roots.js 在朝上的树皮表面采样种植莫丝。

金苔鼠从正面玻璃转到一侧，沿侧壁下行，在前景底泥上停留后回到正面。下一趟镜像到另一侧。吸盘口取样 substrate.js 的 floor 高度并预留表面泥粒高度。npm test 覆盖两侧、缸底和转弯连续性。苹果螺缸内比例由 catalog.js 控制，特写独立取景。

## 黑壳虾

运行 Blender 脚本 modeling/shrimp.py 生成可编辑模型 modeling/Shrimp.blend 和网页模型 public/shrimp.glb。虾头朝 +X，足底为 y=0。各色共用同一个网格，运行时 shrimp.js 按模型静止坐标生成原色、极火、香吉士和红琉璃的外壳色斑。保留 Shell、Eye、Feeler、Organ、Claw、Leg、Swimmer 网格前缀以便分配材质和动作。

面板中搜索“虾”可单独调节四种数量。旧配置在剩余容量内加入默认的 2 只原色、2 只极火、1 只香吉士和 1 只红琉璃。虾在前景底泥和两个固定叶面区域取食。运行 npm test 检查路径，开发服务启动后使用 node tests/browser/shrimp-check.cjs 检查四种特写、筛选、数量和保存。

## 鱼群带动水草

wake.js 将鱼的逐帧位移、转身与尾拍输入三维网格，在鱼尾附近叠加局部偏移，再通过阻尼弹簧回正。roots.js 和 meadow.js 在颜色和深度渲染中采样同一体纹理。grazers.js 的两片大叶使用同一网格的三线性采样，按叶面坐标移动虾和螺。该效果为实时近似，不进行流体求解。

## 循环泵

pump.js 用 Three.js 构建右侧磁吸循环泵，叶轮与静态护罩分开。右上角设置中的四档流量保存在 aquarium.pump，默认为标准。wake.js 在鱼群尾流的网格中叠加从右往左的上层射流和反向底流。garden.js 添加红色阔叶丛、细叶草和叶端气泡。叶端气泡是视觉模拟，未计算溶氧或光合作用。

在本机启动开发服务后运行 node tests/browser/pump-check.cjs，测试流量档位和刷新保存，导出 24 fps 预览帧至 /tmp/pumpframes。
