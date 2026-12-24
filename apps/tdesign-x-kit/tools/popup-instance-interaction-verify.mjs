#!/usr/bin/env node
/**
 * 多实例浮层交互门禁：同一 demo 页的多个子示例必须各自独立开合，
 * 不能出现"点一次打开 N 层遮罩"；并验证 pick / close / delete 事件链有反馈。
 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('cascader'), port: 9531, title: '多实例浮层交互门禁', file: 'popup-instance-interaction.json',
async fn({ evaluate, click, waitPage, sleep, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  const popups = () => evaluate(`document.querySelectorAll('.t-popup').length`);
  const btn = (i) => `.t-button`;

  // 1) cascader：8 个子示例，任意一次点击只能开 1 层
  for (const i of [0, 1, 7]) {
    await waitPage(U('cascader'));
    await click(btn(i), i);
    const p = await popups();
    check(`popup.cascader.${i}`, p === 1, p, `cascader 第 ${i + 1} 个按钮只开 1 层浮层`);
  }
  await waitPage(U('cascader'));
  await click('.t-button', 0);
  await click('.t-cascader__option', 1);
  check('popup.cascader.option', (await status()).startsWith('change:'), await status(), '级联项点选有 change 回写');

  // 2) color-picker：5 个实例独立开合
  for (const i of [0, 2, 4]) {
    await waitPage(U('color-picker'));
    await click('.t-button', i);
    const p = await popups();
    check(`popup.color-picker.${i}`, p === 1, p, `color-picker 第 ${i + 1} 个按钮只开 1 层浮层`);
  }
  await waitPage(U('color-picker'));
  await click('.t-button', 0);
  await click('.t-color-picker__swatch', 2);
  check('popup.color-picker.swatch', (await status()).startsWith('change:'), await status(), '色板点选有 change 回写');

  // 各实例选中值独立：第 1 个实例改色不应把第 2 个实例的 active 色板带走
  await waitPage(U('color-picker'));
  await click('.t-button', 0);
  await click('.t-color-picker__swatch', 2);
  check('popup.color-picker.pick', (await status()) === 'change: #e37318', await status(), '第 1 个实例选第 3 个色板');
  // 不重载页面：重载会重置父级状态，串扰就无法被检出
  await click('.t-button', 1);
  const act = await evaluate(`(() => { const l = [...document.querySelectorAll('.t-popup .t-color-picker__swatch')]; return l.findIndex(e => e.className.includes('--active')); })()`);
  check('popup.color-picker.isolated', act === 0, act, '第 2 个实例选中值不受第 1 个实例影响');

  // 3) image-viewer：3 个实例独立开合 + close/delete 事件
  for (const i of [0, 2]) {
    await waitPage(U('image-viewer'));
    await click('.t-button', i);
    const p = await popups();
    check(`popup.image-viewer.${i}`, p === 1, p, `image-viewer 第 ${i + 1} 个按钮只开 1 层浮层`);
  }
  await waitPage(U('image-viewer'));
  await click('.t-button', 0);
  await click('.t-image-viewer__actions .t-icon', 0);
  check('popup.image-viewer.close', (await status()) === 'close' && (await popups()) === 0,
    `${await status()} / popup=${await popups()}`, '关闭图标关闭预览并回写');
  await waitPage(U('image-viewer'));
  await click('.t-button', 2);
  await click('.t-image-viewer__actions .t-icon', 1);
  check('popup.image-viewer.delete', (await status()).startsWith('delete:'), await status(), '删除图标有 delete 回写');

  // 4) date-time-picker：pick 在选中项变化时触发，confirm 在确认时触发（官方语义）
  await waitPage(U('date-time-picker'));
  await click('.t-button', 0);
  await click('.t-picker__option', 3);
  const picked = await status();
  check('popup.date-time-picker.pick', picked.startsWith('pick:'), picked, '选中值变化触发 pick');
  await click('.t-picker__confirm', 0);
  const confirmed = await status();
  check('popup.date-time-picker.confirm', confirmed.startsWith('confirm:') && (await popups()) === 0,
    `${confirmed} / popup=${await popups()}`, '确认按钮触发 confirm 并关闭');
} });
