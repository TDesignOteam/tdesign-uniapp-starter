#!/usr/bin/env node
// 多端编译门禁：对 uni-app x 工程逐端真编译，报告成功/失败与诊断。
// 用法：node tools/multiend-verify.mjs [web|mp-weixin|app-android|app-ios|app-harmony ...]
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tools/out');
fs.mkdirSync(OUT, { recursive: true });
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const selected = process.argv.slice(2).filter(a => !a.startsWith('--'));
const PLATFORMS = {
  'mp-weixin': ['launch', 'mp-weixin', '--project', ROOT, '--compile', 'true', '--continue-on-error', 'true'],
  'app-android': ['launch', 'app-android', '--project', ROOT, '--compile', 'true', '--continue-on-error', 'true'],
  'app-ios': ['launch', 'app-ios', '--project', ROOT, '--compile', 'true', '--iosTarget', 'simulator', '--continue-on-error', 'true'],
  'app-harmony': ['launch', 'app-harmony', '--project', ROOT, '--compile', 'true', '--continue-on-error', 'true'],
};
const ALL = Object.keys(PLATFORMS).concat(['web']);
const targets = selected.length ? selected : ALL;
const clean = (s) => s.replace(/\x1b\[[0-9;]*m/g, '').replace(/[\u200b\u200c\u200d\ufeff]/g, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function judge(text) {
  const lines = clean(text).split('\n');
  const bad = lines.filter(l => /\[plugin:uts\]|\[plugin:uni:app-uvue-css\]|Invalid selector|Unexpected token|代码编译报错|编译失败|error TS\d+|Cannot find name|is not assignable|has no exported member|Nested type literal|\[vite\].*error/i.test(l));
  const success = /编译成功|已从 uni-app x 项目编译生成鸿蒙项目/.test(clean(text));
  // 环境缺失（DevEco Studio 未安装 / HBuilderX GUI 退出）与代码错误分开：SKIP 并带原因，不伪造 PASS
  const miss = clean(text).match(/未检测到鸿蒙工具链[^\n]*|未检测到已打开的HBuilder[^\n]*/);
  const skip = !success && bad.length === 0 && !!miss;
  return { pass: success && bad.length === 0, success, skip, reason: skip ? miss[0].trim() : '', errors: [...new Set(bad)].slice(0, 40) };
}

async function runPlatform(name) {
  const t = Date.now();
  const args = PLATFORMS[name];
  const r = spawnSync(CLI, args, { encoding: 'utf8', timeout: 180000, maxBuffer: 20 * 1024 * 1024 });
  const text = (r.stdout || '') + (r.stderr || '') + (r.error ? '\n' + r.error.message : '');
  fs.writeFileSync(path.join(OUT, `${name}.log`), clean(text));
  const j = judge(text);
  return { platform: name, ms: Date.now() - t, ...j, timeout: r.error?.code === 'ETIMEDOUT', compiler: (clean(text).match(/编译器版本：([^\n]+)/) || [])[1] || '' };
}

// Web 是 VDOM 模式：--compile true 只起 dev server，必须请求首页触发页面编译
async function runWeb() {
  const t = Date.now();
  const log = path.join(OUT, 'web.log');
  fs.writeFileSync(log, '');
  const fd = fs.openSync(log, 'a');
  const child = spawn(CLI, ['launch', 'web', '--project', ROOT, '--continue-on-error', 'true'], { stdio: ['ignore', fd, fd] });
  let status = 'no-server';
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    if (fs.readFileSync(log, 'utf8').includes('dev server running at')) break;
  }
  // 逐页请求，触发所有 demo 页的按需编译（含各自 easycom 组件）
  const portM = clean(fs.readFileSync(log, 'utf8')).match(/http:\/\/localhost:(\d+)\//);
  const wport = portM ? portM[1] : '5173';
  const pjText = fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8');
  const pagePaths = [...pjText.matchAll(/"path"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
  const statuses = [];
  for (const pp of pagePaths) {
    try { const res = await fetch(`http://localhost:${wport}/${pp}`, { signal: AbortSignal.timeout(15000) }); statuses.push(res.status); }
    catch (e) { statuses.push('ERR'); }
  }
  status = `${statuses.filter(x => x === 200).length}/${pagePaths.length} pages 200`;
  let last = fs.statSync(log).size, quiet = 0;
  for (let i = 0; i < 45; i++) {
    await sleep(1000);
    const size = fs.statSync(log).size;
    if (size > last) { last = size; quiet = 0; } else quiet++;
    if (i >= 8 && quiet >= 4) break;
  }
  try { child.kill('SIGTERM'); } catch { /* ignore */ }
  const text = fs.readFileSync(log, 'utf8');
  const j = judge(text);
  return { platform: 'web', ms: Date.now() - t, ...j, httpStatus: status, timeout: false, compiler: (clean(text).match(/编译器版本：([^\n]+)/) || [])[1] || '' };
}

const results = [];
for (const name of targets) {
  if (name === 'web') results.push(await runWeb());
  else if (PLATFORMS[name]) results.push(await runPlatform(name));
  const r = results.at(-1);
  console.log(`${r.skip ? 'SKIP' : (r.pass ? 'PASS' : 'FAIL')} ${r.platform.padEnd(13)} ${(r.ms / 1000).toFixed(1)}s  ${r.compiler}  errors=${r.errors.length}${r.timeout ? ' (timeout)' : ''}${r.reason ? ' | ' + r.reason.slice(0, 90) : ''}`);
  if (r.errors.length) r.errors.slice(0, 6).forEach(e => console.log('   ', e.trim().slice(0, 180)));
}
const report = { at: new Date().toISOString(), project: ROOT, results, skipped: results.filter(r => r.skip).map(r => ({ platform: r.platform, reason: r.reason })), pass: results.every(r => r.pass || r.skip) };
fs.writeFileSync(path.join(OUT, 'multiend.json'), JSON.stringify(report, null, 2));
console.log(`\n合计 ${results.filter(r => r.pass).length}/${results.length} 端通过${report.skipped.length ? '，' + report.skipped.length + ' 端跳过（环境缺失）' : ''} → ${path.join(OUT, 'multiend.json')}`);
process.exit(report.pass ? 0 : 1);
