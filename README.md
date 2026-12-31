# coordinate-selector

基于 Leaflet 的矩形区域选择工具库。用户可以在地图上拖动创建矩形、拖动矩形调整位置，并获取区域的经纬度范围。库以 JavaScript ES Module 提供，可用于原生 JavaScript、React、Vue 等使用 Leaflet 的项目。

## 功能

- 在 Leaflet 地图上拖动绘制矩形选区；可配置修饰键，让普通拖动继续用于地图平移。
- 拖动已有矩形以移动选区。
- 拖动矩形的八个方位手柄，调整对应边界或角点。
- 支持跨越 180° 经线的选区。
- 手动输入北纬、南纬、东经和西经，应用后同步更新地图选区。
- 获取北、南、东、西四个边界的经纬度。
- 通过回调监听选区变化。
- 切换选区交互与地图平移模式。
- 自定义选区颜色，或清除并销毁选择器。

## 环境要求

- Leaflet 1.9 或更高版本。Leaflet 由宿主项目提供，不会被打包进本库。
- 支持 ES Module 和 Pointer Events 的浏览器环境。

## 运行演示

在仓库根目录执行：

```sh
npm install
npm run dev
```

在终端显示的本地地址打开演示页面。演示使用 EPSG:4326 等经纬投影和随包提供的 Natural Earth 110m 国界矢量数据，绘制 30°经纬网与边缘刻度；窄屏会减少刻度密度。地图不依赖外部瓦片服务。

构建库文件：

```sh
npm run build
```

构建结果位于 `dist/`，包含 `coordinate-selector.js` 和 `style.css`。

打包可独立部署的 HTML 演示页面：

```sh
npm run build:example
npm run preview:example
```

先构建，再运行 `npm run preview:example`，即可在本地预览 `example/index.html`（默认地址为 `http://localhost:4173`）。生成的 HTML 和静态资源可部署到任意静态文件服务器；底图数据随包提供，页面字体使用 Google Fonts，离线时会回退到系统字体。

发布到 GitHub Pages 的 `gh-pages` 分支：

```sh
npm run deploy
```

该命令会先重新构建 `example/`，再将目录内容推送到 Git 远程的 `gh-pages` 分支。运行前需配置有写入权限的 `origin` 远程仓库；首次发布后，在 GitHub 仓库设置中将 Pages 来源设为 `gh-pages` 分支。

## 安装与导入

本项目尚未发布到 npm。要在另一个项目中本地使用，先在本仓库安装依赖并构建：

```sh
npm install
npm run build
```

然后在使用方项目安装 Leaflet 和本地构建的包（将路径替换为本仓库的实际路径）：

```sh
npm install leaflet
npm install ../coordinate-selector
```

包发布到 npm 后，使用方可改为执行 `npm install leaflet coordinate-selector`。

## 基本用法

确保地图容器有明确高度，并先创建 Leaflet 地图，再将地图实例传给 `CoordinateSelector`：

```html
<div id="map"></div>
<pre id="bounds-output">尚未选择区域</pre>
```

```css
#map {
  height: 600px;
}
```

```js
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CoordinateSelector } from 'coordinate-selector';
import 'coordinate-selector/style.css';

const map = L.map('map').setView([20, 0], 2);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19,
}).addTo(map);

const output = document.querySelector('#bounds-output');
const selector = new CoordinateSelector(map, {
  onChange(bounds) {
    output.textContent = bounds
      ? JSON.stringify(bounds, null, 2)
      : '尚未选择区域';
  },
});
```

演示页面默认启用“选择区域”模式，可在地图左上角切换到“移动地图”；触屏设备直接点击相应按钮即可。拖动已有矩形可移动选区，拖动八个边角手柄可调整范围。直接集成本库时，默认拖动绘制并暂时禁用地图平移；也可以用 `setEnabled()` 自行切换模式。

`onChange` 会在绘制、移动、缩放或手动设置选区时收到如下对象；清除选区时会收到 `null`：

```js
{
  north: 49.77444,
  south: -25.16517,
  east: 52.73438,
  west: -28.82813
}
```

坐标单位为十进制度。地图绘制和缩放得到的经度会归一到 `-180` 至 `180`；框选横跨一整周时，范围返回完整世界的 `-180` 至 `180`。通过 `getBounds()` 可以随时读取当前范围；返回值是新对象，当前没有选区时返回 `null`。

也可以通过 `setBounds()` 直接设置范围。纬度必须在 `-90` 到 `90` 之间，经度必须在 `-180` 到 `180` 之间，且北纬不能小于南纬。跨越 180° 经线时，西经会大于东经，例如：

```js
selector.setBounds({
  north: 20,
  south: -20,
  east: -170,
  west: 170,
});
```

## 选项

```js
const selector = new CoordinateSelector(map, {
  enabled: true,
  color: '#e6523b',
  onChange(bounds) {
    console.log(bounds);
  },
});
```

- `enabled`：是否立即启用框选，默认 `true`。
- `color`：矩形边框与填充颜色，默认 `#e6523b`。
- `drawModifier`：绘制选区所需的键，可设为 `'shift'`、`'alt'`、`'ctrl'` 或 `'meta'`；未设置时直接拖动绘制。
- `onChange`：选区变化时调用，参数为边界对象或 `null`；默认不执行操作。

## 控制与清理

```js
// 读取当前选区；无选区时返回 null
const bounds = selector.getBounds();

// 设置选区边界，并通过 onChange 通知调用方
selector.setBounds({ north: 40, south: 30, east: 120, west: 110 });

// 清除选区，并通过 onChange(null) 通知调用方
selector.clear();

// 禁用框选以便拖动地图；重新启用后可以继续框选或拖动矩形
selector.setEnabled(false);
selector.setEnabled(true);

// 移除事件监听和选区元素
selector.destroy();
```

未设置 `drawModifier` 时，启用选择器会临时关闭 Leaflet 地图拖动；禁用或销毁时会恢复创建选择器前地图的拖动状态。设置修饰键后，地图拖动保持可用，按住指定键拖动才会绘制选区。地图缩放控件仍可正常使用。