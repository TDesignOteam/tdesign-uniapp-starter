#!/usr/bin/env node
/** 清单收口门禁（CDP）：rate 半星图形、notice-bar vertical 轮播、calendar 精确月首星期。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const base = process.argv[2] || 'http://localhost:5173/#/pages/demo';
const port = Number(process.argv[3] || 9439);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-polish-${port}`, 'about:blank'], { stdio: 'ignore' });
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
async function ready() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(t => t.type === 'page'); if (p) return p.webSocketDebuggerUrl; } catch { /* wait */ }
    await sleep(200);
  }
  throw new Error('CDP 未就绪');
}
const CHECKS = [];
const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await open('rate');
  check('polish.rate-half', await evaluate(`document.querySelectorAll('.t-rate__half').length >= 1`), await evaluate(`document.querySelectorAll('.t-rate__half').length`), 'allowHalf 半星裁剪层出现（绕开 background-clip:text）');
  await open('notice-bar');
  const text = () => evaluate(`(() => { const e=document.querySelector('.t-notice-bar--vertical .t-notice-bar__content'); return e ? e.textContent.trim() : ''; })()`);
  const t1 = await text();
  await sleep(900);
  const t2 = await text();
  check('polish.notice-vertical', t1.length > 0 && t2.length > 0 && t1 !== t2, `${t1} → ${t2}`, 'vertical 轮播定时切换内容');
  await open('calendar');
  const lead = await evaluate(`(() => { const cells=[...document.querySelectorAll('.t-calendar__cell')]; let n=0; for(const c of cells){ if(c.textContent.trim()==='') n++; else break; } return n; })()`);
  check('polish.calendar-weekday', lead === 2, lead, '2026-12 月首周二 → 前导空格 2（精确公历算术）');
} catch (e) { check('polish.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'final-polish.json'), JSON.stringify({ at: new Date().toISOString(), base, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n清单收口门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
