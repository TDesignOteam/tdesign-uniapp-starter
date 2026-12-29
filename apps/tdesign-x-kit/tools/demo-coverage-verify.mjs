#!/usr/bin/env node
/**
 * demo 示例覆盖度门禁：官方 _example/<c>.vue 的 <t-demo title>/<t-demo> 块与子示例文件数，
 * 对比我方 pages/demo/<c>/<c>.uvue 的 page__group / page__sub / t-* 实例数。
 * 用法：node tools/demo-coverage-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const read = p => fs.readFileSync(p, 'utf8').replace(/\r\r\n/g, '\n').replace(/\r\n/g, '\n');
const dirs = fs.readdirSync(path.join(ROOT, 'pages/demo'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
const rows = [];
for (const key of dirs) {
  const demo = path.join(ROOT, 'pages/demo', key, key + '.uvue');
  const agg = path.join(SRC, key, '_example', key + '.vue');
  if (!fs.existsSync(demo) || !fs.existsSync(agg)) continue;
  const s = read(demo), a = read(agg);
  const g = (s.match(/<text class="page__group"/g) || []).length;
  const sub = (s.match(/<text class="page__sub"/g) || []).length;
  const inst = (s.match(/<t-[a-z-]+\b/g) || []).length;
  const titled = (a.match(/<t-demo\s+title=/g) || []).length;
  // 官方文案节点数 = title 分组数 + desc 子示例数；<t-demo-header>/<t-demo-navbar> 不是子示例块
  const demoTags = (a.match(/<t-demo\s[^>]*>/g) || []);
  const descCount = demoTags.filter(t => /desc=/.test(t)).length;
  const blocks = titled + descCount;
  const children = fs.readdirSync(path.join(SRC, key, '_example'), { withFileTypes: true })
    .filter(d => d.isDirectory() && fs.existsSync(path.join(SRC, key, '_example', d.name, 'index.vue'))).length;
  const groupRate = titled > 0 ? +(g / titled).toFixed(3) : 1;
  const blockRate = blocks > 0 ? +((g + sub) / blocks).toFixed(3) : 1;
  rows.push({ key, officialTitled: titled, officialBlocks: blocks, officialChildren: children,
    groups: g, subs: sub, instances: inst, groupRate, blockRate });
}
rows.sort((a, b) => a.groupRate - b.groupRate);
const avgGroup = +(rows.reduce((s, r) => s + r.groupRate, 0) / rows.length).toFixed(3);
const avgBlock = +(rows.reduce((s, r) => s + r.blockRate, 0) / rows.length).toFixed(3);
const weak = rows.filter(r => r.groupRate < 0.6 || r.instances < 4);
const CHECKS = [
  { id: 'demo.coverage.complete', desc: `${rows.length} 个有官方聚合页的 demo 全部统计`, pass: rows.length >= 69, got: rows.length },
  { id: 'demo.coverage.group', desc: '分组覆盖均值 = 1.00（title 分组，棘轮满额）', pass: avgGroup >= 1, got: avgGroup },
  { id: 'demo.coverage.blocks', desc: '分组+子标题覆盖均值 ≥ 1.00（官方有文案的 demo 块）', pass: avgBlock >= 1, got: avgBlock },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-coverage.json'), JSON.stringify({ at: new Date().toISOString(), pass, avgGroup, avgBlock, checks: CHECKS, weak, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n分组覆盖最低 8 页：`);
for (const r of rows.slice(0, 8)) console.log(`  ${r.key.padEnd(18)} 官方${r.officialTitled}/${r.officialBlocks} 我方group${r.groups} sub${r.subs} 实例${r.instances} rate=${r.groupRate}`);
console.log(`\n示例覆盖度门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
