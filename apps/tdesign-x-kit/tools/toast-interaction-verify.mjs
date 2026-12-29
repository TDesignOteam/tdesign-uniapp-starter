#!/usr/bin/env node
/** Toast 命令式交互门禁（CDP）：showToast → 形态/主题/遮罩/自动关闭/手动关闭。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const url = process.argv[2] || 'http://localhost:5173/#/pages/demo/toast/toast';
const port = Number(process.argv[3] || 9411);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-toast-${port}`, 'about:blank'], { stdio: 'ignore' });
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
  await sleep(350);
}
async function ready() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
const CHECKS = [];
const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
const state = () => evaluate(`(() => {
  const e = document.querySelector('.t-toast');
  return { exists: !!e, cls: e ? e.className : '', text: e ? e.textContent.trim() : '',
    icon: document.querySelectorAll('.t-toast .t-icon').length,
    loading: document.querySelectorAll('.t-toast .t-loading').length,
    overlay: document.querySelectorAll('.t-overlay').length,
    wrap: (document.querySelector('.t-toast__wrap') || {}).className || '',
    status: (document.querySelector('.page__status') || {}).textContent || '' };
})()`);
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  // .page__status 是静态文本节点，可能早于按需编译的 t-button 出现；等按钮真正渲染再交互
  for (let i = 0; i < 80; i++) {
    await sleep(150);
    if (await evaluate(`document.querySelectorAll('.t-button').length >= 10`)) break;
  }
  check('toast.initial-hidden', !(await state()).exists, '初始无提示', '初始不渲染 toast');

  await clickText('纯文字提示');
  let s = await state();
  check('toast.base-row', s.exists && s.cls.includes('t-toast--row') && s.text.includes('轻提示文字'), `${s.cls} / ${s.text}`, '01 基础提示：row 纯文字');
  await sleep(2200);
  check('toast.auto-hide', !(await state()).exists, '2000ms 后消失', 'duration 自动关闭');

  await clickText('成功提示'); s = await state();
  check('toast.theme-success', s.exists && s.cls.includes('t-toast--success') && s.icon > 0 && s.cls.includes('t-toast--column'), `${s.cls} icon=${s.icon}`, '02 内置主题 success + 图标 + column');
  await sleep(2200);
  await clickText('加载提示'); s = await state();
  check('toast.theme-loading', s.exists && s.cls.includes('t-toast--loading') && s.loading > 0, `${s.cls} loading=${s.loading}`, '01 加载提示内嵌 t-loading');
  await sleep(2200);
  await clickText('显示遮罩'); s = await state();
  check('toast.overlay', s.exists && s.overlay > 0, `overlay=${s.overlay}`, '03 显示遮罩');
  await sleep(2200);
  await clickText('顶部提示'); s = await state();
  check('toast.placement-top', s.exists && s.wrap.includes('t-toast__wrap--top'), s.wrap, 'placement=top');
  await sleep(2200);
  await clickText('常驻提示'); await sleep(2200); s = await state();
  check('toast.sticky', s.exists, s.cls, '04 duration=0 常驻不自动关闭');
  await sleep(2200);
  await clickText('组件式 API'); s = await state();
  check('toast.component-api', s.exists && s.text.includes('组件式提示'), `${s.text} / ${s.status}`, '官方组件式 props(message) 驱动同一 store');
  await sleep(2200);
  await clickText('常驻提示'); await sleep(100);
  await clickText('手动关闭'); s = await state();
  check('toast.hide-toast', !s.exists && s.status.includes('hidden'), s.status, '04 hideToast 手动关闭');
} catch (e) {
  check('toast.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常');
} finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'toast-interaction.json'), JSON.stringify({ at: new Date().toISOString(), url, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\nToast 交互门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
