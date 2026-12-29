#!/usr/bin/env node
/**
 * 设计令牌覆盖率门禁：解析 _variables.less 的 @变量 → 色值映射，统计官方 <c>.less
 * 使用的具体色值是否出现在我方 .uvue 的 <style> 中。
 * 用法：node tools/token-coverage-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const COMP = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
const norm = s => {
  let v = s.toLowerCase().replace(/\s/g, '');
  v = v.replace(/#([0-9a-f])([0-9a-f])([0-9a-f])(?![0-9a-f])/g, (m, r, g, b) => '#' + r + r + g + g + b + b);
  return v;
};
const COL = /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))/;
// 1) 全局 @变量 表
const vars = new Map();
const gv = fs.readFileSync(path.join(SRC, 'common/style/_variables.less'), 'utf8');
for (const m of gv.matchAll(/^@([a-zA-Z0-9-]+):\s*(.+);/gm)) {
  const v = m[2].trim();
  const d = v.match(/var\(\s*--td-[a-z0-9-]+\s*,\s*([^)]+)\)/);
  const val = d ? d[1].trim() : v;
  if (COL.test(val)) vars.set(m[1], val);
}
function resolve(v) {
  if (COL.test(v)) return v;
  const mm = v.match(/^@([a-zA-Z0-9-]+)$/);
  return mm && vars.has(mm[1]) ? vars.get(mm[1]) : null;
}
const comps = fs.readdirSync(COMP, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name.slice(2));
let total = 0, hit = 0;
const miss = [], rows = [];
for (const c of comps) {
  const lp = path.join(SRC, c, c + '.less');
  if (!fs.existsSync(lp)) continue;
  const less = fs.readFileSync(lp, 'utf8');
  const vals = new Set();
  const tokenVals = new Set([...vars.values()].map(norm));
  // 只统计 _variables.less 定义的全局令牌色值（排除组件内的演示色/字面色噪声）
  for (const m of less.matchAll(/@([a-zA-Z0-9-]+)/g)) {
    if (vars.has(m[1])) vals.add(norm(vars.get(m[1])));
  }
  for (const m of less.matchAll(/var\(\s*--td-[a-z0-9-]+\s*,\s*([^)]+)\)/g)) {
    const v = norm(m[1].trim());
    if (tokenVals.has(v)) vals.add(v);
  }
  if (!vals.size) continue;
  const mine = fs.readFileSync(path.join(COMP, 't-' + c, 't-' + c + '.uvue'), 'utf8');
  const css = mine.split('<style>').pop() || '';
  const myVals = new Set();
  for (const m of css.matchAll(/#([0-9a-fA-F]{3,8})|rgba?\([^)]*\)/g)) myVals.add(norm(m[0]));
  let ch = 0;
  for (const v of vals) {
    total++;
    if (myVals.has(v)) { hit++; ch++; }
    else miss.push({ component: c, value: v });
  }
  rows.push({ component: c, official: vals.size, matched: ch, rate: +(ch / vals.size).toFixed(3) });
}
const rate = total ? +(hit / total).toFixed(3) : 1;
const CHECKS = [
  { id: 'token.coverage.rate', desc: '官方全局令牌色值在我方 CSS 覆盖率 = 100%（棘轮满额）', pass: rate >= 1, got: `${hit}/${total} = ${rate}` },
  { id: 'token.coverage.components', desc: '统计覆盖 ≥ 10 个组件（官方 less 直接引用全局令牌色的样本量）', pass: rows.length >= 10, got: rows.length },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'token-coverage.json'), JSON.stringify({ at: new Date().toISOString(), pass, rate, checks: CHECKS, rows, miss }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n设计令牌覆盖门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
