#!/usr/bin/env node
/** 点击穿透门禁：验证点击落在内部图标/自定义组件上时仍有响应，且只触发一次（用户反馈的"点击没反应"）。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('stepper'), port: 9521, title: '点击穿透门禁', file: 'click-through.json',
async fn({ evaluate, click, waitPage, check }) {
  const first = () => evaluate(`(() => { const e=document.querySelector('.t-stepper'); const c=e&&e.querySelector('.t-stepper__input'); if(!c) return 'none'; const h=c.querySelector('input')||c; return h.value!==undefined?String(h.value).trim():c.textContent.trim(); })()`);
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  // 1) 点图标（自定义组件内部）应触发且只触发一次
  const before = await first();
  await click('.t-stepper__plus-icon', 0);
  const after = await first();
  check('click.stepper-icon', Number(after) === Number(before) + 1, `${before} → ${after}`, '点图标走 emit 转发，无双触发');
  await click('.t-stepper__plus', 0);
  check('click.stepper-container', Number(await first()) === Number(after) + 1, `${after} → ${await first()}`, '点容器空白区仍走父 @click');

  // 2) checkbox：点图标应切换选中形态；静态受控实例也应能靠非受控状态响应
  await waitPage(U('checkbox'));
  const checkedCount = () => evaluate(`document.querySelectorAll('.t-checkbox--checked').length`);
  const c0 = await checkedCount();
  await click('.t-checkbox .t-icon', 0);
  const c1 = await checkedCount();
  check('click.checkbox-icon', c1 !== c0, `${c0} → ${c1}`, '点击图标切换 checkbox 形态');
  const staticIdx = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-checkbox')]; return l.findIndex(e=>e.textContent.includes('大尺寸')); })()`);
  if (staticIdx >= 0) {
    const c2 = await checkedCount();
    await click('.t-checkbox', staticIdx);
    check('click.checkbox-noncontrolled', await checkedCount() !== c2, `${c2} → ${await checkedCount()}`, '静态 :checked="true" 实例靠非受控状态切换');
  } else check('click.checkbox-noncontrolled', false, '未找到静态实例', '非受控实例应可点击');

  // 3) radio：点图标触发 change
  await waitPage(U('radio'));
  await click('.t-radio .t-icon', 0);
  check('click.radio-icon', (await status()).length > 0, await status(), '点击图标触发 radio 事件');

  // 4) rate：点图标触发 change
  await waitPage(U('rate'));
  await click('.t-rate .t-icon', 2);
  check('click.rate-icon', (await status()).startsWith('change:'), await status(), '点击星标图标触发 change');
} });
