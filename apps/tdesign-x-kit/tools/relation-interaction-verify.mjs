#!/usr/bin/env node
/** 父子联动范式交互门禁（CDP）：CheckboxGroup 选中集合/max、RadioGroup 单选/取消。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const base = process.argv[2] || 'http://localhost:5173/#/pages/demo';
const port = Number(process.argv[3] || 9418);
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/chrome-relation-${port}`, 'about:blank'], { stdio: 'ignore' });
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
  await sleep(350);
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
const checkedCount = sel => evaluate(`document.querySelectorAll(${JSON.stringify(sel)}).length`);
const groupChecked = (group, child, idx) => evaluate(`(() => { const g = document.querySelectorAll(${JSON.stringify(group)})[${idx}]; return g ? g.querySelectorAll(${JSON.stringify(child)}).length : -1; })()`);
const CHECKS = [];
const check = (id, pass, got, desc) => CHECKS.push({ id, pass: !!pass, got, desc });
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

  await open('checkbox-group');
  check('cbg.initial', await groupChecked('.t-checkbox-group', '.t-checkbox--checked', 0) === 1, await status(), '初始 value=北京 → 第 1 组 1 项选中');
  await clickSel('.t-checkbox', 1);
  check('cbg.select', (await status()).includes('change: 北京,上海'), await status(), '点第 2 项 → 父组件集合派发 → change');
  check('cbg.checked-class', await checkedCount('.t-checkbox--checked') >= 2, await checkedCount('.t-checkbox--checked'), '选中态 computed 修饰类');
  await clickSel('.t-checkbox', 0);
  check('cbg.unselect', (await status()).includes('change: 上海'), await status(), '再点第 1 项取消 → 集合移除');
  // 第二组 max=2：连点前 3 项后仍只能选 2
  await clickSel('.t-checkbox', 4); await clickSel('.t-checkbox', 5); await clickSel('.t-checkbox', 6);
  check('cbg.max', await groupChecked('.t-checkbox-group', '.t-checkbox--checked', 1) <= 2, await status(), 'max=2 上限生效');
  check('cbg.disabled-group', await checkedCount('.t-checkbox--disabled') >= 4, await checkedCount('.t-checkbox--disabled'), '禁用组派发 disabled');

  await open('radio-group');
  check('rg.initial', await groupChecked('.t-radio-group', '.t-radio--checked', 0) === 1, await status(), '初始 value=北京 → 1 项选中');
  await clickSel('.t-radio', 1);
  check('rg.select', (await status()).includes('change: 上海') && await checkedCount('.t-radio-group:nth-of-type(1) .t-radio--checked') === 1, await status(), '点第 2 项 → 单选替换 → 仍 1 项');
  await clickSel('.t-radio', 4); await clickSel('.t-radio', 4);
  check('rg.allow-uncheck', await groupChecked('.t-radio-group', '.t-radio--checked', 1) === 0, await status(), 'allowUncheck 二次点击取消');

  await open('steps');
  const stepState = () => evaluate(`(() => {
    const g = document.querySelectorAll('.t-steps')[0];
    if (!g) return null;
    const items = [...g.querySelectorAll('.t-steps-item')];
    return items.map(e => e.className.includes('--finish') ? 'finish' : e.className.includes('--process') ? 'process' : e.className.includes('--error') ? 'error' : 'default');
  })()`);
  check('steps.initial', JSON.stringify(await stepState()) === JSON.stringify(['finish', 'process', 'default']), JSON.stringify(await stepState()), 'current=1 → 父派发 finish/process/default');
  await clickSel('.t-button', 1);
  check('steps.next', JSON.stringify(await stepState()) === JSON.stringify(['finish', 'finish', 'process']), JSON.stringify(await stepState()), '下一步 → current=2 → status 重算');
  await clickSel('.t-steps-item', 0);
  check('steps.item-change', (await status()).includes('change: 0'), await status(), '点击步骤项 → 子 emit → 父 change');
  check('steps.status-error', await checkedCount('.t-steps-item--error') > 0, await checkedCount('.t-steps-item--error'), 'currentStatus=error 派发');
  check('steps.theme-dot', await checkedCount('.t-steps-item__dot') > 0 && await checkedCount('.t-steps--vertical') > 0, 'dot + vertical', 'dot 主题与纵向布局');
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: `${base}/tabs/tabs` });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-tabs')`)) break; }
  await clickSel('.t-tabs__item', 1);
  check('relation.tabs-change', (await status()).includes('change: b') && await evaluate(`document.querySelectorAll('.t-tabs__item')[1].className.includes('--active')`), await status(), 'Tabs 父派发激活态 → change emit');
  check('relation.tabs-track', await evaluate(`document.querySelectorAll('.t-tabs__track').length > 0`), '激活下划线', 'showBottomLine 激活线');
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: `${base}/dropdown-menu/dropdown-menu` });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-dropdown-menu')`)) break; }
  await clickSel('.t-dropdown-menu__item', 0);
  check('relation.dropdown-open', await evaluate(`!!document.querySelector('.t-dropdown-menu__body')`), '选项体展开', 'DropdownMenu 父派发展开态');
  await clickSel('.t-dropdown-menu__option', 1);
  check('relation.dropdown-change', (await status()).includes('change: 1'), await status(), '选项点击 → change emit → 收起');
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url: `${base}/side-bar/side-bar` });
  for (let i = 0; i < 50; i++) { await sleep(120); if (await evaluate(`!!document.querySelector('.t-side-bar')`)) break; }
  await clickSel('.t-side-bar__item', 1);
  check('relation.side-bar-change', (await status()).includes('change: b') && await evaluate(`document.querySelectorAll('.t-side-bar__item')[1].className.includes('--active')`), await status(), 'SideBar 父派发激活态 → change emit');
} catch (e) { check('relation.cdp-runtime', false, String(e.message || e), 'CDP 执行无异常'); }
finally { try { chrome.kill('SIGTERM'); } catch { /* ignore */ } }
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'relation-interaction.json'), JSON.stringify({ at: new Date().toISOString(), base, pass, checks: CHECKS }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n联动范式门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
