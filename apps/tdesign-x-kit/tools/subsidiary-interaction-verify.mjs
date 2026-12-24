#!/usr/bin/env node
/** 4 个官方附属子组件的交互门禁（单 Chrome 多页）：层叠/折叠、面板展开、轮播导航、标签项徽标。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('avatar-group'), port: 9513, title: '附属子组件交互门禁', file: 'subsidiary-interaction.json',
async fn({ evaluate, click, waitPage, check }) {
  const status = `(document.querySelector('.page__status')?.textContent || '').trim()`;
  // AvatarGroup：层叠 z-index、超出折叠、折叠点击
  const z0 = await evaluate(`(() => { const g = document.querySelectorAll('.t-avatar-group')[0]; const a = g ? [...g.querySelectorAll('.t-avatar')] : []; return a.map(e => e.style.zIndex).join(','); })()`);
  check('avatar-group.cascading-left', z0.startsWith('50,49'), z0, 'left-up 左在上：z-index 递减');
  const z1 = await evaluate(`(() => { const g = document.querySelectorAll('.t-avatar-group')[1]; const a = g ? [...g.querySelectorAll('.t-avatar')] : []; return a.map(e => e.style.zIndex).join(','); })()`);
  check('avatar-group.cascading-right', z1.startsWith('0,1'), z1, 'right-up 右在上：z-index 递增');
  check('avatar-group.max-collapse', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-avatar-group__collapse-text')]; return l.length === 2 && l[0].textContent.trim() === '+2' && l[1].textContent.trim() === '更多'; })()`), '+2 / 更多', 'max 折叠与 collapseAvatar 自定义');
  await click('.t-avatar-group__collapse', 0);
  check('avatar-group.collapsed-click', await evaluate(status) === 'collapsed-click', await evaluate(status), '折叠元素 emit collapsedItemClick');
  // CollapsePanel：展开/收起、默认展开、禁用、top 形态、箭头显隐
  await waitPage(U('collapse-panel'));
  const wrappers = `document.querySelectorAll('.t-collapse-panel__wrapper').length`;
  check('collapse-panel.default-expanded', await evaluate(wrappers) === 1, `${await evaluate(wrappers)} 个内容区`, 'expanded=true 初始展开');
  await click('.t-collapse-panel__header', 0);
  check('collapse-panel.open', await evaluate(wrappers) === 2 && await evaluate(status) === 'change: 0', await evaluate(status), '点击展开 + change(value)');
  await click('.t-collapse-panel__header', 0);
  check('collapse-panel.close', await evaluate(wrappers) === 1, `${await evaluate(wrappers)} 个内容区`, '再次点击收起');
  await click('.t-collapse-panel__header', 3);
  check('collapse-panel.disabled', await evaluate(wrappers) === 1 && await evaluate(status) === 'change: 0', await evaluate(status), 'disabled 不展开也不发 change');
  check('collapse-panel.placement-top', await evaluate(`document.querySelectorAll('.t-collapse-panel--top').length === 1`), 'top 形态 1 个', 'placement=top 用 column-reverse');
  check('collapse-panel.expand-icon', await evaluate(`document.querySelectorAll('.t-collapse-panel__arrow').length === 3`), '3 个箭头', 'disabled/expandIcon=false 隐藏箭头');
  // SwiperNav：显隐阈值、dots/激活态、dots-bar、fraction、控制按钮、位置
  await waitPage(U('swiper-nav'));
  check('swiper-nav.min-show-num', await evaluate(`document.querySelectorAll('.t-swiper-nav').length === 5`), '5 个导航器', 'total < minShowNum 不渲染');
  check('swiper-nav.dots', await evaluate(`(() => { const n = document.querySelectorAll('.t-swiper-nav')[0]; const d = n ? [...n.querySelectorAll('.t-swiper-nav__dot')] : []; return d.length === 4 && d[1].className.includes('--active'); })()`), '4 点/第2个激活', 'current 派发激活态');
  check('swiper-nav.dots-bar', await evaluate(`document.querySelectorAll('.t-swiper-nav__dot--bar-active').length === 1`), '点条激活', 'type=dots-bar');
  check('swiper-nav.fraction', await evaluate(`(() => { const e = document.querySelector('.t-swiper-nav__fraction-text'); return !!e && e.textContent.trim() === '3/5'; })()`), '3/5', 'fraction 分式页码');
  await click('.t-swiper-nav__control', 0);
  check('swiper-nav.controls', (await evaluate(status)).startsWith('change:'), await evaluate(status), 'showControls 点击 prev + change');
  check('swiper-nav.position', await evaluate(`document.querySelectorAll('.t-swiper-nav--right').length === 1`), 'right 位置 1 个', 'paginationPosition 单类');
  // TabBarItem：active、badgeProps、subTabBar、点击
  await waitPage(U('tab-bar-item'));
  check('tab-bar-item.active', await evaluate(`document.querySelectorAll('.t-tab-bar-item--active').length === 1`), '1 个选中态', 'active 派发');
  check('tab-bar-item.badge', await evaluate(`(() => { const l = [...document.querySelectorAll('.t-tab-bar-item__badge-text')].map(e => e.textContent.trim()); return l.includes('3') && l.includes('•'); })()`), '3 / •', 'badgeProps count 与 dot');
  check('tab-bar-item.sub', await evaluate(`(() => { const e = document.querySelector('.t-tab-bar-item__sub'); return !!e && e.textContent.trim() === '推荐 / 热门 / 最新'; })()`), '推荐 / 热门 / 最新', 'subTabBar 逗号串');
  await click('.t-tab-bar-item', 0);
  check('tab-bar-item.change', await evaluate(status) === 'change: home', await evaluate(status), '点击 emit change(value)');
} });
