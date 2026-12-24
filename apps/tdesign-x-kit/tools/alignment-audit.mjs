#!/usr/bin/env node
/**
 * 逐组件对齐审计：官方 props.ts 的字段类型、_example 聚合页分区/子目录实例，
 * 对比 x 端 defineProps 与 demo 页，输出可复跑的差距清单 tools/out/alignment.json。
 *
 * 与 13 个静态门禁的区别：门禁查的是「字段数/分组数/实例数」口径，本脚本查的是
 * 「类型语义是否降级、分区文案是否一致、官方示例实例是否搬过来」的内容级口径，
 * 用于按组件逐批对齐（每轮复跑看收敛）。
 *
 * 用法：node tools/alignment-audit.mjs [--top 20]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
fs.mkdirSync(OUT, { recursive: true });
const SRC = process.env.TDESIGN_UNIAPP_COMPONENTS
  || '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const D = path.join(ROOT, 'pages/demo');
const C = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
const read = p => fs.readFileSync(p, 'utf8').replace(/\r\r\n/g, '\n').replace(/\r\n/g, '\n');
const norm = t => t.replace(/\s+/g, '').replace(/\[|\]/g, '');
const topN = Number((process.argv.find((a, i) => process.argv[i - 1] === '--top')) || 20);

const rows = [];
for (const c of fs.readdirSync(D, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
  const demo = path.join(D, c, c + '.uvue');
  const agg = path.join(SRC, c, '_example', c + '.vue');
  const pp = path.join(SRC, c, 'props.ts');
  const mp = path.join(C, 't-' + c, 't-' + c + '.uvue');
  if (!fs.existsSync(demo)) continue;
  const s = read(demo);
  const tpl = (s.split('<template>')[1] || '').split('</template>')[0] || '';

  // 1) API 类型语义差异（官方 props.ts vs 我方 defineProps）
  const typeDiffs = [];
  if (fs.existsSync(pp) && fs.existsSync(mp)) {
    const off = read(pp), mine = read(mp);
    const blk = (mine.match(/defineProps\(([\s\S]*?)\}\);/) || [])[1] || '';
    const have = new Map([...blk.matchAll(/([A-Za-z][A-Za-z0-9]*)\s*:\s*\{\s*type:\s*([^,\n]+)/g)].map(m => [m[1], norm(m[2])]));
    const want = new Map();
    for (const m of off.matchAll(/^  ([A-Za-z][A-Za-z0-9]*)\s*:\s*\{[\s\S]*?type:\s*([^,\n]+),/gm)) want.set(m[1], norm(m[2]));
    for (const m of off.matchAll(/^  ([A-Za-z][A-Za-z0-9]*)\s*:\s*Boolean\s*,/gm)) want.set(m[1], 'Boolean');
    for (const [k, v] of want) {
      if (/^on[A-Z]/.test(k)) continue;
      const w = have.get(k);
      if (w && w !== v) typeDiffs.push({ key: k, official: v, mine: w });
    }
  }

  // 2) demo 分区文案与实例数
  let missingDesc = [], officialInstances = 0, myInstances = 0, titled = 0, blocks = 0;
  if (fs.existsSync(agg)) {
    const a = read(agg);
    const desc = [...a.matchAll(/<t-demo\s+[^>]*desc="([^"]+)"/g)].map(m => m[1]);
    const sub = [...tpl.matchAll(/<text class="page__sub"[^>]*>([^<]+)</g)].map(m => m[1].trim());
    missingDesc = desc.filter(x => !sub.some(y => y.includes(x) || x.includes(y)));
    titled = (a.match(/<t-demo\s+title=/g) || []).length;
    blocks = (a.match(/<t-demo\b/g) || []).length;
    const ex = path.join(SRC, c, '_example');
    for (const d of fs.readdirSync(ex, { withFileTypes: true })) {
      const f = path.join(ex, d.name, 'index.vue');
      if (d.isDirectory() && fs.existsSync(f)) officialInstances += (read(f).match(/<t-[a-z-]+\b/g) || []).length;
    }
    myInstances = (tpl.match(/<t-[a-z-]+\b/g) || []).length;
  }
  const instanceGap = Math.max(0, officialInstances - myInstances);
  const score = typeDiffs.length * 2 + missingDesc.length + Math.min(20, Math.round(instanceGap / 3));
  rows.push({ comp: c, typeDiffs, missingDesc, officialInstances, myInstances, instanceGap, titled, blocks, score });
}
rows.sort((a, b) => b.score - a.score || a.comp.localeCompare(b.comp));
const summary = {
  at: new Date().toISOString(),
  pages: rows.length,
  typeDiffs: rows.reduce((n, r) => n + r.typeDiffs.length, 0),
  typeComponents: rows.filter(r => r.typeDiffs.length).length,
  descGapPages: rows.filter(r => r.missingDesc.length).length,
  instanceGapPages: rows.filter(r => r.instanceGap >= 5).length,
  totalInstanceGap: rows.reduce((n, r) => n + r.instanceGap, 0),
};
fs.writeFileSync(path.join(OUT, 'alignment.json'), JSON.stringify({ ...summary, rows }, null, 2));
console.log(`逐组件对齐审计：${summary.pages} 页 / 类型语义差异 ${summary.typeDiffs} 项（${summary.typeComponents} 组件） / 文案有差距 ${summary.descGapPages} 页 / 实例缺口 ${summary.totalInstanceGap} 个（${summary.instanceGapPages} 页差距≥5）`);
console.log(`\n差距最大 ${topN} 个组件（score = 类型差异×2 + 分区文案缺口 + min(20, 实例缺口/3)）：`);
for (const r of rows.slice(0, topN)) {
  console.log(`  ${r.comp.padEnd(20)} score=${String(r.score).padStart(3)} 类型${r.typeDiffs.length} 文案${r.missingDesc.length} 实例${r.myInstances}/${r.officialInstances}`);
}
console.log(`\n完整清单：${path.relative(ROOT, path.join(OUT, 'alignment.json'))}`);
