#!/usr/bin/env node
/** 边界用例门禁：极端视口、异常输入长度、快速连续交互；不改组件口径，只提升置信度。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
const INDEX = 'http://localhost:5173/#/pages/index/index';
await runCdp({ url: INDEX, port: 9517, title: '边界用例门禁', file: 'edge-interaction.json',
async fn({ evaluate, click, clickAt, type, setViewport, waitPage, sleep, check }) {
  const overflow = `(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))()`;
  // 极端视口：窄屏与平板宽度都不产生横向溢出
  await setViewport(320, 568);
  const narrow = await evaluate(overflow);
  check('edge.viewport-320', narrow.sw <= narrow.cw + 1, `scrollWidth=${narrow.sw} clientWidth=${narrow.cw}`, '320×568 无横向溢出');
  await setViewport(768, 1024);
  const wide = await evaluate(overflow);
  check('edge.viewport-768', wide.sw <= wide.cw + 1, `scrollWidth=${wide.sw} clientWidth=${wide.cw}`, '768×1024 无横向溢出');
  await setViewport(390, 844);
  const home = await evaluate(`(() => ({ cards: document.querySelectorAll('.home__card').length, icons: document.querySelectorAll('.home__card-head .t-icon').length, logo: document.querySelectorAll('.home__logo').length, privacy: (document.querySelector('.home__privacy')?.textContent || '').trim() }))()`);
  check('edge.viewport-restore', home.cards === 7 && home.icons === 7 && home.logo === 1 && home.privacy === '《TDesign组件库服务声明》', JSON.stringify(home), '恢复 390×844 后官方分类首页布局正常');
  await click('.home__card-head', 1);
  const opened = await evaluate(`document.querySelectorAll('.home__child').length`);
  check('edge.home-expand', opened === 7, `children=${opened}`, '分类卡片展开官方子项列表');

  // 异常输入：maxcharacter 极端超长全中文输入
  await waitPage(U('search'));
  await click('.search-maxcharacter .t-search__input', 0);
  await type('中文中文中文中文中文中文中文中文中文中文');
  const st = await evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  check('edge.search-maxcharacter-extreme', st === 'change: 中文中', st, '20 个汉字按 6 字符上限截断为 3 字');

  // 异常输入：maxlength 默认 -1（不限长），200 字符不被截断
  await waitPage(U('input'));
  await click('.t-input__control', 0);
  await type('a'.repeat(200));
  const len = await evaluate(`(() => { const e = document.querySelectorAll('.t-input__control')[0]; return e ? e.value.length : -1; })()`);
  check('edge.input-unlimited', len === 200, `value.length=${len}`, 'maxlength=-1 时 200 字符完整保留');

  // 快速连续交互：popup 反复打开/关闭后无残留弹层
  await waitPage(U('popup'));
  for (let i = 0; i < 3; i++) {
    await click('.t-button', 0, '顶部弹出');
    await clickAt(195, 700);
  }
  await sleep(600); // 等 t-popup 240ms 关闭过渡走完，避免取到中间态
  const probe = await evaluate(`(() => ({ popup: document.querySelectorAll('.t-popup').length, overlay: document.querySelectorAll('.t-overlay').length, status: (document.querySelector('.page__status')?.textContent || '').trim() }))()`);
  check('edge.popup-rapid', probe.popup === 0 && probe.overlay === 0, JSON.stringify(probe), '连续 3 次打开/关闭无状态残留');
} });
