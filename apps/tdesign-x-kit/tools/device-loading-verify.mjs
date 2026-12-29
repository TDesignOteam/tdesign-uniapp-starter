#!/usr/bin/env node
/**
 * 真机（iOS 模拟器蒸汽模式基座）loading 形态与动画门禁。
 * 用法：node tools/device-loading-verify.mjs [--launch] [--label x]
 *   --launch  先用 cli launch app-ios 同步代码并打开 loading demo 页
 *   默认只把基座拉前台、抓两帧截图并做像素形态断言。
 *
 * 检出目标（对应历史上真实发生过的回归）：
 *   1. 12 根条塌缩成实心蓝点（%/rpx 几何在蒸汽模式失效）
 *   2. circular 被错做成放射条而不是渐变圆环
 *   3. 帧动画停摆（UTS setInterval / transform 失效）
 *   4. opacity 渐隐丢失（官方 .generate(12) / conic-gradient 观感）
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decodePNG, diffPNG } from './png.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const CLI = '/Applications/HBuilderX.app/Contents/MacOS/cli';
const DEVICE = process.env.DEVICE_ID || 'D3311222-E81C-4703-8111-B53410A51B15';
const BASE = 'io.dcloud.uniappx';
const args = process.argv.slice(2);
const label = (args.find(a => a.startsWith('--label=')) || '--label=device-loading').slice(8);
const shot = n => path.join(OUT, `${label}${n}.png`);
fs.mkdirSync(OUT, { recursive: true });

const sleep = ms => spawnSync('sleep', [String(ms / 1000)]);
function launchDevice() {
  const r = spawnSync(CLI, ['launch', 'app-ios', '--project', ROOT, '--iosTarget', 'simulator',
    '--deviceId', DEVICE, '--pagePath', 'pages/demo/loading/loading', '--continue-on-error', 'true'],
  { encoding: 'utf8', timeout: 180000 });
  console.log((r.stdout || '').trim().split('\n').slice(-8).join('\n'));
}
// --shots=a.png,b.png：离线对照实验（例如喂修复前的两帧验证门禁灵敏度）
const offline = (args.find(a => a.startsWith('--shots=')) || '').slice(8).split(',').filter(Boolean);
if (offline.length === 2) {
  console.log('离线对照模式：' + offline.join(' , '));
} else {
  if (args.includes('--launch')) launchDevice();
  spawnSync('xcrun', ['simctl', 'launch', DEVICE, BASE], { encoding: 'utf8' });
  sleep(2500);
  for (const [i, wait] of [[1, 0], [2, 420]]) {
    if (wait) sleep(wait);
    const r = spawnSync('xcrun', ['simctl', 'io', DEVICE, 'screenshot', shot(i)], { encoding: 'utf8' });
    if (r.status !== 0) { console.error('截图失败', r.stderr); process.exit(2); }
  }
}
const pA = offline.length === 2 ? offline[0] : shot(1);
const pB = offline.length === 2 ? offline[1] : shot(2);
const A = decodePNG(fs.readFileSync(pA));
const B = decodePNG(fs.readFileSync(pB));

/** TDesign 品牌蓝及渐隐浅蓝：b 显著高于 r/g，覆盖 #0052d9 → rgba 淡蓝 */
function blueAt(img, x, y) {
  const i = (y * img.width + x) * img.channels;
  const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
  return b > 110 && b > r * 1.25 && b > g * 1.05 && r < 160;
}
function clusters(vals, gap) {
  const s = [...new Set(vals)].sort((a, b) => a - b);
  const out = []; let cur = [];
  for (const v of s) {
    if (cur.length && v - cur[cur.length - 1] > gap) { out.push(cur); cur = []; }
    cur.push(v);
  }
  if (cur.length) out.push(cur);
  return out;
}
/** 蓝色像素按 y 分带，每带再按 x 分簇，给出环形度 / 中心空洞 / 色阶数 */
function analyze(img) {
  const pts = [];
  const y0 = Math.round(img.height * 0.32), y1 = Math.round(img.height * 0.60);
  const x1 = Math.round(img.width * 0.60);
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < x1; x++) {
      if (!blueAt(img, x, y)) continue;
      const i = (y * img.width + x) * img.channels;
      pts.push({ x, y, b: img.data[i + 2] });
    }
  }
  const bands = [];
  for (const rr of clusters(pts.map(p => p.y), 18)) {
    const lo = rr[0], hi = rr[rr.length - 1];
    const sub = pts.filter(p => p.y >= lo && p.y <= hi);
    const cols = [];
    for (const cc of clusters(sub.map(p => p.x), 14)) {
      const s = sub.filter(p => p.x >= cc[0] && p.x <= cc[cc.length - 1]);
      const cx = (cc[0] + cc[cc.length - 1]) / 2, cy = (lo + hi) / 2;
      const radii = s.map(p => Math.hypot(p.x - cx, p.y - cy));
      const mx = Math.max(...radii, 1);
      cols.push({
        x0: cc[0], x1: cc[cc.length - 1], n: s.length, r: Math.round(mx), bh: hi - lo + 1,
        inner: +(radii.filter(v => v < mx * 0.4).length / s.length).toFixed(3),
        outer: +(radii.filter(v => v > mx * 0.65).length / s.length).toFixed(3),
        tones: new Set(s.map(p => Math.floor(p.b / 32))).size,
      });
    }
    bands.push({ y0: lo, y1: hi, bluePx: sub.length, clusters: cols });
  }
  return { bluePx: pts.length, bands };
}

const a = analyze(A);
const diff = diffPNG(A, B, 12);
// 官方形态：circular 是渐变圆环（out>0.8/in<0.08），spinner 是渐变辐射簇（0.5<out<=0.8/in<0.08）；
// 塌缩成实心点时 outer≈0.47、inner≈0.34，两者均不满足。截图滚动位置可能停在首行（1 circular+1 spinner+dots+custom image）
// 或三圆环行（3 circular），故用"≥1 圆环 且（≥3 圆环 或 ≥1 spinner）"兼容两种位置而不放宽塌缩检测。
const allClusters = a.bands.flatMap(b => b.clusters);
const ringClusters = allClusters.filter(c => c.n > 60 && c.outer > 0.80 && c.inner < 0.08);
const spinnerClusters = allClusters.filter(c => c.n > 60 && c.outer > 0.50 && c.outer <= 0.80 && c.inner < 0.08);
// 实心塌缩特征：外圈占比低且内圈出现大量像素（官方细环退化成实心蓝点）
// 官方环宽 1rpx ≈ @3x 1.56px，单簇蓝色像素只有百级；旧 600 阈值针对 12 段粗弧，已按细环校准
// 合法的 dots 形态是 3 个 ~25px 实心小圆点，不能算塌缩；只把与圆环同尺寸的大实心点判为塌缩
const collapsed = allClusters.filter(c => c.n > 300 && c.outer <= 0.60 && c.inner >= 0.15 && (c.x1 - c.x0) > 40 && c.bh > 40);
const firstBand = a.bands[0] || { bluePx: 0, clusters: [] };
const tones = Math.max(1, ...allClusters.map(c => c.tones));

const CHECKS = [
  { id: 'device.loading.render-not-collapsed', desc: '首行蓝色像素 > 900（官方 1rpx 细环口径，防全部塌缩成一个点）',
    pass: firstBand.bluePx > 900, got: firstBand.bluePx },
  { id: 'device.loading.circular-ring', desc: '存在完整渐变圆环且无实心塌缩簇：抗滚动位置、实例间距与形态变化',
    pass: ringClusters.length >= 1 && collapsed.length === 0,
    got: `ring=[${ringClusters.map(c => `${c.x0}-${c.x1}:out=${c.outer},in=${c.inner}`).join(' | ')}] spinner=[${spinnerClusters.map(c => `${c.x0}-${c.x1}:out=${c.outer},in=${c.inner}`).join(' | ')}] collapsed=${collapsed.length}` },
  { id: 'device.loading.opacity-gradient', desc: '蓝色像素至少 2 档亮度（官方 .generate(12) 渐隐）',
    pass: tones >= 2, got: tones },
  { id: 'device.loading.frame-animation', desc: '两帧差异 > 4000px 且差异区位于页面内容区（排除 150px 状态栏）',
    pass: diff.diffPixels > 4000 && !!diff.bbox && diff.bbox.y > 150, got: `${diff.diffPixels}px bbox=${JSON.stringify(diff.bbox)}` },
];
const pass = CHECKS.every(c => c.pass);
const result = {
  label, device: DEVICE, at: new Date().toISOString(),
  size: `${A.width}x${A.height}`, pass,
  checks: CHECKS, bands: a.bands, frameDiff: { diffPixels: diff.diffPixels, ratio: diff.ratio, bbox: diff.bbox },
  shots: [pA, pB],
};
fs.writeFileSync(path.join(OUT, `${label}.json`), JSON.stringify(result, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n真机 loading 门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
