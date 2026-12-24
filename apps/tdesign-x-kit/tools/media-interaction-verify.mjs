#!/usr/bin/env node
/** 第 41 轮 6 个新组件中 tab-bar / navbar / table / upload 的组合交互门禁（单 Chrome 多页）。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('tab-bar'), port: 9512, title: '新组件组合交互门禁', file: 'media-interaction.json',
async fn({ evaluate, click, waitPage, check }) {
  const status = `(document.querySelector('.page__status')?.textContent || '').trim()`;
  // TabBar：切换、split、placeholder
  await click('.t-tab-bar__item', 2);
  check('tab-bar.change', await evaluate(status) === 'change: 2', await evaluate(status), '点击第 3 项派发 change');
  check('tab-bar.active', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-tab-bar__item')]; return l.length > 2 && l[2].className.includes('--active'); })()`), '第3项 active', '父组件派发形态');
  check('tab-bar.split', await evaluate(`document.querySelectorAll('.t-tab-bar__item--split').length > 0`), 'split 修饰类', 'split prop 生效');
  check('tab-bar.placeholder', await evaluate(`document.querySelectorAll('.t-tab-bar__placeholder').length > 0`), '占位节点', 'placeholder prop 生效');
  // NavBar：返回与右操作
  await waitPage(U('navbar'));
  await click('.t-navbar__left', 0);
  check('navbar.goback', await evaluate(status) === 'goback: 1', await evaluate(status), '返回箭头 emit goback(delta)');
  await click('.t-navbar__right', 1);
  check('navbar.rightclick', await evaluate(status) === 'rightclick', await evaluate(status), '右侧操作 emit rightclick');
  check('navbar.title-ellipsis', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-navbar__title')]; const t = l.find(e => e.textContent.includes('...')); return !!t && t.textContent.trim() === '超长标题用于...'; })()`), '超长标题用于...', 'titleMaxLength 截断');
  // Table：合并单元格与汇总行
  await waitPage(U('table'));
  const mergedInfo = await evaluate(`(() => { const e = document.querySelector('.t-table__td--merged'); return e ? e.style.flex + '|' + getComputedStyle(e).flexGrow : 'null'; })()`);
  check('table.merged', await evaluate(`(() => { const e = document.querySelector('.t-table__td--merged'); return !!e && (e.style.flex.includes('2') || getComputedStyle(e).flexGrow === '2'); })()`), mergedInfo, 'rowspanAndColspan 真实合并');
  check('table.covered', await evaluate(`(() => { const rows = [...document.querySelectorAll('.t-table__row')]; const last = rows[rows.length - 1]; if (!last) return false; const cells = [...last.querySelectorAll('.t-table__td')]; return cells.length > 1 && cells[1].textContent.trim() === ''; })()`), '覆盖格文本为空', '合并区域内单元格折叠');
  check('table.footer', await evaluate(`(() => { const e = document.querySelector('.t-table__footer'); return !!e && e.textContent.trim() === '合计 2 人'; })()`), '合计 2 人', 'footerSummary 汇总行');
  // Upload：requestMethod / 添加 / 删除
  await waitPage(U('upload'));
  const items = `document.querySelectorAll('.t-upload__item').length`;
  const before = await evaluate(items);
  await click('.t-upload__add', 0);
  check('upload.request', await evaluate(status) === 'request: customUpload', await evaluate(status), 'requestMethod 触发 request 事件');
  check('upload.add', await evaluate(items) === before + 1, `${before} → ${await evaluate(items)}`, '添加文件后列表增长');
  await click('.t-upload__remove', 1);
  check('upload.remove', (await evaluate(status)).startsWith('remove:'), await evaluate(status), '删除文件 emit remove');
  check('upload.remove-effect', await evaluate(items) === before, `回到 ${await evaluate(items)}`, '删除后列表同步');
} });
