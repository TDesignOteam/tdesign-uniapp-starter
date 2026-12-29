#!/usr/bin/env node
/**
 * 官方示例页对账门禁：逐组件比对 packages/uniapp-components/<c>/_example/<c>.vue
 * 的 <t-demo title/desc> 分组与子示例文案，和我方 pages/demo/<c>/<c>.uvue 的
 * page__group / page__sub，量化分组顺序、分组标题与子示例文案的对齐度。
 * 用法：node tools/demo-official-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const OFF = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const MINE = path.join(ROOT, 'pages/demo');

const rows = [];
for (const c of fs.readdirSync(OFF)) {
  const of = path.join(OFF, c, '_example', c + '.vue');
  const mf = path.join(MINE, c, c + '.uvue');
  if (!fs.existsSync(of)) continue;
  // 过滤 HTML 注释：官方 date-time-picker 的"月日选择器"是注释掉的，不能算真实子示例
  const o = fs.readFileSync(of, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const m = fs.existsSync(mf) ? fs.readFileSync(mf, 'utf8') : '';
  const og = [], od = [];
  let group = '';
  for (const tag of o.matchAll(/<t-demo\s([^>]*)>/g)) {
    const a = tag[1];
    const t = a.match(/title="([^"]*)"/);
    const d = a.match(/desc="([^"]*)"/);
    if (t) { group = t[1]; og.push(group); }
    if (d) od.push({ g: group, d: d[1] });
  }
  const mg = [], md = [];
  let g2 = '';
  for (const line of m.split('\n')) {
    const a = line.match(/<text class="page__group">([^<]*)<\/text>/);
    if (a) { g2 = a[1]; mg.push(g2); continue; }
    const b = line.match(/<text class="page__sub">([^<]*)<\/text>/);
    if (b) md.push({ g: g2, d: b[1] });
  }
  const missG = og.filter(x => !mg.includes(x));
  const missD = od.filter(x => !md.some(y => y.d === x.d));
  // 官方示例页若直接用 <base-demo /> 而无 <t-demo> 分组（如 pull-down-refresh），无可对照分组，
  // 我方扩展分组不计入"虚构标题"，顺序也视为对齐。
  const extraG = og.length > 0 ? mg.filter(x => !og.includes(x)) : [];
  const orderOk = og.length === 0 || mg.join('|') === og.join('|');
  rows.push({
    c, hasDemo: fs.existsSync(mf),
    officialGroups: og.length, myGroups: mg.length,
    officialSubs: od.length, mySubs: md.length,
    missGroups: missG, missSubs: missD.map(x => `${x.g}/${x.d}`), extraGroups: extraG,
    orderOk,
  });
}
const sum = k => rows.reduce((a, r) => a + r[k], 0);
const groupsTotal = sum('officialGroups'), groupsHit = groupsTotal - rows.reduce((a, r) => a + r.missGroups.length, 0);
const subsTotal = sum('officialSubs'), subsHit = subsTotal - rows.reduce((a, r) => a + r.missSubs.length, 0);
const orderOkCount = rows.filter(r => r.orderOk).length;
const withDemo = rows.filter(r => r.hasDemo).length;
const extraCount = rows.reduce((a, r) => a + r.extraGroups.length, 0);

// 逐轮提升阈值：每轮补齐后上调，防止回退
const CHECKS = [
  { id: 'demoOfficial.pages', desc: `${rows.length} 个有官方示例页的组件均有独立 demo 页`, pass: withDemo === rows.length, got: `${withDemo}/${rows.length}` },
  { id: 'demoOfficial.groups', desc: '官方分组标题覆盖率 100%', pass: groupsHit === groupsTotal, got: `${groupsHit}/${groupsTotal} (${(groupsHit / groupsTotal * 100).toFixed(1)}%)` },
  { id: 'demoOfficial.order', desc: '分组顺序与官方一致的组件 = 69 个（逐轮提升）', pass: orderOkCount === rows.length, got: `${orderOkCount}/${rows.length}` },
  { id: 'demoOfficial.subs', desc: '官方子示例文案覆盖率 = 100%（逐轮提升）', pass: subsHit === subsTotal, got: `${subsHit}/${subsTotal} (${(subsHit / subsTotal * 100).toFixed(1)}%)` },
  { id: 'demoOfficial.extra', desc: '无官方 demo 页里不存在的虚构分组标题', pass: extraCount === 0, got: extraCount },
  { id: 'demoOfficial.report', desc: '缺口按组件分组落盘', pass: fs.existsSync(OUT), got: `${rows.filter(r => r.missGroups.length || r.missSubs.length || !r.orderOk).length} 个组件有缺口` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-official.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS,
  totals: { components: rows.length, groupsTotal, groupsHit, subsTotal, subsHit, orderOkCount, extraCount }, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
const gaps = rows.filter(r => r.missGroups.length || r.missSubs.length || !r.orderOk)
  .sort((a, b) => (b.missGroups.length + b.missSubs.length) - (a.missGroups.length + a.missSubs.length));
console.log('缺口最多的组件：', gaps.slice(0, 10).map(r => `${r.c}(组${r.missGroups.length}/子${r.missSubs.length}${r.orderOk ? '' : '/乱序'})`).join(', '));
console.log(`\n官方示例对账门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
