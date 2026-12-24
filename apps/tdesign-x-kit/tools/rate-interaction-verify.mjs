#!/usr/bin/env node
/** Rate 交互门禁（CDP）：点击星级 → change emit → 选中态/辅助文字/禁用无响应。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const url = process.argv[2] || 'http://localhost:5173/#/pages/demo/rate/rate';
const port = Number(process.argv[3] || 9414);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-rate-${port}`, 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
async function clickSel(sel, idx) {
  const r = await evaluate(`(() => {
    const el = document.querySelectorAll(${JSON.stringify(sel)})[${idx}];
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
  })()`);
  if (!r) throw new Error('找不到 ' + sel + '[' + idx + ']');
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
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
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-rate')`)) break; }
  check('rate.initial', await evaluate(`(document.querySelector('.t-rate')||{querySelectorAll:()=>[]}).querySelectorAll('.t-rate__icon--selected').length === 3`), await status(), '初始 3 星');
  await clickSel('.t-rate__icon', 3);
  check('rate.click', (await status()).includes('change: 4') && await evaluate(`(document.querySelector('.t-rate')||{querySelectorAll:()=>[]}).querySelectorAll('.t-rate__icon--selected').length === 4`), await status(), '点击第 4 星 → change emit → 4 星选中');
  await clickSel('.t-rate__icon', 0);
  check('rate.click-down', (await status()).includes('change: 1'), await status(), '点第 1 星 → 降为 1 星');
  check('rate.count', await evaluate(`(() => { const a=[...document.querySelectorAll('.t-rate')]; return a.some(e=>e.querySelectorAll('.t-rate__icon').length===3) && a.some(e=>e.querySelectorAll('.t-rate__icon').length===8); })()`), 'count=3 / count=8', '自定义数量');
  check('rate.show-text', await evaluate(`!!document.querySelector('.t-rate__text--active')`), '辅助文字激活态', 'showText');
  check('rate.disabled', await evaluate(`!!document.querySelector('.t-rate--disabled')`), '禁用态类', 'disabled');
} catch (e) { check('rate.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'rate-interaction.json'), JSON.stringify({ at: new Date().toISOString(), url, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\nRate 交互门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
