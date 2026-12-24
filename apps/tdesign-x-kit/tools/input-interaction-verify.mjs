#!/usr/bin/env node
/** 键盘/输入范式门禁（CDP）：原生 input/textarea 的 InputEvent → change emit → 状态文本。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const base = process.argv[2] || 'http://localhost:5173/#/pages/demo';
const port = Number(process.argv[3] || 9431);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-input-${port}`, 'about:blank'], { stdio: 'ignore' });
let ws, seq = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}
async function open(page) {
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: `${base}/${page}/${page}` });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.page__status')`)) break; }
  await sleep(300);
}
async function type(sel, text) {
  return evaluate(`(() => {
    const host = document.querySelector(${JSON.stringify(sel)});
    if (!host) return false;
    const el = host.querySelector('input,textarea') || host;
    el.value = ${JSON.stringify(text)};
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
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
  await open('search');
  check('input.search', (await type('.t-search__input', 'tdesign')) && (await status()).includes('change: tdesign'), await status(), 'Search 原生输入 → InputEvent → change emit');
  await open('input');
  check('input.input', (await type('.t-input__control', 'hello')) && (await status()).includes('change: hello'), await status(), 'Input 原生输入 → change emit');
  check('input.clearable', await evaluate(`document.querySelectorAll('.t-input__clear').length > 0`), '清空图标出现', '输入后出现 clearable 图标');
  await open('textarea');
  check('input.textarea', (await type('.t-textarea__control', 'multi')) && (await status()).includes('change: multi'), await status(), 'Textarea 原生输入 → change emit');
  check('input.indicator', await evaluate(`!!document.querySelector('.t-textarea__indicator')`), '计数器渲染', 'indicator 计数器');
} catch (e) { check('input.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'input-interaction.json'), JSON.stringify({ at: new Date().toISOString(), base, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n输入范式门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
