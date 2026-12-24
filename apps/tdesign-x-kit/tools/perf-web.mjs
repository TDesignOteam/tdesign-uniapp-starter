#!/usr/bin/env node
// 用 Chrome DevTools Protocol 实测 Web 首屏渲染指标（无第三方依赖，Node 22 内置 WebSocket）
// 用法：node tools/perf-web.mjs <label> <url> [port]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tools/out');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const label = process.argv[2] || 'x';
const url = process.argv[3] || 'http://localhost:5173/';
const port = Number(process.argv[4] || 9333);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-cdp-${label}-${port}`,
  'about:blank',
], { stdio: 'ignore' });

async function cdpEndpoint() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* wait */ }
    await sleep(250);
  }
  throw new Error('CDP 未就绪');
}

let ws, id = 0;
const pending = new Map();
const events = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
}

async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}

let result = { label, url, at: new Date().toISOString(), error: null };
try {
  const ep = await cdpEndpoint();
  ws = new WebSocket(ep);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    } else if (m.method) events.push(m);
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Performance.enable');

  const t0 = Date.now();
  await send('Page.navigate', { url });
  // 等 load 事件 + 稳定期
  for (let i = 0; i < 60; i++) {
    await sleep(250);
    if (events.some(e => e.method === 'Page.loadEventFired')) break;
  }
  await sleep(2500);
  result.wallMs = Date.now() - t0;

  result.metrics = await evaluate(`(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const paints = performance.getEntriesByType('paint').map(p => ({ name: p.name, ms: Math.round(p.startTime * 10) / 10 }));
    const res = performance.getEntriesByType('resource');
    const root = document.querySelector('uni-page-body') || document.body;
    const els = root.querySelectorAll('*');
    const classes = {};
    for (const el of els) for (const c of (el.getAttribute('class') || '').split(/\\s+/)) {
      if (c.startsWith('t-')) classes[c] = (classes[c] || 0) + 1;
    }
    return {
      title: document.title,
      domElements: els.length,
      bodyHTMLBytes: root.innerHTML.length,
      textLength: (root.textContent || '').replace(/\\s+/g, ' ').trim().length,
      tdesignClassNodes: Object.values(classes).reduce((a, b) => a + b, 0),
      tdesignClassNames: Object.keys(classes).length,
      hasProbeText: (root.textContent || '').includes('TDesign uni-app x Lite'),
      asyncError: (root.textContent || '').includes('连接服务器超时'),
      paint: paints,
      domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd * 10) / 10,
      loadEventMs: Math.round(nav.loadEventEnd * 10) / 10,
      responseEndMs: Math.round(nav.responseEnd * 10) / 10,
      resourceCount: res.length,
      resourceBytes: res.reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0),
      scriptResources: res.filter(r => r.initiatorType === 'script' || r.name.endsWith('.js')).length,
      scriptBytes: res.filter(r => r.initiatorType === 'script' || r.name.endsWith('.js'))
                      .reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0),
    };
  })()`);
  const perf = await send('Performance.getMetrics');
  const pick = ['Timestamp', 'Documents', 'Frames', 'JSEventListeners', 'Nodes', 'LayoutCount', 'RecalcStyleCount', 'LayoutDuration', 'RecalcStyleDuration', 'ScriptDuration', 'TaskDuration', 'JSHeapUsedSize'];
  result.chrome = Object.fromEntries(perf.metrics.filter(m => pick.includes(m.name)).map(m => [m.name, Math.round(m.value * 1000) / 1000]));
  result.consoleErrors = events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => e.params?.exceptionDetails?.text || '').slice(0, 10);
  result.networkFailures = events.filter(e => e.method === 'Network.loadingFailed').length;
} catch (e) {
  result.error = String(e.message || e);
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  try { chrome.kill('SIGKILL'); } catch { /* ignore */ }
}
fs.writeFileSync(path.join(OUT, `perf-${label}.json`), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
