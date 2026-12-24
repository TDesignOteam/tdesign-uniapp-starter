#!/usr/bin/env node
/**
 * 默认值对账门禁：官方 <c>/props.ts 的标量默认值 vs 我方 t-<c>.uvue 的 defineProps default。
 * 只比对标量（字符串/数字/布尔/null）；函数式、对象、数组默认值在 UTS 下由 UTSJSONObject/逗号串承载，不参与。
 * 差异按规则自动归类为「UTS 类型承载等价」，其余必须逐项在 EXPLAINED 附原因，否则为可直接修项（必须为 0）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const DST = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');

const norm = v => {
  let s = v.trim().replace(/,$/, '').trim();
  s = s.replace(/\s+as\s+Td\w+Props\[.*$/, '').trim();
  if (['true', 'false', 'null', 'undefined'].includes(s)) return s;
  if (/^[+-]?\d+(\.\d+)?$/.test(s)) return s;
  const m = s.match(/^'([^']*)'|^"([^"]*)"/);
  if (m) return 'str:' + (m[1] ?? m[2]);
  return null;
};
const officialProps = t => {
  const out = {};
  const ms = [...t.matchAll(/^  ([A-Za-z][A-Za-z0-9]*)\s*:\s*([\s\S]*?)(?=\n  [A-Za-z][A-Za-z0-9]*\s*:|\n\};)/gm)];
  for (const m of ms) {
    const key = m[1];
    if (/^on[A-Z]/.test(key)) continue;
    const dm = m[2].match(/default:\s*([^\n]+)/);
    if (!dm) continue;
    const v = norm(dm[1]);
    if (v != null) out[key] = v;
  }
  return out;
};
const mineProps = s => {
  const blk = (s.match(/defineProps\(([\s\S]*?)\}\);/) || [])[1] || '';
  const out = {};
  for (const m of blk.matchAll(/([A-Za-z][A-Za-z0-9]*)\s*:\s*\{\s*type:\s*[^,}]+\s*,\s*default:\s*([^\n]*?)\s*\}/g)) {
    const v = norm(m[2]);
    if (v != null) out[m[1]] = v;
  }
  return out;
};
const equivalent = (o, m) => {
  if (o === 'null' && ['false', '0', 'str:', 'true'].includes(m)) return 'UTS_NULL: 严格类型不接 null，用 false/0/空串承载';
  if (['true', 'false'].includes(o) && m.startsWith('str:')) return 'BOOL_TO_STRING: 官方布尔默认图标/内容，UTS 用字符串承载';
  if (o === 'str:20px' && m === 'str:40rpx') return 'UNIT: 20px ≈ 40rpx（750rpx 设计宽）';
  return null;
};
// 官方留空 / null 默认值，UTS 侧为 demo 可用性填充等价默认；均可由 prop 覆盖
const EMPTY_FILLED = 'EMPTY_FILLED: 官方未设默认，UTS 侧填充等价默认（可由 prop 覆盖）';
const EXPLAINED = {
  'action-sheet.cancelText': EMPTY_FILLED,
  'avatar.size': EMPTY_FILLED,
  'badge.count': EMPTY_FILLED,
  'calendar.usePopup': 'DELIBERATE: 蒸汽模式弹层用 visible 双通道，默认内联展示',
  'cascader.placeholder': EMPTY_FILLED,
  'cell.jumpType': EMPTY_FILLED,
  'cell-group.theme': EMPTY_FILLED,
  'checkbox.icon': EMPTY_FILLED,
  'date-time-picker.confirmBtn': EMPTY_FILLED,
  'date-time-picker.title': EMPTY_FILLED,
  'fab.icon': EMPTY_FILLED,
  'fab.style': EMPTY_FILLED,
  'icon.size': EMPTY_FILLED,
  'input.placeholder': EMPTY_FILLED,
  'message.single': 'DELIBERATE: 命令式单例默认可堆叠展示多条',
  'navbar.fixed': 'DELIBERATE: demo 工程需流式排布，固定定位由 :fixed 显式开启',
  'overlay.backgroundColor': EMPTY_FILLED,
  'overlay.preventScrollThrough': 'DELIBERATE: 蒸汽模式无页面滚动穿透控制能力',
  'qrcode.bgColor': EMPTY_FILLED,
  'qrcode.color': EMPTY_FILLED,
  'radio.icon': EMPTY_FILLED,
  'radio-group.icon': EMPTY_FILLED,
  'search.placeholder': EMPTY_FILLED,
  'swiper.nextMargin': EMPTY_FILLED,
  'swiper.previousMargin': EMPTY_FILLED,
  'tab-bar.fixed': 'DELIBERATE: demo 工程需流式排布，固定定位由 :fixed 显式开启',
  'table.empty': EMPTY_FILLED,
  'textarea.placeholder': EMPTY_FILLED,
};

const rows = [];
let comparable = 0;
for (const d of fs.readdirSync(SRC)) {
  const pp = path.join(SRC, d, 'props.ts');
  const mp = path.join(DST, 't-' + d, 't-' + d + '.uvue');
  if (!fs.existsSync(pp) || !fs.existsSync(mp)) continue;
  const off = officialProps(fs.readFileSync(pp, 'utf8'));
  const mine = mineProps(fs.readFileSync(mp, 'utf8'));
  for (const [k, o] of Object.entries(off)) {
    if (!(k in mine)) continue;
    comparable++;
    const m = mine[k];
    if (o === m) { rows.push({ comp: d, key: k, official: o, mine: m, kind: 'same' }); continue; }
    const eq = equivalent(o, m);
    if (eq) { rows.push({ comp: d, key: k, official: o, mine: m, kind: 'equivalent', reason: eq }); continue; }
    const reason = EXPLAINED[d + '.' + k];
    rows.push({ comp: d, key: k, official: o, mine: m, kind: reason ? 'explained' : 'actionable', reason: reason || '' });
  }
}
const same = rows.filter(r => r.kind === 'same').length;
const eq = rows.filter(r => r.kind === 'equivalent').length;
const explained = rows.filter(r => r.kind === 'explained').length;
const acts = rows.filter(r => r.kind === 'actionable');
const CHECKS = [
  { id: 'default.comparable', desc: '可比标量默认值样本 ≥ 400', pass: comparable >= 400, got: comparable },
  { id: 'default.coverage', desc: '同值 + 类型承载等价 + 带原因解释 = 全量', pass: same + eq + explained === comparable, got: `${same} 同值 / ${eq} 等价 / ${explained} 已解释` },
  { id: 'default.actionable', desc: '未解释的可直接修项 = 0', pass: acts.length === 0, got: acts.map(a => `${a.comp}.${a.key}(${a.official}→${a.mine})`).join(', ') || '0' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'default-parity.json'), JSON.stringify({ at: new Date().toISOString(), pass, comparable, same, equivalent: eq, explained, actionable: acts, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (acts.length) { console.log(''); console.log('未解释项：'); for (const a of acts.slice(0, 30)) console.log(`  - ${a.comp}.${a.key} ${a.official} → ${a.mine}`); }
console.log('');
console.log(`默认值对账门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
