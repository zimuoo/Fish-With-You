# Fish With You

用 Three.js 和 Blender 构建的交互式桌面草缸。拖动旋转视角，滚轮缩放，点击右上角齿轮管理鱼虾、投喂、调节灯光与水流。首次点击页面后可播放环境音。

## 本地运行

使用 Node.js 22.12 或更高版本，以及支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。模型、缩略图和音效随项目提供，运行时无需安装 Blender。

## 测试与构建

```sh
npm test
npm run build
npm run preview
```

构建输出位于 `dist/`。浏览器检查脚本位于 `tests/browser/`，需先启动本地开发服务并安装 Chrome。

## 模型与存档

- `public/` 存放网页使用的 GLB 模型、WebP 缩略图和 MP3 音效。模型重建步骤见[建模说明](modeling/README.md)。
- 鱼群、音量、设备设置和藻层进度保存在浏览器本地。长藻默认关闭，开启后可设置 6 小时至 7 天的生长周期。离线时累计生长，打开鱼缸后鱼虾会继续啃食。
