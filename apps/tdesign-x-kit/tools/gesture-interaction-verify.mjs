#!/usr/bin/env node
/** 手势范式交互门禁（CDP Input.dispatchTouchEvent）：SwipeCell 右滑展开 / 左滑收起 / 操作项点击。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const url = process.argv[2] || 'http://localhost:5173/#/pages/demo/swipe-cell/swipe-cell';
const port = Number(process.argv[3] || 9428);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-gesture-${port}`, 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
async function swipe(fromX, toX, y) {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fromX, y }] });
  for (let i = 1; i <= 5; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fromX + (toX - fromX) * i / 5, y }] });
    await sleep(30);
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(350);
}
async function ready() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
const actions = () => evaluate(`document.querySelectorAll('.t-swipe-cell__action').length`);
const status = () => evaluate(`(document.querySelector('.page__status')||{}).textContent||''`);
const CHECKS = [];
const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-swipe-cell')`)) break; }
  const y = await evaluate(`(() => { const e = document.querySelector('.t-swipe-cell__content'); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return Math.round(r.y+r.height/2); })()`);
  check('gesture.initial', await actions() === 0, await actions(), '初始无操作项');
  await swipe(80, 300, y);
  check('gesture.swipe-open', await actions() === 2, `${await actions()} / ${await status()}`, '右滑 → TouchEvent 展开左右操作项');
  await clickAction();
  check('gesture.action-click', (await status()).includes('action:'), await status(), '操作项点击 → click emit');
  const box = await evaluate(`(() => { const e=document.querySelector('.t-swipe-cell__content'); const r=e.getBoundingClientRect(); return {l:Math.round(r.left),r:Math.round(r.right),y:Math.round(r.y+r.height/2)}; })()`);
  await swipe(box.r - 12, box.l + 12, box.y);
  await swipe(300, 80, y);
  check('gesture.swipe-close', await actions() === 0, await actions(), '左滑收起');
  // slider：同一 TouchEvent 范式复用于数值拖动
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: url.replace('swipe-cell/swipe-cell', 'slider/slider') });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-slider__bar')`)) break; }
  const sy = await evaluate(`(() => { const e=document.querySelector('.t-slider__bar'); e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return Math.round(r.y+r.height/2); })()`);
  await swipe(120, 260, sy);
  check('gesture.slider-drag', (await status()).includes('change:') || (await status()).includes('dragend'), await status(), 'Slider 拖动 → change/dragend emit');
  // pull-down-refresh：下拉距离驱动提示语
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: url.replace('swipe-cell/swipe-cell', 'pull-down-refresh/pull-down-refresh') });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-pull-down-refresh__track')`)) break; }
  const py = await evaluate(`(() => { const e=document.querySelector('.t-pull-down-refresh'); const r=e.getBoundingClientRect(); return Math.round(r.y+10); })()`);
  await swipe(200, 200, py);
  const pull = await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: py }] });
  for (let i = 1; i <= 6; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: py + i * 30 }] }); await sleep(30); }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(400);
  check('gesture.pull-down', await evaluate(`!!document.querySelector('.t-pull-down-refresh__text')`) && (await status()).includes('refresh'), await status(), 'PullDownRefresh 下拉 → refresh emit');
  // draggable 独立页：自由拖拽实例产生 x/y 位移，vertical 实例只产生 y 位移
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: url.replace('swipe-cell/swipe-cell', 'draggable/draggable') });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`document.querySelectorAll('.t-draggable').length >= 2`)) break; }
  const rectOf = (idx) => evaluate(`(() => { const e=document.querySelectorAll('.t-draggable')[${idx}]; if(!e)return null; e.scrollIntoView({block:'center'}); const r=e.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}; })()`);
  const tfOf = (idx) => evaluate(`getComputedStyle(document.querySelectorAll('.t-draggable')[${idx}]).transform`);
  const r0 = await rectOf(0);
  if (r0) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r0.x, y: r0.y, id: 1 }] });
    for (let k = 1; k <= 5; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r0.x + k * 12, y: r0.y + k * 8, id: 1 }] }); await sleep(60); }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(250);
  }
  const dt0 = await tfOf(0);
  check('gesture.draggable-free', !!r0 && /matrix\(1, 0, 0, 1, 60, 40\)/.test(dt0), dt0, '自由拖拽实例 touchmove 产生 x/y 位移');
  const r1 = await rectOf(1);
  if (r1) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r1.x, y: r1.y, id: 2 }] });
    for (let k = 1; k <= 5; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r1.x + k * 8, y: r1.y + k * 8, id: 2 }] }); await sleep(60); }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(250);
  }
  const dt1 = await tfOf(1);
  check('gesture.draggable-vertical', !!r1 && /matrix\(1, 0, 0, 1, 0, 40\)/.test(dt1), dt1, 'vertical 实例仅产生纵向位移');
} catch (e) { check('gesture.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
async function clickAction() {
  const r = await evaluate(`(() => { const e=document.querySelector('.t-swipe-cell__action'); if(!e) return null; const b=e.getBoundingClientRect(); return {x:Math.round(b.x+b.width/2), y:Math.round(b.y+b.height/2)}; })()`);
  if (!r) return;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(300);
}
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'gesture-interaction.json'), JSON.stringify({ at: new Date().toISOString(), url, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n手势范式门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
