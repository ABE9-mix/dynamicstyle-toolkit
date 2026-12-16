/* ============================================================
   MaterialKit · 主接线
   启动 / 主题 / 导入 / 零件列表 / 选择集(Shift 多选) / 历史栈(Ctrl+Z)
   材质赋予(左键选中 / 右击浮动面板) / 光照 / 调试 / 导出 / 预览模式
   ============================================================ */
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { Viewer, LIGHT_PRESETS, FX_DEFAULTS } from './viewer.js';
import { buildDebug } from './debug.js';
import { PRESETS, CATS, WHITE, presetById, presetHex, makeMaterial, applyTexTransform, renderThumbs, DEMO_SCHEME } from './materials.js';
import { exportGLB, buildConfig, buildSnippet, buildViewerHTML, bufToBase64, downloadBlob, downloadText, downloadDataURL } from './exporters.js';
import { el, icon, slider, toggle, colorRow, toast, copyText } from './ui.js';

const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const PREVIEW = q.get('preview') === '1';
const BG_PARAM = q.get('bg');
const THEME_KEY = 'dst:theme';

/* ---------------- 主题 ---------------- */
function currentTheme() { return document.documentElement.dataset.theme || 'dark'; }
function defaultBg() { return BG_PARAM || (currentTheme() === 'dark' ? '#1b2129' : '#eceae6'); }
function applyTheme(t, persist = true) {
  document.documentElement.dataset.theme = t;
  if (persist) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} }
}
(function initTheme() {
  const qt = q.get('theme');
  let t = (qt === 'dark' || qt === 'light') ? qt : null;
  if (!t) { try { t = localStorage.getItem(THEME_KEY); } catch (e) {} }
  if (!t) t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  applyTheme(t, false);
})();

/* ---------------- 状态 ---------------- */
const state = {
  lighting: { ...LIGHT_PRESETS.studio, preset: 'studio', ground: true, autoRotate: false, bg: defaultBg() },
  fx: { ...FX_DEFAULTS },
  sel: [],            // 选择集（Shift 多选）
  highlight: true,    // 右击打开面板时不上强调色
  lastPreset: null,
  thumbs: new Map(),
  bgCustom: !!BG_PARAM,
};

let viewer;
try {
  viewer = new Viewer($('stage'));
} catch (e) {
  $('empty').classList.add('on');
  $('empty').querySelector('.t').textContent = '当前环境不支持 WebGL';
  throw e;
}
viewer.setLighting(state.lighting);

/* ---------------- 历史栈（Ctrl+Z / Ctrl+Shift+Z） ---------------- */
const history = { stack: [], idx: -1, limit: 100 };
function snap(parts) {
  return parts.map(p => ({
    p,
    preset: p.mesh.material.userData.mat.preset,
    params: { ...p.mesh.material.userData.mat },
    visible: p.visible,
  }));
}
function restore(s) {
  for (const r of s) {
    const old = r.p.mesh.material;
    for (const k of ['map', 'bumpMap', 'roughnessMap']) if (old[k]) old[k].dispose();
    old.dispose();
    r.p.mesh.material = makeMaterial(presetById(r.preset) || WHITE, r.params);
    r.p.visible = r.visible;
    r.p.mesh.visible = r.visible;
  }
  viewer.setSelected(state.sel, state.highlight);
  refreshParts(); refreshPanels();
}
function pushHistory(label, before, after) {
  history.stack.length = history.idx + 1;
  history.stack.push({ label, undo: () => restore(before), redo: () => restore(after) });
  if (history.stack.length > history.limit) history.stack.shift();
  history.idx = history.stack.length - 1;
  syncUndoBtns();
}
function undo() {
  if (history.idx < 0) { toast('没有可撤销的操作'); return; }
  const e = history.stack[history.idx];
  e.undo(); history.idx--; syncUndoBtns();
  toast('撤销：' + e.label);
}
function redo() {
  if (history.idx >= history.stack.length - 1) { toast('没有可重做的操作'); return; }
  history.idx++;
  history.stack[history.idx].redo(); syncUndoBtns();
  toast('重做：' + history.stack[history.idx].label);
}
function syncUndoBtns() {
  const u = $('btn-undo'), r = $('btn-redo');
  if (!u) return;
  u.disabled = history.idx < 0;
  r.disabled = history.idx >= history.stack.length - 1;
  u.style.opacity = u.disabled ? .4 : 1;
  r.style.opacity = r.disabled ? .4 : 1;
}

/* ---------------- 选择集 ---------------- */
function setSel(parts, highlight = true) {
  state.sel = parts;
  state.highlight = highlight;
  viewer.setSelected(parts, highlight);
  refreshParts(); refreshPanels();
}
function toggleSel(p, highlight = true) {
  const i = state.sel.indexOf(p);
  const next = i >= 0 ? state.sel.filter(x => x !== p) : [...state.sel, p];
  setSel(next, highlight);
}
const primary = () => state.sel[0] || null;

/* ---------------- 零件列表 ---------------- */
function refreshParts() {
  const list = $('parts-list');
  list.innerHTML = '';
  $('part-count').textContent = viewer.parts.length;
  for (const p of viewer.parts) {
    const row = el('div', 'part' + (state.sel.includes(p) ? ' sel' : '') + (p.visible ? '' : ' off'));
    row.dataset.name = p.name;
    const eye = el('button', 'icon-btn eye');
    eye.type = 'button';
    eye.title = p.visible ? '隐藏' : '显示';
    eye.setAttribute('aria-label', (p.visible ? '隐藏 ' : '显示 ') + p.name);
    eye.append(icon(p.visible ? 'eye' : 'eye-off'));
    eye.addEventListener('click', e => {
      e.stopPropagation();
      const before = snap([p]);
      p.visible = !p.visible; p.mesh.visible = p.visible;
      pushHistory((p.visible ? '显示 ' : '隐藏 ') + p.name, before, snap([p]));
      refreshParts();
    });
    const nm = el('span', 'nm', p.name);
    nm.title = p.name;
    const sw = el('span', 'sw');
    sw.style.background = '#' + p.mesh.material.color.clone().convertLinearToSRGB().getHexString();
    const tris = el('span', 'tris', p.tris >= 1000 ? (p.tris / 1000).toFixed(1) + 'k' : String(p.tris));
    const ops = el('span', 'ops');
    const iso = el('button', 'icon-btn');
    iso.type = 'button'; iso.title = '隔离 / 取消隔离';
    iso.append(icon('maximize'));
    iso.addEventListener('click', e => { e.stopPropagation(); isolate(p); });
    const rst = el('button', 'icon-btn');
    rst.type = 'button'; rst.title = '重置为白模';
    rst.append(icon('rotate-ccw'));
    rst.addEventListener('click', e => {
      e.stopPropagation();
      const before = snap([p]);
      assignRaw([p], WHITE);
      pushHistory('重置 ' + p.name, before, snap([p]));
      refreshParts(); refreshPanels();
      toast('已重置为白模：' + p.name);
    });
    ops.append(iso, rst);
    row.append(eye, nm, sw, tris, ops);
    row.addEventListener('click', e => { e.shiftKey ? toggleSel(p) : setSel([p]); });
    row.addEventListener('contextmenu', e => { e.preventDefault(); openCtx(p, e); });
    list.append(row);
  }
  refreshStats();
}

function isolate(p) {
  const before = snap(viewer.parts);
  const othersHidden = viewer.parts.every(o => o === p || !o.visible);
  for (const o of viewer.parts) {
    o.visible = othersHidden ? true : o === p;
    o.mesh.visible = o.visible;
  }
  pushHistory(othersHidden ? '显示全部' : '隔离 ' + p.name, before, snap(viewer.parts));
  refreshParts();
  toast(othersHidden ? '已显示全部零件' : '已隔离：' + p.name);
}
function showAll() {
  const before = snap(viewer.parts);
  for (const o of viewer.parts) { o.visible = true; o.mesh.visible = true; }
  pushHistory('显示全部', before, snap(viewer.parts));
  refreshParts();
}
function refreshStats() {
  const s = $('stats');
  s.innerHTML = '';
  s.append(el('b', null, viewer.modelName || '—'));
  s.append(document.createTextNode(` ${viewer.parts.length} 零件 · ${viewer.trisTotal.toLocaleString()} 面`));
}

/* ---------------- 选中信息头 ---------------- */
function refreshSelHeads() {
  for (const id of ['sel-head', 'ctx-head']) {
    const head = $(id);
    if (!head) continue;
    head.innerHTML = '';
    if (state.sel.length === 1) {
      const p = primary();
      const sw = el('span', 'sw');
      sw.style.background = '#' + p.mesh.material.color.clone().convertLinearToSRGB().getHexString();
      head.append(sw, el('span', 'nm', p.name));
      const pr = presetById(p.mesh.material.userData.mat.preset);
      head.append(el('span', 'hint', pr ? pr.zh : ''));
    } else if (state.sel.length > 1) {
      head.append(el('span', 'nm', `${state.sel.length} 个零件`));
      head.append(el('span', 'hint', 'Shift 点击增减'));
    } else {
      head.append(el('span', 'hint', '未选中 · 左键选中 / 右击材质面板 / Shift 多选'));
    }
  }
}

/* ---------------- 材质赋予 ---------------- */
function assignRaw(parts, preset, ov = {}) {
  for (const p of parts) {
    const old = p.mesh.material;
    for (const k of ['map', 'bumpMap', 'roughnessMap']) if (old[k]) old[k].dispose();
    old.dispose();
    p.mesh.material = makeMaterial(preset, ov);
  }
  viewer.setSelected(state.sel, state.highlight);
}
function applyPreset(preset) {
  if (!state.sel.length) { toast('先选零件：左键 / 右击 / Shift 多选'); return; }
  const before = snap(state.sel);
  state.lastPreset = preset;
  assignRaw(state.sel, preset);
  pushHistory(`赋「${preset.zh}」×${state.sel.length}`, before, snap(state.sel));
  refreshParts(); refreshPanels();
  toast(`已赋予「${preset.zh}」→ ${state.sel.length} 个零件`);
}
function applyAll() {
  const preset = state.lastPreset || (primary() && presetById(primary().mesh.material.userData.mat.preset));
  if (!preset) { toast('先点一个材质预设'); return; }
  const before = snap(viewer.parts);
  assignRaw(viewer.parts, preset);
  pushHistory(`「${preset.zh}」应用全部`, before, snap(viewer.parts));
  refreshParts(); refreshPanels();
  toast(`「${preset.zh}」已应用到 ${viewer.parts.length} 个零件`);
}

/* ---------------- 微调（作用于整个选择集） ---------------- */
function buildTuneInto(body) {
  body.innerHTML = '';
  if (!state.sel.length) { body.append(el('div', 'note', '选中零件后可微调颜色 / 粗糙度 / 金属度 / 清漆 / 纹理缩放 / 纹理旋转。')); return; }
  const p = primary();
  const m = p.mesh.material;
  const mat = m.userData.mat;
  const preset = presetById(mat.preset) || WHITE;
  let before = null;
  const start = () => { before = snap(state.sel); };
  const commit = label => { if (before) { pushHistory(label, before, snap(state.sel)); before = null; } };
  const each = fn => { for (const s of state.sel) fn(s.mesh.material, s.mesh.material.userData.mat, presetById(s.mesh.material.userData.mat.preset) || WHITE); };

  body.append(colorRow({
    label: '颜色', value: mat.color,
    onChange: hex => each(mm => { mm.color.set(hex); mm.userData.mat.color = hex; }),
    onCommit: () => { commit('改颜色'); refreshParts(); refreshSelHeads(); },
  }).root);
  const mk = (label, key, min, max, step) => slider({
    label, min, max, step, value: mat[key],
    onStart: start,
    onInput: v => each(mm => { mm[key] = v; mm.userData.mat[key] = v; }),
    onCommit: () => commit('调' + label),
  }).root;
  body.append(mk('粗糙度', 'roughness', 0, 1, .01));
  body.append(mk('金属度', 'metalness', 0, 1, .01));
  body.append(mk('清漆', 'clearcoat', 0, 1, .01));
  body.append(slider({
    label: '纹理缩放', min: .25, max: 4, step: .05, value: mat.textureScale,
    onStart: start,
    onInput: v => each((mm, mt, pr) => { mt.textureScale = v; applyTexTransform(mm, pr, v, mt.textureRotation); }),
    onCommit: () => commit('调纹理缩放'),
  }).root);
  body.append(slider({
    label: '纹理旋转', unit: '°', min: 0, max: 360, step: 1, value: mat.textureRotation,
    onStart: start,
    onInput: v => each((mm, mt, pr) => { mt.textureRotation = v; applyTexTransform(mm, pr, mt.textureScale, v); }),
    onCommit: () => commit('调纹理旋转'),
  }).root);
  const reset = el('button', 'mini');
  reset.type = 'button'; reset.append(icon('rotate-ccw'), document.createTextNode('重置为白模'));
  reset.addEventListener('click', () => {
    const before2 = snap(state.sel);
    assignRaw(state.sel, WHITE);
    pushHistory('重置 ×' + state.sel.length, before2, snap(state.sel));
    refreshParts(); refreshPanels();
  });
  body.append(reset);
  body.append(el('div', 'note', preset.src));
}

/* ---------------- 材质面板工厂（右栏 + 右击浮层共用） ---------------- */
const panels = [];
function createMatPanel(host) {
  host.innerHTML = '';
  let cat = 'all';
  const chips = el('div', 'chips');
  const grid = el('div', 'mat-grid');
  const applyBtn = el('button', 'mini');
  applyBtn.type = 'button'; applyBtn.style.alignSelf = 'flex-start';
  applyBtn.append(icon('layers'), document.createTextNode('应用到全部零件'));
  applyBtn.addEventListener('click', applyAll);
  const acc = el('div', 'acc open');
  const accHead = el('div', 'acc-head');
  accHead.append(icon('chevron-down'), el('span', 'grow', '微调'), el('span', 'en', 'FINE-TUNE'));
  accHead.querySelector('.en').style.cssText = 'font-family:var(--mono);font-size:12px;letter-spacing:.14em;color:var(--dim)';
  accHead.addEventListener('click', () => acc.classList.toggle('open'));
  const tuneBody = el('div', 'acc-body');
  acc.append(accHead, tuneBody);
  host.append(chips, grid, applyBtn, acc);

  function buildCats() {
    chips.innerHTML = '';
    for (const c of CATS) {
      const chip = el('button', 'chip' + (c.id === cat ? ' on' : ''), c.zh);
      chip.type = 'button';
      chip.addEventListener('click', () => { cat = c.id; buildCats(); buildGrid(); });
      chips.append(chip);
    }
  }
  function buildGrid() {
    grid.innerHTML = '';
    for (const p of PRESETS.filter(p => cat === 'all' || p.cat === cat)) {
      const b = el('button', 'mat');
      b.type = 'button'; b.dataset.id = p.id;
      b.title = `${p.zh} · ${p.src}`;
      const img = el('img', 'mat-thumb');
      img.alt = ''; img.loading = 'lazy';
      img.src = state.thumbs.get(p.id) || '';
      b.append(img, el('span', 'mat-nm', p.zh));
      b.addEventListener('click', () => applyPreset(p));
      grid.append(b);
    }
    mark();
  }
  function mark() {
    const cur = primary() ? primary().mesh.material.userData.mat.preset : null;
    grid.querySelectorAll('.mat').forEach(b => b.classList.toggle('on', b.dataset.id === cur));
  }
  function refresh() { mark(); buildTuneInto(tuneBody); }
  buildCats(); buildGrid();
  const panel = { refresh, rebuildGrid: buildGrid };
  panels.push(panel);
  return panel;
}
function refreshPanels() { refreshSelHeads(); panels.forEach(p => p.refresh()); }

/* ---------------- 右击浮动材质面板 ---------------- */
function openCtx(p, e) {
  if (e.shiftKey) toggleSel(p, false);
  else if (!state.sel.includes(p)) setSel([p], false);   // 右击未选中件 → 单选
  else { state.highlight = false; viewer.setSelected(state.sel, false); refreshPanels(); }  // 右击已选中件 → 保留多选
  const ctx = $('ctx-panel');
  ctx.classList.remove('hidden');
  const w = 272, h = Math.min(ctx.offsetHeight || 480, innerHeight * .72);
  ctx.style.left = Math.max(8, Math.min(e.clientX, innerWidth - w - 8)) + 'px';
  ctx.style.top = Math.max(8, Math.min(e.clientY, innerHeight - h - 8)) + 'px';
  refreshPanels();
}
function closeCtx() { $('ctx-panel').classList.add('hidden'); }

/* ---------------- 光照面板 ---------------- */
const lightSliders = {};
let lightToggles = {};
let bgColorRow = null;
function buildLightFields() {
  const box = $('light-fields');
  const defs = [
    ['envIntensity', '环境强度', '', 0, 2, .01],
    ['envRotation', '环境旋转', '°', -180, 180, 1],
    ['keyIntensity', '主光强度', '', 0, 5, .05],
    ['keyAzimuth', '主光方位', '°', -180, 180, 1],
    ['keyElevation', '主光高度', '°', 5, 85, 1],
    ['fillIntensity', '补光', '', 0, 2, .05],
    ['rimIntensity', '轮廓光', '', 0, 4, .05],
    ['exposure', '曝光', '', .3, 2, .01],
  ];
  for (const [key, label, unit, min, max, step] of defs) {
    const s = slider({ label, unit, min, max, step, value: state.lighting[key],
      onInput: v => { state.lighting[key] = v; state.lighting.preset = null; viewer.setLighting(state.lighting); markLightPresets(); } });
    lightSliders[key] = s;
    box.append(s.root);
  }
  const tg = $('light-toggles');
  lightToggles.ground = toggle({ label: '地面投影', value: state.lighting.ground,
    onChange: v => { state.lighting.ground = v; viewer.setLighting(state.lighting); } });
  lightToggles.autoRotate = toggle({ label: '自动旋转', value: state.lighting.autoRotate,
    onChange: v => setRotate(v) });
  tg.append(lightToggles.ground.root, lightToggles.autoRotate.root);
  bgColorRow = colorRow({ label: '背景色', value: state.lighting.bg,
    onChange: hex => { state.lighting.bg = hex; state.bgCustom = true; viewer.setBackground(hex); } });
  $('light-bg').append(bgColorRow.root);
}
function markLightPresets() {
  document.querySelectorAll('#light-presets .chip').forEach(c => c.classList.toggle('on', c.dataset.id === state.lighting.preset));
}
function setLightPreset(id) {
  Object.assign(state.lighting, LIGHT_PRESETS[id], { preset: id });
  for (const k in lightSliders) lightSliders[k].set(state.lighting[k]);
  viewer.setLighting(state.lighting);
  markLightPresets();
}
function setRotate(v) {
  state.lighting.autoRotate = v;
  viewer.controls.autoRotate = v;
  $('btn-rotate').classList.toggle('on', v);
  if (lightToggles.autoRotate) lightToggles.autoRotate.set(v);
}

/* ---------------- 模型装载 ---------------- */
async function loadDemo() {
  $('loading').classList.add('on');
  try {
    const t0 = performance.now();
    const resp = await fetch('assets/amplifier.obj');
    const text = await resp.text();
    viewer.timing.modelBytes = +resp.headers.get('content-length') || new Blob([text]).size;
    const model = new OBJLoader().parse(text);
    viewer.loadModel(model, 'obj', '功放.obj');
    viewer.timing.parseMs = performance.now() - t0;
    viewer.bench();
    for (const p of viewer.parts) {
      const id = DEMO_SCHEME[p.name];
      if (id) {
        const old = p.mesh.material; old.dispose();
        p.mesh.material = makeMaterial(presetById(id));
      }
    }
    history.stack.length = 0; history.idx = -1; syncUndoBtns();
    setSel([], true);
    $('empty').classList.remove('on');
  } catch (e) {
    console.error(e);
    toast('示例模型载入失败：' + e.message);
  }
  $('loading').classList.remove('on');
}

async function handleFiles(files) {
  const file = [...files].find(f => /\.(obj|glb|gltf|stl)$/i.test(f.name));
  if (!file) { toast('支持 .obj / .glb / .gltf / .stl'); return; }
  const ext = file.name.split('.').pop().toLowerCase();
  $('loading').classList.add('on');
  try {
    let model;
    const t0 = performance.now();
    if (ext === 'obj') {
      model = new OBJLoader().parse(await file.text());
    } else if (ext === 'stl') {
      const geom = new STLLoader().parse(await file.arrayBuffer());
      model = new THREE.Mesh(geom, new THREE.MeshStandardMaterial());
      model.name = file.name.replace(/\.stl$/i, '');
    } else {
      const gltf = await new GLTFLoader().parseAsync(await file.arrayBuffer(), '');
      model = gltf.scene;
    }
    viewer.loadModel(model, ext === 'gltf' ? 'glb' : ext, file.name);
    viewer.timing.parseMs = performance.now() - t0;
    viewer.timing.modelBytes = file.size;
    viewer.bench();
    history.stack.length = 0; history.idx = -1; syncUndoBtns();
    state.lastPreset = null;
    setSel([], true);
    $('empty').classList.remove('on');
    toast(`已导入 ${file.name} · ${viewer.parts.length} 个零件`);
  } catch (e) {
    console.error(e);
    toast(ext === 'gltf' ? '解析失败：.gltf 需自包含，建议用 .glb' : '解析失败：' + e.message);
  }
  $('loading').classList.remove('on');
}

/* ---------------- 导出 ---------------- */
const baseName = () => (viewer.modelName || 'model').replace(/\.[^.]+$/, '');
async function doExportGLB() {
  $('loading').classList.add('on');
  try {
    const buf = await exportGLB(viewer);
    downloadBlob(new Blob([buf], { type: 'model/gltf-binary' }), baseName() + '.glb');
    toast('已导出 GLB · 材质已烘焙，可直接加载');
  } catch (e) { console.error(e); toast('GLB 导出失败：' + e.message); }
  viewer.setSelected(state.sel, state.highlight);
  $('loading').classList.remove('on');
}
function doExportJSON() {
  const config = buildConfig(viewer, state.lighting, state.fx);
  downloadText(JSON.stringify(config, null, 2), baseName() + '.materialkit.json', 'application/json');
  toast('已导出材质 JSON 配置');
}
function doExportCode() {
  const config = buildConfig(viewer, state.lighting, state.fx);
  const code = buildSnippet(config);
  $('code-pre').textContent = code;
  $('code-modal').classList.remove('hidden');
  $('btn-code-copy').onclick = async () => { toast(await copyText(code) ? '代码已复制' : '复制失败，请手动选择'); };
  $('btn-code-dl').onclick = () => { downloadText(code, baseName() + '.materialkit.js', 'text/javascript'); toast('已下载 .js 片段'); };
}
async function doExportViewer() {
  $('loading').classList.add('on');
  try {
    const buf = await exportGLB(viewer);
    const config = buildConfig(viewer, state.lighting, state.fx);
    const html = buildViewerHTML(bufToBase64(buf), config);
    downloadText(html, baseName() + '.viewer.html', 'text/html');
    toast('已导出独立查看器 · 双击即看');
  } catch (e) { console.error(e); toast('查看器导出失败：' + e.message); }
  viewer.setSelected(state.sel, state.highlight);
  $('loading').classList.remove('on');
}
function doSnapshot() {
  downloadDataURL(viewer.screenshot(), baseName() + '.png');
  toast('已保存 PNG 快照');
}

/* ---------------- UI 组装 ---------------- */
let uiReady = false;
function buildUI() {
  $('btn-import').append(icon('upload'), document.createTextNode('导入模型'));
  $('btn-import').addEventListener('click', () => $('file-input').click());
  $('file-input').addEventListener('change', e => { handleFiles(e.target.files); e.target.value = ''; });
  $('btn-demo').append(icon('rotate-ccw'), document.createTextNode('示例'));
  $('btn-demo').addEventListener('click', loadDemo);
  $('btn-rotate').append(icon('play'), document.createTextNode('旋转'));
  $('btn-rotate').addEventListener('click', () => setRotate(!state.lighting.autoRotate));
  $('btn-snap').append(icon('image'), document.createTextNode('快照'));
  $('btn-snap').addEventListener('click', doSnapshot);
  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);
  syncUndoBtns();
  const themeBtn = $('btn-theme');
  const paintTheme = () => { themeBtn.innerHTML = ''; themeBtn.append(icon(currentTheme() === 'dark' ? 'sun' : 'moon')); themeBtn.title = currentTheme() === 'dark' ? '切换浅色' : '切换深色'; };
  paintTheme();
  themeBtn.addEventListener('click', () => {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    paintTheme();
    if (!state.bgCustom) { state.lighting.bg = defaultBg(); viewer.setBackground(state.lighting.bg); bgColorRow.set(state.lighting.bg); }
  });

  const wireCollapse = (panelId, railId, btnId) => {
    const panel = $(panelId), rail = $(railId);
    $(btnId).addEventListener('click', () => { panel.classList.add('hidden'); rail.classList.add('on'); });
    rail.addEventListener('click', () => { panel.classList.remove('hidden'); rail.classList.remove('on'); });
  };
  wireCollapse('parts-panel', 'rail-parts', 'btn-parts-collapse');
  wireCollapse('studio-panel', 'rail-studio', 'btn-studio-collapse');
  $('btn-show-all').append(icon('eye'));
  $('btn-show-all').title = '全部显示';
  $('btn-show-all').addEventListener('click', showAll);

  document.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn').forEach(x => x.classList.toggle('on', x === b));
    $('pane-mat').classList.toggle('on', b.dataset.tab === 'mat');
    $('pane-light').classList.toggle('on', b.dataset.tab === 'light');
    $('pane-dbg').classList.toggle('on', b.dataset.tab === 'dbg');
  }));

  createMatPanel($('mat-host'));
  createMatPanel($('ctx-body'));
  $('btn-ctx-close').addEventListener('click', closeCtx);

  const lp = $('light-presets');
  for (const id in LIGHT_PRESETS) {
    const chip = el('button', 'chip' + (id === state.lighting.preset ? ' on' : ''), LIGHT_PRESETS[id].zh);
    chip.type = 'button'; chip.dataset.id = id;
    chip.addEventListener('click', () => setLightPreset(id));
    lp.append(chip);
  }
  buildLightFields();
  buildDebug(viewer, state);

  $('act-glb').append(icon('download'), document.createTextNode('GLB'));
  $('act-glb').addEventListener('click', doExportGLB);
  $('act-json').append(icon('download'), document.createTextNode('JSON'));
  $('act-json').addEventListener('click', doExportJSON);
  $('act-code').append(icon('copy'), document.createTextNode('代码'));
  $('act-code').addEventListener('click', doExportCode);
  $('act-viewer').append(icon('file'), document.createTextNode('查看器'));
  $('act-viewer').addEventListener('click', doExportViewer);
  $('act-png').append(icon('image'), document.createTextNode('PNG'));
  $('act-png').addEventListener('click', doSnapshot);

  $('btn-code-close').append(icon('x'));
  $('btn-code-close').addEventListener('click', () => $('code-modal').classList.add('hidden'));
  $('btn-code-copy').append(icon('copy'), document.createTextNode('复制'));
  $('btn-code-dl').append(icon('download'), document.createTextNode('.js'));

  /* 画面拾取：左键选中 / Shift 多选 / 右击材质面板（无强调色） */
  let downX = 0, downY = 0;
  viewer.canvas.addEventListener('pointerdown', e => {
    downX = e.clientX; downY = e.clientY;
    if (e.button === 0) closeCtx();
  });
  viewer.canvas.addEventListener('pointerup', e => {
    if (e.button !== 0 || Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
    const p = viewer.pick(e.clientX, e.clientY);
    if (!p) { setSel([], true); return; }
    e.shiftKey ? toggleSel(p) : setSel([p]);
  });
  viewer.canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    const p = viewer.pick(e.clientX, e.clientY);
    if (p) openCtx(p, e);
    else closeCtx();
  });

  const drop = $('drop');
  addEventListener('dragenter', e => { e.preventDefault(); drop.classList.add('on'); });
  addEventListener('dragover', e => e.preventDefault());
  addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('on'); });
  addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('on'); handleFiles(e.dataTransfer.files); });

  addEventListener('keydown', e => {
    const tag = e.target.tagName;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 'z' || e.key === 'Z')) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      e.preventDefault();
      e.shiftKey ? redo() : undo();
      return;
    }
    if (mod && (e.key === 'y' || e.key === 'Y')) { if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return; e.preventDefault(); redo(); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
    if (e.code === 'Space') { e.preventDefault(); setRotate(!state.lighting.autoRotate); }
    else if (e.key === 'f' || e.key === 'F') viewer.fit();
    else if (e.key === 'Escape') {
      if (!$('code-modal').classList.contains('hidden')) $('code-modal').classList.add('hidden');
      else if (!$('ctx-panel').classList.contains('hidden')) closeCtx();
      else setSel([], true);
    }
  });

  uiReady = true;
}

/* ---------------- 启动 ---------------- */
(async function boot() {
  if (PREVIEW) {
    document.body.classList.add('preview-mode');
    viewer.controls.enabled = false;
    state.lighting.autoRotate = true;
    viewer.setFx({ gtao: false, bloom: false, dof: false, aa: 'off' });
    viewer.setLighting(state.lighting);
    await loadDemo();
    return;
  }
  buildUI();
  await loadDemo();                      /* 先让模型上屏（首帧不再等 2.2s 的材质球缩略图） */
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  state.thumbs = await renderThumbs();   /* 材质球缩略图后补 */
  panels.forEach(p => p.rebuildGrid());
})();

/* 程序化入口 */
window.MaterialKit = {
  viewer, state, PRESETS, LIGHT_PRESETS, presetById, makeMaterial,
  exportGLB, buildConfig, buildSnippet, buildViewerHTML, bufToBase64,
  undo, redo, history, setSel,
};