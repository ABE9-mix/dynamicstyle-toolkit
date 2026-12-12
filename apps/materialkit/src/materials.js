/* ============================================================
   MaterialKit · 材质库
   基础参数出处：physicallybased.info（Anton Palmqvist，CC0）
   —— 金属基色为线性 sRGB 反射率，塑料/玻璃 IOR 取库值；
   粗糙度 / 清漆 / 各向异性按产品工艺调校。
   木纹 / 拉丝 / 喷砂贴图为运行时程序化生成（无缝、零外链）。
   ============================================================ */
import * as THREE from 'three';

const L = THREE.LinearSRGBColorSpace;

/* ---------------- 预设 ----------------
   color: 数组 = 线性 sRGB（金属反射率）；字符串 = sRGB hex（颜料/木材）
   tex:   brushed 拉丝 | speckle 细颗粒 | wood 木纹 */
export const PRESETS = [
  /* ---- 塑料 ---- */
  { id: 'abs-black', zh: '哑光黑 ABS', en: 'ABS Matte', cat: 'plastic',
    color: '#23262b', roughness: .5, metalness: 0, ior: 1.55, tex: 'speckle',
    src: 'ABS 典型 IOR 1.55（聚合物手册）' },
  { id: 'abs-white', zh: '暖白 ABS', en: 'ABS Warm', cat: 'plastic',
    color: '#e9e7e1', roughness: .42, metalness: 0, ior: 1.55, tex: 'speckle',
    src: 'ABS 典型 IOR 1.55' },
  { id: 'abs-gloss', zh: '亮光注塑', en: 'Glossy', cat: 'plastic',
    color: '#b8483a', roughness: .16, metalness: 0, ior: 1.55, clearcoat: .9, clearcoatRoughness: .08,
    src: '注塑 + 清漆层' },
  { id: 'pc-smoke', zh: '半透明 PC', en: 'PC Smoke', cat: 'plastic',
    color: '#cfd9dd', roughness: .14, metalness: 0, ior: 1.5848, transmission: .8, thickness: .3,
    src: 'physicallybased.info · Plastic (PC)' },
  { id: 'pmma-clear', zh: '透明亚克力', en: 'Acrylic', cat: 'plastic',
    color: '#ffffff', roughness: .04, metalness: 0, ior: 1.4905, transmission: .96, thickness: .2,
    src: 'physicallybased.info · Plastic (Acrylic)' },
  { id: 'soft-touch', zh: '软触涂层', en: 'Soft-touch', cat: 'plastic',
    color: '#3a3f46', roughness: .82, metalness: 0, ior: 1.6, sheen: .5, sheenColor: '#8a9199',
    src: 'physicallybased.info · Plastic (PUR) + 软触工艺' },

  /* ---- 金属 ---- */
  { id: 'alu-brushed', zh: '拉丝铝', en: 'Brushed Al', cat: 'metal',
    color: [0.916, 0.923, 0.924], roughness: .3, metalness: 1, anisotropy: .8, tex: 'brushed',
    src: 'physicallybased.info · Aluminum' },
  { id: 'alu-anodized', zh: '阳极氧化·灰', en: 'Anodized', cat: 'metal',
    color: [0.30, 0.31, 0.33], roughness: .36, metalness: 1, tex: 'speckle',
    src: 'Aluminum 基色 + 阳极氧化工艺' },
  { id: 'alu-sand', zh: '喷砂铝', en: 'Sandblast', cat: 'metal',
    color: [0.916, 0.923, 0.924], roughness: .5, metalness: 1, tex: 'speckle',
    src: 'physicallybased.info · Aluminum' },
  { id: 'steel-mirror', zh: '镜面不锈钢', en: 'Steel Mirror', cat: 'metal',
    color: [0.669, 0.639, 0.598], roughness: .06, metalness: 1,
    src: 'physicallybased.info · Stainless Steel' },
  { id: 'steel-brushed', zh: '拉丝不锈钢', en: 'Brushed Steel', cat: 'metal',
    color: [0.669, 0.639, 0.598], roughness: .28, metalness: 1, anisotropy: .75, tex: 'brushed',
    src: 'physicallybased.info · Stainless Steel' },
  { id: 'chrome', zh: '镀铬', en: 'Chrome', cat: 'metal',
    color: [0.654, 0.685, 0.701], roughness: .04, metalness: 1,
    src: 'physicallybased.info · Chromium' },
  { id: 'brass', zh: '黄铜', en: 'Brass', cat: 'metal',
    color: [0.91, 0.778, 0.423], roughness: .24, metalness: 1,
    src: 'physicallybased.info · Brass' },
  { id: 'copper', zh: '紫铜', en: 'Copper', cat: 'metal',
    color: [0.932, 0.623, 0.522], roughness: .28, metalness: 1,
    src: 'physicallybased.info · Copper' },
  { id: 'gold', zh: '香槟金', en: 'Gold', cat: 'metal',
    color: [1.0, 0.773, 0.307], roughness: .16, metalness: 1,
    src: 'physicallybased.info · Gold' },
  { id: 'titanium', zh: '钛灰', en: 'Titanium', cat: 'metal',
    color: [0.441, 0.4, 0.361], roughness: .42, metalness: 1,
    src: 'physicallybased.info · Titanium' },

  /* ---- 木材（程序化木纹） ---- */
  { id: 'wood-walnut', zh: '胡桃木', en: 'Walnut', cat: 'wood',
    color: '#8a6a4e', roughness: .55, metalness: 0, clearcoat: .25, clearcoatRoughness: .35,
    tex: 'wood', wood: { light: '#8a6a4e', dark: '#4e3826', rings: 7 },
    src: '程序化木纹 · 典型胡桃木色' },
  { id: 'wood-oak', zh: '白橡木', en: 'Oak', cat: 'wood',
    color: '#c9a877', roughness: .55, metalness: 0, clearcoat: .25, clearcoatRoughness: .35,
    tex: 'wood', wood: { light: '#c9a877', dark: '#9c7c52', rings: 6 },
    src: '程序化木纹 · 典型白橡色' },
  { id: 'wood-cherry', zh: '樱桃木', en: 'Cherry', cat: 'wood',
    color: '#a9683f', roughness: .5, metalness: 0, clearcoat: .3, clearcoatRoughness: .3,
    tex: 'wood', wood: { light: '#a9683f', dark: '#7a4526', rings: 8 },
    src: '程序化木纹 · 典型樱桃木色' },
  { id: 'wood-teak', zh: '柚木', en: 'Teak', cat: 'wood',
    color: '#b08a52', roughness: .55, metalness: 0, clearcoat: .2, clearcoatRoughness: .4,
    tex: 'wood', wood: { light: '#b08a52', dark: '#85643a', rings: 6 },
    src: '程序化木纹 · 典型柚木色' },
  { id: 'wood-ash', zh: '白蜡木', en: 'Ash', cat: 'wood',
    color: '#d8c6a4', roughness: .6, metalness: 0, clearcoat: .15, clearcoatRoughness: .45,
    tex: 'wood', wood: { light: '#d8c6a4', dark: '#b09a74', rings: 5 },
    src: '程序化木纹 · 典型白蜡色' },
  { id: 'wood-ebony', zh: '乌木', en: 'Ebony', cat: 'wood',
    color: '#4a3a2e', roughness: .45, metalness: 0, clearcoat: .4, clearcoatRoughness: .25,
    tex: 'wood', wood: { light: '#4a3a2e', dark: '#241b14', rings: 9 },
    src: '程序化木纹 · 典型乌木色' },

  /* ---- 玻璃 · 其他 ---- */
  { id: 'glass-clear', zh: '清玻璃', en: 'Glass', cat: 'other',
    color: '#ffffff', roughness: .02, metalness: 0, ior: 1.52, transmission: 1, thickness: .2,
    src: 'physicallybased.info · Glass' },
  { id: 'glass-black', zh: '黑晶面板', en: 'Black Glass', cat: 'other',
    color: '#0b0d10', roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .04,
    src: '显示窗常用黑晶玻璃' },
  { id: 'rubber', zh: '橡胶', en: 'Rubber', cat: 'other',
    color: [0.023, 0.023, 0.023], roughness: .7, metalness: 0, ior: 1.5,
    src: 'physicallybased.info · Tire' },
  { id: 'ceramic', zh: '陶瓷白', en: 'Ceramic', cat: 'other',
    color: [0.745, 0.745, 0.723], roughness: .12, metalness: 0, clearcoat: .5, clearcoatRoughness: .15,
    src: 'physicallybased.info · Porcelain' },
];

export const WHITE = { id: 'white', zh: '白模', en: 'Clay', cat: 'other',
  color: '#e8eaed', roughness: .55, metalness: 0, ior: 1.5, src: '默认白模' };

export const CATS = [
  { id: 'all', zh: '全部' },
  { id: 'plastic', zh: '塑料' },
  { id: 'metal', zh: '金属' },
  { id: 'wood', zh: '木材' },
  { id: 'other', zh: '玻璃·其他' },
];

export const presetById = id => PRESETS.find(p => p.id === id) || (id === 'white' ? WHITE : null);

/* 预设基色 → 显示用 sRGB hex */
export function presetHex(p) {
  const c = Array.isArray(p.color)
    ? new THREE.Color().setRGB(p.color[0], p.color[1], p.color[2], L).convertLinearToSRGB()
    : new THREE.Color(p.color);
  return '#' + c.getHexString();
}

/* ---------------- 程序化贴图（无缝） ---------------- */
function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function vnoise(u, v, freq) {
  const x = u * freq, y = v * freq;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const w = (a, b) => hash2(((a % freq) + freq) % freq, ((b % freq) + freq) % freq);
  const n00 = w(ix, iy), n10 = w(ix + 1, iy), n01 = w(ix, iy + 1), n11 = w(ix + 1, iy + 1);
  return n00 + (n10 - n00) * sx + (n01 - n00) * sy + (n00 - n10 - n01 + n11) * sx * sy;
}
function fbm(u, v, freq, oct = 3) {
  let sum = 0, amp = .5, f = freq, norm = 0;
  for (let i = 0; i < oct; i++) { sum += amp * vnoise(u, v, f); norm += amp; amp *= .5; f *= 2; }
  return sum / norm;
}
function canvasOf(size, paint) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const [r, g, b] = paint(x / size, y / size, x, y);
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
function tex(cv, srgb) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}
const clamp01 = v => Math.max(0, Math.min(1, v));
const hexRgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }; // 线性

const texCache = new Map();
function getTextures(preset) {
  const key = preset.id;
  if (texCache.has(key)) return texCache.get(key);
  let out = null;
  if (preset.tex === 'brushed') {
    // 水平拉丝：沿 v 高频、沿 u 低频的行噪声 → 粗糙度调制（均值 1）
    const cv = canvasOf(512, (u, v) => {
      const n = fbm(u * 1, v, 96, 3);
      const g = clamp01(1 + (n - .5) * .6) * 255;
      return [g, g, g];
    });
    out = { rough: tex(cv, false) };
  } else if (preset.tex === 'speckle') {
    const cv = canvasOf(256, (u, v) => {
      const n = fbm(u, v, 64, 2);
      const g = clamp01(1 + (n - .5) * .3) * 255;
      return [g, g, g];
    });
    out = { rough: tex(cv, false) };
  } else if (preset.tex === 'wood') {
    const { light, dark, rings } = preset.wood;
    const lt = hexRgb(light), dk = hexRgb(dark);
    const colorCv = canvasOf(512, (u, v) => {
      const t = u * rings + fbm(u, v, 3, 4) * 2.2 + Math.sin(v * Math.PI * 2) * .15;
      let band = Math.pow(.5 + .5 * Math.sin(t * Math.PI * 2), 1.4);
      const fine = fbm(u, v, 48, 2);
      band = clamp01(band * .9 + (fine - .5) * .22);
      const r = (dk[0] + (lt[0] - dk[0]) * band) * 255;
      const g = (dk[1] + (lt[1] - dk[1]) * band) * 255;
      const b = (dk[2] + (lt[2] - dk[2]) * band) * 255;
      return [r, g, b];
    });
    const bumpCv = canvasOf(512, (u, v) => {
      const t = u * rings + fbm(u, v, 3, 4) * 2.2 + Math.sin(v * Math.PI * 2) * .15;
      const band = Math.pow(.5 + .5 * Math.sin(t * Math.PI * 2), 1.4);
      const g = band * 255;
      return [g, g, g];
    });
    const roughCv = canvasOf(512, (u, v) => {
      const t = u * rings + fbm(u, v, 3, 4) * 2.2;
      const band = .5 + .5 * Math.sin(t * Math.PI * 2);
      const g = clamp01(1 + (band - .5) * .3) * 255;
      return [g, g, g];
    });
    out = { map: tex(colorCv, true), bump: tex(bumpCv, false), rough: tex(roughCv, false) };
  }
  texCache.set(key, out);
  return out;
}
function scaled(t, s) {
  if (!t) return null;
  const c = t.clone();
  c.repeat.set(s, s);
  c.needsUpdate = true;
  return c;
}

/* ---------------- 材质工厂 ----------------
   ov: { color, roughness, metalness, clearcoat, textureScale } */
export function makeMaterial(preset, ov = {}) {
  const p = preset;
  const color = ov.color
    ? new THREE.Color(ov.color)
    : (Array.isArray(p.color)
      ? new THREE.Color().setRGB(p.color[0], p.color[1], p.color[2], L)
      : new THREE.Color(p.color));
  const m = new THREE.MeshPhysicalMaterial({
    color,
    metalness: ov.metalness ?? p.metalness ?? 0,
    roughness: ov.roughness ?? p.roughness ?? .5,
    ior: p.ior ?? 1.5,
    clearcoat: ov.clearcoat ?? p.clearcoat ?? 0,
    clearcoatRoughness: p.clearcoatRoughness ?? .1,
    transmission: p.transmission ?? 0,
    thickness: p.thickness ?? 0,
    anisotropy: p.anisotropy ?? 0,
    sheen: p.sheen ?? 0,
    sheenColor: new THREE.Color(p.sheenColor || '#ffffff'),
    envMapIntensity: 1,
  });
  const s = ov.textureScale ?? 1;
  const ts = getTextures(p);
  if (ts) {
    if (ts.map) { m.map = scaled(ts.map, s); }
    if (ts.bump) { m.bumpMap = scaled(ts.bump, s); m.bumpScale = .025; }
    if (ts.rough) { m.roughnessMap = scaled(ts.rough, p.tex === 'brushed' ? s * 2 : s * 3); }
  }
  const rot = ov.textureRotation ?? 0;
  for (const k of ['map', 'bumpMap', 'roughnessMap']) {
    if (m[k]) { m[k].center.set(.5, .5); m[k].rotation = rot * Math.PI / 180; }
  }
  m.userData.mat = {
    preset: p.id,
    color: '#' + m.color.clone().convertLinearToSRGB().getHexString(),
    roughness: m.roughness,
    metalness: m.metalness,
    clearcoat: m.clearcoat,
    clearcoatRoughness: m.clearcoatRoughness,
    ior: m.ior,
    transmission: m.transmission,
    thickness: m.thickness,
    anisotropy: m.anisotropy,
    textureScale: s,
    textureRotation: rot,
  };
  return m;
}

/* 纹理缩放 / 旋转（绕贴图中心）实时变换 */
export function applyTexTransform(m, preset, s, rot) {
  const f = preset.tex === 'brushed' ? 2 : preset.tex === 'speckle' ? 3 : 1;
  for (const k of ['map', 'bumpMap', 'roughnessMap']) {
    if (!m[k]) continue;
    const r = k === 'roughnessMap' ? s * f : s;
    m[k].repeat.set(r, r);
    m[k].center.set(.5, .5);
    m[k].rotation = rot * Math.PI / 180;
  }
}

/* 当前材质 → 可导出参数 */
export function matParams(m) {
  return { ...m.userData.mat };
}

/* ---------------- 材质球缩略图（真实渲染） ---------------- */
export async function renderThumbs() {
  const size = 128;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#474e55');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironmentSafe(), .04).texture;
  scene.environmentIntensity = 1;
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 10);
  cam.position.set(0, .35, 2.6);
  cam.lookAt(0, 0, 0);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 3, 2.5);
  scene.add(key);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.62, 64, 48));
  scene.add(ball);
  const out = new Map();
  for (const p of PRESETS) {
    ball.material = makeMaterial(p, {});
    renderer.render(scene, cam);
    out.set(p.id, renderer.domElement.toDataURL('image/png'));
    ball.material.dispose();
  }
  pmrem.dispose();
  renderer.dispose();
  return out;
}
/* RoomEnvironment 延迟引入，避免循环依赖 */
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
function RoomEnvironmentSafe() { return new RoomEnvironment(); }

/* ---------------- 示例「功放」默认方案 ----------------
   按零件几何特征指定：木侧板 + 铝顶盖 + 黑 ABS 机身 + 黄铜接线柱 */
export const DEMO_SCHEME = {
  'Extruded.008': 'wood-walnut', 'Extruded.009': 'wood-walnut',
  'Extruded.010': 'alu-brushed', 'Extruded.011': 'alu-brushed',
  'Solid_66': 'abs-black', 'Solid_62': 'alu-brushed',
  'Solid.005': 'alu-sand', 'Solid.006': 'alu-sand',
  'Extruded.002': 'alu-brushed',
  'Solid_125': 'alu-anodized', 'Solid_137': 'alu-anodized',
  'Solid.001': 'alu-anodized', 'Solid.002': 'alu-anodized',
  'Solid.003': 'alu-anodized', 'Solid.004': 'alu-anodized', 'Solid_142': 'alu-anodized',
  'Solid_146': 'glass-black', 'Solid_121': 'steel-mirror',
  'Solid_79': 'alu-sand', 'Extruded.007': 'alu-sand',
  'Extruded.020': 'brass', 'Extruded.021': 'brass',
  'Extruded.001': 'rubber', 'Extruded.003': 'rubber', 'Extruded.004': 'rubber',
  'Extruded.005': 'rubber', 'Extruded.012': 'rubber', 'Extruded.013': 'rubber',
  'Extruded.014': 'rubber', 'Extruded.015': 'rubber', 'Extruded.016': 'rubber',
  'Extruded.017': 'rubber', 'Extruded.018': 'rubber', 'Extruded.019': 'rubber',
};