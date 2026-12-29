#!/usr/bin/env node
/** Fab / ActionSheet 交互门禁（CDP）：fab 形态与点击、动作面板打开/选中/取消/对齐/无取消。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const base = process.argv[2] || 'http://localhost:5173/#/pages/demo';
const port = Number(process.argv[3] || 9413);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-fabsheet-${port}`, 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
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
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(400);
}
async function clickSel(sel, idx = 0) {
  const r = await evaluate(`(() => {
    const el = document.querySelectorAll(${JSON.stringify(sel)})[${idx}];
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  })()`);
  if (!r) throw new Error('找不到 ' + sel);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(400);
}
async function open(page) {
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: `${base}/${page}/${page}` });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.page__status')`)) break; }
  await sleep(300);
}
async function ready() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
const status = () => evaluate(`(document.querySelector('.page__status')||{}).textContent||''`);
const CHECKS = [];
const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

  await open('fab');
  check('fab.visible', await evaluate(`!!document.querySelector('.t-fab__button')`), '悬浮按钮常驻', 'Fab fixed 常驻');
  await clickText('图标加文字悬浮按钮');
  check('fab.with-text', await evaluate(`(document.querySelector('.t-fab__button')||{}).textContent?.includes('分享给朋友')`), await status(), '切换为官方图标+文字形态');
  await clickSel('.t-fab', 0);
  check('fab.click', (await status()).includes('fab: click'), await status(), '点击悬浮按钮 → click emit');

  await open('action-sheet');
  check('sheet.initial', await evaluate(`document.querySelectorAll('.t-action-sheet').length === 0`), '初始隐藏', '初始无面板');
  await clickText('基础面板');
  let s = await evaluate(`(() => ({
    panel: document.querySelectorAll('.t-action-sheet').length,
    popup: document.querySelectorAll('.t-popup--bottom').length,
    items: document.querySelectorAll('.t-action-sheet__list-item').length,
    cancel: document.querySelectorAll('.t-action-sheet__cancel').length,
  }))()`);
  check('sheet.open', s.panel === 1 && s.popup === 1 && s.items === 3 && s.cancel === 1, JSON.stringify(s), '列表型面板复用 bottom popup + 3 项 + 取消');
  await clickSel('.t-action-sheet__list-item', 1);
  check('sheet.selected', (await status()).includes('selected: 1') && await evaluate(`document.querySelectorAll('.t-action-sheet').length === 0`), await status(), '选中项 → selected emit → 关闭');
  await clickText('带描述');
  check('sheet.description', await evaluate(`!!document.querySelector('.t-action-sheet__description')`), '描述渲染', '带描述面板');
  await clickSel('.t-overlay', 0).catch(() => {});
  await sleep(400);
  await clickText('左对齐');
  check('sheet.align-left', await evaluate(`document.querySelectorAll('.t-action-sheet__list-item--left').length === 3`), '3 项左对齐', 'align=left computed 修饰类');
  await clickSel('.t-overlay', 0).catch(() => {});
  await sleep(400);
  await clickText('无取消');
  await clickSel('.t-overlay', 0).catch(() => {});
  await sleep(400);
  await clickText('宫格面板');
  check('sheet.grid-pagination', await evaluate(`document.querySelectorAll('.t-action-sheet__dot').length === 2`), '2 个分页点', 'grid 主题多页宫格分页');
  await clickSel('.t-action-sheet__dot', 1);
  check('sheet.grid-page-switch', await evaluate(`!!document.querySelector('.t-action-sheet__dot--active')`), '第 2 页激活', '分页点切换');
  await clickSel('.t-overlay', 0).catch(() => {});
  await sleep(400);
  check('sheet.no-cancel', await evaluate(`document.querySelectorAll('.t-action-sheet__cancel').length === 0`), '无取消按钮', 'showCancel=false');
} catch (e) { check('fab-sheet.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'fab-sheet-interaction.json'), JSON.stringify({ at: new Date().toISOString(), base, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\nFab/ActionSheet 交互门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
