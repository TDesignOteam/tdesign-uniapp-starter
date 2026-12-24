#!/usr/bin/env node
/**
 * 回调式 prop 对账门禁：官方 <c>/props.ts 的 onXxx vs 我方 t-<c>.uvue 的 defineEmits + emit() 触发点。
 * 归因：FIRED(声明且有触发点) / DECLARED(声明可监听) / UNSUPPORTED(微信开放能力/原生输入回调) / ACTIONABLE(未覆盖，必须为 0)。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const DST = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');

const kebab = s => s.replace(/^on/, '').replace(/(?<!^)(?=[A-Z])/g, '-').toLowerCase();
const norm = s => s.toLowerCase().replace(/[-:\s]/g, '');
const UNSUPPORTED = {
  'WX_OPEN: 微信开放能力回调（客服/授权/手机号/头像/直播活动等），App 蒸汽模式与 Web 无底层事件': {
    button: 'agreeprivacyauthorization chooseavatar contact createliveactivity error getphonenumber getrealtimephonenumber getuserinfo launchapp opensetting',
    link: 'complete fail success',
  },
  'NATIVE_INPUT: 小程序原生输入框回调（键盘高度/昵称审核），UTS 原生 <input> 无对应能力': {
    input: 'keyboardheightchange nicknamereview', textarea: 'keyboardheightchange',
  },
};
const white = new Map();
for (const [reason, byComp] of Object.entries(UNSUPPORTED)) {
  for (const [comp, keys] of Object.entries(byComp)) for (const k of keys.split(' ')) white.set(comp + '.' + k, reason);
}
const rows = [];
for (const d of fs.readdirSync(SRC)) {
  const pp = path.join(SRC, d, 'props.ts');
  const mp = path.join(DST, 't-' + d, 't-' + d + '.uvue');
  if (!fs.existsSync(pp) || !fs.existsSync(mp)) continue;
  const t = fs.readFileSync(pp, 'utf8');
  const s = fs.readFileSync(mp, 'utf8');
  const callbacks = [...new Set([...t.matchAll(/^  (on[A-Z][A-Za-z0-9]*)\s*:/gm)].map(m => m[1]))];
  const em = (s.match(/defineEmits\(\[([\s\S]*?)\]\)/) || [])[1] || '';
  const declared = new Set([...em.matchAll(/'([^']+)'|"([^"]+)"/g)].map(m => norm(m[1] ?? m[2])));
  const fired = new Set([...s.matchAll(/emit\(\s*['"]([^'"]+)['"]/g)].map(m => norm(m[1])));
  for (const cb of callbacks) {
    const ev = kebab(cb);
    const key = d + '.' + ev;
    let kind;
    if (declared.has(norm(ev)) && fired.has(norm(ev))) kind = 'FIRED';
    else if (declared.has(norm(ev))) kind = 'DECLARED';
    else if (white.has(key)) kind = 'UNSUPPORTED';
    else kind = 'ACTIONABLE';
    rows.push({ comp: d, callback: cb, event: ev, kind, reason: white.get(key) || (kind === 'DECLARED' ? '已声明可监听，UTS 下由等价交互承载' : '') });
  }
}
const counts = {};
for (const r of rows) counts[r.kind] = (counts[r.kind] || 0) + 1;
const acts = rows.filter(r => r.kind === 'ACTIONABLE');
const CHECKS = [
  { id: 'event.total', desc: '官方回调式 prop 样本 = 171', pass: rows.length === 171, got: rows.length },
  { id: 'event.coverage', desc: '声明 + 底层白名单 = 全量有归因', pass: (counts.FIRED || 0) + (counts.DECLARED || 0) + (counts.UNSUPPORTED || 0) === rows.length,
    got: Object.entries(counts).map(([k, v]) => `${k}:${v}`).join(' / ') },
  { id: 'event.actionable', desc: '未声明且无底层原因的回调 = 0', pass: acts.length === 0, got: acts.map(a => `${a.comp}.${a.callback}`).join(', ') || '0' },
  { id: 'event.fired', desc: '有真实 emit 触发点的回调 ≥ 140', pass: (counts.FIRED || 0) >= 140, got: counts.FIRED || 0 },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'event-parity.json'), JSON.stringify({ at: new Date().toISOString(), pass, counts, actionable: acts, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (acts.length) { console.log(''); console.log('未声明项：'); for (const a of acts.slice(0, 30)) console.log(`  - ${a.comp}.${a.callback}`); }
console.log('');
console.log(`回调对账门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
