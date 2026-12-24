#!/usr/bin/env node
/**
 * 输入截断门禁：对齐官方最新修复 fix(Textarea): emit truncated value from change (#4764)，
 * 并验证 allowInputOverMax 语义（true 时原生输入与状态值都不截断）。
 */
import { runCdp } from './cdp-harness.mjs';
const U = k => `http://localhost:5173/#/pages/demo/${k}/${k}`;
const LONG = '中文中文中文';
await runCdp({ url: U('input'), port: 9534, title: '输入截断门禁', file: 'truncate-interaction.json',
async fn({ evaluate, click, type, waitPage, sleep, check }) {
  const status = () => evaluate(`(document.querySelector('.page__status')?.textContent || '').trim()`);
  const raw = (sel, i) => evaluate(`(() => { const e=document.querySelectorAll('${sel}')[${i}]; return e.querySelector('.uni-input-input, .uni-textarea-textarea')?.value || ''; })()`);
  const caseRun = async (page, sel, idx, text, want) => {
    await waitPage(U(page));
    await click(sel, idx);
    await type(text);
    await sleep(380);
    const s = await status();
    const v = await raw(sel, idx);
    return { s, v, want, same: s === 'change: ' + v };
  };
  // 默认 allowInputOverMax=false：change 与回显都是截断后的值（官方 #4764）
  const a = await caseRun('input', '.t-input__control', 9, LONG, '中文中文中');
  check('truncate.input.default', a.s === 'change: ' + a.want && a.v === a.want && a.same, `${a.s} / raw=${a.v}`, 'input maxcharacter=10 截断且回显一致');
  const b = await caseRun('textarea', '.t-textarea__control', 6, '一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十', '一二三四五六七八九十一二三四五六七八九十一二三四五');
  check('truncate.textarea.default', b.s === 'change: ' + b.want && b.v === b.want && b.same, `${b.s.slice(0, 40)} / raw=${b.v.slice(0, 40)}`, 'textarea maxcharacter=50 截断且回显一致');
  // allowInputOverMax=true：不截断（官方 maxlength=-1 / Infinity 语义）
  const c = await caseRun('input', '.t-input__control', 10, LONG, LONG);
  check('truncate.input.overMax', c.s === 'change: ' + c.want && c.v === c.want && c.same, `${c.s} / raw=${c.v}`, 'input allowInputOverMax 保留完整输入');
  const d = await caseRun('textarea', '.t-textarea__control', 8, LONG, LONG);
  check('truncate.textarea.overMax', d.s === 'change: ' + d.want && d.v === d.want && d.same, `${d.s} / raw=${d.v}`, 'textarea allowInputOverMax 保留完整输入');
} });
