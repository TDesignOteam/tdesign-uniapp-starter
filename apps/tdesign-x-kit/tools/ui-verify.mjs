#!/usr/bin/env node
// UI 视觉回归 + 交互自动化验证器（零依赖，Chrome CDP）
// 用法：node tools/ui-verify.mjs <label> <url> [cdpPort]
// 输出：tools/out/ui/<label>.json 与 <label>.png
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { specExpression, checkSpec } from './design-spec.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tools/out/ui');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const label = process.argv[2] || 'x';
const url = process.argv[3] || 'http://localhost:5173/';
const port = Number(process.argv[4] || 9401);
const PARTIAL = process.argv.includes('--partial');          // 单组件 demo 页：只校验存在的项
const NO_INTERACTIONS = process.argv.includes('--no-interactions');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 期望的组件实例数（来自 demo 页），用于渲染完整性检查
const EXPECTED = {
  't-button': 45, 't-tag': 15, 't-badge': 12, 't-divider': 10, 't-cell': 5, 't-switch': 13,
  't-title': 2, 't-text': 4, 't-progress': 8, 't-link': 8, 't-loading': 8,
  't-check-tag': 4, 't-overlay': 0, 't-row': 2, 't-col': 5, 't-cell-group': 2,
  't-empty': 3, 't-footer': 3, 't-result': 5,
  't-icon': 21,
  't-segmented': 3,
  't-transition': 3,
  't-popup': 0,
  't-toast': 0,
  't-stepper': 0,
  't-back-top': 0,
  't-fab': 0,
  't-action-sheet': 0,
  't-rate': 0,
  't-checkbox': 0,
  't-checkbox-group': 0,
  't-radio': 0,
  't-radio-group': 0,
  't-steps': 0,
  't-step-item': 0,
  't-grid': 0,
  't-grid-item': 0,
  't-drawer': 0,
  't-popover': 0,
  't-skeleton': 0,
  't-count-down': 0,
  't-notice-bar': 0,
  't-avatar': 0,
  't-swipe-cell': 0,
  't-slider': 0,
  't-pull-down-refresh': 0,
  't-swiper': 0,
  't-draggable': 0,
  't-search': 0,
  't-input': 0,
  't-textarea': 0,
  't-tabs': 0,
  't-tab-panel': 0,
  't-dropdown-menu': 0,
  't-dropdown-item': 0,
  't-side-bar': 0,
  't-side-bar-item': 0,
  't-calendar': 0,
  't-image': 0,
  't-message': 0,
  't-comment': 0,
  't-form': 0,
  't-form-item': 0,
  't-picker': 0,
  't-picker-item': 0,
  't-date-time-picker': 0,
  't-qrcode': 0,
  't-watermark': 0,
  't-indexes': 0,
  't-cascader': 0,
  't-tree-select': 0,
  't-color-picker': 0,
  't-image-viewer': 0,
  't-indexes-anchor': 0,
};
const STYLE_KEYS = ['background-color', 'color', 'font-size', 'border-radius', 'opacity', 'width', 'height', 'border-top-width', 'border-top-color', 'display', 'flex-direction', 'padding-left', 'margin-left'];

// 交互用例：selector → 点击 → 断言
const CASES = [
  {
    id: 'button-primary-click', selector: '.t-button--primary',
    assert: { kind: 'text', selector: '.page__status', contains: 'tap: primary' },
    desc: '主按钮点击 → click emit → 页面 onTap → 状态文本',
  },
  {
    id: 'button-loading-toggle', selector: '.t-button--block',
    assert: { kind: 'count-min', selector: '.t-button--loading', min: 1 },
    desc: '块级按钮点击 → toggleBusy → loading 修饰类出现',
  },
  {
    id: 'tag-close', selector: '.t-tag__close',
    assert: { kind: 'text', selector: '.page__status', contains: 'tap: close' },
    desc: 'Tag 关闭按钮 → close emit（含 .stop 不冒泡）→ 状态文本',
  },
  {
    id: 'switch-toggle-on', selector: '.t-switch:not(.t-switch--disabled)',
    assert: { kind: 'all', checks: [
      { kind: 'text', selector: '.page__value', contains: 'value = true' },
      { kind: 'text', selector: '.page__status', contains: 'switch changed' },
      { kind: 'count-min', selector: '.t-switch--checked', min: 1 },
    ] },
    desc: 'Switch 点击 → change emit → ref 更新 → 文本 + checked 类联动',
  },
  {
    id: 'switch-toggle-off', selector: '.t-switch:not(.t-switch--disabled)', clickTimes: 2,
    assert: { kind: 'text', selector: '.page__value', contains: 'value = false' },
    desc: 'Switch 连点两次 → 状态回到 false（双向联动）',
  },
  {
    id: 'disabled-button-noop', selector: '.t-button--disabled', negative: true,
    assert: { kind: 'text', selector: '.page__status', equals: 'ready' },
    desc: '禁用按钮点击不应触发 click（负向用例）',
  },
  {
    id: 'disabled-switch-noop', selector: '.t-switch--disabled', negative: true,
    assert: { kind: 'unchanged-count', selector: '.t-switch--checked' },
    desc: '禁用 Switch 点击不应变更状态（checked 数量保持不变，负向用例）',
  },
  {
    id: 'check-tag-toggle', selector: '.t-check-tag:not(.t-check-tag--disabled)',
    assert: { kind: 'text', selector: '.page__status', contains: 'check-tag changed' },
    desc: 'CheckTag 点击 → change emit → 页面 handler → 状态文本',
  },
  {
    id: 'link-click', selector: '.t-link',
    assert: { kind: 'text', selector: '.page__status', contains: 'tap: link' },
    desc: 'Link 点击 → click emit → 页面 onTap → 状态文本',
  },
  {
    id: 'disabled-link-noop', selector: '.t-link--disabled', negative: true,
    assert: { kind: 'text', selector: '.page__status', equals: 'ready' },
    desc: '禁用 Link 点击不应触发 click（负向用例）',
  },
];

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
  '--disable-extensions', '--no-first-run', '--disable-background-networking',
  '--hide-scrollbars', `--remote-debugging-port=${port}`,
  `--user-data-dir=/tmp/chrome-ui-${label}-${port}`, 'about:blank',
], { stdio: 'ignore' });

let ws, seq = 0;
const pending = new Map();
const events = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  return r.result.value;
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
async function openPage() {
  // hash 路由下重复 navigate 到同一 URL 是同文档导航，不会重载；先 about:blank 强制全新加载
  await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) {
    await sleep(120);
    const ok = await evaluate(`!!document.querySelector('.page__status')`);
    if (ok) break;
  }
  await sleep(500);
  // 视觉/指纹采集时彻底关闭 CSS 动画（确定性）；动画能力由 design-spec 的 anim.* 断言临时解除冻结后单独验证
  await evaluate(`(() => {
    if (document.querySelector('style[data-ui-freeze]')) return true;
    const st = document.createElement('style');
    st.setAttribute('data-ui-freeze', '1');
    st.textContent = '*,*::before,*::after{animation:none !important;animation-delay:0s !important}';
    document.head.appendChild(st);
    return true;
  })()`);
}

// 指纹：每个 t-* 元素的包围盒 + 计算样式 + 文本，作为视觉基线
const FINGERPRINT_EXPR = `(() => {
  const keys = ${JSON.stringify(STYLE_KEYS)};
  const out = [];
  for (const el of document.querySelectorAll('[class*="t-"]')) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const style = {};
    for (const k of keys) style[k] = cs[k];
    out.push({
      cls: [...el.classList].filter(c => c.startsWith('t-')).join(' '),
      rect: { x: Math.round(r.x*10)/10, y: Math.round(r.y*10)/10, w: Math.round(r.width*10)/10, h: Math.round(r.height*10)/10 },
      style, text: (el.textContent || '').replace(/\\s+/g,' ').trim().slice(0, 60),
    });
  }
  return {
    body: { w: document.body.scrollWidth, h: document.body.scrollHeight },
    domElements: document.querySelectorAll('uni-page-body *').length,
    counts: ${JSON.stringify(Object.keys(EXPECTED))}.reduce((a,c)=>{a[c]=document.querySelectorAll('.'+c).length;return a;},{}),
    status: (document.querySelector('.page__status')?.textContent || '').trim(),
    value: (document.querySelector('.page__value')?.textContent || '').trim(),
    nodes: out,
  };
})()`;

// 在页面里直接做断言（避免把整份 DOM 传回 Node）
function assertExpr(a, ctx) {
  const esc = s => JSON.stringify(s);
  if (a.kind === 'all') return `(${a.checks.map(c => assertExpr(c, ctx)).join(') && (')})`;
  if (a.kind === 'text') {
    if (a.contains !== undefined) return `(() => { const e=document.querySelector(${esc(a.selector)}); return !!e && e.textContent.includes(${esc(a.contains)}); })()`;
    return `(() => { const e=document.querySelector(${esc(a.selector)}); return !!e && e.textContent.trim() === ${esc(a.equals)}; })()`;
  }
  if (a.kind === 'count-min') return `document.querySelectorAll(${esc(a.selector)}).length >= ${a.min}`;
  if (a.kind === 'unchanged-count') return `document.querySelectorAll(${esc(a.selector)}).length === ${ctx.beforeCount}`;
  return 'false';
}
function describeAssert(a, ctx) {
  if (a.kind === 'all') return a.checks.map(c => describeAssert(c, ctx)).join(' && ');
  if (a.kind === 'text') return `${a.selector} 文本 ${a.contains !== undefined ? '包含 ' + a.contains : '等于 ' + a.equals}`;
  if (a.kind === 'count-min') return `${a.selector} 数量 >= ${a.min}`;
  if (a.kind === 'unchanged-count') return `${a.selector} 数量保持 ${ctx.beforeCount}`;
  return '?';
}
function findBeforeCount(assert, fp) {
  if (assert.kind === 'all') { for (const c of assert.checks) { const v = findBeforeCount(c, fp); if (v !== null) return v; } return null; }
  if (assert.kind !== 'unchanged-count') return null;
  return fp.nodes.filter(n => (' ' + n.cls + ' ').includes(' ' + assert.selector.slice(1) + ' ')).length;
}

const result = { label, url, at: new Date().toISOString(), viewport: { width: 390, height: 844, dsf: 1 }, screenshot: null, fingerprint: null, render: null, interactions: [], consoleErrors: [], error: null };
try {
  ws = new WebSocket(await ready());
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id); pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    } else if (m.method) events.push(m);
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await openPage();

  // 1) 分段截图 + 指纹：scroll-view 内首屏之下的组件靠滚动分段纳入像素回归
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const png = Buffer.from(shot.data, 'base64');
  const first = path.join(OUT, `${label}.png`);
  fs.writeFileSync(first, png);
  result.screenshot = first;
  result.screenshots = [first];
  result.screenshotBytes = png.length;
  result.fingerprint = await evaluate(FINGERPRINT_EXPR);
  // TDesign 规范符合度：按正本设计令牌逐项比对计算样式
  result.specCompliance = checkSpec(await evaluate(specExpression()), { onlyPresent: PARTIAL });

  const scroller = await evaluate(`(() => {
    const all = [];
    for (const el of document.querySelectorAll('*')) {
      const d = el.scrollHeight - el.clientHeight;
      if (d <= 100 || el.clientHeight <= 200) continue;
      const cs = getComputedStyle(el);
      all.push({ d, tag: el.tagName, cls: String(el.className || '').slice(0, 60), clientHeight: el.clientHeight, scrollHeight: el.scrollHeight, overflowY: cs.overflowY });
    }
    all.sort((a, b) => a.d - b.d);
    const best = all.find(x => x.d < 20000 && (x.overflowY === 'auto' || x.overflowY === 'scroll' || x.tag === 'UNI-SCROLL-VIEW')) || all[0];
    if (!best) return { candidates: all.slice(0, 6), picked: null };
    const el = [...document.querySelectorAll('*')].find(e =>
      e.scrollHeight - e.clientHeight === best.d && String(e.className || '').slice(0, 60) === best.cls && e.tagName === best.tag);
    if (el) el.setAttribute('data-ui-scroller', '1');
    return { ...best, candidates: all.slice(0, 6), matched: !!el };
  })()`);
  if (scroller && scroller.picked !== null && scroller.matched && scroller.d > 100) {
    const step = 780;
    const n = Math.min(8, Math.ceil(scroller.d / step));
    for (let k = 1; k <= n; k++) {
      await evaluate(`(() => { const e = document.querySelector('[data-ui-scroller]'); if (e) e.scrollTop = ${k * step}; return e ? e.scrollTop : 0; })()`);
      await sleep(280);
      const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      const p = path.join(OUT, `${label}-${k}.png`);
      fs.writeFileSync(p, Buffer.from(s.data, 'base64'));
      result.screenshots.push(p);
    }
    await evaluate(`(() => { const e = document.querySelector('[data-ui-scroller]'); if (e) e.scrollTop = 0; })()`);
    await sleep(150);
    result.scroll = { ...scroller, segments: n + 1, step };
  }

  // 2) 渲染完整性
  const renderIssues = [];
  for (const [cls, want] of Object.entries(EXPECTED)) {
    const got = result.fingerprint.counts[cls];
    if (PARTIAL) continue;
    if (got !== want) renderIssues.push({ kind: 'render-count', selector: cls, expected: want, got, message: `${cls} 实例数 ${got} != 期望 ${want}` });
  }
  // 空插槽容器零尺寸是合法的；只对"承载文本 / 组件根节点"判定
  const isRoot = n => Object.keys(EXPECTED).some(c => (' ' + n.cls + ' ').includes(' ' + c + ' '));
  const zeroSized = result.fingerprint.nodes.filter(n =>
    (n.rect.w === 0 || n.rect.h === 0) && (n.text.length > 0 || isRoot(n)));
  for (const n of zeroSized.slice(0, 10)) renderIssues.push({ kind: 'zero-size', selector: n.cls, message: `${n.cls} 渲染尺寸为 0` });
  // 16px 设计缓冲：组件内部装饰/动画元素允许轻微负偏移；宽度超视口仍严格判定（轮播/表格等由父级裁剪，不查右边界）
  const outOfView = result.fingerprint.nodes.filter(n => n.rect.w > 390 || n.rect.x < -16);
  for (const n of outOfView.slice(0, 10)) renderIssues.push({ kind: 'overflow', selector: n.cls, message: `${n.cls} 超出 390px 视口 (x=${n.rect.x}, w=${n.rect.w})` });
  result.render = { counts: result.fingerprint.counts, issues: renderIssues, nodeCount: result.fingerprint.nodes.length };

  // 3) 交互用例（每个用例独立重载，保证互相隔离）
  for (const c of (NO_INTERACTIONS ? [] : CASES)) {
    const t0 = Date.now();
    await openPage();
    const before = await evaluate(FINGERPRINT_EXPR);
    let clicked = false, clickErr = null;
    try {
      const rect = await evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(c.selector)});
        if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2), w: r.width, h: r.height };
      })()`);
      if (!rect || rect.w === 0 || rect.h === 0) throw new Error('目标元素不可见/尺寸为 0');
      for (let k = 0; k < (c.clickTimes || 1); k++) {
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y, button: 'left', clickCount: 1 });
        await sleep(160);
      }
      clicked = true;
      await sleep(350);
    } catch (e) { clickErr = String(e.message || e); }
    const after = await evaluate(FINGERPRINT_EXPR);
    const ctx = { beforeCount: findBeforeCount(c.assert, before) ?? 0 };
    const pass = clicked && (await evaluate(assertExpr(c.assert, ctx)));
    const observed = {
      status: after.status, value: after.value,
      checked: await evaluate(`document.querySelectorAll('.t-switch--checked').length`),
      loading: await evaluate(`document.querySelectorAll('.t-button--loading').length`),
    };
    result.interactions.push({
      id: c.id, desc: c.desc, selector: c.selector, negative: !!c.negative,
      expectation: describeAssert(c.assert, ctx), pass, clicked, clickErr,
      before: { status: before.status, value: before.value }, observed,
      ms: Date.now() - t0,
    });
  }
  result.consoleErrors = events.filter(e => e.method === 'Runtime.exceptionThrown')
    .map(e => e.params?.exceptionDetails?.text || '').slice(0, 10);
} catch (e) {
  result.error = String(e.stack || e.message || e);
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  try { chrome.kill('SIGKILL'); } catch { /* ignore */ }
}
fs.writeFileSync(path.join(OUT, `${label}.json`), JSON.stringify(result, null, 2));
console.log(JSON.stringify({
  label: result.label, error: result.error,
  screenshotBytes: result.screenshotBytes, segments: result.screenshots?.length, scroll: result.scroll || null,
  nodes: result.fingerprint?.nodes?.length, renderIssues: result.render?.issues?.length,
  spec: result.specCompliance ? `${result.specCompliance.passed}/${result.specCompliance.checked}` : null,
  specFails: result.specCompliance?.failed.map(f => f.id) || [],
  interactions: result.interactions.map(i => `${i.pass ? 'PASS' : 'FAIL'} ${i.id}`),
}, null, 2));
