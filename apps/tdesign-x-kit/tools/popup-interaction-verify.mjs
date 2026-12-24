#!/usr/bin/env node
/**
 * Popup 交互自动化门禁（CDP）：打开 → 5 placement → 遮罩关闭 → 居中形态。
 * 用法：node tools/popup-interaction-verify.mjs [url] [cdpPort]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const url = process.argv[2] || 'http://localhost:5173/#/pages/demo/popup/popup';
const port = Number(process.argv[3] || 9410);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking',
  '--hide-scrollbars', `--remote-debugging-port=${port}`,
  `--user-data-dir=/tmp/chrome-popup-${port}`, 'about:blank',
], { stdio: 'ignore' });
let ws, seq = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
async function clickAt(x, y) {
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
async function clickText(text) {
  const r = await evaluate(`(() => {
    const el = [...document.querySelectorAll('.t-button')].find(e => e.textContent.includes(${JSON.stringify(text)}));
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  })()`);
  if (!r) throw new Error('找不到按钮：' + text);
  await clickAt(r.x, r.y);
  await sleep(500);
}
async function ready() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
const CHECKS = [];
const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.page__status')`)) break; }
  await sleep(400);

  check('popup.initial-hidden', await evaluate(`document.querySelectorAll('.t-popup').length === 0`), '初始无弹层', '初始状态不渲染弹层');

  for (const [label, cls] of [['顶部弹出', 'top'], ['左侧弹出', 'left'], ['中间弹出', 'center'], ['底部弹出', 'bottom'], ['右侧弹出', 'right']]) {
    await clickText(label);
    const r = await evaluate(`(() => {
      const e = document.querySelector('.t-popup--${cls}');
      if (!e) return null;
      const b = e.getBoundingClientRect();
      return { cls: e.className, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height),
               overlay: document.querySelectorAll('.t-overlay').length, status: (document.querySelector('.page__status')?.textContent || '').trim() };
    })()`);
    check(`popup.open-${cls}`, r && r.w > 0 && r.h > 0 && r.overlay > 0 && r.status === 'open: ' + cls,
      r ? `${r.w}x${r.h} @${r.x},${r.y} overlay=${r.overlay} status=${r.status}` : 'null', `${label} → ${cls} 弹层 + 遮罩 + 状态`);
    // 点遮罩空白处关闭（避开弹层本体）
    await clickAt(195, 700);
    await sleep(500);
    check(`popup.close-${cls}`, await evaluate(`document.querySelectorAll('.t-popup').length === 0`), '弹层已移除', `${cls} 点击遮罩关闭`);
  }
  await clickText('底部弹出-带标题');
  check('popup.with-title', await evaluate(`!!document.querySelector('.t-popup--bottom .popup__title')`), '标题栏渲染', '02 示例：带标题及操作');
  await clickAt(195, 700); await sleep(500);
  await clickText('居中弹出-自定义关闭');
  check('popup.overlay-props', await evaluate(`(() => { const e = document.querySelector('.t-overlay'); return e ? getComputedStyle(e).zIndex === '9000' : false; })()`), 'zIndex=9000', '官方对象型 overlayProps 透传生效');
  check('popup.custom-close', await evaluate(`!!document.querySelector('.t-popup--center .t-popup__close .t-icon')`), '关闭图标渲染', '02 示例：自定义关闭按钮');
} catch (e) {
  check('popup.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常');
} finally {
  try { chrome.kill('SIGTERM'); } catch { /* ignore */ }
}
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'popup-interaction.json'), JSON.stringify({ at: new Date().toISOString(), url, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\nPopup 交互门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
