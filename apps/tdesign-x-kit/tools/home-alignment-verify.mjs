#!/usr/bin/env node
/**
 * 首页对齐门禁：把 pages/index/index.uvue 与官方 tdesign-uniapp example/src/pages/home 对账，
 * 断言 7 个分类名/图标、官方子项文案序列、logo 资源、页脚声明与页面标题一致，
 * 且映射到本工程 demo 页的 path 全部真实存在。
 * 用法：node tools/home-alignment-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const OFF = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/tdesign-uniapp/example/src/pages/home/data';
const HOME = path.join(ROOT, 'pages/index/index.uvue');
const src = fs.readFileSync(HOME, 'utf8');
const KEYS = ['chat', 'base', 'nav', 'form', 'display', 'ux', 'other'];

const names = (src.match(/const names: Array<string> = (\[[^\]]*\]);/) || [])[1] || '[]';
const icons = (src.match(/const icons: Array<string> = (\[[^\]]*\]);/) || [])[1] || '[]';
const myNames = JSON.parse(names.replace(/'/g, '"'));
const myIcons = JSON.parse(icons.replace(/'/g, '"'));
const myChildren = [...src.matchAll(/^  '([A-Za-z][^']*)',$/gm)].map(m => m[1]);

const offNames = [], offIcons = [], offChildren = [];
for (const k of KEYS) {
  const d = JSON.parse(fs.readFileSync(path.join(OFF, k + '.json'), 'utf8'))[k];
  offNames.push(d.name.trim());
  offIcons.push(d.icon);
  offChildren.push(d.childArr.map(c => c.name + '|' + c.label).join(';'));
}
const norm = s => s.split(';').filter(x => x.length > 0).map(x => x.split('|').slice(0, 2).join('|')).join(';');
const childOk = KEYS.every((k, i) => norm(myChildren[i] || '') === offChildren[i]);
const paths = myChildren.flatMap(s => s.split(';').filter(Boolean).map(x => x.split('|')[2]).filter(p => p && p.length > 0));
const badPaths = paths.filter(p => !fs.existsSync(path.join(ROOT, 'pages/demo', p, p + '.uvue')));
const totalMapped = paths.length;
const totalChildren = myChildren.reduce((n, s) => n + s.split(';').filter(Boolean).length, 0);

const logo = path.join(ROOT, 'static/TDesign-logo_light.png');
const officialLogo = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/tdesign-uniapp/example/src/static/TDesign-logo_light.png';
const md5 = f => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
const logoOk = fs.existsSync(logo) && fs.existsSync(officialLogo) && md5(logo) === md5(officialLogo);
const title = (JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8')).pages[0].style || {}).navigationBarTitleText || '';
const footerOk = src.includes('《TDesign组件库服务声明》') && src.includes('该网站仅演示示例，不收集个人信息。') && src.includes('Copyright © 1998 - 2026 All Rights Reserved');
const descOk = src.includes('TDesign 适配 uni-app 的组件库') && src.includes('/static/TDesign-logo_light.png');

const CHECKS = [
  { id: 'home.categories', desc: '分类名与官方 7 类一致（AI Chat 对话 / 基础 / 导航 / 输入 / 数据展示 / 反馈 / 其他）',
    pass: myNames.length === 7 && myNames.join('|') === offNames.join('|'), got: myNames.join(' / ') },
  { id: 'home.icons', desc: '分类图标与官方 icon 名一致', pass: myIcons.join('|') === offIcons.join('|'), got: myIcons.join(',') },
  { id: 'home.children', desc: '分类子项名称/中文标签序列 = 官方 data/*.json', pass: childOk && totalChildren >= 70,
    got: `${totalChildren} 个官方子项，${childOk ? '序列一致' : '序列不一致'}` },
  { id: 'home.paths', desc: '映射到本工程 demo 页的 path 全部存在', pass: totalMapped >= 60 && badPaths.length === 0,
    got: `${totalMapped}/${totalChildren} 已映射，${badPaths.length} 处无效路径` },
  { id: 'home.logo', desc: 'TDesign logo 资源与官方 example/static 字节一致', pass: logoOk, got: logoOk ? 'md5 一致' : '缺失或不一致' },
  { id: 'home.text', desc: '描述文案 / 页脚声明 / 版权与官方首页一致', pass: descOk && footerOk,
    got: `desc=${descOk}, footer=${footerOk}` },
  { id: 'home.title', desc: '页面标题 = TDesign UI（官方非 H5 导航栏标题）', pass: title === 'TDesign UI', got: title },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'home-alignment.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, myNames, offNames, badPaths }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n首页对齐门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
