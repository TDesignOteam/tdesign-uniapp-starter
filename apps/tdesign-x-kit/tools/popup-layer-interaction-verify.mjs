#!/usr/bin/env node
/** 弹层层叠门禁：遮罩不得盖住 popup 内容（官方弹层语义 + 第 71 轮引入的回归防护）。 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
await runCdp({ url: U('drawer'), port: 9537, title: '弹层层叠门禁', file: 'popup-layer-interaction.json',
async fn({ evaluate, click, waitPage, check }) {
  await waitPage(U('drawer'));
  await click('.t-button', 0);
  const layer = await evaluate(`(() => { const p=document.querySelector('.t-popup'); const o=document.querySelector('.t-overlay'); return { pz: p?Number(getComputedStyle(p).zIndex):0, oz: o?Number(getComputedStyle(o).zIndex):0 }; })()`);
  check('layer.zIndex', layer.pz > layer.oz && layer.oz > 0, `${layer.pz} > ${layer.oz}`, '遮罩层级低于 popup');
  const hit = await evaluate(`(() => { const e=document.querySelectorAll('.t-drawer__item')[1]; if(!e) return ''; const b=e.getBoundingClientRect(); const t=document.elementFromPoint(Math.round(b.x+b.width/2), Math.round(b.y+b.height/2)); return String(t?.className||''); })()`);
  check('layer.hitTest', hit.includes('t-drawer__item'), hit, '抽屉项中心点击命中内容而非遮罩');
  await click('.t-drawer__item', 1);
  const st = await evaluate(`(document.querySelector('.page__status')?.textContent||'').trim()`);
  check('layer.itemClick', st === 'item: 1', st, '抽屉项点击触发 item-click');
} });
