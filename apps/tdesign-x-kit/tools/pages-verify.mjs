#!/usr/bin/env node
// 逐页验证：读 pages.json → 起 dev server → 对每页独立 CDP 截图/指纹/规范检查
// 用法：node tools/pages-verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const WORKSPACE = path.resolve(ROOT, '..');
const OUT = path.join(TOOLS, 'out');
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const VERIFY = path.join(TOOLS, 'ui-verify.mjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = s => s.replace(/\x1b\[[0-9;]*m/g, '');

const pj = fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8');
const allPages = [...pj.matchAll(/"path"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
const allTitles = [...pj.matchAll(/"navigationBarTitleText"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
// PAGES_ONLY=paragraph,collapse 可只验证指定页（用于新增页快速回归，默认仍为全量）
const only = (process.env.PAGES_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const picked = allPages.map((_, i) => i).filter(i => only.length === 0 || only.some(k => allPages[i].includes(k)));
const pages = picked.map(i => allPages[i]);
const titles = picked.map(i => allTitles[i]);

const log = path.join(OUT, 'pages-server.log');
fs.writeFileSync(log, '');
const fd = fs.openSync(log, 'a');
const child = spawn(CLI, ['launch', 'web', '--project', ROOT, '--continue-on-error', 'true'],
  { stdio: ['ignore', fd, fd], detached: true });
let port = null;
for (let i = 0; i < 240; i++) {
  await sleep(300);
  const m = clean(fs.readFileSync(log, 'utf8')).match(/http:\/\/localhost:(\d+)\//);
  if (m) { port = Number(m[1]); break; }
}
if (!port) { console.error('dev server 未就绪'); process.exit(1); }
for (let i = 0; i < 40; i++) {
  try { if ((await fetch(`http://localhost:${port}/#/${pages[0]}`, { signal: AbortSignal.timeout(3000) })).status === 200) break; } catch { /* wait */ }
  await sleep(300);
}
console.log(`dev server :${port}, ${pages.length} 个页面`);

const results = [];
for (let i = 0; i < pages.length; i++) {
  const pp = pages[i];
  const label = 'page-' + pp.replace(/\//g, '-');
  const f = path.join(TOOLS, 'out/ui', `${label}.json`);
  // dev server 按需编译：首屏偶发瞬时白屏，重试一次（不掩盖真实错误）
  let d = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    spawnSync(process.execPath, [VERIFY, label, `http://localhost:${port}/#/${pp}`, String(9500 + i), '--partial', '--no-interactions'],
      { encoding: 'utf8', timeout: 120000 });
    if (!fs.existsSync(f)) continue;
    d = JSON.parse(fs.readFileSync(f, 'utf8'));
    const nodes = d.fingerprint?.nodes?.length || 0;
    const dom = d.fingerprint?.domElements || 0;
    if (!d.error && nodes + dom > 0) break;
    // 白屏多因 dev server 按需编译未完成：先主动触发该页编译，再给足编译窗口
    try { await fetch(`http://localhost:${port}/#/${pp}`, { signal: AbortSignal.timeout(5000) }); } catch { /* wait */ }
    await sleep(3000);
  }
  if (!d) { results.push({ path: pp, title: titles[i] || '', pass: false, error: '验证器未产出' }); continue; }
  const spec = d.specCompliance || { checked: 0, passed: 0, failed: [] };
  const render = d.render?.issues || [];
  const pass = !d.error && render.length === 0 && spec.failed.length === 0 && ((d.fingerprint?.nodes.length || 0) > 0 || (d.fingerprint?.domElements || 0) > 0);
  results.push({
    path: pp, title: titles[i] || '', pass,
    nodes: d.fingerprint?.nodes.length || 0,
    domElements: d.fingerprint?.domElements || 0,
    segments: d.screenshots?.length || 1,
    screenshot: d.screenshot,
    specChecked: spec.checked, specPassed: spec.passed, specFails: spec.failed.map(x => x.id),
    renderIssues: render.map(x => x.message), consoleErrors: d.consoleErrors || [],
    error: d.error || null,
  });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${pp.padEnd(34)} nodes=${results.at(-1).nodes} spec=${spec.passed}/${spec.checked} seg=${results.at(-1).segments}`);
  if (!pass) console.log('   ', JSON.stringify(results.at(-1).renderIssues.concat(results.at(-1).specFails)).slice(0, 300));
}
try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGKILL'); } catch { /* ignore */ } }

const report = {
  at: new Date().toISOString(), project: ROOT, pages: results.length,
  passed: results.filter(r => r.pass).length, results,
};
fs.writeFileSync(path.join(OUT, 'pages-report.json'), JSON.stringify(report, null, 2));

const rows = results.map(r => `| ${r.path} | ${r.title} | ${r.pass ? 'PASS' : 'FAIL'} | ${r.nodes} | ${r.specPassed}/${r.specChecked} | ${r.segments} |`).join('\n');
const md = `# 多页面 Demo 结构与逐页验证报告

> ${report.at} · HBuilderX 5.39 / uni-app x Web VDOM / Chrome headless CDP

## 结构

- \`pages/index/index.uvue\`：对齐官方 tdesign-uniapp example 首页，TDesign logo + 7 个官方分类卡片（AI Chat 对话 / 基础 / 导航 / 输入 / 数据展示 / 反馈 / 其他）+ 官方图标与页脚声明；卡片展开后按官方子项名称跳转本工程 demo 页。
- \`pages/demo/<component>/<component>.uvue\`：每个组件一个独立 demo 页（共 ${pages.length - 2} 页），统一外壳（标题/说明/分区）+ 该组件官方示例内容。
- \`pages/showcase/showcase.uvue\`：${pages.length - 2} 个组件全量总览页，继续作为视觉回归/规范断言/交互闭环的基线。
- \`pages.json\`：共注册 **${pages.length} 个页面**（入口 1 + 总览 1 + demo ${pages.length - 2}）。

Web VDOM dev server 按 \`/<page-path>\` 直接渲染对应页面，因此验证器可以逐页独立访问，不再依赖 SPA 路由跳转。

## 逐页验证（partial 模式）

单组件页只校验"该页存在的项"：跳过不存在的规范选择器、跳过全量实例数期望、跳过交互用例；仍做真实截图、滚动分段、样式指纹、零尺寸/溢出检查与控制台异常采集。总览页承担 93 项规范断言与 10 个交互用例的完整闭环。

| 页面 | 标题 | 结果 | t-* 指纹节点 | 规范断言 | 截图段 |
| --- | --- | --- | --- | --- | --- |
${rows}

**合计 ${report.passed}/${report.pages} 页通过。**

## 复跑

\`\`\`bash
cd ${ROOT}
node tools/pages-verify.mjs                       # 逐页验证
node tools/multiend-verify.mjs                   # 5 端编译（Web 门禁会逐页请求触发按需编译）
node tools/ui-loop.mjs --reset --acceptance      # 总览页基线 + 93 项规范 + 10 交互
node tools/ui-loop.mjs --reset --seed --rounds 5 # 回归闭环
\`\`\`
`;
fs.writeFileSync(path.join(WORKSPACE, 'PAGES-REPORT.md'), md);
console.log(`\n合计 ${report.passed}/${report.pages} 页通过 → PAGES-REPORT.md`);
// 有失败页必须让父门禁（verify-all 阶段 4）感知，避免退出码 0 掩盖逐页问题
if (report.passed !== report.pages) process.exit(1);
