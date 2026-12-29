#!/usr/bin/env node
/**
 * 真机运行态日志巡检：iOS 蒸汽模式基座逐页 launch 后抓 simctl log stream，
 * 检出只有真机运行时才暴露的模板变量未定义 / Vue warn / Invalid prop / UTS 编译错误。
 * 用法：node tools/device-runtime-log-verify.mjs [pagePath ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const DEVICE = process.env.DEVICE_ID || 'D3311222-E81C-4703-8111-B53410A51B15';
const BASE = 'io.dcloud.uniappx';
const DEFAULT = [
  'pages/demo/icon/icon', 'pages/demo/loading/loading', 'pages/demo/picker/picker',
  'pages/demo/slider/slider', 'pages/demo/input/input', 'pages/demo/cascader/cascader',
  'pages/demo/progress/progress', 'pages/demo/badge/badge',
  'pages/demo/form/form', 'pages/demo/swiper/swiper', 'pages/demo/tabs/tabs', 'pages/demo/avatar/avatar',
  'pages/demo/popup/popup', 'pages/demo/dialog/dialog', 'pages/demo/date-time-picker/date-time-picker', 'pages/demo/action-sheet/action-sheet',
];
const BAD = /Can't find variable|\[Vue warn\]|Invalid prop|\[plugin:uts\]|ReferenceError|TypeError|Uncaught|is not a function|undefined is not/i;

const args = process.argv.slice(2);
// 过滤逻辑自检（非真机注入）：证明历史真机报错形态会被 BAD 命中
if (args.includes('--self-test')) {
  const samples = [
    "[Vue warn]: Invalid prop: type check failed",
    "Can't find variable: cancelText",
    "[plugin:uts] Error parsing JavaScript expression",
    "TypeError: undefined is not an object",
  ];
  const hit = samples.filter(l => BAD.test(l));
  console.log(`过滤逻辑自检 ${hit.length}/${samples.length} → ${hit.length === samples.length ? 'PASS' : 'FAIL'}`);
  process.exit(hit.length === samples.length ? 0 : 1);
}
const pages = args.filter(a => !a.startsWith('--'));
const targets = pages.length ? pages : DEFAULT;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function captureLogs(ms) {
  return new Promise(resolve => {
    const child = spawn('xcrun', ['simctl', 'spawn', DEVICE, 'log', 'stream', '--level', 'debug', '--style', 'syslog'],
      { stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    child.stdout.on('data', d => { buf += d.toString(); });
    child.stderr.on('data', d => { buf += d.toString(); });
    const timer = setTimeout(() => { try { child.kill('SIGTERM'); } catch { /* ignore */ } }, ms);
    child.on('exit', () => { clearTimeout(timer); resolve(buf.split('\n')); });
    child.on('error', () => { clearTimeout(timer); resolve([]); });
  });
}

const report = [];
for (const pp of targets) {
  const r = spawnSync(CLI, ['launch', 'app-ios', '--project', ROOT, '--iosTarget', 'simulator',
    '--deviceId', DEVICE, '--pagePath', pp, '--continue-on-error', 'true'],
  { encoding: 'utf8', timeout: 180000 });
  const launch = ((r.stdout || '') + (r.stderr || '')).split('\n');
  const compileErrors = launch.filter(l => /失败|报错|error|Invalid selector|\[plugin:uts\]/i.test(l));
  // 主通道：cli launch 的基座控制台输出（历史 Can't find variable 就是从这里抓到的）
  const consoleErrors = launch.filter(l => BAD.test(l));
  spawnSync('xcrun', ['simctl', 'launch', DEVICE, BASE], { encoding: 'utf8' });
  const lines = await captureLogs(5000);
  const hits = [...consoleErrors, ...lines.filter(l => BAD.test(l))];
  report.push({ page: pp, logLines: lines.length, launchLines: launch.length, compileErrors,
    runtimeErrors: hits.slice(0, 10), runtimeCount: hits.length });
  console.log(`${hits.length === 0 && compileErrors.length === 0 ? 'PASS' : 'FAIL'} ${pp.padEnd(38)} launch=${launch.length} logs=${lines.length} compile=${compileErrors.length} runtime=${hits.length}`);
  for (const h of hits.slice(0, 3)) console.log('      ' + h.trim().slice(0, 180));
}
const clean = report.every(r => r.runtimeCount === 0 && r.compileErrors.length === 0);
fs.writeFileSync(path.join(OUT, 'device-runtime.json'), JSON.stringify({ at: new Date().toISOString(), pass: clean, device: DEVICE, report }, null, 2));
console.log(`\n真机运行态日志巡检 ${report.filter(r => r.runtimeCount === 0 && r.compileErrors.length === 0).length}/${report.length} → ${clean ? 'PASS' : 'FAIL'}  (tools/out/device-runtime.json)`);
process.exit(clean ? 0 : 1);
