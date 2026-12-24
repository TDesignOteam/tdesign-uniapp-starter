#!/usr/bin/env node
/**
 * 事件活性门禁：defineEmits 声明过的事件必须在组件里真的 emit 过，
 * 避免"API 对账通过但功能是死事件"。确因蒸汽模式底层能力不支持的，需列白名单并写原因。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const C = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
// 白名单：仅在 uni-app x 蒸汽模式无对应底层能力、或需外部数据源（文件系统/网络/滚动容器）时登记
const ALLOW = {
  't-calendar': { scroll: '蒸汽模式无 scroll 事件容器语义' },
  't-dropdown-item': { reset: '官方为命令式实例方法，UTS 无 relations 实例调用' },
  't-message': { 'action-btn-click': '官方 README 标注已废弃，无对应操作按钮属性' },
  't-navbar': { fail: '依赖小程序原生导航栏能力' },
  't-tabs': { scroll: '蒸汽模式无 scroll 事件容器语义' },
  't-upload': { drop: '无拖拽文件事件', fail: '依赖真实上传请求', success: '依赖真实上传请求', 'select-change': '依赖系统文件选择器' },
};
const rows = [];
for (const c of fs.readdirSync(C)) {
  const p = path.join(C, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const m = s.match(/defineEmits\(\[([^\]]*)\]\)/);
  if (!m) continue;
  const names = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  const fired = new Set([...s.matchAll(/emit\(\s*'([^']+)'/g)].map(x => x[1]));
  const dead = names.filter(n => !fired.has(n));
  const allowed = dead.filter(n => ALLOW[c]?.[n]);
  const missing = dead.filter(n => !ALLOW[c]?.[n]);
  rows.push({ comp: c, emits: names.length, dead, allowed, missing });
}
const allMissing = rows.filter(r => r.missing.length);
const stale = Object.entries(ALLOW).flatMap(([c, m]) => {
  const r = rows.find(x => x.comp === c);
  return Object.keys(m).filter(e => !r || !r.dead.includes(e)).map(e => `${c}.${e}`);
});
const CHECKS = [
  { id: 'emit.components', desc: '扫描 ≥ 70 个带 defineEmits 的组件', pass: rows.length >= 70, got: rows.length },
  { id: 'emit.liveness', desc: '声明但未触发且无原因白名单的事件 = 0', pass: allMissing.length === 0,
    got: allMissing.map(r => `${r.comp}:${r.missing.join(',')}`).join(' / ') || '0' },
  { id: 'emit.allowlist', desc: '白名单条目均对应真实未触发事件（无过期项）', pass: stale.length === 0, got: stale.join(', ') || '0' },
  { id: 'emit.budget', desc: '白名单总数 ≤ 12（防止用白名单掩盖缺口）', pass: Object.values(ALLOW).reduce((n, m) => n + Object.keys(m).length, 0) <= 12,
    got: Object.values(ALLOW).reduce((n, m) => n + Object.keys(m).length, 0) },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'emit-liveness.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, allowlist: ALLOW, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (allMissing.length) { console.log('\n待补活性事件：'); for (const r of allMissing) console.log(`  - ${r.comp}: ${r.missing.join(', ')}`); }
console.log(`\n事件活性门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
