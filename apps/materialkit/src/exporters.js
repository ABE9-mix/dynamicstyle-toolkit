/* ============================================================
   MaterialKit · 导出
   GLB（材质烘焙）/ JSON 配置 / three.js 代码片段 / 独立查看器 / PNG
   ============================================================ */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { matParams } from './materials.js';

export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export function downloadText(text, filename, mime = 'text/plain') {
  downloadBlob(new Blob([text], { type: mime + ';charset=utf-8' }), filename);
}
export function downloadDataURL(dataURL, filename) {
  const a = document.createElement('a');
  a.href = dataURL; a.download = filename; a.click();
}

/* ---------- GLB：材质烘焙进模型 ---------- */
export async function exportGLB(viewer) {
  /* 选中高亮是临时 emissive，导出前清掉 */
  for (const p of viewer.parts) { p.mesh.material.emissive.setHex(0x000000); p.mesh.material.emissiveIntensity = 1; }
  const exporter = new GLTFExporter();
  const buf = await exporter.parseAsync(viewer.modelRoot, { binary: true, onlyVisible: true });
  return buf; // ArrayBuffer
}

export function bufToBase64(buf) {
  const u8 = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

/* ---------- JSON 配置 ---------- */
export function buildConfig(viewer, lighting, fx) {
  return {
    app: 'materialkit',
    version: 1,
    model: { name: viewer.modelName, format: viewer.modelFormat, src: './model.' + (viewer.modelFormat === 'obj' ? 'obj' : 'glb') },
    parts: viewer.parts.map(p => ({
      name: p.name,
      visible: p.visible,
      material: matParams(p.mesh.material),
    })),
    lighting,
    render: fx || null,
    camera: {
      position: viewer.camera.position.toArray().map(n => +n.toFixed(4)),
      target: viewer.controls.target.toArray().map(n => +n.toFixed(4)),
    },
  };
}

/* ---------- three.js 代码片段（参数级，可直接贴进任何页面） ---------- */
export function buildSnippet(config) {
  const parts = {};
  for (const p of config.parts) parts[p.name] = { visible: p.visible, ...p.material };
  const L = config.lighting;
  const needWood = config.parts.some(p => p.material.preset.startsWith('wood'));
  const needBrushed = config.parts.some(p => /brushed/.test(p.material.preset));
  const needSpeckle = config.parts.some(p => /^(abs-|alu-anodized|alu-sand)/.test(p.material.preset));
  const loaderImport = config.model.format === 'obj'
    ? "import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';"
    : "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';";
  const loadCall = config.model.format === 'obj'
    ? `const model = await new OBJLoader().loadAsync(MODEL_URL);`
    : `const model = (await new GLTFLoader().loadAsync(MODEL_URL)).scene;`;

  return `/* ============================================================
   MaterialKit 导出 · three.js r180 · 参数级材质 + 影棚光照
   模型：${config.model.name}（${config.model.format}）
   1) 页面 <head> 加 importmap：
   <script type="importmap">{"imports":{
     "three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
     "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/"
   }}<\/script>
   2) 把模型文件放到 MODEL_URL 指向的位置
   3) 整段贴进 <script type="module">
   注：需要贴图级质感（木纹/拉丝）时，直接用导出的 model.glb（已烘焙），
       或保留下方程序化贴图段。
   ============================================================ */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
${loaderImport}

const MODEL_URL = '${config.model.src}';
const PARTS = ${JSON.stringify(parts, null, 2)};
const LIGHTING = ${JSON.stringify(L, null, 2)};
const CAMERA = ${JSON.stringify(config.camera)};

/* ---- 渲染器 / 场景 / 相机 ---- */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = LIGHTING.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(LIGHTING.bg);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .01, 200);
camera.position.fromArray(CAMERA.position);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.fromArray(CAMERA.target);
controls.enableDamping = true;
controls.autoRotate = LIGHTING.autoRotate;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = LIGHTING.envIntensity;
scene.environmentRotation.y = LIGHTING.envRotation * Math.PI / 180;

/* ---- 三灯 ---- */
const R = 5, az = LIGHTING.keyAzimuth * Math.PI / 180, el = LIGHTING.keyElevation * Math.PI / 180;
const key = new THREE.DirectionalLight(LIGHTING.keyColor, LIGHTING.keyIntensity);
key.position.set(R * Math.cos(el) * Math.sin(az), R * Math.sin(el), R * Math.cos(el) * Math.cos(az));
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = key.shadow.camera.bottom = -3;
key.shadow.camera.right = key.shadow.camera.top = 3;
key.shadow.normalBias = .02;
const fill = new THREE.DirectionalLight(0xdfe8ff, LIGHTING.fillIntensity);
fill.position.set(-3.5, 1.8, 3);
const rim = new THREE.DirectionalLight(0xe8f4ff, LIGHTING.rimIntensity);
rim.position.set(-1.5, 3, -5);
scene.add(key, key.target, fill, rim);

/* ---- 地面投影 ---- */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .3 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.02;
ground.receiveShadow = true;
ground.visible = LIGHTING.ground;
scene.add(ground);
${needWood || needBrushed || needSpeckle ? `
/* ---- 程序化贴图（无缝，与 MaterialKit 一致） ---- */
function hash2(ix, iy) { let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
function vnoise(u, v, f) { const x = u * f, y = v * f, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), w = (a, b) => hash2(((a % f) + f) % f, ((b % f) + f) % f); return w(ix, iy) + (w(ix + 1, iy) - w(ix, iy)) * sx + (w(ix, iy + 1) - w(ix, iy)) * sy + (w(ix, iy) - w(ix + 1, iy) - w(ix, iy + 1) + w(ix + 1, iy + 1)) * sx * sy; }
function fbm(u, v, f, o = 3) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(u, v, f); n += a; a *= .5; f *= 2; } return s / n; }
function canvasTex(size, paint, srgb) { const cv = document.createElement('canvas'); cv.width = cv.height = size; const ctx = cv.getContext('2d'), img = ctx.createImageData(size, size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4, [r, g, b] = paint(x / size, y / size); img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; } ctx.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; }
const clamp01 = v => Math.max(0, Math.min(1, v));
const WOOD = ${JSON.stringify(Object.fromEntries(config.parts.filter(p => p.material.preset.startsWith('wood')).map(p => [p.material.preset, woodPalette(p.material.preset)])))};
function woodTex(id) { const { light, dark, rings } = WOOD[id]; const lt = new THREE.Color(light), dk = new THREE.Color(dark);
  const map = canvasTex(512, (u, v) => { const t = u * rings + fbm(u, v, 3, 4) * 2.2 + Math.sin(v * Math.PI * 2) * .15; const band = clamp01(Math.pow(.5 + .5 * Math.sin(t * Math.PI * 2), 1.4) * .9 + (fbm(u, v, 48, 2) - .5) * .22); return [(dk.r + (lt.r - dk.r) * band) * 255, (dk.g + (lt.g - dk.g) * band) * 255, (dk.b + (lt.b - dk.b) * band) * 255]; }, true);
  return { map }; }
function brushedTex() { return { roughnessMap: canvasTex(512, (u, v) => { const g = clamp01(1 + (fbm(u, v, 96, 3) - .5) * .6) * 255; return [g, g, g]; }) }; }
function speckleTex() { return { roughnessMap: canvasTex(256, (u, v) => { const g = clamp01(1 + (fbm(u, v, 64, 2) - .5) * .3) * 255; return [g, g, g]; }) }; }
` : ''}
/* ---- 赋材质 ---- */
function materialFor(spec) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.color),
    roughness: spec.roughness, metalness: spec.metalness,
    clearcoat: spec.clearcoat || 0, clearcoatRoughness: spec.clearcoatRoughness ?? .1,
    ior: spec.ior ?? 1.5, transmission: spec.transmission || 0,
    thickness: spec.thickness || 0, anisotropy: spec.anisotropy || 0,
  });
  const s = spec.textureScale || 1;
  const preset = spec.preset || '';
  let ts = null;
  if (preset.startsWith('wood')) ts = woodTex(preset);
  else if (/brushed/.test(preset)) ts = brushedTex();
  else if (/^(abs-|alu-anodized|alu-sand)/.test(preset)) ts = speckleTex();
  if (ts) for (const [k, t] of Object.entries(ts)) { t.repeat.set(s * (k === 'roughnessMap' ? 2 : 1), s * (k === 'roughnessMap' ? 2 : 1)); m[k] = t; }
  return m;
}

/* ---- 装载 + 归一化（居中 / 最长边 2 / OBJ·STL 的 Z-up 转正） ---- */
${loadCall}
const root = new THREE.Group();
root.add(model);
if ('${config.model.format}' === 'obj') {
  const b = new THREE.Box3().setFromObject(model), s = b.getSize(new THREE.Vector3());
  if (s.z < s.y && s.z < s.x) model.rotation.x = -Math.PI / 2;
}
const box = new THREE.Box3().setFromObject(model);
const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
model.position.sub(center);
root.scale.setScalar(2 / (Math.max(size.x, size.y, size.z) || 1));
root.traverse(o => {
  if (!o.isMesh) return;
  o.castShadow = o.receiveShadow = true;
  const spec = PARTS[o.name];
  if (!spec) return;
  o.visible = spec.visible !== false;
  o.material = materialFor(spec);
});
scene.add(root);
const gbox = new THREE.Box3().setFromObject(root);
ground.position.y = gbox.min.y - .002;

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
`;
}

function woodPalette(id) {
  const map = {
    'wood-walnut': { light: '#8a6a4e', dark: '#4e3826', rings: 7 },
    'wood-oak': { light: '#c9a877', dark: '#9c7c52', rings: 6 },
    'wood-cherry': { light: '#a9683f', dark: '#7a4526', rings: 8 },
    'wood-teak': { light: '#b08a52', dark: '#85643a', rings: 6 },
    'wood-ash': { light: '#d8c6a4', dark: '#b09a74', rings: 5 },
    'wood-ebony': { light: '#4a3a2e', dark: '#241b14', rings: 9 },
  };
  return map[id] || map['wood-walnut'];
}

/* ---------- 独立查看器 HTML（GLB base64 内嵌，双击即看） ---------- */
export function buildViewerHTML(glbBase64, config) {
  const L = config.lighting;
  const title = config.model.name || '模型';
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · MaterialKit 查看器</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: ${L.bg}; }
  canvas { display: block; }
  .cap { position: fixed; left: 14px; bottom: 14px; padding: 6px 14px; border-radius: 999px;
    background: rgba(20,23,27,.55); color: #eef1f5; font: 12px/1.4 "OPPO Sans","MiSans",system-ui,sans-serif;
    backdrop-filter: blur(10px); letter-spacing: .04em; }
  .cap b { font-weight: 650; }
  .load { position: fixed; left: 50%; top: 50%; transform: translate(-50%,-50%);
    color: #98a2ad; font: 13px "OPPO Sans","MiSans",system-ui,sans-serif; }
</style>
<script type="importmap">{"imports":{
  "three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js",
  "three/addons/":"https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/"
}}<\/script>
</head>
<body>
<div class="load" id="load">载入模型…</div>
<div class="cap"><b>${title}</b> · MaterialKit</div>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const GLB_BASE64 = '${glbBase64}';
const LIGHTING = ${JSON.stringify(L)};
const CAMERA = ${JSON.stringify(config.camera)};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = LIGHTING.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(LIGHTING.bg);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .01, 200);
camera.position.fromArray(CAMERA.position);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.fromArray(CAMERA.target);
controls.enableDamping = true;
controls.autoRotate = LIGHTING.autoRotate;
controls.autoRotateSpeed = 1.1;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = LIGHTING.envIntensity;
scene.environmentRotation.y = LIGHTING.envRotation * Math.PI / 180;

const R = 5, az = LIGHTING.keyAzimuth * Math.PI / 180, el = LIGHTING.keyElevation * Math.PI / 180;
const key = new THREE.DirectionalLight(LIGHTING.keyColor, LIGHTING.keyIntensity);
key.position.set(R * Math.cos(el) * Math.sin(az), R * Math.sin(el), R * Math.cos(el) * Math.cos(az));
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = key.shadow.camera.bottom = -3;
key.shadow.camera.right = key.shadow.camera.top = 3;
key.shadow.normalBias = .02;
const fill = new THREE.DirectionalLight(0xdfe8ff, LIGHTING.fillIntensity);
fill.position.set(-3.5, 1.8, 3);
const rim = new THREE.DirectionalLight(0xe8f4ff, LIGHTING.rimIntensity);
rim.position.set(-1.5, 3, -5);
scene.add(key, key.target, fill, rim);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .3 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -1.02;
ground.receiveShadow = true;
ground.visible = LIGHTING.ground;
scene.add(ground);

const bin = atob(GLB_BASE64);
const buf = new Uint8Array(bin.length);
for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
new GLTFLoader().parse(buf.buffer, '', gltf => {
  gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  scene.add(gltf.scene);
  const gbox = new THREE.Box3().setFromObject(gltf.scene);
  ground.position.y = gbox.min.y - .002;
  document.getElementById('load').remove();
}, err => { document.getElementById('load').textContent = '模型解析失败：' + err.message; });

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
<\/script>
</body>
</html>
`;
}