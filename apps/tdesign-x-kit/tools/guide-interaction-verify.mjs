#!/usr/bin/env node
/** Guide 交互门禁：步骤推进/回退/跳过、counter 与 *ButtonProps 文案、遮罩与弹窗模式。 */
import { runCdp } from './cdp-harness.mjs';
const URL = 'http://localhost:5173/#/pages/demo/guide/guide';
await runCdp({ url: URL, port: 9511, title: 'Guide 交互门禁', file: 'guide-interaction.json',
async fn({ evaluate, click, check }) {
  const card = `!!document.querySelector('.t-guide__card')`;
  const status = `(document.querySelector('.page__status')?.textContent || '').trim()`;
  const counter = `(document.querySelector('.t-guide__counter')?.textContent || '').trim()`;
  const title = `(document.querySelector('.t-guide__title')?.textContent || '').trim()`;
  check('guide.initial-hidden', await evaluate(`!${card}`), '初始无引导', '初始状态不渲染');
  await click('.t-button', 0, '开始基础引导');
  check('guide.open', await evaluate(card) && await evaluate(status) === 'open: popover', '打开基础引导', 'steps/contents 逗号串驱动');
  check('guide.counter', await evaluate(counter) === '第 1 步 / 共 3 步', await evaluate(counter), '官方 counter 模板占位替换');
  check('guide.title', await evaluate(title) === '欢迎使用', await evaluate(title), '首步标题');
  check('guide.button-props', await evaluate(`!!document.querySelector('.t-guide__btn--primary') && document.querySelector('.t-guide__btn--primary').textContent.includes('继续')`), '继续', 'nextButtonProps 文案覆盖');
  await click('.t-guide__btn--primary');
  check('guide.next', await evaluate(counter) === '第 2 步 / 共 3 步' && await evaluate(title) === '功能说明' && await evaluate(status) === 'step: 1', '第2步/功能说明/step: 1', '下一步 + change 事件');
  await click('.t-guide__btn', 0, '上一步');
  check('guide.back', await evaluate(counter) === '第 1 步 / 共 3 步', await evaluate(counter), '上一步 + back 事件');
  await click('.t-guide__btn', 0, '跳过');
  check('guide.skip', await evaluate(`!${card}`) && await evaluate(status) === 'skip', '跳过并关闭', 'skip 事件');
  await click('.t-button', 0, '无遮罩引导');
  check('guide.no-mask', await evaluate(card) && await evaluate(`document.querySelectorAll('.t-guide__mask').length === 0`), '卡片在/遮罩无', 'showOverlay=false');
  await click('.t-guide__btn', 0, '跳过');
  await click('.t-button', 0, '弹窗形式');
  check('guide.dialog-mode', await evaluate(`!!document.querySelector('.t-guide__card--dialog')`), 'dialog 卡片形态', 'mode=dialog');
  await click('.t-guide__btn', 0, '跳过');
  await click('.t-button', 0, '开始基础引导');
  for (let i = 0; i < 3; i++) await click('.t-guide__btn--primary');
  check('guide.finish', await evaluate(status) === 'finish', 'finish', '末步触发完成事件');
} });
