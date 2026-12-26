# Fish With You · 鱼你在一起

**[在线体验 · https://fish.clawise.cc](https://fish.clawise.cc)**　使用支持 WebGL 2 的浏览器即可进入，无需安装。

这是一个用 Three.js 和 Blender 构建的交互式三维鱼缸。拖动可旋转视角，滚轮可缩放。点击右上角的齿轮，可以投喂鱼虾、切换昼夜、调节水流和播放环境音。

想游览水下山景，打开 **环境 → 缸体环境 → 生态缸**，即可在信阳灵山寺、洛阳老君山和杭州灵隐寺之间切换。

## 本地运行

使用 Node.js 22.12 或更高版本，以及支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。模型、缩略图和音效随项目提供，运行时无需安装 Blender。

## 构建与预览

- `npm run build` 生成桌面端打包使用的常规构建。
- `npm run build:web` 在 `dist/` 中压缩 GLB 网格和内嵌 PNG，保留已压缩的景区模型，并检查 Pages 单文件大小上限。不会修改 `public/` 中的建模原件。
- `npm run preview` 构建网页版并启动本地 Pages 预览。
- `npm run deploy` 构建网页版并发布到已有的 Cloudflare Pages 项目 `fish-with-you` 的生产分支 `main`。使用已登录的 Wrangler 账号。

## 模型与存档

- `public/` 存放网页使用的 GLB 模型、WebP 缩略图和 MP3 音效。模型重建步骤见[建模说明](modeling/README.md)。
- 鱼群、音量、设备设置和藻层进度保存在浏览器本地。长藻默认关闭，开启后可设置 6 小时至 7 天的生长周期。离线时累计生长，打开鱼缸后鱼虾会继续啃食。
