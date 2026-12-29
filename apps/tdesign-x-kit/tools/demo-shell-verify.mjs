#!/usr/bin/env node
/**
 * Demo 页公共外壳复用门禁：对齐官方 t-demo-header + t-demo 的抽组件做法，
 * 断言 88 个 demo 页统一使用 t-demo-page，页面内不再重复标题/描述/通知/标签/白卡片节点，
 * 且组件自带默认插槽与官方无白卡片版式开关，标题与 pages.json 导航标题一致。
 * 用法：node tools/demo-shell-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const COMP = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components/t-demo-page/t-demo-page.uvue');
const src = fs.existsSync(COMP) ? fs.readFileSync(COMP, 'utf8') : '';
const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8'));
const nav = new Map(pj.pages.map(p => [p.path, (p.style && p.style.navigationBarTitleText) || '']));
const AGGREGATE = new Set(['pages/demo/row/row', 'pages/demo/col/col', 'pages/demo/text/text', 'pages/demo/title/title']);

const pages = fs.readdirSync(path.join(ROOT, 'pages/demo'), { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => path.join(ROOT, 'pages/demo', d.name, d.name + '.uvue'))
  .filter(p => fs.existsSync(p));
const reused = [], duplicated = [], titleBad = [];
for (const p of pages) {
  const s = fs.readFileSync(p, 'utf8');
  const tpl = s.slice(0, s.indexOf('<script'));
  const rel = path.relative(ROOT, p).replace(/\\/g, '/');
  const m = tpl.match(/<t-demo-page[^>]*\btitle="([^"]+)"/);
  if (m) reused.push(rel);
  if (/<scroll-view class="page"|<text class="page__title"|<text class="page__desc"|<text class="page__notice"|<text class="page__label"|<view class="page__section"/.test(tpl)) {
    duplicated.push(rel);
  }
  const key = rel.replace(/\.uvue$/, '');
  if (m && !AGGREGATE.has(key) && nav.has(key) && nav.get(key) !== m[1]) titleBad.push(`${rel}: ${nav.get(key)} != ${m[1]}`);
}
const componentOk = src.includes('<slot') && src.includes('page__section--plain')
  && ['title:', 'desc:', 'section:', 'customStyle:'].every(k => src.includes(k));

const CHECKS = [
  { id: 'shell.reuse', desc: '88 个 demo 页统一复用 t-demo-page 公共外壳', pass: reused.length === pages.length && pages.length >= 88,
    got: `${reused.length}/${pages.length}` },
  { id: 'shell.noDuplicates', desc: '页面模板不再重复标题/描述/通知/标签/白卡片节点', pass: duplicated.length === 0, got: `${duplicated.length} 处残留` },
  { id: 'shell.component', desc: '公共组件含默认插槽与官方无白卡片版式开关', pass: componentOk, got: componentOk ? 'slot + plain + 4 props' : '缺失' },
  { id: 'shell.titles', desc: '外壳 title 与 pages.json 导航标题一致（官方聚合页名除外）', pass: titleBad.length === 0, got: `${titleBad.length} 处不一致` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-shell.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, duplicated, titleBad }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
for (const d of duplicated.slice(0, 10)) console.log(`  DUP ${d}`);
for (const t of titleBad.slice(0, 10)) console.log(`  TITLE ${t}`);
console.log(`\nDemo 外壳复用门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
