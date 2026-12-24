#!/usr/bin/env node
/** 交互覆盖补盲门禁：给此前 18 个门禁没显式访问过的组件补"点击有反馈"实证。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('cell'), port: 9527, title: '交互覆盖补盲门禁', file: 'gap-interaction.json',
async fn({ evaluate, click, clickAt, waitPage, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  // 本轮补了事件回写的 6 页：点根就有 status 反馈
  for (const [c, sel, want] of [
    ['cell', '.t-cell', 'tap: cell'], ['link', '.t-link', 'tap: link'], ['tag', '.t-tag', 'tap: tag'],
    ['notice-bar', '.t-notice-bar', 'notice-bar click'], ['paragraph', '.t-paragraph', 'paragraph click'],
    ['icon', '.t-icon', 'icon click'],
  ]) {
    await waitPage(U(c));
    await click(sel, 0);
    check(`gap.${c}`, (await status()) === want, await status(), `点击 ${c} 有状态反馈`);
  }
  // 需点内部元素的 4 页
  await waitPage(U('message'));
  const m0 = await evaluate(`document.querySelectorAll('.t-message').length`);
  await click('.t-message__close', 0);
  check('gap.message', await evaluate(`document.querySelectorAll('.t-message').length`) < m0, `${m0} → ${await evaluate(`document.querySelectorAll('.t-message').length`)}`, '关闭按钮隐藏消息');
  await waitPage(U('qrcode'));
  await click('.t-qrcode__mask', 0);
  check('gap.qrcode', (await status()) === 'refresh', await status(), '过期遮罩点击刷新');
  await waitPage(U('form'));
  await click('.t-button', 0);
  check('gap.form', (await status()).startsWith('submit:'), await status(), '提交按钮触发 submit');
  await waitPage(U('collapse'));
  await click('.t-collapse-panel__header', 0);
  check('gap.collapse', (await status()).startsWith('change:'), await status(), '面板头点击展开/收起');
  // 第二轮：需点内部元素、且本轮补了受控/回写的 5 页
  await waitPage(U('side-bar'));
  await click('.t-side-bar__item', 0);
  check('gap.side-bar', (await status()).startsWith('change:'), await status(), '侧边栏项切换');
  await waitPage(U('tree-select'));
  await click('.t-tree-select__item', 0);
  check('gap.tree-select', (await status()).startsWith('change:'), await status(), '树形选项选中');
  await waitPage(U('segmented'));
  const activeIdx = () => evaluate(`(() => { const s=document.querySelector('.t-segmented'); const l=[...(s?s.querySelectorAll('.t-segmented__item'):[])]; return l.findIndex(e=>e.className.includes('--active')); })()`);
  const si0 = await activeIdx();
  await click('.t-segmented__item', 1);
  const si1 = await activeIdx();
  check('gap.segmented', si1 === 1 && si1 !== si0, `${si0} → ${si1}`, '分段器切换到第 2 项');
  await waitPage(U('popover'));
  await click('.t-popover .t-button', 0);
  check('gap.popover', (await status()).startsWith('popover:'), await status(), '受控气泡点击展开');
  await waitPage(U('swiper'));
  await click('.t-swiper__image', 0);
  check('gap.swiper', (await status()).startsWith('click:'), await status(), '轮播图片点击反馈');
} });
