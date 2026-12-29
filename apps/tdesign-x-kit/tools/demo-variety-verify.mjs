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
  const inst = [...tpl.matchAll(new RegExp('<t-' + c + '\\b([^>]*)>', 'g'))].map(m => m[1]);
  if (!inst.length) continue;
  const keys = inst.map(a => a.replace(/\s*custom-style="[^"]*"/, '').trim());
  const uniq = new Set(keys).size;
  rows.push({ comp: c, instances: keys.length, unique: uniq, rate: +(uniq / keys.length).toFixed(3) });
}
const avg = +(rows.reduce((a, r) => a + r.rate, 0) / rows.length).toFixed(3);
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
  { id: 'demo.variety.average', desc: '实例属性组合平均变化度 ≥ 0.977', pass: avg >= 0.977, got: avg },
  { id: 'demo.variety.weak', desc: '变化度 <0.5 的页 = 0', pass: weak.length === 0, got: weak.map(w => `${w.comp}:${w.rate}`).join(', ') },
  { id: 'demo.variety.key', desc: '本轮修复的 4 个页变化度 = 1.0', pass: keyOk, got: KEY.join(',') },
  { id: 'demo.variety.visible', desc: '同页多实例不共用一个 :visible 变量（防一次开 N 层遮罩）', pass: sharedVisible.length === 0, got: sharedVisible.join(' / ') || '0' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-variety.json'), JSON.stringify({ at: new Date().toISOString(), pass, average: avg, weak, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (weak.length) { console.log(''); console.log('待提升示例内容变化度的页：'); for (const w of weak) console.log(`  - ${w.comp} ${w.unique}/${w.instances} = ${w.rate}`); }
console.log('');
console.log(`示例内容变化度门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
