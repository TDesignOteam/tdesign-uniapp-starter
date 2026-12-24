#!/usr/bin/env node
/** Slider 交互门禁：鼠标点击轨道定位、分段、range 双游标、marks/vertical/capsule/disabled 形态。 */
import { runCdp } from './cdp-harness.mjs';
const URL = 'http://localhost:5173/#/pages/demo/slider/slider';
await runCdp({ url: URL, port: 9524, title: 'Slider 交互门禁', file: 'slider-interaction.json',
async fn({ evaluate, click, check }) {
  const first = () => evaluate(`(() => { const d=document.querySelector('.t-slider__dot'); const l=document.querySelector('.t-slider__line'); return {dot:d?.getAttribute('style')||'',line:l?.getAttribute('style')||'',status:(document.querySelector('.page__status')?.textContent||'').trim()}; })()`);
  const bar = await evaluate(`document.querySelector('.t-slider__bar')?.getBoundingClientRect().width || 0`);
  check('slider.bar-width', bar > 100, `${bar}px`, '轨道有可点击宽度');
  const a = await first();
  await click('.t-slider__tap', 5);
  const b = await first();
  check('slider.mouse-tap', b.dot !== a.dot && b.status.startsWith('change:'), `${a.dot} → ${b.dot} / ${b.status}`, '鼠标点轨道分段定位并 emit change');
  await click('.t-slider__tap', 8);
  const c = await first();
  check('slider.tap-segments', c.dot !== b.dot, `${b.dot} → ${c.dot}`, '不同分段对应不同值');
  check('slider.range', await evaluate(`document.querySelectorAll('.t-slider__dot--end').length >= 1`), '双游标 dot--end', 'range 双游标渲染');
  check('slider.marks', await evaluate(`document.querySelectorAll('.t-slider__mark').length > 0`), '刻度节点', 'marks 逗号串渲染');
  check('slider.vertical', await evaluate(`document.querySelectorAll('.t-slider--vertical').length > 0`), '纵向形态', 'vertical 布局');
  check('slider.capsule', await evaluate(`document.querySelectorAll('.t-slider__bar--capsule').length > 0`), '胶囊轨道', 'capsule 主题');
  check('slider.disabled', await evaluate(`document.querySelectorAll('.t-slider--disabled').length > 0`), '禁用形态', 'disabled 态');
} });
