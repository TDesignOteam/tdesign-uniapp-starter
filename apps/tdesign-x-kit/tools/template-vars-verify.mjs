#!/usr/bin/env node
/**
 * 模板变量静态守卫：把 iOS 蒸汽模式真机才暴露的 `Can't find variable: xxx`
 * 泛化为全量离线检查。扫描 pages/demo 与 88 个组件模板中的 {{ ... }}、
 * :prop / @event / v-if / v-show / v-model 表达式，抽取裸标识符，
 * 与 <script> 声明、defineProps、v-for 局部变量、插槽作用域变量及内置全局比对。
 * 用法：node tools/template-vars-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');

const BUILTIN = new Set([
  'true', 'false', 'null', 'undefined', 'Math', 'Number', 'String', 'Boolean', 'Array',
  'Object', 'JSON', 'Date', 'parseInt', 'parseFloat', 'isNaN', 'console', 'uni', 'this',
  '$event', '$index', '$item', 'props', 'status', 'emit',
]);

function scan(src, rel) {
  const si = src.indexOf('<script');
  if (si < 0) return { exprs: 0, bad: [] };
  const tpl = src.slice(0, si), script = src.slice(si);
  const defined = new Set(
    [...script.matchAll(/\b(?:function|const|let|var|class|import)\s+([a-zA-Z_$][\w$]*)|import\s*\{([^}]+)\}/g)]
      .flatMap(m => m[1] ? [m[1]] : m[2].split(',').map(s => s.trim().split(/\s+as\s+/).pop())),
  );
  // Vue 3 模板可直接使用 defineProps 声明的属性名
  const blk = (script.match(/defineProps\(\{([\s\S]*?)\n\}\)/) || [])[1] || '';
  for (const p of blk.matchAll(/([a-zA-Z][\w]*)\s*:\s*\{/g)) defined.add(p[1]);
  // v-for 局部变量（含嵌套与函数调用表达式，如 v-for="(c, j) in colsOf(i)"）
  for (const m of tpl.matchAll(/v-for="\(([^)]*)\)\s+in\s+[^"]+"|v-for="([a-zA-Z_$][\w$]*)\s+in\s+[^"]+"/g)) {
    for (const id of (m[1] || m[2] || '').matchAll(/[a-zA-Z_$][\w$]*/g)) defined.add(id[0]);
  }
  for (const m of tpl.matchAll(/#[a-zA-Z][\w-]*\s*=\s*"([^"]+)"|slot-scope="([^"]+)"/g)) {
    for (const id of (m[1] || m[2] || '').matchAll(/[a-zA-Z_$][\w$]*/g)) defined.add(id[0]);
  }
  const exprs = [
    ...[...tpl.matchAll(/\{\{([^}]+)\}\}/g)].map(m => m[1]),
    ...[...tpl.matchAll(/(?::|@|v-if=|v-show=|v-model=)[a-zA-Z][\w-]*="([^"]+)"/g)].map(m => m[1]),
  ];
  const bad = [];
  for (const e of exprs) {
    const clean = e.replace(/"[^"]*"|'[^']*'/g, '""');
    for (const m of clean.matchAll(/(?<![.\w$])([a-zA-Z_$][\w$]*)/g)) {
      const n = m[1];
      if (/^\s*:/.test(clean.slice(m.index + n.length))) continue; // 对象字面量键
      if (BUILTIN.has(n) || defined.has(n)) continue;
      bad.push(`${rel} :: ${n} :: ${e.trim().slice(0, 80)}`);
    }
  }
  return { exprs: exprs.length, bad };
}

const files = [];
function collect(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collect(p);
    else if (e.name.endsWith('.uvue')) files.push(p);
  }
}
collect(path.join(ROOT, 'pages/demo'));
collect(path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components'));

const bad = [];
let exprTotal = 0;
for (const p of files) {
  const r = scan(fs.readFileSync(p, 'utf8'), path.relative(ROOT, p));
  exprTotal += r.exprs;
  bad.push(...r.bad);
}
// 灵敏度自检：证明检测器确实能抓到未定义模板变量，避免正则失效造成"假 0"
const probe = scan('<template><text :class="missingVar">{{ notDeclared }}</text></template>\n<script setup lang="uts">const ok = 1;</script>', '<probe>');
const sensitivity = probe.bad.length === 2 && probe.bad.some(b => b.includes('missingVar')) && probe.bad.some(b => b.includes('notDeclared'));

const CHECKS = [
  { id: 'templateVars.files', desc: '扫描 demo + 组件模板数 ≥ 176', pass: files.length >= 176, got: files.length },
  { id: 'templateVars.expressions', desc: '扫描模板表达式数 ≥ 2100', pass: exprTotal >= 2100, got: exprTotal },
  { id: 'templateVars.undefined', desc: '模板未定义标识符 = 0（防真机 Can\'t find variable）', pass: bad.length === 0, got: bad.length },
  { id: 'templateVars.sensitivity', desc: '检测器灵敏度自检：合成未定义变量须命中 2/2', pass: sensitivity, got: `${probe.bad.length}/2` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'template-vars.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, bad }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
for (const b of bad.slice(0, 20)) console.log(`  UNDEF ${b}`);
console.log(`\n模板变量守卫 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
