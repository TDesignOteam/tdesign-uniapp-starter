#!/usr/bin/env node
/** 并发/状态机压力门禁：快速连续点击下不越界、不叠加、状态收敛到最后一次操作。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('stepper'), port: 9525, title: '状态机压力门禁', file: 'stress-interaction.json',
async fn({ evaluate, click, clickAt, type, waitPage, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  const first = () => evaluate(`(() => { const e=document.querySelector('.t-stepper'); const c=e&&e.querySelector('.t-stepper__input'); if(!c) return 0; const h=c.querySelector('input')||c; return Number(h.value!==undefined?h.value:c.textContent); })()`);
  // 1) stepper 连点 8 次：逐次递增且不越界
  const s0 = await first();
  for (let i = 0; i < 8; i++) await click('.t-stepper__plus', 0);
  const s1 = await first();
  check('stress.stepper-rapid', s1 === s0 + 8 && (await status()).startsWith('change:'), `${s0} → ${s1} / ${await status()}`, '连点 8 次逐次递增不越界');

  // 2) switch 连点 5 次（奇数）→ 选中态翻转且稳定
  await waitPage(U('switch'));
  const sw = () => evaluate(`document.querySelectorAll('.t-switch--checked').length`);
  const w0 = await sw();
  for (let i = 0; i < 5; i++) await click('.t-switch', 0);
  const w1 = await sw();
  check('stress.switch-toggle', w1 !== w0, `${w0} → ${w1}`, '连点 5 次选中态翻转');

  // 3) checkbox 连点 4 次（偶数）→ 回到初态（非受控状态不漂移）
  await waitPage(U('checkbox'));
  const cb = () => evaluate(`document.querySelectorAll('.t-checkbox--checked').length`);
  const c0 = await cb();
  for (let i = 0; i < 4; i++) await click('.t-checkbox', 0);
  check('stress.checkbox-idempotent', await cb() === c0, `${c0} → ${await cb()}`, '偶数次连点回到初态');

  // 4) tab-bar 连切 4 项 → 只有最后一项 active
  await waitPage(U('tab-bar'));
  for (let i = 0; i < 4; i++) await click('.t-tab-bar__item', i);
  const act = await evaluate(`(() => { const bar=document.querySelector('.t-tab-bar'); const l=[...(bar?bar.querySelectorAll('.t-tab-bar__item'):[])]; return l.map((e,i)=>e.className.includes('--active')?i:-1).filter(i=>i>=0); })()`);
  check('stress.tabbar-single-active', act.length === 1 && act[0] === 3, JSON.stringify(act), '连切后仅最后一项 active');
  check('stress.tabbar-status', (await status()) === 'change: 3', await status(), '状态取最后一次操作');

  // 5) rate 连点不同星 → 值跟随最后一次
  await waitPage(U('rate'));
  await click('.t-rate .t-icon', 2);
  const r1 = await status();
  await click('.t-rate .t-icon', 4);
  const r2 = await status();
  check('stress.rate-follow', r1 !== r2 && r2.startsWith('change:'), `${r1} → ${r2}`, '连点跟随最后一次');

  // 6) toast 连续触发 → 单例不叠加
  await waitPage(U('toast'));
  await click('.t-button', 0);
  await click('.t-button', 1);
  const tn = await evaluate(`document.querySelectorAll('.t-toast').length`);
  check('stress.toast-single', tn <= 1, `${tn} 个 toast`, '命令式单例不叠加');

  // 7) popup 连续打开不同 placement 后关闭 → 状态收敛
  await waitPage(U('popup'));
  await click('.t-button', 0, '顶部弹出');
  await click('.t-button', 0, '中间弹出');
  await clickAt(195, 700);
  await new Promise(r => setTimeout(r, 700));
  check('stress.popup-converge', await evaluate(`document.querySelectorAll('.t-popup').length === 0 && document.querySelectorAll('.t-overlay').length === 0`), '弹层与遮罩均为 0', '并发打开后关闭状态收敛');
} });
