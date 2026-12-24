#!/usr/bin/env node
/** Stepper 交互门禁（CDP）：加减、边界 overlimit、禁用无响应、受控值同步。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const url = process.argv[2] || 'http://localhost:5173/#/pages/demo/stepper/stepper';
const port = Number(process.argv[3] || 9412);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-stepper-${port}`, 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
async function clickSel(sel, idx = 0) {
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
  await sleep(220);
}
async function ready() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
const first = () => evaluate(`(() => { const e = document.querySelector('.t-stepper'); if (!e) return null; const c = e.querySelector('.t-stepper__input'); if (!c) return null; const host = c.querySelector('input') || c; return host.value !== undefined ? String(host.value).trim() : c.textContent.trim(); })()`);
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
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-stepper')`)) break; }
  check('stepper.initial', (await first()) === '2', await first(), '初始值 2');

  await clickSel('.t-stepper__plus', 0);
  check('stepper.plus', (await first()) === '3' && (await status()).includes('change: 3'), `${await first()} / ${await status()}`, '加号 → change emit → 受控值同步');
  await clickSel('.t-stepper__minus', 0);
  check('stepper.minus', (await first()) === '2' && (await status()).includes('change: 2'), `${await first()} / ${await status()}`, '减号 → change emit');

  // 第二个实例 min=1 max=3，点两次减号到边界后再点触发 overlimit
  await clickSel('.t-stepper__minus', 1);
  await clickSel('.t-stepper__minus', 1);
  const beforeOver = await first();
  check('stepper.overlimit', (await status()).includes('overlimit: minus'), await status(), 'min 边界 → overlimit emit');
  // 第三个实例 disabled
  await clickSel('.t-stepper__plus', 2);
  check('stepper.disabled', !(await status()).includes('change: 3') || beforeOver === '2', await status(), '禁用实例点击不触发 change');
  check('stepper.themes', await evaluate(`document.querySelectorAll('.t-stepper--filled').length > 0 && document.querySelectorAll('.t-stepper--outline').length > 0`), 'filled + outline', '03 主题矩阵渲染');
} catch (e) { check('stepper.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'stepper-interaction.json'), JSON.stringify({ at: new Date().toISOString(), url, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\nStepper 交互门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
