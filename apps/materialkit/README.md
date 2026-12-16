# MaterialKit · 材质调试台

**给已有 webGL / three.js 项目调试材质用的工作台**：导入白模，按零件试塑料 / 金属 / 木材等物理材质与影棚光照，实时看效果、估性能，再把调好的 GLB / 材质 JSON / three.js 代码片段带回你的项目。

定位是**调试材质参数与光照**，不是通用材质赋予 / 资产生产工具：不追求覆盖所有材质类型或导入任意生产资产，专注把产品类材质（塑料 / 金属 / 木材）调对、调快、可复现。

站点第 03 号工具。视觉与交互照 [DESIGN.md](../../DESIGN.md)：中文主导、零描边、superellipse 圆角、HUD 浮层工作台（结构对齐 StyleKit）。

## 运行

```powershell
# 仓库根目录
py -3 -m http.server 8791 --bind 127.0.0.1
# 打开 http://127.0.0.1:8791/apps/materialkit/
```

无构建、无 npm。three.js r180 以静态文件内置在 `assets/vendor/`（MIT，见 LICENSE），ES Module + importmap 直接跑。总目录卡片用 `?preview=1` 拿实时预览。

## 功能

- **导入**：按钮 / 拖拽 `.obj` `.glb` `.gltf` `.stl`；自动居中、归一化尺度、OBJ/STL 的 Z-up 自动转 Y-up；无 UV 的 CAD 模型自动生成盒式投影 UV。打开即载入示例「功放」（34 零件）。
- **查看**：轨道相机（阻尼）、点击零件选中、左栏零件列表（显隐眼睛 / 隔离 / 重置材质 / 三角面数）、自动旋转、PNG 快照。
- **光照**：RoomEnvironment 影棚环境 + 主/补/轮廓三灯；预设（影棚/柔光/轮廓/户外）；环境强度与旋转、主光强度/方位/高度、补光、轮廓光、曝光、地面投影、背景色，全部实时。
- **调试 / 性能**（第三个 tab）：
  - *全局光照（近似）*：IBL 环境、地面反弹光（半球）、GTAO 接触遮蔽，逐项开关 + 强度滑块。three.js 无实时真 GI，此为可对比的组合近似。**GTAO 默认关**，要 AO 就开它并选「GTAO 质量」低/中/高（低=半分辨率 8 采样）。
  - *后处理*：Bloom、景深 DoF（焦点自动跟相机目标）、抗锯齿（MSAA×4 / FXAA / SMAA / 关）、色调映射（ACES / AgX / Neutral / Reinhard / Linear）。
  - *阴影与地面*：投影开关、PCF / PCFSoft / VSM、1024²–4096²；地面四模式（柔光圆盘 / 镜面反射 / 仅阴影 / 无）。
  - *调试视图*：标准 / 线框 / 法线 / UV 棋盘。
  - *实时统计*：显示 FPS、readPixels 强制同步的实测渲染耗时与渲染 FPS、DrawCalls、三角面、几何/纹理、着色器数、像素比、分辨率。
  - *性能预估*：本机 GPU/核心/内存分级；按「实测帧耗时 × 设备系数 × 分辨率 × 后处理倍率」外推五档设备 FPS（标定估算，非目标机实测）；另给中端手机 + 移动优化配置预估；网络侧用 Resource Timing 实测首帧/解析/资源体积，换算 3G/4G/5G/Wi-Fi 下载时间，输出瓶颈建议；一键复制性能报告 JSON。
- **布局**：两侧面板的折叠按钮就在面板头部；收起后同侧原位留下细长 reopen 轨（零件 / 面板），顺手可恢复。
- **材质**：26 个产品级预设，色板为真实渲染的材质球。金属基色/IOR 取自 [physicallybased.info](https://physicallybased.info) 材质库（Aluminum / Stainless Steel / Copper / Brass / Chromium / Gold / Titanium / PC / Acrylic / Glass / Tire / Porcelain…），粗糙度/清漆/各向异性按工艺调校；木纹/拉丝/喷砂为程序化无缝贴图（canvas 生成，零外链）。选中零件 → 点预设即赋予；可再调颜色/粗糙度/金属度/清漆/**纹理缩放/纹理旋转**（绕贴图中心）；支持一键应用到全部零件。
- **导出**（左下导出条）：
  - **GLB**：材质烘焙进模型（KHR_materials_* 扩展），任何 three.js / Babylon / model-viewer 直接加载；
  - **JSON**：零件→材质参数 + 光照 + 相机的完整配置；
  - **代码**：可复制的 three.js ES Module 片段（importmap + 按零件名赋材质 + 同款光照）；
  - **查看器**：单文件 HTML（GLB 以 base64 内嵌），双击即看，可整页嵌入产品页。

## 交互

| 操作 | 效果 |
|---|---|
| 左键点零件 / 列表行 | 选中（**后处理描边**标识，不改动材质） |
| **右击零件 / 列表行** | 光标处弹「材质设置」浮层；右击**已选中**件保留多选，右击未选中件才改单选 |
| **Shift + 点击** | 多选 / 取消多选；赋材质与微调作用于整个选择集 |
| **Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y** | 撤销 / 重做（材质、微调、显隐、隔离、重置均入历史栈，上限 100） |
| Esc | 关代码弹窗 → 关材质浮层 → 清空选择 |
| 空格 / F | 自动旋转 / 重新取景 |
| 左键拖拽 / 中键拖拽 / 滚轮 | 旋转 / 平移 / 缩放（右键保留给材质浮层） |
| 列表行眼睛 / 悬停图标 | 显隐 / 隔离 / 重置白模 |

微调滑块按「手势」入历史：按下/聚焦记快照，松开/改值提交一条撤销记录，拖动过程不刷屏历史。

## 性能（实测，2026-12-16）

测法：`viewer.bench()` 每帧 `renderOnce()` 后 `gl.readPixels` 1px 强制 GPU 同步（Chrome 的 `gl.finish()` 是空操作；只连跑 `renderOnce()` 量到的是提交耗时 ~1ms 的假数）。测试机 Intel UHD 核显、窗口 1810×1166 @ dpr 1.25（buffer 2262×1457）。

| 配置 | 帧耗时 | 约合 |
|---|---:|---:|
| 老默认：GTAO 16 采样全分辨率 + MSAA×4 | 160–200 ms | 5–6 fps |
| 关 GTAO + MSAA（旧路直渲） | 22 ms | 45 fps |
| **新默认**：GTAO 关 + FXAA | 22–31 ms | 32–45 fps |
| GTAO 低档（半分辨率 8 采样） | 73 ms | 14 fps |
| GTAO 中档（0.75× 12 采样） | 85 ms | 12 fps |
| GTAO 高档（全分辨率 16 采样） | 125 ms | 8 fps |

结论：**卡顿主要来自 GTAO**（GTAOPass：法线/深度 GBuffer 重渲 + 16 采样 AO + 泊松降噪，占帧时间 ~85%），MSAA×4 叠在 GTAO composer 上再 +70ms。处理：默认 `gtao:false` + `aa:'fxaa'`；新增「GTAO 质量」三档（低=半分辨率 8 采样，给 `GTAOPass.setSize` 拦一道按比例缩）；启动先出模型（firstFrame 6.3s→0.6s）再把材质球缩略图后补（renderThumbs 2.2s）；bench 改 readPixels 同步（原同步 burst 的 560fps 是假数）。

## URL 参数

| 参数 | 作用 |
|---|---|
| `?preview=1` | 隐藏全部 `.hud`，只留画面，自动旋转（总目录卡片预览） |
| `?bg=%23rrggbb` | 覆盖场景背景色（预览卡片底 `#1b2129`） |
| `?theme=dark\|light` | 强制明暗主题；否则读 `localStorage('dst:theme')`，再否则跟随系统 |

## 目录

```
materialkit/
├─ index.html          工作台（importmap + HUD  markup）
├─ css/studio.css      设计令牌 + HUD/面板/控件（明暗双主题）
├─ src/
│  ├─ main.js          启动、状态、导入、零件列表、面板接线
│  ├─ viewer.js        渲染器/灯光/环境/相机/拾取/归一化/UV
│  ├─ materials.js     预设库 + 程序化贴图 + 材质球缩略图 + 示例方案
│  ├─ exporters.js     GLB / JSON / 代码片段 / 独立查看器 / PNG
│  ├─ debug.js         渲染特性开关 / 调试视图 / 实时统计 / 性能预估
│  └─ ui.js            DOM 小件（滑块/开关/提示）
├─ assets/
│  ├─ amplifier.obj    示例白模（功放，34 零件）
│  ├─ icons.svg        ff-icons rounded 雪碧图 + 补画图标
│  └─ vendor/          three.js r180（MIT）
└─ tools/              开发脚本（不进产物）
```

## 验收标准（冻结）

1. 打开页面即见示例功放，默认材质方案（木侧板 + 铝顶盖 + 黑 ABS 机身 + 黄铜接线柱），无 console 报错。
2. 导入 `.obj` / `.glb` / `.stl` 成功：零件列表正确、相机自动取景；拖拽同样生效。
3. 点击零件或列表行选中（高亮），眼睛切换显隐，隔离只留该件，全显恢复。
4. 材质 tab：分类筛选、点预设赋予选中零件、应用到全部、微调滑块实时生效、重置回白模。
5. 光照 tab：四个预设 + 全部滑块实时生效，地面投影/自动旋转/背景色可切。
6. 导出：GLB 可被 GLTFLoader 重新加载且材质保留；JSON 含全部零件参数；代码片段语法完整；查看器 HTML 内嵌模型可独立打开；PNG 快照非空。
7. `?preview=1` 隐藏全部 HUD、画面自动旋转；`?bg=` 生效；明暗主题切换正常、存 localStorage。
8. UI 对齐 DESIGN.md：OPPO Sans/MiSans 栈、mono 英文标签、零 1px 描边、superellipse 圆角、胶囊顶栏/导出条、左上 `← 返回` 指 `../../`、favicon 指站点 logo。
9. `node tools/build-site.mjs` 产物含本应用全部运行时文件，纯静态可跑。
10. 调试 tab：GI 三项 / Bloom / DoF / AA / 色调映射 / 阴影 / 地面 / 调试视图全部可切换且实时生效；镜面地面出现反射；线框/法线/UV 视图正确。
11. 性能面板：五档设备预估 + 移动优化预估 + 网络实测换算 + 建议 + 报告复制可用；渲染耗时为同步 burst 实测（不受后台标签 RAF 节流影响）。
12. 地面运动不闪烁：柔光圆盘与影子承接面不共面（圆盘 +0.002、renderOrder 分离）。
13. 选中以 OutlinePass 描边标识（材质 emissive 恒为 0，不影响材质调整与导出）；右击已选中件保留多选、右击未选中件改单选；Shift 多选后批量赋予/微调生效。
14. Ctrl+Z / Ctrl+Shift+Z 对赋材质、纹理缩放/旋转、显隐、隔离正确撤销/重做；顶栏撤销/重做按钮禁用态同步。

## 已知问题与测量说明

- 体检工具报的个别「文字叠在一起」为**滚动容器裁切的矩形误报**：被裁掉行的 boundingRect 仍参与比对；实际渲染裁切干净、无重叠。
- 后台标签的 `requestAnimationFrame` 被浏览器节流（≈1fps），故「显示 FPS」在后台偏低属正常；性能标定改用 readPixels 强制同步的 bench，不受节流影响。
- 显存/核显/独显：Chrome 在双显卡笔记本上默认用核显（Windows「让 Windows 决定」）。要在设置→系统→屏幕→显示卡 里给 chrome.exe 设「高性能」才走独显。
- 直接调 `window.MaterialKit.viewer.setFx()` 不会回写面板控件；面板驱动请走 UI 或同步 `state.fx`。
- 移动端帧率为标定外推估算，上线前应在真机复测。

## 素材出处

- three.js r180 © three.js authors，MIT（`assets/vendor/LICENSE`）。
- 金属/塑料/玻璃基础参数：physicallybased.info（Anton Palmqvist，CC0）；ABS 的 IOR 取聚合物典型值 1.55（库中无 ABS 条目）。
- 木纹 / 拉丝 / 喷砂贴图：运行时程序化生成（正弦年轮 + fbm 扰动 / 行噪声），无外部图片。
- 图标：Fluid Functionalism 免费核心（MIT © Micka Touillaud）rounded 风格；eye / eye-off / upload / download / cube / layers 按官方绘制规则补画（24 网格、1.5px 单描边、圆角端点）。
- 示例模型：用户提供的「功放.obj」。