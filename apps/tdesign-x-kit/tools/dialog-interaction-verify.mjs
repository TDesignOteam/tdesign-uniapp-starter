#!/usr/bin/env node
/** Dialog 交互门禁：组件式/命令式双通道、确认取消、遮罩与关闭按钮、自定义 actions、overlayProps。 */
import { runCdp } from './cdp-harness.mjs';
const URL = 'http://localhost:5173/#/pages/demo/dialog/dialog';
await runCdp({ url: URL, port: 9510, title: 'Dialog 交互门禁', file: 'dialog-interaction.json',
async fn({ evaluate, click, check }) {
  const box = `!!document.querySelector('.t-dialog__box')`;
  const status = `(document.querySelector('.page__status')?.textContent || '').trim()`;
  check('dialog.initial-hidden', await evaluate(`!${box}`), '初始无对话框', '初始状态不渲染');
  await click('.t-button', 0, '反馈类对话框');
  check('dialog.open-component', await evaluate(box) && await evaluate(status) === 'open: feedback', '组件式打开', 'visible prop 通道');
  check('dialog.overlay-props', await evaluate(`(() => { const e = document.querySelector('.t-overlay'); return e ? getComputedStyle(e).zIndex === '9000' : false; })()`), 'zIndex=9000', '官方对象型 overlayProps 透传生效');
  await click('.t-dialog__button', 0, '确定');
  check('dialog.confirm-close', await evaluate(`!${box}`) && await evaluate(status) === 'close', '确认后关闭', 'confirm 事件 + update:visible');
  await click('.t-button', 0, '确认类对话框');
  check('dialog.confirm-variant', await evaluate(`(() => { const t = document.querySelector('.t-dialog__title'); return t ? t.textContent.trim() === '确认删除？' : false; })()`) && await evaluate(`document.querySelectorAll('.t-dialog__button').length === 2`), '标题=确认删除？/双按钮', '确认类对话框形态');
  await click('.t-dialog__button', 0, '取消');
  check('dialog.cancel-close', await evaluate(`!${box}`), '取消后关闭', 'cancel 事件');
  await click('.t-button', 0, '命令调用');
  check('dialog.command', await evaluate(`(() => { const t = document.querySelector('.t-dialog__title'); return ${box} && t && t.textContent.trim() === '命令调用'; })()`), '命令式单例打开', 'dialog-store.uts 双通道');
  await click('.t-dialog__button--primary');
  await click('.t-button', 0, '自定义按钮');
  check('dialog.custom-actions', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-dialog__button')]; return l.length === 2 && l[0].textContent.includes('选项一') && l[1].textContent.includes('选项二'); })()`), '选项一/选项二', 'actions 逗号串渲染');
  await click('.t-dialog__button', 0, '选项二');
  check('dialog.action-close', await evaluate(`!${box}`), 'action 后关闭', 'action 事件');
  await click('.t-button', 0, '带关闭按钮');
  check('dialog.close-btn', await evaluate(`!!document.querySelector('.t-dialog__close')`), '关闭图标渲染', 'closeBtn');
  await click('.t-dialog__close');
  check('dialog.close-by-btn', await evaluate(`!${box}`), '关闭按钮生效', 'close 事件');
} });
