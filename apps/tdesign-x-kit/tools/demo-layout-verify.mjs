#!/usr/bin/env node
/**
 * demo 页排版对齐门禁（静态）：把第 15 轮从官方 demo/index.less 量出的间距口径固化下来。
 * 用法：node tools/demo-layout-verify.mjs
 *
 * 检出目标：用户反复反馈的「demo 没有间隔、没有对齐之前的 demo」退化：
 *   分组间距/字号、示例行上下间距、页面内边距、实例 16px 间距覆盖率、
 *   分组标题堆叠、组件 customStyle 能力缺失。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const pages = [...fs.readdirSync(path.join(ROOT, 'pages/demo'), { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => path.join(ROOT, 'pages/demo', d.name, d.name + '.uvue'))];
pages.push(path.join(ROOT, 'pages/showcase/showcase.uvue'));
const read = p => fs.readFileSync(p, 'utf8').replace(/\r\r\n/g, '\n').replace(/\r\n/g, '\n');
const rule = (s, cls) => {
  const m = s.match(new RegExp('^' + cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'm'));
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
};
const has = (css, decl) => css.includes(decl);

const EXPECT = [
  { cls: '.page__group', decls: ['font-size: 36rpx', 'font-weight: 700', 'margin-top: 64rpx', 'margin-bottom: 16rpx'] },
  { cls: '.page__row', decls: ['margin-top: 48rpx', 'margin-bottom: 48rpx'] },
  { cls: '.page__section', decls: ['padding: 32rpx', 'margin-bottom: 32rpx'] },
  { cls: '.page__title', decls: ['font-size: 48rpx', 'font-weight: 700'] },
  { cls: '.page__desc', decls: ['font-size: 28rpx'] },
  { cls: '.page', decls: ['padding-left: 32rpx', 'padding-right: 32rpx', 'padding-bottom: 64rpx'] },
];

const issues = [];
const pageStats = [];
for (const p of pages) {
  const s = read(p);
  const css = s.split('<style>')[1] || '';
  const rel = path.relative(ROOT, p);
  for (const e of EXPECT) {
    // 只校验模板里实际用到的类（button 页用 .button-example 而非 .page__row，部分页无分组标题）
    const used = s.includes('class="' + e.cls.slice(1) + '"') || s.includes('class="' + e.cls.slice(1) + ' ');
    if (!used) continue;
    const r = rule(css, e.cls);
    if (!r) { issues.push(`${rel}: 缺少 ${e.cls} 规则`); continue; }
    for (const d of e.decls) if (!has(r, d)) issues.push(`${rel}: ${e.cls} 缺少 ${d}`);
  }
  // 分组标题不能连续堆叠（两个 group 之间必须有实际内容）
  const lines = s.split('\n');
  const groupIdx = lines.map((l, i) => /<text class="page__group"/.test(l) ? i : -1).filter(i => i >= 0);
  for (let i = 1; i < groupIdx.length; i++) {
    if (groupIdx[i] - groupIdx[i - 1] <= 1) issues.push(`${rel}: 分组标题堆叠于第 ${groupIdx[i] + 1} 行`);
  }
  // page__row 内组件实例的 16px 间距覆盖率（<template #slot> 内是组件内部内容，不计为行内兄弟实例）
  let inside = false, slotDepth = 0, total = 0, spaced = 0;
  for (const l of lines) {
    if (l.includes('<view class="page__row')) inside = true;
    if (inside && /<template\s+#|<\/template>|<t-[a-z-]+\b/.test(l)) {
      for (const m of l.matchAll(/<template\s+#[^>]*>|<\/template>|<t-[a-z-]+[^>]*>/g)) {
        const tok = m[0];
        if (tok.startsWith('<template')) { slotDepth++; continue; }
        if (tok.startsWith('</template')) { slotDepth = Math.max(0, slotDepth - 1); continue; }
        if (slotDepth === 0) {
          total++;
          if (/custom-style="[^"]*margin-right/.test(tok)) spaced++;
        }
      }
    }
    if (inside && l.trim() === '</view>') inside = false;
  }
  const cov = total ? +(spaced / total).toFixed(3) : 1;
  pageStats.push({ page: rel, instances: total, spaced, coverage: cov });
  if (total && cov < 1) issues.push(`${rel}: 实例间距覆盖率 ${cov} < 1（${spaced}/${total}）`);
  // 禁止蒸汽模式不支持的 gap 混入
  if (/\b(column-gap|row-gap|gap)\s*:/.test(css)) issues.push(`${rel}: 使用了蒸汽模式非标准的 gap 属性`);
}

// 组件 customStyle 能力
const comps = fs.readdirSync(path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components'), { withFileTypes: true })
  .filter(d => d.isDirectory())
  .map(d => path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components', d.name, d.name + '.uvue'))
  .filter(p => fs.existsSync(p));
let customStyleOk = 0;
for (const p of comps) {
  const s = read(p);
  // 有些组件（如 t-popup）模板首层是容器，customStyle 绑在内层弹层节点上
  const tpl = (s.match(/<template>([\s\S]*?)<\/template>/) || [])[1] || '';
  const direct = /:style="[^"]*customStyle/.test(tpl);
  const merged = /:style="/.test(tpl) && /props\.customStyle/.test(s);
  if (s.includes('customStyle:') && (direct || merged)) customStyleOk++;
  else issues.push(`${path.relative(ROOT, p)}: 模板未绑定 customStyle`);
}

// navbar 标题与页面大标题一致性（row/col 用官方 "Layout 布局"、text/title 用 "Typography 排版" 聚合页名，属合理例外）
const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8'));
const nav = new Map(pj.pages.map(p => [p.path, (p.style && p.style.navigationBarTitleText) || '']));
const AGGREGATE = new Set(['pages/demo/row/row', 'pages/demo/col/col', 'pages/demo/text/text', 'pages/demo/title/title', 'pages/showcase/showcase']);
for (const p of pages) {
  const rel = path.relative(ROOT, p).replace(/\\/g, '/');
  const key = rel.replace(/\.uvue$/, '');
  if (AGGREGATE.has(key) || !nav.has(key)) continue;
  const s = read(p);
  const m = s.match(/<t-demo-page[^>]*\btitle="([^"]+)"/) || s.match(/<text class="page__title">([^<]+)<\/text>/);
  if (m && nav.get(key) !== m[1].trim()) issues.push(`navbar: ${rel}「${nav.get(key)}」与页面标题「${m[1].trim()}」不一致`);
}

const CHECKS = [
  { id: 'demo.layout.title-consistency', desc: 'navbar 标题与页面大标题一致（官方聚合页名除外）',
    pass: !issues.some(i => i.startsWith('navbar: ')), got: issues.filter(i => i.startsWith('navbar: ')).length + ' 处不一致' },
  { id: 'demo.layout.rules', desc: `${pages.length} 页 × ${EXPECT.length} 类公共样式全部符合官方间距令牌`,
    pass: !issues.some(i => /缺少|gap 属性/.test(i)), got: issues.filter(i => /缺少|gap 属性/.test(i)).length + ' 处不符' },
  { id: 'demo.layout.group-structure', desc: '分组标题不与相邻标题堆叠', pass: !issues.some(i => i.includes('堆叠')),
    got: issues.filter(i => i.includes('堆叠')).length + ' 处堆叠' },
  { id: 'demo.layout.instance-gap', desc: '每页 page__row 内组件实例间距覆盖率 = 100%（棘轮满额）',
    pass: !issues.some(i => i.includes('覆盖率')),
    got: `${pageStats.reduce((a, b) => a + b.spaced, 0)}/${pageStats.reduce((a, b) => a + b.instances, 0)} 实例` },
  { id: 'demo.layout.custom-style', desc: `${comps.length} 个组件根节点均绑定 customStyle`,
    pass: customStyleOk === comps.length, got: `${customStyleOk}/${comps.length}` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-layout.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, issues, pageStats, componentCount: comps.length }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (issues.length) { console.log('\n明细：'); for (const i of issues.slice(0, 30)) console.log('  - ' + i); }
console.log(`\ndemo 排版门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
