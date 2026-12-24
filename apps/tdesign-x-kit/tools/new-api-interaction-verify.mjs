#!/usr/bin/env node
/** 第 46 轮补齐的 10 项 API 的专属交互门禁：layout/suffix/format、maxcharacter/readonly/resultList/type、loadingProps/hoverClass/type。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('input'), port: 9514, title: '新补 API 交互门禁', file: 'new-api-interaction.json',
async fn({ evaluate, click, type, waitPage, check }) {
  const status = `(document.querySelector('.page__status')?.textContent || '').trim()`;
  // Input: layout / suffix / format
  check('input.layout', await evaluate(`document.querySelectorAll('.t-input--vertical').length === 1`), 'vertical 布局 1 个', 'layout=vertical 修饰类');
  check('input.suffix', await evaluate(`(() => { const e = document.querySelector('.t-input__suffix-text'); return !!e && e.textContent.trim() === '元'; })()`), '元', 'suffix 后置内容');
  await click('.t-input--vertical .t-input__control', 0);
  await type('abc');
  check('input.format', (await evaluate(status)).startsWith('format:'), await evaluate(status), 'format 字符串口径触发 emit(format)');
  // Search: maxcharacter / resultList / readonly / type
  await waitPage(U('search'));
  check('search.resultList', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-search__result')].map(e => e.textContent.trim()); return l.length === 3 && l[0] === 'TDesign' && l[2] === '蒸汽模式'; })()`), '3 项结果', 'resultList 逗号串渲染');
  check('search.readonly', await evaluate(`(() => { const e = document.querySelector('.t-search--readonly'); return !!e && !!e.querySelector('input[disabled]'); })()`), '只读且 input disabled', 'readonly 禁用输入');
  check('search.type', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-search__input')]; return l.length > 0 && l[0].getAttribute('type') === 'text'; })()`), 'type=text', '键盘类型透传');
  await click('.t-search__input', 4);
  await type('中文中文');
  const v = await evaluate(status);
  const raw = await evaluate(`(() => { const l = [...document.querySelectorAll('.t-search__input')]; return l.length > 4 ? l[4].value : ''; })()`);
  check('search.maxcharacter', v === 'change: 中文中', `${v} | input="${raw}"`, 'maxcharacter=6 中文按双字符截断');
  // Button: loadingProps / hoverClass
  await waitPage(U('button'));
  check('button.hoverClass', await evaluate(`document.querySelectorAll('.my-hover').length === 1`), 'my-hover 1 个', 'hoverClass 追加到 rootClass');
  const probe = await evaluate(`(() => { const l = [...document.querySelectorAll('[class*=t-loading]')]; return l.slice(0, 6).map(e => e.className + '|' + (e.getAttribute('style') || '')).join(' ;; '); })()`);
  check('button.loadingProps', await evaluate(`(() => { const l = [...document.querySelectorAll('[class*=t-loading]')]; return l.some(e => { const st = e.getAttribute('style') || ''; return st.includes('#d54941') || st.includes('rgb(213, 73, 65)'); }); })()`), probe.slice(0, 400), 'loadingProps.color 透传 t-loading');
  const sizes = await evaluate(`[...document.querySelectorAll('.t-loading__spinner')].map(e => (e.getAttribute('style') || '').match(/width: ([0-9.]+)px/)?.[1] || '').filter(Boolean).join(',')`);
  check('button.loadingSize', await evaluate(`[...document.querySelectorAll('.t-loading__spinner')].some(e => (e.getAttribute('style') || '').includes('16.64px'))`), sizes, 'loadingProps.size=32rpx → 16.64px');
} });
