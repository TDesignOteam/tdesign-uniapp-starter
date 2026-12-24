#!/usr/bin/env node
/**
 * 死事件补齐的行为门禁：静态活性只能证明代码里有 emit，
 * 这里逐页点击新增的可交互节点，证明事件链在 Web 运行时真的走通。
 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('message'), port: 9532, title: '事件活性行为门禁', file: 'emit-behavior-interaction.json',
async fn({ evaluate, click, clickAt, waitPage, sleep, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);

  // message：link 链接文本 → link-click
  await waitPage(U('message'));
  await click('.t-message__link', 0);
  check('emit.message.link', (await status()) === 'link-click', await status(), '消息链接点击触发 link-click');

  // comment：展开/收起 → folds，且文案跟着状态切
  await waitPage(U('comment'));
  const fold0 = await evaluate(`document.querySelector('.t-comment__folds')?.textContent`);
  await click('.t-comment__folds', 0);
  const s1 = await status();
  const fold1 = await evaluate(`document.querySelector('.t-comment__folds')?.textContent`);
  check('emit.comment.folds', s1 === 'folds: expanded' && fold0 !== fold1, `${s1} / ${fold0} → ${fold1}`, '展开回复触发 folds 并切文案');
  await click('.t-comment__folds', 0);
  check('emit.comment.folds2', (await status()) === 'folds: collapsed', await status(), '再次点击收起触发 folds');

  // drawer：点遮罩（避开右侧抽屉面板，取 overlay 左上角）→ overlay-click
  await waitPage(U('drawer'));
  await click('.t-button', 0);
  const box = await evaluate(`(() => { const e = document.querySelector('.t-overlay'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
  if (!box) check('emit.drawer.overlay', false, 'no overlay', '遮罩存在');
  else {
    await clickAt(Math.round(box.x + 20), Math.round(box.y + Math.min(200, box.h / 2)));
    await sleep(420);
    check('emit.drawer.overlay', (await status()) === 'overlay-click', await status(), '点遮罩触发 overlay-click');
  }

  // calendar：usePopup 实例关闭按钮 → close
  await waitPage(U('calendar'));
  await click('.t-calendar__close', 0);
  check('emit.calendar.close', (await status()).startsWith('close:'), await status(), '日历关闭按钮触发 close');

  // image-viewer：翻页 → change/index-change 与页码同步
  await waitPage(U('image-viewer'));
  await click('.t-button', 0);
  const idx0 = await evaluate(`document.querySelector('.t-image-viewer__index')?.textContent`);
  await click('.t-image-viewer__nav-btn', 1);
  const idx1 = await evaluate(`document.querySelector('.t-image-viewer__index')?.textContent`);
  const s = await status();
  check('emit.image-viewer.change', s === 'index: 1' && idx0 !== idx1, `${s} / ${idx0} → ${idx1}`, '翻页触发 index-change 且页码变化');
} });
