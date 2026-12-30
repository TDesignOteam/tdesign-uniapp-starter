#!/usr/bin/env node
/** 第 94 轮补齐官方子示例 API 的运行时行为门禁：证明新增属性/形态真的生效。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('swiper'), port: 9551, title: '官方示例 API 行为门禁', file: 'official-example-api.json',
async fn({ evaluate, click, waitPage, sleep, check, send }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);

  // swiper: navigation 对象形态（dots / dots-bar / fraction / controls / none）
  await waitPage(U('swiper'));
  const sw = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-swiper')]; return {
    dots: l[1]?.querySelectorAll('.t-swiper__dot').length || 0,
    bar: l[2]?.querySelectorAll('.t-swiper__dots-bar').length || 0,
    fraction: l[3]?.querySelector('.t-swiper__fraction')?.textContent.trim() || '',
    controls: l[4]?.querySelectorAll('.t-swiper__control').length || 0,
    none: l[l.length-1]?.querySelector('.t-swiper__nav') ? 1 : 0 }; })()`);
  check('officialApi.swiper.navTypes', sw.dots === 2 && sw.bar === 1 && sw.fraction === '1/2' && sw.controls === 2 && sw.none === 0,
    JSON.stringify(sw), 'navigation 对象驱动 dots/dots-bar/fraction/controls/none 五种形态');
  const activeDot = () => evaluate(`(() => { const l=[...document.querySelectorAll('.t-swiper')].find(x => x.querySelectorAll('.t-swiper__control').length > 0);
    return [...(l?.querySelectorAll('.t-swiper__dot') || [])].findIndex(x => x.className.includes('--active')); })()`);
  const dotBefore = await activeDot();
  await click('.t-swiper__control--next', 0);
  const dotAfter = await activeDot();
  check('officialApi.swiper.control', dotBefore === 0 && dotAfter === 1, `${dotBefore} → ${dotAfter}`, '切换按钮推进当前页码');

  // tabs: badges 徽标
  await waitPage(U('tabs'));
  const tb = await evaluate(`(() => { const e=[...document.querySelectorAll('.t-tabs')].find(x => x.querySelectorAll('.t-badge__count').length > 0);
    return e ? [...e.querySelectorAll('.t-badge__count')].map(x => x.textContent.trim() || 'dot').join(',') : ''; })()`);
  check('officialApi.tabs.badges', tb === '8,dot', tb, 'badges 逗号串生成数字/点状徽标');

  // swipe-cell: leftIcons/rightIcons 图标操作项
  await waitPage(U('swipe-cell'));
  await click('.t-swipe-cell__content', 3);
  const sc = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-swipe-cell')];
    return l[3]?.querySelectorAll('.t-swipe-cell__action .t-icon').length || 0; })()`);
  check('officialApi.swipeCell.icons', sc === 2, sc, 'rightIcons 为滑动操作项生成图标');

  // comment: images 图片列表
  await waitPage(U('comment'));
  const cm = await evaluate(`[...document.querySelectorAll('.t-comment')].map(e => e.querySelectorAll('.t-comment__image').length).join(',')`);
  check('officialApi.comment.images', cm === '0,0,0,2,2', cm, 'images 逗号串生成文本/图片/图文三类评论');

  // action-sheet: disabledIndexes / itemColors 选项状态
  await waitPage(U('action-sheet'));
  await click('.t-button', 0, '选项状态');
  const as = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-action-sheet__list-item')];
    return { disabled: l.filter(x => x.className.includes('--disabled')).length, color: l[0]?.getAttribute('style') || '' }; })()`);
  check('officialApi.actionSheet.status', as.disabled === 1 && (as.color.includes('#0052d9') || as.color.includes('rgb(0, 82, 217)')), JSON.stringify(as),
    'disabledIndexes 禁用指定项且 itemColors 着色');
  await click('.t-action-sheet__list-item', 2);
  check('officialApi.actionSheet.disabledClick', (await status()).startsWith('open:'), await status(), '禁用项点击不触发 selected');

  // avatar: 带操作的头像组（官方顺序：纯展示组在前、带操作组在后）
  await waitPage(U('avatar'));
  const av = await evaluate(`(() => { const g=document.querySelectorAll('.t-avatar-group')[1];
    return { avatars: g?.querySelectorAll('.t-avatar').length || 0, collapse: g?.querySelector('.t-avatar-group__collapse-text')?.textContent.trim() || '' }; })()`);
  check('officialApi.avatar.group', av.avatars === 2 && av.collapse === '+2', JSON.stringify(av), '头像组按 max 折叠并生成 +N 操作入口');

  // drawer: icons / footer
  await waitPage(U('drawer'));
  await click('.t-button', 0, '图标抽屉');
  const dr = await evaluate(`(() => { const e=document.querySelector('.t-drawer');
    return { icons: e?.querySelectorAll('.t-drawer__item .t-icon').length || 0, footer: e?.querySelector('.t-drawer__footer')?.textContent.trim() || '' }; })()`);
  check('officialApi.drawer.icons', dr.icons === 3 && dr.footer === '', JSON.stringify(dr), 'icons 为抽屉项生成图标');
  await click('.t-overlay', 0).catch(() => {});
  await waitPage(U('drawer'));
  await click('.t-button', 0, '底部插槽');
  const df = await evaluate(`document.querySelector('.t-drawer__footer')?.textContent.trim() || ''`);
  check('officialApi.drawer.footer', df === '底部操作区', df, 'footer 渲染抽屉底部区域');

  // dropdown-menu: columns / disabledIndexes
  await waitPage(U('dropdown-menu'));
  await click('.t-dropdown-menu__item', 3);
  const dm = await evaluate(`(() => { const e=[...document.querySelectorAll('.t-dropdown-menu')][1];
    return { disabled: e.querySelectorAll('.t-dropdown-menu__item--disabled').length, opts: [...e.querySelectorAll('.t-dropdown-menu__option-text')].map(x => x.textContent.trim()).join(',') }; })()`);
  check('officialApi.dropdownMenu.columns', dm.opts === '推荐,最新', JSON.stringify(dm), 'columns 分栏配置按列展开选项');
  await click('.t-dropdown-menu__item', 5);
  const dd = await evaluate(`(() => { const e=[...document.querySelectorAll('.t-dropdown-menu')][2];
    return { disabled: e.querySelectorAll('.t-dropdown-menu__item--disabled').length, body: e.querySelectorAll('.t-dropdown-menu__body').length }; })()`);
  check('officialApi.dropdownMenu.disabled', dd.disabled === 1 && dd.body === 0, JSON.stringify(dd), 'disabledIndexes 禁止禁用列展开');

  // checkbox / radio: block=false 横向形态
  await waitPage(U('checkbox'));
  const cb = await evaluate(`[...document.querySelectorAll('.t-checkbox')].filter(e => !e.className.includes('--block')).length`);
  check('officialApi.checkbox.horizontal', cb === 3, cb, 'block=false 生成横向多选框');
  await waitPage(U('radio'));
  const rd = await evaluate(`[...document.querySelectorAll('.t-radio')].filter(e => !e.className.includes('--block')).length`);
  check('officialApi.radio.horizontal', rd === 3, rd, 'block=false 生成横向单选框');

  // fab: draggable 拖拽包裹
  // fab: 带文字胶囊 / collapsible 展开态
  await waitPage(U('fab'));
  await click('.t-button', 0, '图标加文字悬浮按钮');
  const fshape = await evaluate(`(() => { const e=document.querySelector('.t-fab__button--text'), t=e?.querySelector('.t-button__text'); return { w: e?.getBoundingClientRect().width || 0, text: t?.textContent.trim() || '', line: t?.getBoundingClientRect().height || 0 }; })()`);
  check('officialApi.fab.textShape', fshape.w > 100 && fshape.text === '分享给朋友' && fshape.line < 30, JSON.stringify(fshape), '带文字 fab 为单行胶囊，不折成竖排');
  await click('.t-button', 0, '带自动收缩功能');
  const fc = await evaluate(`({ actions: document.querySelectorAll('.fab-action').length, symbol: document.querySelectorAll('.fab-symbol').length, status: (document.querySelector('.page__status')?.textContent||'').trim() })`);
  check('officialApi.fab.collapsible', fc.actions === 3 && fc.symbol === 0 && fc.status === 'fab: collapsible', JSON.stringify(fc), '自动收缩示例展开为 3 个操作项');

  // fab: draggable 拖拽包裹
  await click('.t-button', 0, '可移动悬浮按钮');
  const fd = await evaluate(`document.querySelectorAll('.t-draggable').length`);
  check('officialApi.fab.draggable', fd === 1, fd, 'draggable=all 启用悬浮按钮拖拽包裹');
  // 真实手势：fixed 包裹必须有尺寸且 touchmove 能产生位移（防双重定位导致拖不动）
  const fr = await evaluate(`(() => { const e=document.querySelector('.t-draggable--fab'); if(!e)return null; const r=e.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:+r.width.toFixed(1),h:+r.height.toFixed(1)}; })()`);
  if (fr) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fr.x, y: fr.y, id: 1 }] });
    for (let k = 1; k <= 5; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fr.x + k * 12, y: fr.y + k * 8, id: 1 }] }); await sleep(60); }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(250);
  }
  const ft = await evaluate(`(() => { const e=document.querySelector('.t-draggable--fab'); return e ? getComputedStyle(e).transform : ''; })()`);
  check('officialApi.fab.dragMove', !!fr && fr.w > 0 && fr.h > 0 && /matrix\(1, 0, 0, 1, 60, 40\)/.test(ft),
    `${fr ? fr.w + 'x' + fr.h : 'null'} / ${ft}`, 'touchmove 手势让固定悬浮按钮产生真实位移');

  // skeleton: rowCol 宫格骨架
  await waitPage(U('skeleton'));
  const sk = await evaluate(`(() => { const g=[...document.querySelectorAll('.t-skeleton')].find(e => e.querySelectorAll('.t-skeleton__col').length === 7);
    return !!g && g.querySelectorAll('.t-skeleton__row')[0].querySelectorAll('.t-skeleton__col').length === 3; })()`);
  check('officialApi.skeleton.grid', sk, sk, 'rowCol=3,3 生成 2×3 宫格骨架');

  // input / textarea: 非通栏与标签外置
  await waitPage(U('input'));
  const ip = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-input')];
    const ext = l.find(e => e.textContent.includes('标签在输入框外'));
    return { narrow: l.some(e => (e.getAttribute('style')||'').includes('width: 12.5rem')), external: !!ext && ext.querySelectorAll('.t-input__label').length === 0 }; })()`);
  check('officialApi.input.styles', ip.narrow && ip.external, JSON.stringify(ip), '非通栏宽度与标签外置输入框生效');
  await waitPage(U('textarea'));
  const ta = await evaluate(`(() => { const e=[...document.querySelectorAll('.t-textarea')].find(x => x.textContent.includes('标签在多行输入框外'));
    return !!e && e.querySelectorAll('.t-textarea__label').length === 0; })()`);
  check('officialApi.textarea.externalLabel', ta, ta, '标签外置多行输入框生效');

  // qrcode: size 尺寸
  await waitPage(U('qrcode'));
  const qr = await evaluate(`[...document.querySelectorAll('.t-qrcode')].map(e => e.getAttribute('style') || '').filter(s => s.includes('width: 80px') || s.includes('width: 160px')).length`);
  check('officialApi.qrcode.size', qr === 2, qr, 'size=80/160 生成两种二维码尺寸');

  // result: 页面示例
  await waitPage(U('result'));
  await click('.t-button', 0, '页面示例');
  const rs = await evaluate(`document.querySelector('.page__dark .t-result__title')?.textContent.trim() || ''`);
  await sleep(200);
  check('officialApi.result.page', rs === '提交成功', rs, '页面示例按钮打开完整结果态');
} });
