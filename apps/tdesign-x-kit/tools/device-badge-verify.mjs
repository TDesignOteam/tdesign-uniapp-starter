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
// 4 邻域连通域：避免行/列聚类把垂直相邻的两个红点误合并，也避免数字白色笔画把红色胶囊切碎
const W = img.width, H = img.height, seen = new Uint8Array(W * H);
const blocks = [];
let redArea = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const idx = y * W + x;
  if (seen[idx] || !red(x, y)) continue;
  const q = [idx]; seen[idx] = 1;
  let n = 0, x0 = x, x1 = x, y0 = y, y1 = y;
  for (let h = 0; h < q.length; h++) {
    const p = q[h], cx = p % W, cy = (p / W) | 0;
    n++;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
    if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      const ni = ny * W + nx;
      if (!seen[ni] && red(nx, ny)) { seen[ni] = 1; q.push(ni); }
    }
  }
  redArea += n;
  blocks.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
}
// n >= 150 排除数字白色笔画切出的小红岛，只计真实徽标实体
const bodies = blocks.filter(b => b.n >= 150);
const big = bodies.filter(b => b.n > 1500).length;
const minFill = bodies.length ? Math.min(...bodies.map(b => b.n / (b.w * b.h))) : 0;
const CHECKS = [
  { id: 'device.badge.red-area', desc: '红色徽标总像素 > 6000（抗滚动位置，防 1/4 圆碎片）', pass: redArea > 6000, got: redArea },
  { id: 'device.badge.instance-count', desc: '至少 5 个独立徽标实体（首屏红点/数字/自定义，抗滚动位置）', pass: bodies.length >= 5, got: bodies.length },
  { id: 'device.badge.full-shape', desc: '所有实体填充率 ≥ 0.55 且面积 ≥ 400px、至少 3 个 > 1500px（完整圆/胶囊）',
    pass: bodies.length >= 5 && big >= 3 && minFill >= 0.55 && bodies.every(b => b.n >= 400),
    got: `>400=${bodies.filter(b => b.n >= 400).length}, >1500=${big}, minFill=${minFill.toFixed(2)}` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, `${label}.json`), JSON.stringify({ label, at: new Date().toISOString(), pass, checks: CHECKS, blocks, shot: offline || shot }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n真机 badge 门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
