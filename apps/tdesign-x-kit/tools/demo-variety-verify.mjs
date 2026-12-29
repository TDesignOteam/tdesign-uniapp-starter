#!/usr/bin/env node
/** demo 示例内容变化度门禁：防止用复制粘贴的同一实例填满子标题（示例"看着对齐"但内容没对齐）。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const D = path.join(ROOT, 'pages/demo');
const rows = [];
for (const c of fs.readdirSync(D)) {
  const p = path.join(D, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const tpl = (s.split('<template>')[1] || '').split('</template>')[0] || '';
  // 按 page__sub 子示例段归组：跨段复用同一属性组合是官方示例设计，只有同段复制粘贴才算退化
  const keys = [];
  let seg = 0, row = 0;
  for (const line of tpl.split('\n')) {
    if (/<text class="page__sub">/.test(line)) { seg++; row = 0; }
    // 同一子示例段内的不同行容器是官方版式的一部分，跨行复用同一组合不算复制粘贴
    if (/<view class="(?:page__row|[^"]*-example|fab-wrapper|skeleton-group)/.test(line)) row++;
    for (const m of line.matchAll(new RegExp('<t-' + c + '\\b([^>]*)>', 'g'))) {
      keys.push(seg.toString() + '|' + row.toString() + '|' + m[1].replace(/\s*custom-style="[^"]*"/, '').trim());
    }
  }
  if (!keys.length) continue;
  const uniq = new Set(keys).size;
  rows.push({ comp: c, instances: keys.length, unique: uniq, rate: +(uniq / keys.length).toFixed(3) });
}
// 官方 Layout 示例本来就是同一行内多个相同 span 的栅格单元，属于形态设计而非复制粘贴退化；
// 这两页改由 demo.variety.grid 专项对账，平均变化度只统计其余页
const GRID = new Set(['row', 'col']);
// 官方只有分组、无 desc 的页（badge/icon/image/popover 等）实例形态由 shape.plainGroups 专项对账，
// 其重复实例是官方分组展示，不计入"子示例段内变化度"平均
const PLAIN_ROOT = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const PLAIN = new Set();
const plainCells = [];
for (const c of fs.readdirSync(D)) {
  const of = path.join(PLAIN_ROOT, c, '_example', c + '.vue');
  if (!fs.existsSync(of)) continue;
  const o = fs.readFileSync(of, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  if ([...o.matchAll(/<t-demo\s([^>]*)>/g)].some(t => /desc="/.test(t[1]))) continue;
  PLAIN.add(c);
  const tpl = (fs.readFileSync(path.join(D, c, c + '.uvue'), 'utf8').split('<template>')[1] || '').split('</template>')[0] || '';
  plainCells.push({ comp: c, cells: [...tpl.matchAll(new RegExp('<t-' + c + '\\b', 'g'))].length });
}
const plainOk = plainCells.length >= 7 && plainCells.every(x => x.cells >= 1);
const avgRows = rows.filter(r => !GRID.has(r.comp) && !PLAIN.has(r.comp));
const avg = +(avgRows.reduce((a, r) => a + r.rate, 0) / avgRows.length).toFixed(3);
const gridCells = [];
for (const c of GRID) {
  const tpl = (fs.readFileSync(path.join(D, c, c + '.uvue'), 'utf8').split('<template>')[1] || '').split('</template>')[0] || '';
  const cols = [...tpl.matchAll(/<t-col([^>]*)>/g)].map(m => m[1]);
  gridCells.push({ comp: c, cells: cols.length, spans: new Set(cols.map(a => (a.match(/:span="(\d+)"/) || [])[1])).size,
    offset: /:offset="12"/.test(tpl), gutter: /:gutter="16"/.test(tpl) });
}
const gridOk = gridCells.every(g => g.cells >= 9 && g.spans >= 4 && g.offset && g.gutter);
const weak = rows.filter(r => r.rate < 0.5).sort((a, b) => a.rate - b.rate);
const KEY = ['slider', 'color-picker', 'tree-select', 'cascader'];
const keyOk = KEY.every(k => (rows.find(r => r.comp === k)?.rate ?? 0) === 1);
// 静态拦截本轮踩过的两类模板错误：冒号绑定写成中文裸字符串、同一标签重复属性
const badExpr = [], dupAttrs = [], sharedVisible = [];
function tagEnd(line, start) {
  let q = null;
  for (let i = start; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '>') return i;
  }
  return -1;
}
for (const c of fs.readdirSync(D)) {
  const p = path.join(D, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const tpl = (s.split('<template>')[1] || '').split('</template>')[0] || '';
  // 同一页多个浮层实例共用同一个受控变量会造成"点一次开 N 层遮罩"
  const vis = [...tpl.matchAll(/(?:^|\s):visible="([A-Za-z][A-Za-z0-9_]*)"/g)].map(x => x[1]);
  const counts = {};
  for (const v of vis) counts[v] = (counts[v] || 0) + 1;
  for (const [v, n] of Object.entries(counts)) {
    if (n > 1 && vis.length > 1) sharedVisible.push(`${c}: :visible="${v}" x${n}`);
  }
  for (const line of tpl.split('\n')) {
    for (const m of line.matchAll(/(?:^|\s)(:[A-Za-z][A-Za-z0-9-]*)="([^"]*)"/g)) {
      const v = m[2];
      if (/[\u4e00-\u9fff]/.test(v) && !/^'[^']*'$/.test(v)) badExpr.push(`${c}: ${m[1]}="${v}"`);
    }
    for (const m of line.matchAll(/<[a-z][a-z0-9-]*\b/g)) {
      const e = tagEnd(line, m.index);
      if (e < 0) continue;
      const tag = line.slice(m.index, e);
      const attrs = [...tag.matchAll(/(?:^|\s)([:@]?[A-Za-z][A-Za-z0-9:.-]*)\s*=/g)].map(x => x[1]);
      const dup = [...new Set(attrs.filter(a => attrs.indexOf(a) !== attrs.lastIndexOf(a)))];
      if (dup.length) dupAttrs.push(`${c}: ${dup.join(',')} @ ${tag.slice(0, 80)}`);
    }
  }
}
const CHECKS = [
  { id: 'demo.variety.bindings', desc: ':绑定 不出现中文裸字符串（UTS 会当表达式解析）', pass: badExpr.length === 0, got: badExpr.slice(0, 5).join(' / ') || '0' },
  { id: 'demo.variety.duplicates', desc: '标签内无重复属性（Duplicate attribute）', pass: dupAttrs.length === 0, got: dupAttrs.slice(0, 5).join(' / ') || '0' },
  { id: 'demo.variety.pages', desc: '统计 ≥ 88 个 demo 页', pass: rows.length >= 88, got: rows.length },
  { id: 'demo.variety.average', desc: '子示例段内实例属性组合平均变化度 ≥ 0.999（栅格/纯分组页由专项对账）', pass: avg >= 0.999, got: avg },
  { id: 'demo.variety.weak', desc: '变化度 <0.5 的页 = 0', pass: weak.length === 0, got: weak.map(w => `${w.comp}:${w.rate}`).join(', ') },
  { id: 'demo.variety.key', desc: '本轮修复的 4 个页变化度 = 1.0', pass: keyOk, got: KEY.join(',') },
  { id: 'demo.variety.plain', desc: '官方纯分组页均保留组件实例（版式收口不得删实例）',
    pass: plainOk, got: plainCells.map(x => `${x.comp}:${x.cells}`).join(', ') },
  { id: 'demo.variety.grid', desc: 'Layout 两页均为官方 3 行 base + gutter 行（≥9 栅格单元 / ≥4 种 span / offset / gutter）',
    pass: gridOk, got: gridCells.map(g => `${g.comp}:cells=${g.cells},spans=${g.spans},offset=${g.offset},gutter=${g.gutter}`).join(' | ') },
  { id: 'demo.variety.visible', desc: '同页多实例不共用一个 :visible 变量（防一次开 N 层遮罩）', pass: sharedVisible.length === 0, got: sharedVisible.join(' / ') || '0' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-variety.json'), JSON.stringify({ at: new Date().toISOString(), pass, average: avg, weak, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (weak.length) { console.log(''); console.log('待提升示例内容变化度的页：'); for (const w of weak) console.log(`  - ${w.comp} ${w.unique}/${w.instances} = ${w.rate}`); }
console.log('');
console.log(`示例内容变化度门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
