#!/usr/bin/env node
/** 交互门禁公共 CDP 骨架：Chrome 起停、WebSocket 命令、点击、断言收集、JSON 报告与退出码。 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function runCdp({ url, port = 9500, title, file, fn }) {
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    '--disable-extensions', '--no-first-run', '--disable-background-networking',
    '--hide-scrollbars', `--remote-debugging-port=${port}`,
    `--user-data-dir=/tmp/chrome-cdp-${port}`, 'about:blank',
  ], { stdio: 'ignore' });
  let ws, seq = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };
  const clickAt = async (x, y) => {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const click = async (selector, index = 0, text = '') => {
    const r = await evaluate(`(() => {
      let list = [...document.querySelectorAll(${JSON.stringify(selector)})];
      if (${JSON.stringify(text)}) list = list.filter(e => e.textContent.includes(${JSON.stringify(text)}));
      const el = list[${index}]; if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    })()`);
    if (!r) throw new Error('找不到元素：' + selector + (text ? '/' + text : '') + '#' + index);
    await clickAt(r.x, r.y);
    await sleep(420);
  };
  const type = async (text) => { await send('Input.insertText', { text }); await sleep(320); };
  const setViewport = async (width, height) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true }); await sleep(350); };
  const CHECKS = [];
  const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
  const waitPage = async (u) => {
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: u });
    for (let i = 0; i < 60; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.page__status')`)) break; }
    await sleep(400);
  };
  try {
    let wsUrl = null;
    for (let i = 0; i < 60; i++) {
      try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page = list.find(t => t.type === 'page'); if (page) { wsUrl = page.webSocketDebuggerUrl; break; } } catch { /* wait */ }
      await sleep(200);
    }
    if (!wsUrl) throw new Error('CDP 未就绪');
    ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await waitPage(url);
    await fn({ evaluate, clickAt, click, type, setViewport, waitPage, sleep, check });
  } catch (e) {
    check('cdp.runtime', false, String(e.message || e), 'CDP 执行无异常');
  } finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
  const pass = CHECKS.every(c => c.pass);
  fs.writeFileSync(path.join(OUT, file), JSON.stringify({ at: new Date().toISOString(), url, pass, checks: CHECKS }, null, 2));
  for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
  console.log(`\n${title} ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
  process.exit(pass ? 0 : 1);
}
