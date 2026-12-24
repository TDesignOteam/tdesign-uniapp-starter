#!/usr/bin/env node
/**
 * iOS 蒸汽模式基座逐页真机截图巡检。
 * 用法：node tools/device-pages-screenshot.mjs [pagePath ...]
 * 每页：cli launch app-ios --pagePath → 拉基座前台 → 截图到 tools/out/device/<name>.png
 * 不传参数时巡检内嵌 loading / 图标字体 / 动画降级风险最高的若干页。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out/device');
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const DEVICE = process.env.DEVICE_ID || 'D3311222-E81C-4703-8111-B53410A51B15';
const BASE = 'io.dcloud.uniappx';
const DEFAULT = [
  'pages/demo/button/button', 'pages/demo/icon/icon', 'pages/demo/progress/progress',
  'pages/demo/segmented/segmented', 'pages/demo/transition/transition',
  'pages/demo/badge/badge', 'pages/demo/switch/switch', 'pages/showcase/showcase',
];
const pages = process.argv.slice(2).filter(a => !a.startsWith('--'));
const targets = pages.length ? pages : DEFAULT;
const sleep = ms => spawnSync('sleep', [String(ms / 1000)]);
fs.mkdirSync(OUT, { recursive: true });

const report = [];
for (const pp of targets) {
  const name = pp.replace(/\//g, '-');
  const file = path.join(OUT, name + '.png');
  const r = spawnSync(CLI, ['launch', 'app-ios', '--project', ROOT, '--iosTarget', 'simulator',
    '--deviceId', DEVICE, '--pagePath', pp, '--continue-on-error', 'true'],
  { encoding: 'utf8', timeout: 180000 });
  const out = (r.stdout || '').trim().split('\n');
  const errors = out.filter(l => /失败|报错|error|Invalid selector|\[plugin:uts\]/i.test(l));
  sleep(6000);
  spawnSync('xcrun', ['simctl', 'launch', DEVICE, BASE], { encoding: 'utf8' });
  sleep(2500);
  const s = spawnSync('xcrun', ['simctl', 'io', DEVICE, 'screenshot', file], { encoding: 'utf8' });
  const ok = s.status === 0 && fs.existsSync(file);
  report.push({ page: pp, file: ok ? file : '', bytes: ok ? fs.statSync(file).size : 0, errors });
  console.log(`${ok ? 'SHOT' : 'FAIL'} ${pp}  ${ok ? fs.statSync(file).size + 'B' : ''}  errors=${errors.length}${errors.length ? ' :: ' + errors.slice(0, 3).join(' / ') : ''}`);
}
fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify(report, null, 2));
console.log(`\n巡检 ${report.filter(r => r.file).length}/${targets.length} 页 → ${path.join(OUT, 'sweep.json')}`);
