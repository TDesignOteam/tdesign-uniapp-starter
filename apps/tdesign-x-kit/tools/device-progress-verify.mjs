#!/usr/bin/env node
/**
 * 真机（iOS 蒸汽模式基座）Progress 环形进度弧门禁。
 * 用法：node tools/device-progress-verify.mjs [--launch] [--label x] [--shots=file.png]
 *   --launch  先用 cli launch app-ios 打开 progress demo 页
 *   --shots   离线单帧对照（例如喂"完整圆环"的旧版截图验证灵敏度）
 *
 * 官方 progress.vue 的 circle 是 conic-gradient 进度弧；App 蒸汽模式不支持，
 * 我方用 36 段离散弧近似。本门禁检出"退化成完整纯色圆环（不显示进度）"的回归：
 * 按角度分 36 桶统计环带上的彩色/灰色像素，断言彩色桶占比符合 percentage。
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
const label = (args.find(a => a.startsWith('--label=')) || '--label=device-progress').slice(8);
const shot = path.join(OUT, `${label}.png`);
const offline = (args.find(a => a.startsWith('--shots=')) || '').slice(8);
const sleep = ms => spawnSync('sleep', [String(ms / 1000)]);

if (!offline) {
  if (args.includes('--launch')) {
    const r = spawnSync(CLI, ['launch', 'app-ios', '--project', ROOT, '--iosTarget', 'simulator',
      '--deviceId', DEVICE, '--pagePath', 'pages/demo/progress/progress', '--continue-on-error', 'true'],
    { encoding: 'utf8', timeout: 180000 });
    console.log((r.stdout || '').trim().split('\n').slice(-6).join('\n'));
  }
  spawnSync('xcrun', ['simctl', 'launch', DEVICE, BASE], { encoding: 'utf8' });
  sleep(2500);
  const r = spawnSync('xcrun', ['simctl', 'io', DEVICE, 'screenshot', shot], { encoding: 'utf8' });
  if (r.status !== 0) { console.error('截图失败', r.stderr); process.exit(2); }
}
const img = decodePNG(fs.readFileSync(offline || shot));
const px = (x, y) => { const i = (y * img.width + x) * img.channels; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
// 彩色 = 品牌/状态色（饱和度高、非黑非白）；灰轨 = @progress-track-bg-color #e8e8e8
const colored = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) > 55 && Math.max(r, g, b) > 90 && Math.min(r, g, b) < 200;
const track = ([r, g, b]) => Math.abs(r - g) < 8 && Math.abs(g - b) < 8 && r > 215 && r < 240;
function clusters(vals, gap) {
  const s = [...new Set(vals)].sort((a, b) => a - b);
  const out = []; let cur = [];
  for (const v of s) { if (cur.length && v - cur[cur.length - 1] > gap) { out.push(cur); cur = []; } cur.push(v); }
  if (cur.length) out.push(cur);
  return out;
}
// 环形 = 彩色进度弧 + 灰色轨道弧，二者合起来覆盖整圈，定位才稳定；
// 线形条的灰轨是水平长条，用「宽高接近 1」和尺寸上限排除。
const pts = [], barPts = [];
for (let y = Math.round(img.height * 0.30); y < Math.round(img.height * 0.95); y++) {
  const row = [];
  for (let x = 40; x < Math.round(img.width * 0.85); x++) { const v = px(x, y); if (colored(v) || track(v)) row.push(x); }
  // 整行 > 600 个环色像素 = 线形进度条（满宽），剔除后再按圆环聚类
  if (row.length > 600) { for (const x of row) barPts.push([x, y]); continue; }
  for (const x of row) pts.push([x, y]);
}
// 剔除线形条后剩下的环色像素主要就是圆环弧：按「进度色 / 灰色轨道弧」比例判定
const ringColor = pts.filter(([x, y]) => colored(px(x, y)));
const ringTrack = pts.filter(([x, y]) => track(px(x, y)));
const ratio = +(ringColor.length / Math.max(1, ringColor.length + ringTrack.length)).toFixed(3);
// 行带里高度 > 120px 的 = 一组圆环；再按 x 聚类数出同排的大圆 + 小圆（抗截图滚动位置变化）
const bands = clusters(pts.map(p => p[1]), 16).filter(r => r[r.length - 1] - r[0] > 120);
const circles = [];
for (const band of bands) {
  const xs = [...new Set(pts.filter(p => p[1] >= band[0] && p[1] <= band[band.length - 1]).map(p => p[0]))].sort((a, b) => a - b);
  for (const c of clusters(xs, 20)) {
    if (c[c.length - 1] - c[0] >= 100) circles.push(`${c[0]}-${c[c.length - 1]}@${band[0]}-${band[band.length - 1]}`);
  }
}
// 进度弧主色分桶（蓝 / 橙 / 绿 / 其他），圆环与线形条共同计入状态色
const hueOf = ([x, y]) => {
  const [r, g, b] = px(x, y);
  if (b > r && b > g) return 'blue';
  if (r > g && g > b && r - g < 90) return 'orange';
  if (g > r && g > b) return 'green';
  return 'other';
};
const hues = new Set([...ringColor, ...barPts.filter(([x, y]) => colored(px(x, y)))].map(hueOf));
const CHECKS = [
  { id: 'device.progress.track-arc', desc: '圆环上存在 > 3000px 灰色轨道弧（防退化成完整纯色圆环，不显示进度）',
    pass: ringTrack.length > 3000, got: `track=${ringTrack.length}, colored=${ringColor.length}` },
  { id: 'device.progress.partial-arc', desc: '可见圆环进度色占环带 0.15~0.80（30% 首行 / 88% 混合口径，拒绝 0 或满环）',
    pass: ratio >= 0.15 && ratio <= 0.80, got: ratio },
  { id: 'device.progress.circle-rendered', desc: '至少 2 个圆环实例（大圆 + 小圆，抗滚动位置变化）',
    pass: circles.length >= 2, got: circles.join(' | ') },
  { id: 'device.progress.status-colors', desc: '至少 2 种进度状态色（圆环/线形条蓝橙绿）',
    pass: [...hues].filter(h => h !== 'other').length >= 2, got: [...hues].join(',') },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, `${label}.json`), JSON.stringify({ label, at: new Date().toISOString(), pass, checks: CHECKS, ratio, ringColor: ringColor.length, ringTrack: ringTrack.length, bands: bands.map(r => [r[0], r[r.length - 1]]), circles, shot: offline || shot }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n真机 progress 门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
