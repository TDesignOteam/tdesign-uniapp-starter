#!/usr/bin/env node
/**
 * 一键全量验收：串起 22 个静态门禁、5 端编译、28 个交互门禁、总览基线、90 页 CDP 与 Web 打包，
 * 汇总为 tools/out/acceptance.json 并打印门禁矩阵。
 * 用法：node tools/verify-all.mjs [--skip-heavy] [--fast]
 *   --skip-heavy 只跑 22 个静态门禁（约 3s）
 *   --fast       静态 + 5 端编译 + 8 个高价值交互门禁 + 12 页 CDP 抽样（约 3~4 分钟）
 *   （默认）     全量 54 项（约 14 分钟）；每次结果都记录 ms 耗时，可用 --audit 查看排名
 *
 * 注意：必须异步 spawn + 进程组 kill。spawnSync 的 timeout 只给直接子进程发 SIGTERM 并等待其退出，
 * 而门禁脚本会 spawn detached 的 HBuilderX CLI / 无头 Chrome，曾导致整条验收链挂死 40+ 分钟。
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
fs.mkdirSync(OUT, { recursive: true });
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const skipHeavy = process.argv.includes('--skip-heavy');
const fast = process.argv.includes('--fast') && !skipHeavy;
const audit = process.argv.includes('--audit');
if (audit) {
  const p = path.join(OUT, 'acceptance.json');
  if (!fs.existsSync(p)) { console.log('尚无 acceptance.json'); process.exit(0); }
  const d = JSON.parse(fs.readFileSync(p, 'utf8'));
  const rows = d.results.filter(r => r.ms != null).sort((a, b) => b.ms - a.ms);
  const totalMs = d.durationMs || d.results.reduce((n, r) => n + (r.ms || 0), 0);
  console.log(`门禁耗时排名（${d.mode || '模式未记录'}，总 ${(totalMs / 1000).toFixed(1)}s）：`);
  for (const r of rows.slice(0, 20)) console.log(`  ${String(Math.round(r.ms / 1000)).padStart(4)}s  ${r.name}`);
  process.exit(0);
}
// fast 模式：只跑历史上捕获过真实缺陷 / 覆盖最广的交互门禁，pages-verify 抽样
const FAST_INTERACTIONS = [
  'popup-interaction-verify', 'edge-interaction-verify', 'gap-interaction-verify',
  'payload-context-interaction-verify', 'official-example-api-verify',
  'official-example-shape-interaction-verify', 'prop-behavior-interaction-verify',
  'new-api-interaction-verify',
];
const FAST_PAGES = 'pages/index/index,pages/showcase/showcase,pages/demo/button/button,pages/demo/loading/loading,pages/demo/avatar/avatar,pages/demo/form/form,pages/demo/popup/popup,pages/demo/tag/tag,pages/demo/swiper/swiper,pages/demo/progress/progress,pages/demo/date-time-picker/date-time-picker,pages/demo/input/input';

const STATIC = [
  'demo-layout-verify', 'demo-coverage-verify', 'template-symbol-verify', 'token-coverage-verify',
  'device-coverage-verify', 'api-parity-verify', 'default-parity-verify', 'enum-parity-verify', 'event-parity-verify', 'demo-variety-verify', 'geometry-verify', 'emit-liveness-verify', 'prop-usage-verify', 'event-payload-verify', 'common-utils-verify', 'types-export-verify', 'demo-official-verify', 'demo-example-shape-verify', 'template-vars-verify', 'steam-css-verify', 'home-alignment-verify', 'demo-shell-verify',
];
const INTERACTIONS = [
  'popup-interaction-verify', 'toast-interaction-verify', 'relation-interaction-verify',
  'fab-sheet-interaction-verify', 'rate-interaction-verify', 'stepper-interaction-verify',
  'gesture-interaction-verify', 'input-interaction-verify', 'final-polish-verify',
  'dialog-interaction-verify', 'guide-interaction-verify', 'media-interaction-verify',
  'subsidiary-interaction-verify', 'new-api-interaction-verify', 'edge-interaction-verify', 'click-through-verify', 'slider-interaction-verify', 'stress-interaction-verify', 'gap-interaction-verify',   'popup-instance-interaction-verify', 'emit-behavior-interaction-verify', 'prop-behavior-interaction-verify', 'truncate-interaction-verify', 'cell-spacing-interaction-verify', 'payload-context-interaction-verify', 'popup-layer-interaction-verify', 'official-example-api-verify', 'official-example-shape-interaction-verify',
];
const results = [];
function killMatching(predicate, label) {
  const p = spawnSync('ps', ['-eo', 'pid=,command='], { encoding: 'utf8' });
  let n = 0;
  for (const line of (p.stdout || '').split('\n')) {
    if (!predicate(line)) continue;
    const pid = Number(line.trim().split(/\s+/)[0]);
    if (pid > 0) { try { process.kill(pid, 'SIGTERM'); n++; } catch { /* ignore */ } }
  }
  if (n) console.log(`      清理 ${label} 残留 ${n} 个`);
}
const cleanupHeadless = () => killMatching(l => l.includes('--headless=new') && l.includes('--user-data-dir=/tmp/chrome-'), 'headless Chrome');
const cleanupProjectCli = () => killMatching(l => l.includes('cli launch web') && l.includes('--project ' + ROOT), 'dev server');
const HX = '/Applications/HBuilderX.app/Contents/MacOS/HBuilderX';
function hxRunning() {
  const p = spawnSync('ps', ['-eo', 'command'], { encoding: 'utf8' });
  return (p.stdout || '').includes(HX);
}
async function ensureHBuilderX() {
  if (hxRunning()) return true;
  console.log('      HBuilderX 未运行，执行 cli open 恢复');
  spawnSync(CLI, ['open'], { encoding: 'utf8', timeout: 30000 });
  for (let i = 0; i < 30; i++) { await sleep(500); if (hxRunning()) return true; }
  return false;
}

// 异步 + detached 进程组：超时后 SIGKILL 整个组，孙进程（CLI/Chrome）一并退出
function spawnAsync(argv0, args, timeout) {
  return new Promise(resolve => {
    const tmp = path.join(OUT, '.verify-all-stdio.tmp');
    const fd = fs.openSync(tmp, 'w');
    const child = spawn(argv0, args, { stdio: ['ignore', fd, fd], detached: true });
    let settled = false;
    const finish = (status, errorCode) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { fs.closeSync(fd); } catch { /* ignore */ }
      let out = '';
      try { out = fs.readFileSync(tmp, 'utf8'); } catch { /* ignore */ }
      resolve({ status, errorCode, out });
    };
    const timer = setTimeout(() => {
      try { process.kill(-child.pid, 'SIGKILL'); } catch { /* ignore */ }
      cleanupHeadless();
      finish(null, 'ETIMEDOUT');
    }, timeout);
    child.on('exit', status => finish(status, null));
    child.on('error', e => finish(null, e.code));
  });
}
async function run(stage, name, args = [], timeout = 180000, retry = 0) {
  const f = path.join(TOOLS, name.endsWith('.mjs') ? name : name + '.mjs');
  const t0 = Date.now();
  let status, errorCode, out, ok = false, attempts = 0;
  for (let attempt = 0; attempt <= retry; attempt++) {
    attempts = attempt + 1;
    ({ status, errorCode, out } = await spawnAsync(process.execPath, [f, ...args], timeout));
    ok = status === 0;
    if (ok || attempt === retry) break;
    // 运行模式按需编译：首个 CDP 页偶发瞬时白屏，重试一次（不掩盖真实错误）
    console.log(`      ${name} 首轮失败，等待按需编译后重试 (${attempt + 1}/${retry})`);
    await sleep(1200);
  }
  const summary = (out.match(/[^\n]*→ (?:PASS|FAIL)[^\n]*/g) || []).pop() || '';
  const timedOut = errorCode === 'ETIMEDOUT';
  const ms = Date.now() - t0;
  results.push({ stage, name, pass: ok, summary: summary.trim(), status, timedOut, attempts, ms });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${stage}] ${name.padEnd(34)} ${summary.trim()}${attempts > 1 ? ` (重试 ${attempts} 次)` : ''}${timedOut ? ' (timeout, 进程组已清理)' : ''} ${(ms / 1000).toFixed(1)}s`);
  return ok;
}
async function shell(stage, name, cmd, args, timeout = 300000) {
  const t0 = Date.now();
  const { status, out } = await spawnAsync(cmd, args, timeout);
  const ok = status === 0;
  results.push({ stage, name, pass: ok, status, summary: '', ms: Date.now() - t0 });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${stage}] ${name.padEnd(34)}`);
  return { ok, out };
}

const tAll = Date.now();
console.log(`=== 阶段 1/5：静态门禁${fast ? '（fast 模式）' : ''} ===`);
for (const s of STATIC) await run('static', s, [], 60000);
if (!skipHeavy) {
  await ensureHBuilderX();
  console.log('\n=== 阶段 2/5：5 端真编译 ===');
  await run('compile', 'multiend-verify', [], 600000);

  console.log(`\n=== 阶段 3/5：${fast ? FAST_INTERACTIONS.length + ' 个高价值' : '28 个'}交互门禁${fast ? '' : ' + 总览基线'}（需 dev server）===`);
  const log = path.join(OUT, 'acceptance-server.log');
  let server = null, ready = false;
  // CLI 偶发互斥锁/残留导致启动无输出，先清理再起，失败则重试一次
  for (let attempt = 0; attempt < 2 && !ready; attempt++) {
    cleanupProjectCli();
    fs.writeFileSync(log, '');
    const fd = fs.openSync(log, 'a');
    server = spawn(CLI, ['launch', 'web', '--project', ROOT, '--continue-on-error', 'true'],
      { stdio: ['ignore', fd, fd], detached: true });
    fs.closeSync(fd);
    for (let i = 0; i < 120; i++) {
      try { if ((await fetch('http://localhost:5173/#/pages/index/index', { signal: AbortSignal.timeout(2000) })).status === 200) { ready = true; break; } } catch { /* wait */ }
      await sleep(500);
    }
    if (!ready && server) {
      try { process.kill(-server.pid, 'SIGTERM'); } catch { /* ignore */ }
      await ensureHBuilderX();
      await sleep(1500);
      console.log('      dev server 首轮未就绪，恢复 HBuilderX/清理 CLI 后重试');
    }
  }
  if (!ready) { results.push({ stage: 'interaction', name: 'dev-server', pass: false, summary: '5173 未就绪（含重试）' }); console.log('FAIL dev-server 未就绪（含重试）'); }
  else {
    for (const s of (fast ? FAST_INTERACTIONS : INTERACTIONS)) await run('interaction', s, [], 120000, 1);
    if (!fast) await run('baseline', 'ui-loop', ['--reset', '--acceptance'], 180000);
  }
  cleanupHeadless();
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* ignore */ }
  await sleep(1500);
  cleanupProjectCli();

  if (fast) process.env.PAGES_ONLY = FAST_PAGES;
  console.log(`\n=== 阶段 4/5：${fast ? '12 页抽样' : '全量逐页'} CDP ===`);
  await run('pages', 'pages-verify', [], 900000);
  if (fast) delete process.env.PAGES_ONLY;

  if (fast) { console.log('\n（fast 模式跳过 Web 打包；发布前请跑全量）'); }
  console.log('\n=== 阶段 5/5：Web 打包 + 日志检查 ===');
  const pub = fast ? { ok: true, out: '' } : await shell('publish', 'publish-web', CLI,
    ['publish', 'web', '--project', ROOT, '--webTitle', 'TDesign uni-app x Lite'], 300000);
  const warns = (pub.out.match(/warning/gi) || []).length;
  const errs = (pub.out.match(/error/gi) || []).length;
  const clean = warns === 0 && errs === 0;
  const pubRow = results.find(r => r.name === 'publish-web');
  if (pubRow) { pubRow.pass = pub.ok && clean; pubRow.summary = `warning=${warns} error=${errs}`; }
  console.log(`      打包日志 warning=${warns} error=${errs}`);
}
const pass = results.every(r => r.pass);
const byStage = {};
for (const r of results) {
  byStage[r.stage] ||= { total: 0, passed: 0 };
  byStage[r.stage].total++;
  if (r.pass) byStage[r.stage].passed++;
}
const report = { at: new Date().toISOString(), skipHeavy,
  mode: skipHeavy ? 'static' : (fast ? 'fast' : 'full'), durationMs: Date.now() - tAll,
  pass, total: results.length,
  passed: results.filter(r => r.pass).length, byStage, results };
// 快速模式落盘到独立文件，避免覆写全量验收证据
const reportFile = skipHeavy ? 'acceptance-quick.json' : 'acceptance.json';
fs.writeFileSync(path.join(OUT, reportFile), JSON.stringify(report, null, 2));
console.log('\n=== 验收矩阵 ===');
for (const [k, v] of Object.entries(byStage)) console.log(`  ${k.padEnd(12)} ${v.passed}/${v.total}`);
console.log(`\n${skipHeavy ? '快速验收' : '全量验收'} ${report.passed}/${report.total} → ${pass ? 'PASS' : 'FAIL'}  (tools/out/${reportFile})`);
process.exit(pass ? 0 : 1);
