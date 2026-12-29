#!/usr/bin/env node
/** 第 65 轮补齐属性的运行时行为门禁：静态活性只证明引用了，这里证明真的生效。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('calendar'), port: 9533, title: '属性活性行为门禁', file: 'prop-behavior-interaction.json',
async fn({ evaluate, click, clickAt, type, waitPage, sleep, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  const clickEl = async (expr) => {
    const r = await evaluate(`(() => { const e = ${expr}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; })()`);
    if (!r) return false;
    await clickAt(r.x, r.y); await sleep(420); return true;
  };

  // calendar.title / switchMode
  await waitPage(U('calendar'));
  const titles = await evaluate(`[...document.querySelectorAll('.t-calendar__title-text')].map(e => e.textContent.trim())`);
  check('prop.calendar.title', titles.includes('选择日期') && titles.includes('2026年12月'), titles.slice(0, 6).join(','), 'title 覆盖默认年月标题');
  await clickEl(`document.querySelectorAll('.t-calendar')[3].querySelectorAll('.t-calendar__switch')[1]`);
  const switched = await evaluate(`document.querySelectorAll('.t-calendar__title-text')[3]?.textContent.trim()`);
  check('prop.calendar.switchMode', switched === '2027年12月', switched, 'year-month 模式一次切 12 个月');

  // grid.gutter
  await waitPage(U('grid'));
  const pad = await evaluate(`getComputedStyle(document.querySelectorAll('.t-grid')[5]).paddingLeft`);
  check('prop.grid.gutter', pad === '16px', pad, 'gutter=16 生成 16px 内边距');

  // overlay.duration
  await waitPage(U('overlay'));
  await click('.t-button', 0);
  const dur = await evaluate(`(() => { const e = document.querySelector('.t-overlay'); return e ? getComputedStyle(e).transitionDuration : ''; })()`);
  check('prop.overlay.duration', dur === '0.5s', dur, 'duration=500 生成 0.5s 过渡');

  // qrcode.iconSize / level
  await waitPage(U('qrcode'));
  const iconW = await evaluate(`(() => { const e = document.querySelector('.t-qrcode__icon'); return e ? getComputedStyle(e).width : ''; })()`);
  check('prop.qrcode.iconSize', iconW === '24px', iconW, 'iconSize=24 生效');
  const darkCounts = await evaluate(`[...document.querySelectorAll('.t-qrcode')].map(e => e.querySelectorAll('.t-qrcode__dot--dark').length)`);
  check('prop.qrcode.level', darkCounts.some((n, i) => i > 0 && n > darkCounts[0]), darkCounts.slice(0, 6).join(','), 'Q 级纠错点阵比默认 M 更密');

  // color-picker.format / enableAlpha
  await waitPage(U('color-picker'));
  await click('.t-button', 1);
  const hexText = await evaluate(`document.querySelector('.t-color-picker__value')?.textContent.trim()`);
  check('prop.color-picker.format', !!hexText && hexText.startsWith('#'), hexText, 'format=HEX 显示十六进制色值');
  await waitPage(U('color-picker'));
  await click('.t-button', 0);
  const rgbText = await evaluate(`document.querySelector('.t-color-picker__value')?.textContent.trim()`);
  check('prop.color-picker.format.rgb', !!rgbText && rgbText.startsWith('rgb('), rgbText, '默认 RGB 格式显示 rgb(...)');
  await waitPage(U('color-picker'));
  await click('.t-button', 4);
  const alpha = await evaluate(`document.querySelectorAll('.t-color-picker__alpha').length`);
  const rgbaText = await evaluate(`document.querySelector('.t-color-picker__value')?.textContent.trim()`);
  check('prop.color-picker.enableAlpha', alpha === 1 && !!rgbaText && rgbaText.startsWith('rgba('), `${alpha} / ${rgbaText}`, 'enableAlpha 出现透明通道条与 rgba 值');

  // input.maxcharacter（中文按双字符）
  await waitPage(U('input'));
  await click('.t-input__control', 9);
  await type('中文中文中文');
  const inSt = await status();
  check('prop.input.maxcharacter', inSt === 'change: 中文中文中', inSt, 'maxcharacter=10 截断为 5 个中文（双字符）');

  // textarea.readonly / maxcharacter
  await waitPage(U('textarea'));
  const ro = await evaluate(`(() => { const l = [...document.querySelectorAll('.t-textarea__control')]; return l[7].hasAttribute('disabled') || l[7].querySelector('.uni-textarea-textarea')?.disabled === true; })()`);
  check('prop.textarea.readonly', ro, ro, 'readonly 实例原生 textarea 禁用');
  await click('.t-textarea__control', 6);
  await type('一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十');
  const taSt = await status();
  const taLen = taSt.replace('change: ', '').length;
  check('prop.textarea.maxcharacter', taSt.startsWith('change:') && taLen === 25, `${taLen} 字`, 'maxcharacter=50 截断为 25 个中文');

  // cascader.subTitles
  await waitPage(U('cascader'));
  await click('.t-button', 4);
  const sub = await evaluate(`document.querySelector('.t-cascader__subtitle')?.textContent.trim()`);
  check('prop.cascader.subTitles', sub === '选择省份', sub, '每级次标题按当前级显示');

  // ---- 第 66 轮补的属性 ----
  // watermark：lineSpace / rotate / movable / moveInterval
  await waitPage(U('watermark'));
  const wm = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-watermark')]; const st=i=>l[i]?.querySelector('.t-watermark__mark')?.getAttribute('style')||''; return { a: st(0), ls: st(6), rot: st(5), mov: st(4), interval: st(8) }; })()`);
  check('prop.watermark.lineSpace', wm.ls.includes('margin-bottom: 24px') && wm.a.includes('margin-bottom: 16px'), wm.ls.slice(0, 160), 'lineSpace 控制行间距');
  check('prop.watermark.rotate', wm.rot.includes('rotate(-20deg)') && wm.a.includes('rotate(-22deg)'), wm.rot.slice(0, 160), 'rotate 控制旋转');
  check('prop.watermark.movable', wm.mov.includes('margin-left') && !wm.a.includes('margin-left'), wm.mov.slice(0, 160), 'movable 实例有帧位移');
  const ml0 = await evaluate(`document.querySelectorAll('.t-watermark')[4]?.querySelector('.t-watermark__mark')?.getAttribute('style')`);
  await sleep(700);
  const ml1 = await evaluate(`document.querySelectorAll('.t-watermark')[4]?.querySelector('.t-watermark__mark')?.getAttribute('style')`);
  check('prop.watermark.moveInterval', ml0 !== ml1, `${(ml0||'').slice(-30)} → ${(ml1||'').slice(-30)}`, '帧按 moveInterval 推进');

  // cascader：defaultValue / checkStrictly / filterable
  await waitPage(U('cascader'));
  await click('.t-button', 2);
  const dv = await evaluate(`document.querySelector('.t-cascader__option')?.className.includes('--active')`);
  check('prop.cascader.defaultValue', dv === true, dv, 'default-value 命中首级默认项');
  await waitPage(U('cascader'));
  await click('.t-button', 5);
  const cs0 = await evaluate(`[...document.querySelectorAll('.t-cascader__tab')].findIndex(e=>e.className.includes('--active'))`);
  await click('.t-cascader__option', 1);
  const cs1 = await evaluate(`[...document.querySelectorAll('.t-cascader__tab')].findIndex(e=>e.className.includes('--active'))`);
  check('prop.cascader.checkStrictly', cs0 === 0 && cs1 === 0, `${cs0} → ${cs1}`, '严格模式选中后不自动进下一级');
  await waitPage(U('cascader'));
  await click('.t-button', 6);
  const hasSearch = await evaluate(`document.querySelectorAll('.t-cascader__search').length`);
  const n0 = await evaluate(`document.querySelectorAll('.t-cascader__option').length`);
  await click('.t-cascader__search', 0);
  await type('海');
  const n1 = await evaluate(`document.querySelectorAll('.t-cascader__option').length`);
  check('prop.cascader.filterable', hasSearch === 1 && n1 < n0 && n1 > 0, `${hasSearch} / ${n0} → ${n1}`, 'filterable 搜索框过滤选项');

  // textarea.confirmType
  await waitPage(U('textarea'));
  const ct = await evaluate(`document.querySelectorAll('.t-textarea__control')[9]?.getAttribute('confirm-type')`);
  check('prop.textarea.confirmType', ct === 'done', ct, 'confirm-type=done 透传原生 textarea');

  // color-picker.usePopup（内嵌形态）
  await waitPage(U('color-picker'));
  await click('.t-button', 3);
  const inline = await evaluate(`document.querySelectorAll('.t-color-picker__panel').length`);
  const pops = await evaluate(`document.querySelectorAll('.t-popup').length`);
  check('prop.color-picker.usePopup', inline === 1 && pops === 0, `${inline} / popup=${pops}`, 'usePopup=false 走内嵌面板');

  // image-viewer.maxZoom
  await waitPage(U('image-viewer'));
  await click('.t-button', 0);
  for (let i = 0; i < 6; i++) await click('.t-image-viewer__nav-btn', 2);
  const scale = await evaluate(`document.querySelector('.t-image-viewer__image')?.getAttribute('style')`);
  check('prop.image-viewer.maxZoom', !!scale && scale.includes('scale(3)'), scale, '连点放大被 maxZoom 限幅到 3');

  // tree-select.multiple
  await waitPage(U('tree-select'));
  const act0 = async () => evaluate(`document.querySelectorAll('.t-tree-select')[2].querySelectorAll('.t-tree-select__item--active').length`);
  await clickEl(`document.querySelectorAll('.t-tree-select')[2].querySelectorAll('.t-tree-select__item')[0]`);
  const t0 = await act0();
  await clickEl(`document.querySelectorAll('.t-tree-select')[2].querySelectorAll('.t-tree-select__item')[1]`);
  const t1 = await act0();
  check('prop.tree-select.multiple', t0 === 1 && t1 === 2, `${t0} → ${t1}`, '多选实例可同时选中两项，单选实例不串扰');

  // form.resetType / showErrorMessage
  await waitPage(U('form'));
  const hints = await evaluate(`[...document.querySelectorAll('.t-form__hint')].map(e=>e.textContent.trim())`);
  check('prop.form.resetType', hints.includes('重置方式：initial') && hints.includes('重置方式：empty'), hints.slice(0, 6).join(','), 'resetType 区分重置方式');
  const e0 = await evaluate(`document.querySelectorAll('.t-form__error').length`);
  await click('.t-button', 0);
  const e1 = await evaluate(`document.querySelectorAll('.t-form__error').length`);
  check('prop.form.showErrorMessage', e0 === 0 && e1 >= 1, `${e0} → ${e1}`, '提交后按 showErrorMessage 显示提示');

  // ---- 第 67 轮补的属性（demo 最后一个实例已带对应示例属性）----
  await waitPage(U('loading'));
  const lp = await evaluate(`[...document.querySelectorAll('.t-loading__progress')].map(e=>e.textContent.trim())`);
  check('prop.loading.progress', lp.includes('60%'), lp.join(','), 'progress=60 显示进度');
  await waitPage(U('skeleton'));
  const sk0 = await evaluate(`document.querySelectorAll('.t-skeleton').length`);
  await sleep(1900);
  const sk1 = await evaluate(`document.querySelectorAll('.t-skeleton').length`);
  check('prop.skeleton.delay', sk0 >= 5 && sk1 === sk0 + 1, `${sk0} → ${sk1}`, 'delay=1500 延迟出现骨架');
  await waitPage(U('navbar'));
  const np = await evaluate(`document.querySelectorAll('.t-navbar__placeholder').length`);
  check('prop.navbar.placeholder', np === 1, np, 'placeholder 生成占位节点');
  await waitPage(U('indexes'));
  const st = await evaluate(`[...document.querySelectorAll('.t-indexes__sidebar')].map(e=>e.getAttribute('style')||'').join('|')`);
  check('prop.indexes.stickyOffset', st.includes('top: 20px'), st, 'stickyOffset 控制吸顶偏移');
  await waitPage(U('rate'));
  const rp = await evaluate(`[...document.querySelectorAll('.t-rate')].pop()?.querySelectorAll('.icon').length || 0`);
  check('prop.rate.iconPrefix', rp > 0, rp, 'iconPrefix 透传 t-icon 前缀');
  await waitPage(U('grid-item'));
  const gu = await evaluate(`[...document.querySelectorAll('.t-grid-item__url')].map(e=>e.textContent.trim())`);
  check('prop.grid-item.url', gu.includes('/pages/index/index'), gu.join(','), 'url 生成跳转信息');
  await waitPage(U('tree-select'));
  const tc = await evaluate(`[...document.querySelectorAll('.t-tree-select')].pop()?.querySelectorAll('.t-tree-select__item--active').length || 0`);
  check('prop.treeSelect.customValue', tc === 1, tc, 'customValue 命中初始选中项');
  await waitPage(U('count-down'));
  const cu = await evaluate(`document.querySelectorAll('.t-count-down__unit').length`);
  const cc = await evaluate(`[...document.querySelectorAll('.t-count-down__content')].map(e=>e.textContent.trim())`);
  check('prop.countDown.splitWithUnit', cu === 1, cu, 'splitWithUnit 显示单位分割');
  check('prop.countDown.content', cc.includes('倒计时结束'), cc.join(','), 'content 自定义展示内容');
  await waitPage(U('dropdown-menu'));
  const dm = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-dropdown-menu')]; const e=l[l.length-1]; return { overlay: e.classList.contains('t-dropdown-menu--close-on-overlay'), z: getComputedStyle(e).zIndex, dur: getComputedStyle(e).transitionDuration }; })()`);
  check('prop.dropdownMenu.closeOnClickOverlay', dm.overlay === false, dm.overlay, 'closeOnClickOverlay=false 不加修饰类');
  check('prop.dropdownMenu.duration', dm.dur === '0.5s', dm.dur, 'duration=500 生成 0.5s 过渡');
  check('prop.dropdownMenu.zIndex', dm.z === '12000', dm.z, 'zIndex 透传层级');
  await waitPage(U('tabs'));
  const tb = await evaluate(`[...document.querySelectorAll('.t-tabs')].pop()?.querySelector('.t-tabs__track')?.className || ''`);
  check('prop.tabs.bottomLineMode', tb.includes('--full'), tb, 'bottomLineMode 影响下划线修饰类');
  await waitPage(U('overlay'));
  await click('.t-button', 0);
  const ov = await evaluate(`(() => { const e=document.querySelector('.t-overlay'); return e ? e.className.includes('--prevent-scroll') && getComputedStyle(e).overflow === 'hidden' : false; })()`);
  check('prop.overlay.preventScrollThrough', ov === true, ov, 'preventScrollThrough 阻止滚动穿透');

  // ---- 第 68 轮补的属性 ----
  await waitPage(U('table'));
  const tb2 = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-table')]; const e=l[l.length-1]; return { cls: e.className, style: e.getAttribute('style')||'', cells: e.querySelectorAll('.t-table__td--auto').length, fixed: e.querySelectorAll('.t-table__row--fixed').length, loading: e.querySelector('.t-table__loading')?.textContent.trim() }; })()`);
  check('prop.table.tableLayout', tb2.cls.includes('--layout-auto') && tb2.cells > 0, `${tb2.cls} / ${tb2.cells}`, 'tableLayout=auto 影响单元格布局类');
  check('prop.table.height', tb2.style.includes('height: 200px') && tb2.style.includes('max-height: 300px'), tb2.style.slice(0, 160), 'height/maxHeight 生效');
  check('prop.table.fixedRows', tb2.fixed === 1, tb2.fixed, 'fixedRows 冻结首行');
  check('prop.table.loadingProps', tb2.loading === '数据加载中', tb2.loading, 'loadingProps.text 覆盖加载文案');
  await waitPage(U('message'));
  const ms = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-message')]; const e=l[l.length-1]; return { total: l.length, cls: e.className, style: e.getAttribute('style')||'', cm: (() => { const c=getComputedStyle(e); return c.marginTop+'|'+c.marginBottom+'|'+c.marginLeft+'|'+c.zIndex; })(), content: e.querySelector('.t-message__content')?.className }; })()`);
  check('prop.message.defaultVisible', ms.total === 5, ms.total, 'defaultVisible=false 隐藏该实例');
  check('prop.message.single', ms.cls.includes('--single'), ms.cls, 'single 修饰类');
  check('prop.message.gap', ms.cm.split('|')[1] === '24px', ms.cm, 'gap 控制间距');
  check('prop.message.offset', ms.cm.split('|')[0] === '10px' && ms.cm.split('|')[2] === '20px', ms.cm, 'offset 逗号串偏移');
  check('prop.message.zIndex', ms.cm.split('|')[3] === '16000', ms.cm, 'zIndex 控制层级');
  check('prop.message.marquee', (ms.content || '').includes('--marquee'), ms.content, 'marquee 修饰类');
  await waitPage(U('watermark'));
  const wm2 = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-watermark')]; return { style: l[l.length-1]?.querySelector('.t-watermark__layer')?.getAttribute('style')||'', marks: l[l.length-1]?.querySelectorAll('.t-watermark__mark').length }; })()`);
  check('prop.watermark.xyz', wm2.style.includes('left: 10px') && wm2.style.includes('top: 8px') && wm2.style.includes('z-index: 20'), wm2.style, 'x/y/zIndex 控制层位置与层级');
  await clickEl(`document.querySelectorAll('.t-watermark')[9].querySelector('.t-watermark__layer')`);
  const afterRemove = await evaluate(`document.querySelectorAll('.t-watermark')[9]?.querySelectorAll('.t-watermark__mark').length || 0`);
  check('prop.watermark.removable', wm2.marks > 0 && afterRemove === 0, `${wm2.marks} → ${afterRemove}`, 'removable=true 点击可移除水印');
  await clickEl(`document.querySelectorAll('.t-watermark')[8].querySelector('.t-watermark__layer')`);
  const keep = await evaluate(`document.querySelectorAll('.t-watermark')[8]?.querySelectorAll('.t-watermark__mark').length || 0`);
  check('prop.watermark.removableFalse', keep > 0, keep, 'removable=false 点击不移除');

  // ---- 第 69 轮补的属性 ----
  await waitPage(U('calendar'));
  const cal = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-calendar')]; const e=l[l.length-1]; return {
    total: l.length, cls: e.className, title: e.querySelector('.t-calendar__title-text')?.textContent.trim(),
    week: [...e.querySelectorAll('.t-calendar__day-label')].map(x=>x.textContent.trim()).join(','),
    disabled: e.querySelectorAll('.t-calendar__cell--disabled').length,
    selected: l[l.length-2]?.querySelectorAll('.t-calendar__cell--selected').length || 0 }; })()`);
  check('prop.calendar.visible', cal.total === 7, cal.total, 'visible=false 隐藏该实例');
  check('prop.calendar.defaultValue', cal.selected === 1, cal.selected, 'defaultValue 命中初始选中日期');
  check('prop.calendar.popupProps', cal.title === '弹层标题', cal.title, 'popupProps.title 覆盖标题');
  check('prop.calendar.localeText', cal.week.includes('周日'), cal.week.slice(0, 40), 'localeText.weekdays 覆盖星期文案');
  check('prop.calendar.allowSameDay', cal.cls.includes('--allow-same-day'), cal.cls, 'allowSameDay 修饰类');
  check('prop.calendar.minMaxDate', cal.disabled > 0, cal.disabled, 'minDate/maxDate 生成禁用日期');
  await click('.t-calendar__cell--disabled', 0);
  check('prop.calendar.rangeGuard', (await status()) === 'ready', await status(), '禁用日期点击不触发 change');
  await waitPage(U('pull-down-refresh'));
  const pdr = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-pull-down-refresh')]; return {
    tip: l[0]?.querySelector('.t-pull-down-refresh__text')?.textContent.trim(),
    cls: l[1]?.className || '', style: l[1]?.getAttribute('style') || '' }; })()`);
  check('prop.pull.defaultValue', pdr.tip === '自定义加载中', pdr.tip, 'defaultValue=true 初始进入加载态');
  check('prop.pull.loadingProps', pdr.tip === '自定义加载中', pdr.tip, 'loadingProps.text 覆盖加载文案');
  check('prop.pull.enableBackToTop', !pdr.cls.includes('--back-to-top'), pdr.cls, 'enableBackToTop=false 不加修饰类');
  check('prop.pull.enablePassive', pdr.cls.includes('--passive'), pdr.cls, 'enablePassive 修饰类');
  check('prop.pull.showScrollbar', pdr.cls.includes('--no-scrollbar') && pdr.style.includes('overflow: hidden'), `${pdr.cls} / ${pdr.style.slice(0, 80)}`, 'showScrollbar=false 隐藏滚动条');
  check('prop.pull.scrollIntoView', pdr.style.includes('scroll-margin-top: 20px'), pdr.style.slice(0, 120), 'scrollIntoView 与 upperThreshold 生成滚动边距');

  // ---- 第 70 轮补的属性 ----
  await waitPage(U('checkbox'));
  // 按特征定位而非硬编码索引：demo 分组顺序对齐官方后索引会随示例排布变化
  const cbIdx = await evaluate(`[...document.querySelectorAll('.t-checkbox')].findIndex(x=>x.className.includes('--check-all'))`);
  const cb0 = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-checkbox')]; const e=l[${cbIdx}]; return {
    cls: e.className, label: e.querySelector('.t-checkbox__title')?.getAttribute('style')||'',
    content: e.querySelector('.t-checkbox__description')?.getAttribute('style')||'',
    readonly: l.find(x=>x.className.includes('--readonly'))?.className || '' }; })()`);
  check('prop.checkbox.checkAll', cb0.cls.includes('--check-all'), cb0.cls, 'checkAll 修饰类');
  check('prop.checkbox.readonly', cb0.readonly.includes('--readonly'), cb0.readonly, 'readonly 修饰类');
  check('prop.checkbox.maxRows', cb0.label.includes('max-height: 24px') && cb0.content.includes('max-height: 40px'), `${cb0.label} / ${cb0.content}`, 'maxLabelRow/maxContentRow 限制行数');
  const cbChecked = () => evaluate(`document.querySelectorAll('.t-checkbox')[${cbIdx}].className.includes('--checked')`);
  await clickEl(`document.querySelectorAll('.t-checkbox')[${cbIdx}].querySelector('.t-checkbox__content')`);
  const cbAfterContent = await cbChecked();
  await clickEl(`document.querySelectorAll('.t-checkbox')[${cbIdx}].querySelector('.t-checkbox__icon')`);
  const cbAfterIcon = await cbChecked();
  check('prop.checkbox.contentDisabled', !cbAfterContent && cbAfterIcon, `content=${cbAfterContent} icon=${cbAfterIcon}`, '内容区禁用点击但图标可切换');
  await waitPage(U('radio'));
  const rdIdx = await evaluate(`[...document.querySelectorAll('.t-radio')].findIndex(x=>x.textContent.includes('可取消选中'))`);
  const rd0 = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-radio')]; const e=l.find(x=>x.className.includes('--readonly')); return {
    readonly: e?.className || '', label: e?.querySelector('.t-radio__title')?.getAttribute('style')||'' }; })()`);
  check('prop.radio.readonly', rd0.readonly.includes('--readonly'), rd0.readonly, 'readonly 修饰类');
  check('prop.radio.maxRows', rd0.label.includes('max-height: 24px'), rd0.label, 'maxLabelRow 限制行数');
  const rdChecked = () => evaluate(`document.querySelectorAll('.t-radio')[${rdIdx}].className.includes('--checked')`);
  await clickEl(`document.querySelectorAll('.t-radio')[${rdIdx}].querySelector('.t-radio__icon')`);
  const rd1 = await rdChecked();
  await clickEl(`document.querySelectorAll('.t-radio')[${rdIdx}].querySelector('.t-radio__icon')`);
  const rd2 = await rdChecked();
  check('prop.radio.allowUncheck', rd1 && !rd2, `${rd1} → ${rd2}`, 'allowUncheck 允许再次点击取消');
  await clickEl(`document.querySelectorAll('.t-radio')[${rdIdx}].querySelector('.t-radio__content')`);
  check('prop.radio.contentDisabled', !(await rdChecked()), await rdChecked(), '内容区禁用点击');
  await waitPage(U('swiper'));
  const sw = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-swiper')]; const e=l[l.length-1]; const h=e.querySelector('swiper, uni-swiper'); return {
    cls: e.className, next: h?.getAttribute('next-margin')||'', prev: h?.getAttribute('previous-margin')||'',
    ease: h?.getAttribute('easing-function')||'', mode: e.querySelector('.t-swiper__image')?.getAttribute('mode')||'' }; })()`);
  check('prop.swiper.snapToEdge', sw.cls.includes('--snap-to-edge'), sw.cls, 'snapToEdge 修饰类');
  check('prop.swiper.margins', sw.next === '20px' && sw.prev === '10px', `${sw.next}/${sw.prev}`, 'nextMargin/previousMargin 透传原生 swiper');
  check('prop.swiper.easingFunction', sw.ease === 'easeInCubic', sw.ease, 'easingFunction 透传原生 swiper');
  check('prop.swiper.imageProps', sw.mode === 'aspectFit', sw.mode, 'imageProps.mode 覆盖图片模式');

  // ---- 第 71 轮：对象透传成组（UTSJSONObject 范式）----
  const popupZ = () => evaluate(`(() => { const e=document.querySelector('.t-popup'); return e ? getComputedStyle(e).zIndex : ''; })()`);
  await waitPage(U('cascader'));
  await click('.t-button', 7);
  check('prop.obj.cascaderPopup', (await popupZ()) === '12000', await popupZ(), 'cascader popupProps.zIndex 透传');
  await waitPage(U('color-picker'));
  await click('.t-button', 4);
  check('prop.obj.colorPickerPopup', (await popupZ()) === '12001', await popupZ(), 'color-picker popupProps.zIndex 透传');
  await waitPage(U('picker'));
  const pkBtn = await evaluate(`document.querySelectorAll('.t-button').length`);
  if (pkBtn > 0) await click('.t-button', pkBtn - 1);
  check('prop.obj.pickerPopup', (await popupZ()) === '12002', `${pkBtn} / ${await popupZ()}`, 'picker popupProps.zIndex 透传');
  await waitPage(U('date-time-picker'));
  await click('.t-button', 0, '选择时间');
  const dt = await evaluate(`(() => { const cols=[...document.querySelectorAll('.t-popup .t-picker__column')]; return { z: document.querySelector('.t-popup') ? getComputedStyle(document.querySelector('.t-popup')).zIndex : '', minute: cols.length > 0 ? cols[cols.length-1].querySelectorAll('.t-picker__option').length : 0 }; })()`);
  check('prop.obj.dateTimePopup', dt.z === '12003', dt.z, 'date-time-picker popupProps.zIndex 透传');
  check('prop.obj.dateTimeSteps', dt.minute === 12, dt.minute, 'steps.minute=5 生成 12 个分钟选项');
  await waitPage(U('drawer'));
  await click('.t-button', 0);
  const dz = await evaluate(`(() => { const e=document.querySelector('.t-overlay'); return e ? getComputedStyle(e).zIndex : ''; })()`);
  check('prop.obj.drawerOverlay', dz === '11499', dz, 'drawer overlayProps 透传且钳制在 popup 之下');
  await waitPage(U('avatar'));
  const am = await evaluate(`[...document.querySelectorAll('.t-avatar')].pop()?.querySelector('.t-avatar__image > div')?.getAttribute('style') || ''`);
  check('prop.obj.avatarMode', am.includes('background-size: contain'), am.slice(0, 160), 'avatar imageProps.mode 透传');
  await waitPage(U('image-viewer'));
  await click('.t-button', 2);
  const iv = await evaluate(`document.querySelector('.t-image-viewer__image')?.getAttribute('mode') || ''`);
  check('prop.obj.imageViewerMode', iv === 'aspectFill', iv, 'image-viewer imageProps.mode 透传');
  await waitPage(U('upload'));
  const um = await evaluate(`[...document.querySelectorAll('.t-upload')].pop()?.querySelector('.t-upload__image > div')?.getAttribute('style') || ''`);
  check('prop.obj.uploadMode', um.includes('background-size: contain'), um.slice(0, 160), 'upload imageProps.mode 透传');
  await waitPage(U('tabs'));
  const tw = await evaluate(`[...document.querySelectorAll('.t-tabs')].pop()?.querySelector('.t-tabs__wrapper')?.getAttribute('style') || ''`);
  check('prop.obj.tabsAnimation', tw.includes('0.6s'), tw, 'animation.duration 生成过渡时长');
  check('prop.obj.tabsStickyProps', tw.includes('top: 12px'), tw, 'stickyProps.offsetTop 生成吸顶偏移');
  await waitPage(U('form'));
  await clickEl(`[...document.querySelectorAll('.t-form')].pop().querySelectorAll('.t-button')[0]`);
  const fe = await evaluate(`[...document.querySelectorAll('.t-form')].pop()?.querySelector('.t-form__error')?.textContent.trim() || ''`);
  check('prop.obj.formErrorMessage', fe === '最多输入 20 字', fe, 'errorMessage.max 覆盖错误提示');
  await waitPage(U('watermark'));
  const wt = await evaluate(`[...document.querySelectorAll('.t-watermark')].pop()?.querySelector('.t-watermark__mark')?.textContent.trim() || ''`);
  check('prop.obj.watermarkContent', wt === '机密水印', wt, 'watermarkContent.content 覆盖水印文本');

  // ---- 第 72 轮：picker / upload 成组 ----
  await waitPage(U('picker'));
  await click('.t-button', 0);
  const pk = await evaluate(`(() => { const e=document.querySelector('.t-picker'); return {
    body: e?.querySelector('.t-picker__body')?.getAttribute('style')||'',
    opt: e?.querySelector('.t-picker__option')?.getAttribute('style')||'',
    label: e?.querySelector('.t-picker__col-label')?.textContent.trim()||'',
    active: [...(e?.querySelectorAll('.t-picker__option--active')||[])].length }; })()`);
  check('prop.picker.visibleItemCount', pk.body.includes('height: 200px'), pk.body, 'visibleItemCount × itemHeight 决定可视高度');
  check('prop.picker.itemHeight', pk.opt.includes('height: 50px'), pk.opt, 'itemHeight 决定选项高度');
  check('prop.picker.keys', pk.label === 'label', pk.label, 'keys.label 生成列标题');
  check('prop.picker.defaultValue', pk.active >= 1, pk.active, 'defaultValue 命中初始选中项');
  await waitPage(U('upload'));
  const up = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-upload')]; const e=l[l.length-1]; return {
    cls: e.className, style: e.querySelector('.t-upload__item')?.getAttribute('style')||'',
    limit: e.querySelector('.t-upload__limit')?.textContent.trim()||'', items: e.querySelectorAll('.t-upload__item').length }; })()`);
  check('prop.upload.gutter', up.style.includes('margin-right: 24px'), up.style.slice(0, 160), 'gutter 控制间距');
  check('prop.upload.gridConfig', up.style.includes('width: 80px') && up.cls.includes('--col-3'), `${up.style.slice(0,160)} / ${up.cls}`, 'gridConfig 控制列数与尺寸');
  check('prop.upload.mediaType', up.cls.includes('--media-image'), up.cls, 'mediaType 修饰类');
  check('prop.upload.transition', up.cls.includes('--transition'), up.cls, 'transition 修饰类');
  check('prop.upload.sizeLimit', up.limit.includes('10MB'), up.limit, 'sizeLimit 显示大小限制');
  check('prop.upload.allowUploadDuplicateFile', up.items === 1, up.items, '禁止重复文件时去重文件串');

  // ---- 第 73 轮：最后 20 项公开 API 的收口断言 ----
  await waitPage(U('date-time-picker'));
  const dtf = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-date-time-picker')]; return { format: l[l.length-1]?.querySelector('.t-date-time-picker__format')?.textContent.trim()||'' }; })()`);
  check('prop.final.dateTimeFormat', dtf.format === 'YYYY-MM-DD', dtf.format, 'format 展示格式');
  await click('.t-button', 0);
  const dtl = await evaluate(`(() => { const p = document.querySelector('.t-popup'); return { cancel: p?.querySelector('.t-picker__cancel')?.textContent.trim()||'', confirm: p?.querySelector('.t-picker__confirm')?.textContent.trim()||'', cols: document.querySelectorAll('.t-popup .t-picker__column').length }; })()`);
  check('prop.final.dateTimeLocale', dtl.cancel === 'Cancel' && dtl.confirm === 'Confirm', `${dtl.cancel}/${dtl.confirm}`, 'customLocale=en 覆盖按钮文案');
  check('prop.final.dateTimeShowWeek', dtl.cols === 4, dtl.cols, 'showWeek 增加星期列');
  await waitPage(U('form'));
  const fm = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-form')]; const e=l[l.length-1]; return { cls: e.className, rules: e.querySelector('.t-form__rules')?.textContent.trim()||'' }; })()`);
  check('prop.final.formRules', fm.rules.includes('required'), fm.rules, 'rules 生成规则提示');
  check('prop.final.formWarning', fm.cls.includes('--warning-submit'), fm.cls, 'submitWithWarningMessage 修饰类');
  await waitPage(U('image-viewer'));
  const ivc = await evaluate(`[...document.querySelectorAll('.t-image-viewer')].pop()?.className || ''`);
  check('prop.final.imageViewerLazy', ivc.includes('--lazy'), ivc, 'lazy 修饰类');
  await waitPage(U('tabs'));
  const tbc = await evaluate(`[...document.querySelectorAll('.t-tabs')].pop()?.className || ''`);
  check('prop.final.tabsFlags', tbc.includes('--swipeable') && tbc.includes('--sticky'), tbc, 'swipeable/sticky 修饰类');
  await waitPage(U('cascader'));
  await click('.t-button', 7);
  const ccl = await evaluate(`document.querySelector('.t-cascader__col-label')?.textContent.trim() || ''`);
  check('prop.final.cascaderKeys', ccl === 'label', ccl, 'keys.label 生成列标题');
  await waitPage(U('drawer'));
  await click('.t-button', 0);
  const drc = await evaluate(`document.querySelector('.t-drawer')?.className || ''`);
  check('prop.final.drawerDestroyOnClose', drc.includes('--destroy-on-close'), drc, 'destroyOnClose 修饰类');
  await waitPage(U('popover'));
  const poc = await evaluate(`document.querySelector('.t-popover')?.className || ''`);
  check('prop.final.popoverCloseOutside', poc.includes('--close-outside'), poc, 'closeOnClickOutside 修饰类');
  await waitPage(U('qrcode'));
  const qrs = await evaluate(`document.querySelector('.t-qrcode__status')?.textContent.trim() || ''`);
  check('prop.final.qrcodeStatusRender', qrs.length > 0, qrs, 'statusRender 生成自定义状态节点');
  await waitPage(U('swipe-cell'));
  const swc = await evaluate(`[...document.querySelectorAll('.t-swipe-cell')].pop()?.className || ''`);
  check('prop.final.swipeCellFullSwipe', swc.includes('--full-swipe'), swc, 'fullSwipe 修饰类');
  await waitPage(U('tree-select'));
  const tsl = await evaluate(`[...document.querySelectorAll('.t-tree-select')].pop()?.querySelector('.t-tree-select__col-label')?.textContent.trim() || ''`);
  check('prop.final.treeSelectKeys', tsl === 'label', tsl, 'keys.label 生成列标题');
  await waitPage(U('watermark'));
  const wmo = await evaluate(`[...document.querySelectorAll('.t-watermark')].pop()?.querySelector('.t-watermark__layer')?.getAttribute('style') || ''`);
  check('prop.final.watermarkOffset', wmo.includes('margin-top: 10') && wmo.includes('margin-left: 8'), wmo.slice(0, 160), 'offset 逗号串偏移');
} });
