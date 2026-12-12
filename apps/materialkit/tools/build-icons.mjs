/* 生成 assets/icons.svg 雪碧图：
   ff-icons rounded 免费核心（MIT）+ 按官方规则补画的 6 个图标。
   用法：node apps/materialkit/tools/build-icons.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FF = 'C:/Users/ABE9/.dsh/skills/ff-icons/assets/rounded';

const fromFF = [
  'rotate-ccw', 'maximize', 'image', 'sun', 'moon', 'copy', 'x',
  'chevron-down', 'palette', 'lightbulb', 'sliders-horizontal',
  'panel-left', 'play', 'pause', 'check', 'file', 'arrow-left',
];

/* 补画：24 网格、单描边不填充、圆角端点（rounded）、部件间距 ≥3、
   圆 20 方 18 光学尺寸。路径风格对齐 ff 现有素材。 */
const custom = {
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M2.5 12S6 5.5 12 5.5c1.6 0 3 .4 4.2 1.1M21.5 12S18 18.5 12 18.5c-1.6 0-3-.4-4.2-1.1"/><path d="M4 4l16 16"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  upload: '<path d="M12 13.5V3"/><path d="M7.5 7.5L12 3l4.5 4.5"/><path d="M3 16.5V18a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-1.5"/>',
  download: '<path d="M12 3v10.5"/><path d="M7.5 9L12 13.5 16.5 9"/><path d="M3 16.5V18a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3v-1.5"/>',
  cube: '<path d="M12 2.5l8 4.5v10l-8 4.5-8-4.5V7l8-4.5z"/><path d="M4 7l8 4.5L20 7"/><path d="M12 11.5v10"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3.5 12.5L12 17l8.5-4.5"/><path d="M3.5 16.5L12 21l8.5-4.5"/>',
};

const symbols = [];
for (const name of fromFF) {
  const svg = readFileSync(join(FF, name + '.svg'), 'utf8');
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  symbols.push(`<symbol id="i-${name}" viewBox="0 0 24 24">${inner}</symbol>`);
}
for (const [name, inner] of Object.entries(custom)) {
  symbols.push(`<symbol id="i-${name}" viewBox="0 0 24 24">${inner}</symbol>`);
}

const out = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">\n${symbols.join('\n')}\n</svg>\n`;
const dest = join(here, '..', 'assets', 'icons.svg');
writeFileSync(dest, out);
console.log('icons.svg written:', symbols.length, 'symbols →', dest);