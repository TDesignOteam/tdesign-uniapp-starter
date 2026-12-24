#!/usr/bin/env node
/**
 * 模板符号门禁：检查 .uvue 模板里 {{ }} / :attr="" / @event="" 引用的标识符是否在 script 中定义。
 * 起因：t-picker 模板用了 cancelText/confirmText 但 script 未定义，5 端编译全过、真机展开才报
 * `Can't find variable: cancelText`（uni-app x 蒸汽模式运行时才解析模板表达式）。
 * 用法：node tools/template-symbol-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.uvue')) files.push(p);
  }
}
walk(path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components'));
const GLOBALS = new Set(['props','emit','uni','Math','JSON','Number','String','Boolean','Array','Object','Date','isNaN','parseInt','parseFloat','true','false','null','undefined','$event','e','event','i','n','j','k','item','index','v','key','value','list','l','s','el','ctx','options','name','text','vnode','slot','this']);
const issues = [];
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8').replace(/\r\r\n/g, '\n').replace(/\r\n/g, '\n');
  const tpl = (s.match(/<template>([\s\S]*?)<\/template>/) || [])[1] || '';
  const script = (s.match(/<script[^>]*>([\s\S]*?)<\/script>/) || [])[1] || '';
  const defined = new Set(GLOBALS);
  for (const m of script.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) defined.add(m[1]);
  for (const m of script.matchAll(/\bfunction\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) defined.add(m[1]);
  for (const m of script.matchAll(/import\s*\{([^}]*)\}/g)) {
    for (const x of m[1].split(',')) defined.add(x.trim().split(' as ').pop().trim());
  }
  // defineProps 键
  const propsBlock = (script.match(/defineProps\(\{([\s\S]*?)\}\);/) || [])[1] || '';
  for (const m of propsBlock.matchAll(/([A-Za-z_$][A-Za-z0-9_$]*):\s*\{\s*type:/g)) defined.add(m[1]);
  // v-for 局部变量
  for (const m of tpl.matchAll(/v-for="\s*\(([^)]*)\)\s+in/g)) for (const x of m[1].split(',')) defined.add(x.trim());
  for (const m of tpl.matchAll(/v-for="\s*([A-Za-z_$][A-Za-z0-9_$]*)\s+in/g)) defined.add(m[1]);
  const exprs = [];
  for (const m of tpl.matchAll(/\{\{([^}]*)\}\}/g)) exprs.push(m[1]);
  for (const m of tpl.matchAll(/(?::|@)[A-Za-z-]+\s*=\s*"([^"]*)"/g)) exprs.push(m[1]);
  for (const m of tpl.matchAll(/v-if="([^"]*)"|v-else-if="([^"]*)"/g)) exprs.push(m[1] || m[2] || '');
  const missing = new Set();
  for (const expr of exprs) {
    const cleaned = expr.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, "''");
    for (const m of cleaned.matchAll(/\b([A-Za-z_$][A-Za-z0-9_$]*)/g)) {
      const id = m[1];
      if (defined.has(id) || GLOBALS.has(id)) continue;
      // 跳过属性名（前面是 .）与对象键（后面是 :）
      const before = cleaned[m.index - 1];
      const after = cleaned.slice(m.index + id.length).trimStart()[0];
      if (before === '.' || after === ':') continue;
      // 排除字符串字面量残留与 CSS/关键字
      if (['px','rpx','in','of','new','return','void','typeof','instanceof','default'].includes(id)) continue;
      missing.add(id);
    }
  }
  if (missing.size) issues.push({ file: path.relative(ROOT, f), missing: [...missing].sort() });
}
const CHECKS = [
  { id: 'template.symbols', desc: `${files.length} 个组件模板引用的标识符均在 script 中定义`, pass: issues.length === 0, got: issues.length },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'template-symbols.json'), JSON.stringify({ at: new Date().toISOString(), pass, files: files.length, checks: CHECKS, issues }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
for (const it of issues) console.log(`  ${it.file}: ${it.missing.join(', ')}`);
console.log(`\n模板符号门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
