#!/usr/bin/env node
/**
 * 事件 payload 对账门禁：官方运行时 emit 大量使用 context 对象，我方历史统一为裸值等价。
 * 这里量化差异、固化已对齐项（官方 12-24 修正），并按组件分组落盘剩余清单作为分阶段路线图。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const C = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
const SRC = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
// 官方 35400937d / 6f625f3cc 明确修正为 context 对象、本轮已对齐的事件
const FIXED = [
  // 第一批：官方 12-24 明确修正
  'color-picker.change', 'color-picker.close', 'color-picker.palette-bar-change', 'guide.change', 'popover.visible-change',
  // 第二批：单字段高频事件
  'rate.change', 'tabs.change', 'tabs.click', 'tree-select.change', 'drawer.close',
  'drawer.item-click', 'drawer.overlay-click', 'stepper.change', 'stepper.overlimit',
  'switch.change', 'slider.change', 'radio.change', 'checkbox.change',
  // 第三批：日期/选择器组
  'calendar.change', 'calendar.close', 'calendar.confirm', 'calendar.panel-change', 'calendar.select',
  'picker.change', 'picker.close', 'picker.confirm', 'picker.pick', 'picker.visible-change',
  'date-time-picker.change', 'date-time-picker.close', 'date-time-picker.confirm', 'date-time-picker.pick',
  // 第四批：swiper/search/action-sheet/cascader
  'swiper.click', 'swiper.change', 'swiper.animationfinish', 'swiper.image-load',
  'search.focus', 'search.blur', 'search.clear', 'search.submit',
  'action-sheet.visible-change', 'action-sheet.close', 'action-sheet.selected',
  'cascader.close', 'cascader.pick', 'cascader.change',
  // 第五批：image-viewer/message/dialog/comment
  'image-viewer.change', 'image-viewer.close', 'image-viewer.delete',
  'message.close-btn-click', 'message.link-click', 'message.duration-end',
  'dialog.confirm', 'dialog.cancel', 'dialog.overlay-click', 'dialog.action',
  'comment.actions', 'comment.folds', 'comment.long-press',
  // 第六批：textarea/dropdown-item/image/indexes/draggable
  'textarea.focus', 'textarea.blur', 'textarea.enter', 'textarea.line-change',
  'dropdown-item.change', 'dropdown-item.confirm', 'image.load', 'image.error',
  'indexes.select', 'indexes.change', 'draggable.start', 'draggable.move', 'draggable.end',
  // 第七批：upload/form/table（含门禁注释误报修正）
  'upload.add', 'upload.click', 'upload.complete', 'upload.remove', 'upload.select-change',
  'form.validate', 'form.submit', 'form.reset', 'table.row-click', 'table.cell-click',
  // 第八批：demo 无监听或监听无参的低风险长尾
  'fab.click', 'overlay.click', 'notice-bar.change', 'notice-bar.click', 'tag.click', 'tag.close',
  'slider.dragstart', 'slider.dragend', 'stepper.focus', 'stepper.blur', 'input.blur', 'input.click',
  // 第九批：最后 10 个可做待补（actionable 归零）
  'check-tag.change', 'checkbox-group.change', 'collapse.change', 'popup.visible-change',
  'pull-down-refresh.change', 'radio-group.change', 'segmented.change', 'side-bar.change',
  'steps.change', 'tab-bar.change',
  // 第十批：补齐 6 个"需新增 emit"项
  'guide.next-step-click', 'paragraph.expand', 'swiper-nav.nav-btn-change',
  'text.copy', 'text.expand', 'title.expand',
  // 第十一批：基于已有交互路径对齐官方 payload 的 3 个长尾
  'sticky.scroll', 'upload.success', 'upload.drop',
  // 第十二批：根容器对齐官方 scroll-view，透传 UniScrollEvent.detail.scrollTop
  'pull-down-refresh.scroll',
];
// 带原因清单：官方 payload 含原生事件对象或组件实例，UTS 强类型无法跨端透传，不伪造触发
const UNSUPPORTED = {
  'table.scroll': '官方 payload 含原生事件对象 e，UTS 强类型无法跨端透传',
  'message-item.duration-end': '官方 payload 含组件实例 self，UTS 无法传递',
};

const official = new Set();
for (const c of fs.readdirSync(SRC)) {
  const p = path.join(SRC, c, c + '.vue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  // 只统计真实运行时 emit：官方 form.vue 里 getFormData 的 emit 是被注释掉的，不能算公开事件
  for (const line of s.split('\n')) {
    if (line.trim().startsWith('//')) continue;
    for (const m of line.matchAll(/(?:\$emit|_trigger)\('([^']+)'\s*,\s*\{/g)) official.add(`${c}.${m[1]}`);
  }
}
const mine = [];
for (const c of fs.readdirSync(C)) {
  const p = path.join(C, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const objectVars = new Set([...s.matchAll(/const\s+(\w+)\s*:\s*UTSJSONObject/g)].map(m => m[1]));
  for (const m of s.matchAll(/emit\('([^']+)'\s*,\s*([^)]*)\)/g)) {
    const arg = m[2].trim();
    const isObj = arg.startsWith('{') || objectVars.has(arg);
    mine.push({ key: `${c.slice(2)}.${m[1]}`, comp: c, event: m[1], arg: arg.slice(0, 40), object: isObj });
  }
}
const mineMap = new Map(mine.map(x => [x.key, x]));
const fixedOk = FIXED.filter(k => mineMap.get(k)?.object);
const aligned = [...official].filter(k => mineMap.get(k)?.object);
const pending = [...official].filter(k => !mineMap.get(k)?.object).sort();
const actionable = pending.filter(k => !UNSUPPORTED[k]);
const classified = pending.filter(k => UNSUPPORTED[k]).map(k => ({ key: k, reason: UNSUPPORTED[k] }));
const staleClassified = Object.keys(UNSUPPORTED).filter(k => !pending.includes(k));
const byComp = {};
for (const k of pending) { const c = k.split('.')[0]; (byComp[c] ||= []).push(k.split('.').slice(1).join('.')); }
const CHECKS = [
  { id: 'payload.fixed', desc: `官方 12-24 修正的 ${FIXED.length} 个事件已用 context 对象`, pass: fixedOk.length === FIXED.length, got: `${fixedOk.length}/${FIXED.length}` },
  { id: 'payload.aligned', desc: '已对齐的官方 context 事件数 ≥ 114（逐轮提升）', pass: aligned.length >= 114, got: aligned.length },
  { id: 'payload.classified', desc: '带原因清单条目仍对应待对齐项（无过期项）', pass: staleClassified.length === 0, got: staleClassified.join(',') || '0' },
  { id: 'payload.actionable', desc: '去除带原因清单后，可做待补 = 0（收口防回归）', pass: actionable.length === 0, got: actionable.length },
  { id: 'payload.baseline', desc: '我方带参 emit 总数 ≤ 215（context 化会把无参事件变为带参）', pass: mine.length <= 215, got: mine.length },
  { id: 'payload.report', desc: '剩余差异按组件分组落盘', pass: fs.existsSync(OUT), got: Object.keys(byComp).length + ' 个组件' },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'event-payload.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS,
  fixed: FIXED, aligned, officialContext: official.size, mineEmits: mine.length, pending, actionable, classified, byComp }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`官方 context 事件 ${official.size}，已对齐 ${aligned.length}，待对齐 ${pending.length}`);
console.log('待对齐最多的组件：', Object.entries(byComp).sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([c, v]) => `${c}:${v.length}`).join(', '));
console.log(`\n事件 payload 对账门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
