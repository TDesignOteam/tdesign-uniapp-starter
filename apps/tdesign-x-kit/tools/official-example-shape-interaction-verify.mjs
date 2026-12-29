#!/usr/bin/env node
/**
 * 第 95 轮官方子示例「形态对齐」的 CDP 行为门禁：
 * demo-example-shape-verify 证明新增形态写在模板里，本门禁进一步证明插槽渲染、
 * 图片头像、滑块/开关/按钮联动、check-tag 切换、copyable 复制都真实生效。
 * 用法：node tools/official-example-shape-interaction-verify.mjs
 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
/** 取 page__sub 文案之后的兄弟节点集合 S，并提供 pick(sel) / click(sel, text) 帮助函数 */
const seg = (title, body) => `(() => {
  const t=[...document.querySelectorAll('.page__sub')].find(e=>e.textContent.trim()===${JSON.stringify(title)});
  if(!t) return null;
  const S=[]; let n=t.nextElementSibling;
  while(n && !n.classList.contains('page__sub') && !n.classList.contains('page__group')) { S.push(n); n=n.nextElementSibling; }
  const pick=(sel)=>S.flatMap(e=>[...e.querySelectorAll(sel)].concat(e.matches(sel)?[e]:[]));
  const click=(sel, text)=>{ const l=pick(sel); const e=text?l.find(x=>x.textContent.includes(text)):l[0]; if(!e) return false; e.click(); return true; };
  return ${body};
})()`;

await runCdp({
  url: U('avatar'), port: 9561, title: '官方子示例形态行为门禁', file: 'official-example-shape.json',
  async fn({ evaluate, waitPage, sleep, check }) {
    const status = () => evaluate(`document.querySelector('.page__status')?.textContent.trim() || ''`);
    const inSeg = (title, body) => evaluate(seg(title, body));

    // avatar: 图片头像组与折叠入口
    await waitPage(U('avatar'));
    const avAct = await inSeg('带操作的头像组', `({ pics: pick('.t-avatar__image').length, collapse: pick('.t-avatar-group__collapse-text').map(e=>e.textContent.trim()).join('') })`);
    check('shapeApi.avatar.action', avAct?.pics === 2 && avAct.collapse === '+2', JSON.stringify(avAct), '带操作头像组渲染 2 个图片头像与 +2 折叠');
    const avEx = await inSeg('纯展示的头像组', `({ pics: pick('.t-avatar__image').length, collapse: pick('.t-avatar-group__collapse-text').map(e=>e.textContent.trim()).join('') })`);
    check('shapeApi.avatar.exhibition', avEx?.pics >= 6 && avEx.collapse === '+5', JSON.stringify(avEx), '纯展示头像组渲染图片头像与 +5 折叠');
    const avSize = await inSeg('组件尺寸', `({ n: pick('.t-avatar').length, sizes: ['large','medium','small'].map(s=>pick('.t-avatar--'+s).length), pics: pick('.t-avatar__image').length, texts: pick('.t-avatar__text').length, icons: pick('.t-avatar__icon').length })`);
    check('shapeApi.avatar.size', avSize?.n === 9 && avSize.sizes.every(x => x === 3) && avSize.pics >= 3 && avSize.texts >= 2 && avSize.icons >= 2, JSON.stringify(avSize), '组件尺寸段按 large/medium/small 三档渲染图片/文字/图标头像');

    // notice-bar: 图标 / 入口点击 / content 插槽
    await waitPage(U('notice-bar'));
    const nbIcon = await inSeg('带图标的公告栏', `pick('.t-notice-bar__prefix .t-icon-base').map(e=>e.textContent.trim()).join('')`);
    check('shapeApi.noticeBar.icon', nbIcon.length > 0, nbIcon, 'error-circle-filled 前置图标渲染真实字形');
    await inSeg('带入口的公告栏', `click('.t-notice-bar')`);
    await sleep(120);
    check('shapeApi.noticeBar.entry', await status() === 'notice-bar entry', await status(), '带入口公告栏点击触发 entry 回调');
    const nbCustom = await inSeg('自定义内容的公告栏', `({ link: pick('.t-link').length, icon: pick('.t-icon').length, custom: pick('.t-notice-bar').map(e=>e.children.length).join(',') })`);
    check('shapeApi.noticeBar.custom', nbCustom?.link >= 1 && nbCustom.icon >= 1, JSON.stringify(nbCustom), 'content 插槽渲染 t-icon 与 t-link 自定义内容');

    // navbar: 搜索 / 图片 / 自定义颜色 + right 插槽
    await waitPage(U('navbar'));
    const nbSearch = await inSeg('带搜索的导航栏', `({ search: pick('.t-search').length, right: pick('.t-navbar__right-icon').length })`);
    check('shapeApi.navbar.search', nbSearch?.search === 1 && nbSearch.right === 1, JSON.stringify(nbSearch), 'left 插槽嵌入搜索框且保留右侧图标');
    const nbImg = await inSeg('带图片的导航栏', `pick('img').map(e=>e.getAttribute('src')||'').join('')`);
    check('shapeApi.navbar.image', nbImg.includes('/static/logo.png'), nbImg, 'left 插槽嵌入导航图片');
    const nbColor = await inSeg('自定义颜色', `(() => { const n=pick('.t-navbar')[0]; return { bg: n?getComputedStyle(n).backgroundColor:'', icon: pick('.t-navbar__right .t-icon').length }; })()`);
    check('shapeApi.navbar.customColor', nbColor?.bg === 'rgb(0, 82, 217)' && nbColor.icon === 1, JSON.stringify(nbColor), '自定义品牌底色与 right 插槽图标生效');

    // loading: custom indicator 图片 + 滑杆联动 duration
    await waitPage(U('loading'));
    const ldImg = await inSeg('纯图标', `pick('.t-loading .t-image').length`);
    check('shapeApi.loading.customImage', ldImg === 1, ldImg, 'custom 形态 indicator 渲染 t-image');
    const ldBefore = await inSeg('加载速度调整', `pick('.t-loading__spinner')[0]?.style.animationDuration || ''`);
    await inSeg('加载速度调整', `(() => { const taps=pick('.t-slider__tap'); taps[taps.length-1]?.click(); return taps.length > 0; })()`);
    await sleep(120);
    const ldAfter = await inSeg('加载速度调整', `pick('.t-loading__spinner')[0]?.style.animationDuration || ''`);
    check('shapeApi.loading.duration', ldBefore === '1.6s' && ldAfter === '0.6s', `${ldBefore} → ${ldAfter}`, 'slider 联动 loading duration 改变动画周期');

    // qrcode: 滑杆联动纠错等级 + 按钮联动尺寸
    await waitPage(U('qrcode'));
    await inSeg('二维码纠错等级', `(() => { const t=pick('.t-slider__tap'); t[t.length-1]?.click(); return t.length > 0; })()`);
    await sleep(120);
    const qrLv = await status();
    check('shapeApi.qrcode.level', qrLv === 'qrcode level: H', qrLv, 'slider 联动二维码纠错等级 L→H');
    await inSeg('二维码尺寸', `click('.t-button', '+ Larger')`);
    await sleep(120);
    const qrUp = await status();
    await inSeg('二维码尺寸', `click('.t-button', '- Smaller')`);
    await sleep(120);
    const qrDown = await status();
    check('shapeApi.qrcode.size', qrUp === 'qrcode size: 130' && qrDown === 'qrcode size: 120', `${qrUp} → ${qrDown}`, '按钮增减联动二维码尺寸');

    // progress: 按钮联动 percentage
    await waitPage(U('progress'));
    const pgBefore = await inSeg('过渡样式', `pick('.t-progress')[0]?.textContent.trim() || ''`);
    await inSeg('过渡样式', `click('.t-button', '增加')`);
    await sleep(120);
    const pgBar = await inSeg('过渡样式', `pick('.t-progress')[0]?.textContent.trim() || ''`);
    check('shapeApi.progress.transition', pgBefore.includes('80') && pgBar.includes('90'), `${pgBefore} → ${pgBar}`, '按钮联动进度百分比与渲染文案');

    // tag: check-tag 双态切换
    await waitPage(U('tag'));
    const tgBefore = await inSeg('可点击的标签', `pick('.t-check-tag--checked').length`);
    await inSeg('可点击的标签', `click('.t-check-tag')`);
    await sleep(120);
    const tgAfter = await inSeg('可点击的标签', `pick('.t-check-tag--checked').length`);
    const tgStatus = await status();
    check('shapeApi.tag.checkable', tgStatus === 'check-tag changed' && tgAfter !== tgBefore, `${tgBefore} → ${tgAfter} / ${tgStatus}`, 'check-tag 点击切换选中态并 emit change');

    // paragraph: t-text copyable
    await waitPage(U('paragraph'));
    const pgCopy = await inSeg('可复制', `pick('.t-text--copyable').length`);
    await inSeg('可复制', `click('.t-text--copyable')`);
    await sleep(120);
    const cpStatus = await status();
    check('shapeApi.paragraph.copyable', pgCopy === 1 && cpStatus.includes('copy: 点击复制这段文本'), `${pgCopy} / ${cpStatus}`, 't-text copyable 点击触发 copy 回调');

    // swiper: 垂直模式开关 + 间隔滑杆
    await waitPage(U('swiper'));
    await inSeg('垂直模式', `click('.t-switch')`);
    await sleep(120);
    const swOn = await status();
    await inSeg('垂直模式', `(() => { const t=pick('.t-slider__tap'); t[t.length-1]?.click(); return t.length > 0; })()`);
    await sleep(120);
    const swIv = await status();
    check('shapeApi.swiper.autoplay', swOn === 'vertical autoplay: on', swOn, '垂直模式开关联动 autoplay');
    check('shapeApi.swiper.interval', swIv.startsWith('vertical interval: '), swIv, '垂直模式滑杆联动 interval');

    // message: 风格主题实例 + 操作按钮
    await waitPage(U('message'));
    const msgStyle = await inSeg('消息组件风格', `({ success: pick('.t-message--success').length, warning: pick('.t-message--warning').length, buttons: pick('.t-button').length })`);
    check('shapeApi.message.style', msgStyle?.success === 1 && msgStyle.warning === 1 && msgStyle.buttons >= 3, JSON.stringify(msgStyle), '消息组件风格段渲染成功/警示主题与切换按钮');
    await inSeg('消息通知内容为文本、带操作按钮', `click('.t-button', '带图标的通知')`);
    await sleep(120);
    const msgStatus = await status();
    check('shapeApi.message.action', msgStatus === 'message action: icon', msgStatus, '文本+操作按钮消息由按钮触发');

    // notice-bar: 水平跑马灯 + 垂直轮播
    await waitPage(U('notice-bar'));
    const nbMarquee = await inSeg('可滚动公告栏有水平（horizontal）和垂直（vertical）',
      `({ bars: pick('.t-notice-bar').length, marquee: pick('.t-notice-bar__content--marquee').length, vertical: pick('.t-notice-bar__content--vertical').length })`);
    check('shapeApi.noticeBar.marquee', nbMarquee?.bars === 2 && nbMarquee.marquee === 1 && nbMarquee.vertical === 1,
      JSON.stringify(nbMarquee), '可滚动公告栏同时渲染水平跑马灯与垂直轮播');

    // paragraph: t-title + t-text + t-paragraph 组合
    await waitPage(U('paragraph'));
    const pgCombo = await inSeg('组合用法', `({ title: pick('.t-title').length, text: pick('.t-text').length, para: pick('.t-paragraph').length })`);
    check('shapeApi.paragraph.combination', pgCombo?.title === 1 && pgCombo.text === 1 && pgCombo.para === 1,
      JSON.stringify(pgCombo), '组合用法渲染 t-title/t-text/t-paragraph 三类排版组件');
  },
});
