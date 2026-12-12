/* ============================================================
   MaterialKit · UI 小件（滑块 / 开关 / 色行 / 提示 / 图标）
   控件形态对齐 StyleKit 参数气泡：标签 + 定宽数值列 + 滑块
   ============================================================ */

export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function icon(name, cls = 'ic') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', 'assets/icons.svg#i-' + name);
  svg.append(use);
  return svg;
}

/* 滑块行：label + 数值输入 + 单位 + range，双向同步，轨道填充 --fill */
export function slider({ label, unit = '', min, max, step, value, onInput, onStart, onCommit }) {
  const root = el('div', 'field');
  const head = el('div', 'field-head');
  const lab = el('label', null, label);
  const wrap = el('div', 'numwrap');
  const num = el('input', 'num');
  num.type = 'number'; num.min = min; num.max = max; num.step = step;
  const un = el('span', 'unit', unit);
  wrap.append(num, un);
  head.append(lab, wrap);
  const range = document.createElement('input');
  range.type = 'range'; range.min = min; range.max = max; range.step = step;
  root.append(head, range);

  const fmt = v => step >= 1 ? String(Math.round(v)) : (+v).toFixed(step >= .1 ? 1 : 2);
  function paint(v) {
    range.style.setProperty('--fill', ((v - min) / (max - min) * 100) + '%');
  }
  function set(v, fire = false) {
    v = Math.max(min, Math.min(max, +v));
    range.value = v; num.value = fmt(v); paint(v);
    if (fire) onInput(v);
  }
  range.addEventListener('input', () => { const v = +range.value; num.value = fmt(v); paint(v); onInput(v); });
  range.addEventListener('pointerdown', () => onStart && onStart());
  range.addEventListener('focus', () => onStart && onStart());
  range.addEventListener('change', () => onCommit && onCommit(+range.value));
  num.addEventListener('change', () => { set(+num.value || min, true); onCommit && onCommit(+num.value || min); });
  set(value);
  return { root, set, get: () => +range.value };
}

export function toggle({ label, value, onChange }) {
  const root = el('div', 'field is-toggle');
  const lab = el('label', null, label);
  const sw = el('button', 'switch' + (value ? ' on' : ''));
  sw.type = 'button'; sw.setAttribute('role', 'switch');
  sw.setAttribute('aria-checked', String(!!value));
  sw.setAttribute('aria-label', label);
  root.append(lab, sw);
  let v = !!value;
  function set(nv) { v = !!nv; sw.classList.toggle('on', v); sw.setAttribute('aria-checked', String(v)); }
  sw.addEventListener('click', () => { set(!v); onChange(v); });
  return { root, set, get: () => v };
}

export function colorRow({ label, value, onChange, onCommit }) {
  const root = el('div', 'color-row');
  const lab = el('label', null, label);
  const inp = document.createElement('input');
  inp.type = 'color'; inp.value = value;
  const hex = el('span', 'color-hex', value);
  root.append(lab, inp, hex);
  inp.addEventListener('input', () => { hex.textContent = inp.value; onChange(inp.value); });
  inp.addEventListener('change', () => onCommit && onCommit(inp.value));
  return { root, set: v => { inp.value = v; hex.textContent = v; } };
}

let toastTimer = 0;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = el('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) {}
    ta.remove();
    return ok;
  }
}