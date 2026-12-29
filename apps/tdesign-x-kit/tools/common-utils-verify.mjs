#!/usr/bin/env node
/** 公共纯函数层门禁：量化复用度，并拦住"又在组件里手写同名工具函数"的回退。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tools/out');
const C = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
const U = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/common/x-kit.uts');
const F = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/common/use-frame.uts');
const src = fs.readFileSync(U, 'utf8');
const exported = [...src.matchAll(/export function (\w+)/g)].map(m => m[1]);
const users = [];
const frameUsers = [];
const getterUsers = [];
const inlineDup = [];
const NAMES = ['trimByCharacter', 'offsetUnit', 'offUnit', 'withUnit', 'joinClasses', 'splitComma'];
for (const c of fs.readdirSync(C)) {
  const p = path.join(C, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  if (s.includes("../../common/x-kit.uts") || s.includes("../../types/global.uts")) users.push(c);
  if (s.includes("../../common/use-frame.uts")) frameUsers.push(c);
  if (/prop(?:Str|Num|Bool)\(/.test(s)) getterUsers.push(c);
  for (const n of NAMES) if (new RegExp('function ' + n + '\\(').test(s)) inlineDup.push(`${c}.${n}`);
}
const CHECKS = [
  { id: 'utils.module', desc: '公共模块导出 ≥ 6 个纯函数', pass: exported.length >= 6, got: exported.join(',') },
  { id: 'utils.users', desc: '接入公共纯函数层的组件 ≥ 44 个（逐轮提升）', pass: users.length >= 44, got: users.length },
  { id: 'utils.getter', desc: '走公共 propXxx 的对象透传组件 ≥ 13 个', pass: getterUsers.length >= 13, got: getterUsers.length },
  { id: 'utils.composable', desc: 'useFrameAnimation 被 ≥ 2 个组件复用且统一清理定时器', pass: frameUsers.length >= 2 && /onUnmounted/.test(fs.readFileSync(F, 'utf8')), got: frameUsers.join(',') || '0' },
  { id: 'utils.inline', desc: '组件内不再手写同名工具函数', pass: inlineDup.length === 0, got: inlineDup.join(',') || '0' },
  { id: 'utils.pure', desc: '公共层不引入响应式/平台副作用', pass: !/from 'vue'|uni\.|setInterval|setTimeout/.test(src), got: '纯函数' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'common-utils.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, exported, users, frameUsers, getterUsers, inlineDup }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n公共纯函数层门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
