#!/usr/bin/env node
/**
 * 枚举取值对账门禁：官方 <c>/props.ts 的 validator 数组 vs 我方 t-<c>.uvue 对该值的支持。
 * 归因：LITERAL(源码/状态类字面量) / DYNAMIC(computed 动态拼接) / PREFIX(前缀归一化) /
 *       NATIVE(透传 uni 原生或底层消费) / ACTIONABLE(未支持，必须为 0)。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const DST = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');

// 值直接交给 uni 原生组件 / 底层能力消费，UTS 组件不需要出现字面量
const NATIVE = new Set([
  'image.mode', 'input.type', 'input.confirmType', 'search.type', 'search.confirmType', 'textarea.confirmType',
  'button.openType', 'button.lang', 'button.type', 'cell.jumpType', 'grid-item.jumpType', 'tab-bar-item.linkType',
  'color-picker.format', 'color-picker.type', 'upload.source', 'calendar.switchMode', 'calendar.type',
  'qrcode.level', 'swiper.easingFunction', 'form.resetType', 'table.tableLayout', 'tabs.bottomLineMode',
  'drawer.placement', 'grid.align', 'radio-group.placement', 'steps.currentStatus',
]);
// 官方复合 placement（top-left 等）由 sideOf() 的 indexOf 前缀归一化到四侧
const PREFIX = new Set(['popover.placement']);

const rows = [];
for (const d of fs.readdirSync(SRC)) {
  const pp = path.join(SRC, d, 'props.ts');
  const mp = path.join(DST, 't-' + d, 't-' + d + '.uvue');
  if (!fs.existsSync(pp) || !fs.existsSync(mp)) continue;
  const t = fs.readFileSync(pp, 'utf8');
  const s = fs.readFileSync(mp, 'utf8');
  const blocks = [...t.matchAll(/^  ([A-Za-z][A-Za-z0-9]*)\s*:\s*([\s\S]*?)(?=\n  [A-Za-z][A-Za-z0-9]*\s*:|\n\};)/gm)];
  for (const m of blocks) {
    const key = m[1];
    const vm = m[2].match(/return\s*\[([^\]]+)\]\.includes\(val\)/);
    if (!vm) continue;
    const vals = [...vm[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map(x => x[1] ?? x[2]);
    const full = d + '.' + key;
    const dynamic = new RegExp("'\\s*\\+\\s*props\\." + key + "\\b").test(s) || new RegExp("props\\." + key + "\\b[^\\n]*\\+\\s*'").test(s);
    for (const val of vals) {
      let kind;
      if (s.includes("'" + val + "'") || s.includes('"' + val + '"') || s.includes('--' + val)) kind = 'LITERAL';
      else if (PREFIX.has(full)) kind = 'PREFIX';
      else if (dynamic) kind = 'DYNAMIC';
      else if (NATIVE.has(full)) kind = 'NATIVE';
      else kind = 'ACTIONABLE';
      rows.push({ comp: d, key, val, kind });
    }
  }
}
const counts = {};
for (const r of rows) counts[r.kind] = (counts[r.kind] || 0) + 1;
const acts = rows.filter(r => r.kind === 'ACTIONABLE');
const CHECKS = [
  { id: 'enum.total', desc: '官方 validator 枚举值样本 ≥ 400', pass: rows.length >= 400, got: rows.length },
  { id: 'enum.coverage', desc: '全部枚举值都有归因（字面量/动态/前缀/原生透传）',
    pass: Object.values(counts).reduce((a, b) => a + b, 0) === rows.length && acts.length === 0,
    got: Object.entries(counts).map(([k, v]) => `${k}:${v}`).join(' / ') },
  { id: 'enum.actionable', desc: '未支持且无底层原因的枚举值 = 0', pass: acts.length === 0,
    got: acts.map(a => `${a.comp}.${a.key}=${a.val}`).join(', ') || '0' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'enum-parity.json'), JSON.stringify({ at: new Date().toISOString(), pass, counts, actionable: acts, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (acts.length) { console.log(''); console.log('未支持项：'); for (const a of acts.slice(0, 30)) console.log(`  - ${a.comp}.${a.key} = ${a.val}`); }
console.log('');
console.log(`枚举取值对账门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
