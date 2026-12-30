#!/usr/bin/env node
/**
 * App 蒸汽模式 CSS / 手势守卫：
 * App Android/iOS 蒸汽模式不接受后代选择器（如 .t-swiper__control .t-icon），
 * 曾导致 [plugin:uni:app-uvue-css] Invalid selector 编译失败。
 * 本门禁扫描 88 组件 + 88 demo 页的 <style> 规则，排除 #ifdef WEB 条件编译段后，
 * 断言不存在类选择器后代形式；附灵敏度自检防正则失效造成"假 0"。
 * 用法：node tools/steam-css-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');

const WEB_IFDEF = /\/\*\s*#ifdef\s+WEB\s*\*\/[\s\S]*?\/\*\s*#endif\s*\*\//g;
const DESC = /\.[a-zA-Z][\w-]*\s+\.[a-zA-Z][\w-]*/;

function scan(src, rel) {
  const si = src.indexOf('<style');
  if (si < 0) return { rules: 0, webBlocks: 0, bad: [] };
  const style = src.slice(si);
  const webBlocks = (style.match(WEB_IFDEF) || []).length;
  const css = style.replace(WEB_IFDEF, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const bad = [];
  let rules = 0;
  for (const m of css.matchAll(/([^{}]+)\{/g)) {
    const sel = m[1].trim();
    if (!sel || sel.startsWith('@') || sel.startsWith(':')) continue;
    rules++;
    for (const part of sel.split(',').map(s => s.trim())) {
      if (DESC.test(part)) bad.push(`${rel} :: ${part}`);
    }
  }
  return { rules, webBlocks, bad };
}

const files = [];
function collect(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collect(p);
    else if (e.name.endsWith('.uvue')) files.push(p);
  }
}
collect(path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components'));
collect(path.join(ROOT, 'pages/demo'));

const bad = [];
let ruleTotal = 0, webTotal = 0;
for (const p of files) {
  const r = scan(fs.readFileSync(p, 'utf8'), path.relative(ROOT, p));
  ruleTotal += r.rules;
  webTotal += r.webBlocks;
  bad.push(...r.bad);
}
// 灵敏度自检：非 WEB 段合成后代选择器必须命中，且 WEB 段内同类选择器须被正确豁免
const probeBad = scan('<style>.a .b { color: red; }</style>', '<probe>').bad.length;
const probeWeb = scan('<style>/* #ifdef WEB */ .a .b { color: red; } /* #endif */</style>', '<probe>').bad.length;
const sensitivity = probeBad === 1 && probeWeb === 0;
// 泛化 fab 拖拽经验：所有 @touchmove 处理函数必须阻止默认滚动，否则 scroll-view 会抢走手势
function touchMoveIssues(src, rel) {
  const si = src.indexOf('<style');
  const tpl = si < 0 ? src : src.slice(0, si);
  const out = [];
  for (const m of tpl.matchAll(/@touchmove(?:\.[a-z]+)?="([A-Za-z_$][\w$]*)"/g)) {
    const at = src.indexOf('function ' + m[1]);
    const body = at < 0 ? '' : src.slice(at, at + 700).split('\nfunction ')[0];
    if (!body.includes('preventDefault()')) out.push(`${rel} :: ${m[1]}`);
  }
  return out;
}
const touchBad = [];
for (const p of files.filter(f => f.includes('/components/'))) {
  touchBad.push(...touchMoveIssues(fs.readFileSync(p, 'utf8'), path.relative(ROOT, p)));
}
const touchProbeBad = touchMoveIssues('<template><view @touchmove="onMove"></view></template><script>function onMove(e: TouchEvent): void { x = 1; }</script>', '<probe>').length;
const touchProbeOk = touchMoveIssues('<template><view @touchmove="onMove"></view></template><script>function onMove(e: TouchEvent): void { e.preventDefault(); }</script>', '<probe>').length;
// App 蒸汽模式组件样式隔离：父组件给子组件传的 custom-class，其规则必须定义在子组件自己的 <style> 里
const CDIR = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
function customClassIssues(src, rel) {
  const si = src.indexOf('<style');
  const tpl = si < 0 ? src : src.slice(0, si);
  const out = [];
  for (const line of tpl.split('\n')) {
    const cm = line.match(/custom-class="([^"]+)"/);
    const tm = line.match(/<(t-[a-z-]+)/);
    if (!cm || !tm) continue;
    const target = path.join(CDIR, tm[1], tm[1] + '.uvue');
    if (!fs.existsSync(target)) continue;
    const css = fs.readFileSync(target, 'utf8').split('<style>')[1] || '';
    const re = new RegExp('\\.' + cm[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{');
    if (!re.test(css)) out.push(`${rel} -> ${tm[1]} .${cm[1]}`);
  }
  return out;
}
const customBad = [];
for (const p of files.filter(f => f.includes('/components/'))) {
  customBad.push(...customClassIssues(fs.readFileSync(p, 'utf8'), path.relative(ROOT, p)));
}
const customProbe = customClassIssues('<template>\n  <t-button custom-class="probe-not-exist"></t-button>\n</template>', '<probe>').length;

const CHECKS = [
  { id: 'steamCss.files', desc: '扫描组件 + demo 模板数 ≥ 176', pass: files.length >= 176, got: files.length },
  { id: 'steamCss.rules', desc: '扫描 CSS 规则数 ≥ 2800', pass: ruleTotal >= 2800, got: ruleTotal },
  { id: 'steamCss.conditionalWeb', desc: 'WEB 条件编译段 ≥ 2（证明豁免机制生效）', pass: webTotal >= 2, got: webTotal },
  { id: 'steamCss.descendants', desc: '非 WEB 条件编译段后代选择器 = 0（防 App 蒸汽模式 Invalid selector）',
    pass: bad.length === 0, got: bad.length },
  { id: 'steamCss.customClassRules', desc: 'custom-class 规则归属正确（防 App 蒸汽模式组件样式隔离导致失效）',
    pass: customBad.length === 0 && customProbe === 1, got: `${customBad.length} 处缺失规则，灵敏度 ${customProbe}/1` },
  { id: 'steamCss.touchMoveGuard', desc: '@touchmove 处理函数均阻止默认滚动（防 App 蒸汽模式抢手势）',
    pass: touchBad.length === 0 && touchProbeBad === 1 && touchProbeOk === 0,
    got: `${touchBad.length} 处缺失，灵敏度 ${touchProbeBad}/1 命中、${touchProbeOk}/0 豁免` },
  { id: 'steamCss.sensitivity', desc: '检测器灵敏度自检：非 WEB 命中 1/1、WEB 豁免 0/1',
    pass: sensitivity, got: `bad=${probeBad}, web=${probeWeb}` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'steam-css.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, bad }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
for (const b of bad.slice(0, 20)) console.log(`  DESC ${b}`);
for (const b of customBad.slice(0, 20)) console.log(`  CUSTOM ${b}`);
for (const b of touchBad.slice(0, 20)) console.log(`  TOUCH ${b}`);
console.log(`\n蒸汽模式 CSS 守卫 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
