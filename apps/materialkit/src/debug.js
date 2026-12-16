/* ============================================================
   MaterialKit · 调试 / 性能面板
   渲染特性开关（GI 近似 / 后处理 / 阴影 / 地面 / 调试视图）
   实时统计 + 设备分级 + 移动端帧率预估 + 网络加载瓶颈
   ============================================================ */
import { TIERS, GTAO_QUALITY } from './viewer.js';
import { el, icon, slider, toggle, copyText, toast } from './ui.js';

function select({ label, options, value, onChange }) {
  const root = el('div', 'field');
  const head = el('div', 'field-head');
  head.append(el('label', null, label));
  const sel = document.createElement('select');
  sel.className = 'full';
  for (const [v, t] of options) {
    const o = document.createElement('option');
    o.value = v; o.textContent = t;
    sel.append(o);
  }
  sel.value = value;
  sel.addEventListener('change', () => onChange(sel.value));
  root.append(head, sel);
  return { root, set: v => { sel.value = v; } };
}
function sec(title, en) {
  const d = el('div', 'dbg-sec');
  const h = el('div', 'dbg-title');
  h.append(el('span', null, title), el('span', 'en', en));
  d.append(h);
  return d;
}

export function buildDebug(viewer, state, hooks = {}) {
  const pane = document.getElementById('pane-dbg');
  pane.innerHTML = '';
  const fx = state.fx;
  const set = (k, v) => { fx[k] = v; viewer.setFx({ [k]: v }); viewer.bench(); refreshPerf(); };

  /* ---- GI 近似 ---- */
  const gi = sec('全局光照（近似）', 'GI approx');
  gi.append(toggle({ label: '环境光 IBL', value: fx.ibl, onChange: v => set('ibl', v) }).root);
  gi.append(toggle({ label: '地面反弹光', value: fx.bounce, onChange: v => set('bounce', v) }).root);
  gi.append(slider({ label: '反弹强度', min: 0, max: 1, step: .05, value: fx.bounceIntensity, onInput: v => set('bounceIntensity', v) }).root);
  gi.append(toggle({ label: '环境光遮蔽 GTAO', value: fx.gtao, onChange: v => set('gtao', v) }).root);
  gi.append(select({ label: 'GTAO 质量', value: fx.gtaoQuality, options: Object.entries(GTAO_QUALITY).map(([k, v]) => [k, v.zh]), onChange: v => set('gtaoQuality', v) }).root);
  gi.append(slider({ label: '遮蔽强度', min: 0, max: 1.5, step: .05, value: fx.gtaoIntensity, onInput: v => set('gtaoIntensity', v) }).root);
  gi.append(el('div', 'note', 'three.js 无实时真 GI；此处为 IBL 环境 + 半球反弹光 + GTAO 接触遮蔽的组合近似，可逐项开关对比。GTAO 默认关（核显上全分辨率 16 采样实测 160~200ms/帧），要 AO 就开它并选低档（半分辨率 8 采样）。'));
  pane.append(gi);

  /* ---- 后处理 ---- */
  const post = sec('后处理', 'post fx');
  post.append(toggle({ label: '泛光 Bloom', value: fx.bloom, onChange: v => set('bloom', v) }).root);
  post.append(slider({ label: '泛光强度', min: 0, max: 1, step: .05, value: fx.bloomStrength, onInput: v => set('bloomStrength', v) }).root);
  post.append(toggle({ label: '景深 DoF', value: fx.dof, onChange: v => set('dof', v) }).root);
  post.append(slider({ label: '光圈', min: 0, max: 8, step: .1, value: fx.dofAperture, onInput: v => set('dofAperture', v) }).root);
  post.append(select({ label: '抗锯齿', value: fx.aa, options: [['msaa', 'MSAA ×4'], ['fxaa', 'FXAA'], ['smaa', 'SMAA'], ['off', '关闭']], onChange: v => set('aa', v) }).root);
  post.append(select({ label: '色调映射', value: fx.toneMapping, options: [['aces', 'ACES Filmic'], ['agx', 'AgX'], ['neutral', 'Neutral'], ['reinhard', 'Reinhard'], ['linear', 'Linear']], onChange: v => set('toneMapping', v) }).root);
  pane.append(post);

  /* ---- 阴影 / 地面 / 视图 ---- */
  const sh = sec('阴影与地面', 'shadow / ground');
  sh.append(toggle({ label: '主光投影', value: fx.shadows, onChange: v => set('shadows', v) }).root);
  sh.append(select({ label: '阴影类型', value: fx.shadowType, options: [['pcf', 'PCF'], ['pcfsoft', 'PCF Soft'], ['vsm', 'VSM']], onChange: v => set('shadowType', v) }).root);
  sh.append(select({ label: '阴影分辨率', value: String(fx.shadowSize), options: [['1024', '1024²'], ['2048', '2048²'], ['4096', '4096²']], onChange: v => set('shadowSize', +v) }).root);
  sh.append(select({ label: '地面模式', value: fx.ground, options: [['disc', '柔光圆盘'], ['mirror', '镜面反射'], ['shadow', '仅阴影'], ['none', '无']], onChange: v => set('ground', v) }).root);
  sh.append(select({ label: '调试视图', value: fx.debugView, options: [['standard', '标准'], ['wireframe', '线框'], ['normal', '法线'], ['uv', 'UV 棋盘']], onChange: v => set('debugView', v) }).root);
  pane.append(sh);

  /* ---- 实时统计 ---- */
  const st = sec('实时统计', 'live stats');
  const statsBox = el('div', 'dbg-stats');
  statsBox.id = 'dbg-stats';
  st.append(statsBox);
  pane.append(st);

  /* ---- 性能预估 ---- */
  const pf = sec('性能预估', 'performance');
  const devBox = el('div', 'dbg-stats'); devBox.id = 'perf-device';
  const table = el('div', 'perf-table'); table.id = 'perf-table';
  const optBox = el('div', 'note'); optBox.id = 'perf-opt';
  const netBox = el('div', 'dbg-stats'); netBox.id = 'perf-net';
  const advice = el('ul', 'perf-advice'); advice.id = 'perf-advice';
  const copyBtn = el('button', 'mini');
  copyBtn.type = 'button'; copyBtn.append(icon('copy'), document.createTextNode('复制性能报告'));
  copyBtn.addEventListener('click', async () => {
    const report = buildReport(viewer, state);
    toast(await copyText(JSON.stringify(report, null, 2)) ? '性能报告已复制' : '复制失败');
  });
  const rebench = el('button', 'mini');
  rebench.type = 'button'; rebench.append(icon('rotate-ccw'), document.createTextNode('重新测算'));
  rebench.addEventListener('click', () => { viewer.bench(); refreshPerf(); toast('已重新测算渲染耗时'); });
  pf.append(devBox, table, optBox, netBox, advice, copyBtn, rebench);
  pf.append(el('div', 'note', '帧率为标定估算（以本机实测帧耗时 × 设备系数 × 分辨率 × 后处理倍率外推），非目标机实测；网络为 Resource Timing 实测 + 典型速率换算。'));
  pane.append(pf);

  viewer.onStats = s => { renderStats(s); refreshPerf(); };

  function renderStats(s) {
    statsBox.innerHTML = '';
    const rows = [
      ['显示 FPS', s.fps], ['渲染耗时', (s.benchMs || s.ms) + ' ms'], ['渲染 FPS', s.benchFps || '—'],
      ['DrawCalls', s.calls],
      ['三角面', s.tris.toLocaleString()], ['几何/纹理', s.geometries + ' / ' + s.textures],
      ['着色器', s.programs], ['像素比', s.pixelRatio], ['分辨率', s.width + '×' + s.height],
      ['后处理', s.post ? '开' : '关'],
    ];
    for (const [k, v] of rows) {
      const r = el('div', 'row');
      r.append(el('span', 'k', k), el('span', 'v', String(v)));
      statsBox.append(r);
    }
  }

  function refreshPerf() {
    const dev = viewer.device();
    devBox.innerHTML = '';
    devBox.append(el('div', 'row', ''));
    devBox.firstChild.append(el('span', 'k', '本机'), el('span', 'v', TIERS[dev.tier].zh));
    const gpuRow = el('div', 'row');
    gpuRow.append(el('span', 'k', 'GPU'), el('span', 'v', String(dev.gpu).slice(0, 40)));
    const cpuRow = el('div', 'row');
    cpuRow.append(el('span', 'k', '核心/内存'), el('span', 'v', dev.cores + ' / ' + dev.mem + 'GB'));
    devBox.append(gpuRow, cpuRow);

    table.innerHTML = '';
    const head = el('div', 'row head');
    head.append(el('span', 'k', '目标设备'), el('span', 'v', '预估 FPS'));
    table.append(head);
    for (const id in TIERS) {
      const e = viewer.estimate(id);
      const r = el('div', 'row' + (e.fps < 30 ? ' bad' : e.fps < 50 ? ' warn' : ''));
      r.append(el('span', 'k', TIERS[id].zh), el('span', 'v', e.fps + (e.fillBound ? ' ·填充瓶颈' : '')));
      table.append(r);
    }
    const optFx = { ...fx, gtao: false, bloom: false, dof: false, aa: 'fxaa', shadowSize: 1024, ground: 'shadow' };
    const opt = viewer.estimate('mobile-mid', { fx: optFx, width: 390, height: 844, dpr: 2 });
    optBox.textContent = `中端手机 + 移动优化配置（关 GTAO/Bloom/DoF、FXAA、阴影 1024、390×844@2x）：预估 ${opt.fps} FPS / ${opt.ms} ms`;

    const net = viewer.network();
    netBox.innerHTML = '';
    const nr = [
      ['首帧', net.firstFrameMs + ' ms'], ['模型解析', net.parseMs + ' ms'],
      ['模型体积', (net.modelBytes / 1e6).toFixed(2) + ' MB'],
      ['资源总计', (net.total / 1e6).toFixed(2) + ' MB'],
      ['下载 3G/4G', net.download['3G'] + 's / ' + net.download['4G'] + 's'],
      ['下载 5G/Wi-Fi', net.download['5G'] + 's / ' + net.download['Wi-Fi'] + 's'],
    ];
    for (const [k, v] of nr) {
      const r = el('div', 'row');
      r.append(el('span', 'k', k), el('span', 'v', String(v)));
      netBox.append(r);
    }

    advice.innerHTML = '';
    const tips = [];
    if (net.modelBytes > 2e6) tips.push('模型 >2MB：建议 DRACO/meshopt 压缩或减面后再上线');
    if (net.total > 3e6) tips.push('首包 >3MB：three.js 已自托管；导出片段用 CDN 时注意缓存');
    if (viewer.stats.textures > 24) tips.push('贴图对象偏多：合并材质 / 降贴图分辨率');
    if (viewer.stats.tris > 200000) tips.push('面数 >200k：移动端建议 LOD 或减面');
    if (fx.gtao && viewer.estimate('mobile-mid').fps < 30) tips.push('中端手机跑不动 GTAO：移动端默认关闭');
    if (viewer.stats.pixelRatio > 2) tips.push('像素比 >2：限制 dpr≤2 可显著省填充');
    if (viewer.stats.post && (viewer.stats.benchFps || viewer.stats.fps) < 45) tips.push('本机后处理下 <45FPS：降分辨率或关 DoF/Bloom');
    if (!tips.length) tips.push('当前配置无明显瓶颈');
    for (const t of tips) advice.append(el('li', null, t));
  }

  function buildReport(v, s) {
    return {
      device: v.device(), stats: v.stats, fx: s.fx,
      predictions: Object.keys(TIERS).map(id => ({ tier: id, ...v.estimate(id) })),
      mobileOptimized: v.estimate('mobile-mid', { fx: { ...s.fx, gtao: false, bloom: false, dof: false, aa: 'fxaa', shadowSize: 1024, ground: 'shadow' }, width: 390, height: 844, dpr: 2 }),
      network: v.network(),
    };
  }

  viewer.bench();
  refreshPerf();
  return { refreshPerf };
}