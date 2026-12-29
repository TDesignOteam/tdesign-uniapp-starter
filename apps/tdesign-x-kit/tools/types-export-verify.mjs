#!/usr/bin/env node
/**
 * 统一类型出口门禁：参考 uView Pro X 的 types/global.uts，
 * 校验公共 context 类型 100% 来自官方真实字段、公共层统一 re-export、
 * UTS 跨端语法安全、包级入口存在且被组件真实消费。
 * 用法：node tools/types-export-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const PKG = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite');
const TYPES = path.join(PKG, 'types/global.uts');
const ENTRY = path.join(PKG, 'index.uts');
const KIT = path.join(PKG, 'common/x-kit.uts');
const FRAME = path.join(PKG, 'common/use-frame.uts');
const C = path.join(PKG, 'components');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';

// 从官方正本逐行统计 $emit/_trigger('...', { ... }) 的真实顶层字段名
const officialFields = new Set();
for (const c of fs.readdirSync(SRC)) {
  const p = path.join(SRC, c, c + '.vue');
  if (!fs.existsSync(p)) continue;
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith('//')) continue;
    if (!/(?:\$emit|_trigger)\('[^']+'\s*,\s*\{/.test(lines[i])) continue;
    let d = 0, started = false;
    for (let j = i; j < Math.min(i + 30, lines.length); j++) {
      const line = lines[j].trim().startsWith('//') ? '' : lines[j];
      for (let k = 0; k < line.length; k++) {
        const ch = line[k];
        if (ch === '{') { d++; started = true; continue; }
        if (ch === '}') { d--; if (started && d === 0) break; }
        if (d === 1 && /[A-Za-z_$]/.test(ch) && (k === 0 || !/\w/.test(line[k - 1]))) {
          const km = line.slice(k).match(/^([A-Za-z_$][\w$]*)\s*:/);
          if (km) officialFields.add(km[1]);
        }
      }
      if (started && d === 0) break;
    }
  }
}

const t = fs.existsSync(TYPES) ? fs.readFileSync(TYPES, 'utf8') : '';
const types = [...t.matchAll(/export type (\w+)\s*=\s*\{([^}]*)\}/g)].map(m => ({
  name: m[1],
  fields: [...m[2].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)].map(x => x[1]),
  nested: /\{/.test(m[2]),
}));
const allFields = types.flatMap(x => x.fields);
const offFields = allFields.filter(f => officialFields.has(f));
const factories = [...t.matchAll(/export function (make\w+)\([^)]*\): UTSJSONObject/g)].map(m => m[1]);
const factoryTyped = factories.filter(n => {
  const body = (t.match(new RegExp('export function ' + n + '\\([\\s\\S]*?\\n\\}')) || [])[0] || '';
  // Web VDOM 下 type 对象 as UTSJSONObject 只是纯类型断言，运行时没有 getBoolean/getString；
  // 必须返回字面量 as UTSJSONObject，让编译器注入 UTSJSONObject getter。
  return /const \w+: T\w+Context = \{/.test(body) && /return \{[^}]*\} as UTSJSONObject;/.test(body);
});
const kitFns = [...fs.readFileSync(KIT, 'utf8').matchAll(/export function (\w+)/g)].map(m => m[1]);
const frameFns = [...fs.readFileSync(FRAME, 'utf8').matchAll(/export function (\w+)/g)].map(m => m[1]);
const entry = fs.existsSync(ENTRY) ? fs.readFileSync(ENTRY, 'utf8') : '';
const consumers = [];
for (const c of fs.readdirSync(C)) {
  const p = path.join(C, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  if (s.includes("from '../../types/global.uts'") && /make\w+Context\(/.test(s)) consumers.push(c);
}
const popup = fs.readFileSync(path.join(C, 't-popup/t-popup.uvue'), 'utf8');
const popupTriggerOk = /function setVisible\(v: boolean, trigger: string\): void \{[\s\S]*?makeVisibleContext\(v, trigger\)[\s\S]*?emit\('visible-change', visibleCtx\)/.test(popup);

const CHECKS = [
  { id: 'types.count', desc: '统一出口导出 ≥ 9 个单层 context 类型', pass: types.length >= 9 && types.every(x => !x.nested), got: `${types.length}: ${types.map(x => x.name).join(',')}` },
  { id: 'types.official', desc: '导出类型字段 100% 命中官方 context 字段集（≥ 11）', pass: allFields.length >= 11 && offFields.length === allFields.length, got: `${offFields.length}/${allFields.length}（官方共 ${officialFields.size} 字段）` },
  { id: 'types.factories', desc: '≥ 3 个 context 工厂使用类型注解并返回字面量 as UTSJSONObject（Web getter 注入前提）', pass: factoryTyped.length >= 3, got: factoryTyped.join(',') || '0' },
  { id: 'types.reexport', desc: '统一出口覆盖 x-kit 全部纯函数与 useFrameAnimation', pass: [...kitFns, ...frameFns].every(fn => new RegExp('\\b' + fn + '\\b').test(t)), got: `${kitFns.length + frameFns.length} 个公共 API` },
  { id: 'types.entry', desc: '包级 index.uts 存在并 re-export 统一类型出口', pass: /export \* from '\.\/types\/global\.uts';/.test(entry), got: /export \* from '\.\/types\/global\.uts';/.test(entry) ? "export * from './types/global.uts'" : '空' },
  { id: 'types.utsSafe', desc: '不用 interface/namespace/any/响应式/平台副作用', pass: !/\binterface\b|\bnamespace\b|\bany\b|from 'vue'|uni\.|setInterval|setTimeout/.test(t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '')), got: '单层 type + 纯函数' },
  { id: 'types.consumed', desc: '≥ 1 个组件真实 import 统一出口并调用 context 工厂', pass: consumers.length >= 1, got: consumers.join(',') || '0' },
  { id: 'types.trigger', desc: 't-popup.visible-change.trigger 来自真实触发源而非硬编码 overlay', pass: popupTriggerOk, got: popupTriggerOk ? 'makeVisibleContext(v, trigger)' : '未接入' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'types-export.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS,
  officialFields: [...officialFields].sort(), types, factories, kitFns, frameFns, consumers }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n统一类型出口门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
