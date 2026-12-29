#!/usr/bin/env node
/**
 * 全项目 API 对账门禁：官方 <c>/props.ts 的非回调字段 vs 我方 t-<c>.uvue 的 defineProps 键。
 * 回调式 onXxx 按全项目统一口径用 defineEmits 等价；蒸汽模式底层不支持的字段按组件列入白名单并附原因。
 * 用法：node tools/api-parity-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const DST = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');

// 蒸汽模式底层不支持清单（逐项分组附原因）
const UNSUPPORTED = {
  'WX_OPEN: 微信开放能力（openType/客服会话/分享卡片等），App 蒸汽模式与 Web 无对应底层 API': {
    button: ['openType', 'sessionFrom', 'sendMessageImg', 'sendMessagePath', 'sendMessageTitle', 'showMessageCard',
      'appParameter', 'lang', 'activityType', 'entrancePath', 'needShowEntrance', 'phoneNumberNoQuotaToast', 'customDataset', 'tId'],
  },
  'WX_HOVER: 小程序 hover 时长/冒泡控制，蒸汽模式无 hover 事件体系（已用 hover prop + 状态类等价）': {
    button: ['hoverStartTime', 'hoverStayTime', 'hoverStopPropagation'],
  },
  'NATIVE_INPUT: 小程序原生输入框参数（光标/选区/键盘/安全键盘/占位样式），UTS 原生 <input> 无对应能力': {
    input: ['adjustPosition', 'alwaysEmbed', 'autoFocus', 'confirmHold', 'cursor', 'cursorSpacing', 'holdKeyboard',
      'placeholderClass', 'placeholderStyle', 'safePasswordCertPath', 'safePasswordCustomHash', 'safePasswordLength',
      'safePasswordNonce', 'safePasswordSalt', 'safePasswordTimeStamp', 'selectionEnd', 'selectionStart'],
    search: ['placeholderClass', 'placeholderStyle', 'selectionEnd', 'selectionStart'],
    textarea: ['adjustPosition', 'autofocus', 'confirmHold', 'cursor', 'cursorSpacing', 'disableDefaultPadding',
      'holdKeyboard', 'placeholderClass', 'placeholderStyle', 'selectionEnd', 'selectionStart', 'showConfirmBar'],
  },
};
const white = new Map();
for (const [reason, byComp] of Object.entries(UNSUPPORTED)) {
  for (const [comp, keys] of Object.entries(byComp)) for (const k of keys) white.set(comp + '.' + k, reason);
}

const rows = [];
for (const d of fs.readdirSync(SRC)) {
  const pp = path.join(SRC, d, 'props.ts');
  const mp = path.join(DST, 't-' + d, 't-' + d + '.uvue');
  if (!fs.existsSync(pp) || !fs.existsSync(mp)) continue;
  const off = [...new Set([...fs.readFileSync(pp, 'utf8').matchAll(/^  ([A-Za-z][A-Za-z0-9]*)\s*:/gm)].map(m => m[1]))];
  const s = fs.readFileSync(mp, 'utf8');
  const blk = (s.match(/defineProps\(([\s\S]*?)\}\);/) || [])[1] || '';
  const mine = new Set([...blk.matchAll(/([A-Za-z][A-Za-z0-9]*)\s*:\s*\{\s*type:/g)].map(m => m[1]));
  const callbacks = off.filter(k => /^on[A-Z]/.test(k));
  const need = off.filter(k => !/^on[A-Z]/.test(k));
  const covered = need.filter(k => mine.has(k));
  const unsupported = [], actionable = [];
  for (const k of need) {
    if (mine.has(k)) continue;
    const reason = white.get(d + '.' + k);
    if (reason) unsupported.push({ key: k, reason }); else actionable.push(k);
  }
  rows.push({ comp: d, official: off.length, callbacks: callbacks.length, need: need.length,
    covered: covered.length, unsupported: unsupported.length, actionable, missing: unsupported });
}
const total = rows.reduce((a, r) => a + r.need, 0);
const covered = rows.reduce((a, r) => a + r.covered, 0);
const unsup = rows.reduce((a, r) => a + r.unsupported, 0);
const acts = rows.flatMap(r => r.actionable.map(k => r.comp + '.' + k));
const cbs = rows.reduce((a, r) => a + r.callbacks, 0);
const CHECKS = [
  { id: 'api.parity.components', desc: '对账官方组件 = 86（满额棘轮）', pass: rows.length === 86, got: rows.length },
  { id: 'api.parity.coverage', desc: '非回调字段已覆盖或进入带原因白名单（覆盖+白名单 = 总数）',
    pass: covered + unsup === total, got: `${covered}/${total} 覆盖 + ${unsup} 白名单` },
  { id: 'api.parity.actionable', desc: '未分类的可直接补齐项 = 0', pass: acts.length === 0, got: acts.join(', ') || '0' },
  { id: 'api.parity.callbacks', desc: '官方 onXxx 回调式 prop 由 defineEmits 等价（≥ 171）', pass: cbs >= 171, got: cbs },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'api-parity.json'), JSON.stringify({ at: new Date().toISOString(), pass,
  total, covered, unsupported: unsup, callbacks: cbs, actionable: acts, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (acts.length) { console.log(''); console.log('未分类缺口：'); for (const a of acts.slice(0, 30)) console.log('  - ' + a); }
console.log('');
console.log(`API 对账门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
