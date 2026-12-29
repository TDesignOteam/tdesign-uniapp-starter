#!/usr/bin/env node
/** 官方 #4771 cell 条件相邻间距的运行时门禁（蒸汽模式 computed 修饰类等价）。 */
import { runCdp } from './cdp-harness.mjs';
const U = 'http://localhost:5173/#/pages/demo/cell/cell';
const px = (v) => v * 0.52;
await runCdp({ url: U, port: 9535, title: 'Cell 条件间距门禁', file: 'cell-spacing-interaction.json',
async fn({ evaluate, check }) {
  const r = await evaluate(`(() => { const l=[...document.querySelectorAll('.t-cell')]; const g=(i,s)=>l[i]?.querySelector(s);
    const m=(i,s)=>{const e=g(i,s); return e?parseFloat(getComputedStyle(e).marginLeft||'0'):-1;};
    const mr=(i,s)=>{const e=g(i,s); return e?parseFloat(getComputedStyle(e).marginRight||'0'):-1;};
    return { n: l.length,
      r0: g(0,'.t-cell__right')?.className||'', r0ml: m(0,'.t-cell__right'),
      n2: g(2,'.t-cell__note')?.className||'', n2ml: m(2,'.t-cell__note'), r2ml: m(2,'.t-cell__right'),
      left6: g(6,'.t-cell__left')?.className||'', left6mr: mr(6,'.t-cell__left'), left0mr: mr(0,'.t-cell__left') }; })()`);
  const near = (a, b) => Math.abs(a - b) < 0.6;
  check('cell.spacing.title-arrow', r.r0.includes('--spaced') && near(r.r0ml, px(32)), `${r.r0} / ${r.r0ml}px`, 'title 有 + note 空 + arrow → right 32rpx');
  check('cell.spacing.title-note', r.n2.includes('--spaced') && near(r.n2ml, px(32)), `${r.n2} / ${r.n2ml}px`, 'title + note → note 32rpx');
  check('cell.spacing.note-right', near(r.r2ml, px(8)), `${r.r2ml}px`, 'note + arrow → right 8rpx');
  check('cell.spacing.left', r.left6.includes('--spaced') && near(r.left6mr, px(24)), `${r.left6} / ${r.left6mr}px`, '左图标非空 → left 24rpx');
  check('cell.spacing.empty-left', near(r.left0mr, 0), `${r.left0mr}px`, '空 left 不占间距');
} });
