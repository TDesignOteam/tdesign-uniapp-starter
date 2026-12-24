#!/usr/bin/env node
/**
 * 真机（iOS 蒸汽模式基座）Badge 徽标形态门禁。
 * 用法：node tools/device-badge-verify.mjs [--launch] [--label x] [--shots=file.png]
 *
 * 检出目标：App 蒸汽模式 view 默认 overflow:hidden，把官方
 * `left:100% + translate(-50%,-50%)` 的越界徽标裁成 1/4 圆碎片。
 * 口径：扫描 @error-color #d54941 红色像素，按行列聚类成徽标块，断言数量与面积。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodePNG } from './png.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const DEVICE = process.env.DEVICE_ID || 'D3311222-E81C-4703-8111-B53410A51B15';
const BASE = 'io.dcloud.uniappx';
const args = process.argv.slice(2);
const label = (args.find(a => a.startsWith('--label=')) || '--label=device-badge').slice(8);
const shot = path.join(OUT, `${label}.png`);
const offline = (args.find(a => a.startsWith('--shots=')) || '').slice(8);
const sleep = ms => spawnSync('sleep', [String(ms / 1000)]);

if (!offline) {
  if (args.includes('--launch')) {
    const r = spawnSync(CLI, ['launch', 'app-ios', '--project', ROOT, '--iosTarget', 'simulator',
      '--deviceId', DEVICE, '--pagePath', 'pages/demo/badge/badge', '--continue-on-error', 'true'],
    { encoding: 'utf8', timeout: 180000 });
    console.log((r.stdout || '').trim().split('\n').slice(-6).join('\n'));
  }
  spawnSync('xcrun', ['simctl', 'launch', DEVICE, BASE], { encoding: 'utf8' });
  sleep(2500);
  const r = spawnSync('xcrun', ['simctl', 'io', DEVICE, 'screenshot', shot], { encoding: 'utf8' });
  if (r.status !== 0) { console.error('截图失败', r.stderr); process.exit(2); }
}
const img = decodePNG(fs.readFileSync(offline || shot));
const red = (x, y) => {
  const i = (y * img.width + x) * img.channels;
  const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
  return r > 150 && g < 140 && b < 140 && r - g > 60 && r - b > 60;
};
function clusters(vals, gap) {
  const s = [...new Set(vals)].sort((a, b) => a - b);
  const o = []; let c = [];
  for (const q of s) { if (c.length && q - c[c.length - 1] > gap) { o.push(c); c = []; } c.push(q); }
  if (c.length) o.push(c);
  return o;
}
const pts = [];
for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (red(x, y)) pts.push([x, y]);
const blocks = [];
for (const rr of clusters(pts.map(p => p[1]), 6)) {
  const sub = pts.filter(p => p[1] >= rr[0] && p[1] <= rr[rr.length - 1]);
  for (const cc of clusters(sub.map(p => p[0]), 6)) {
    const s = sub.filter(p => p[0] >= cc[0] && p[0] <= cc[cc.length - 1]);
    blocks.push({ x: cc[0], y: rr[0], w: cc[cc.length - 1] - cc[0] + 1, h: rr[rr.length - 1] - rr[0] + 1, n: s.length });
  }
}
const big = blocks.filter(b => b.n > 1500).length;
const CHECKS = [
  { id: 'device.badge.red-area', desc: '红色徽标总像素 > 15000（防 1/4 圆碎片）', pass: pts.length > 15000, got: pts.length },
  { id: 'device.badge.instance-count', desc: '至少 10 个独立徽标块（红点/数字/自定义/形状/尺寸各组）', pass: blocks.length >= 10, got: blocks.length },
  { id: 'device.badge.full-shape', desc: '至少 8 个块面积 > 400px 且至少 3 个 > 1500px（胶囊/气泡完整）',
    pass: blocks.filter(b => b.n > 400).length >= 8 && big >= 3, got: `>400=${blocks.filter(b => b.n > 400).length}, >1500=${big}` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, `${label}.json`), JSON.stringify({ label, at: new Date().toISOString(), pass, checks: CHECKS, blocks, shot: offline || shot }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n真机 badge 门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
