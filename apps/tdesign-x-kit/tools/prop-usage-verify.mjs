#!/usr/bin/env node
/**
 * 属性活性门禁：defineProps 声明过的字段必须在组件里真被引用，
 * 避免"API 对账通过但属性传了没生效"。重点看 demo 已传值却未生效的项（用户可直接感知）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const C = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
const D = path.join(ROOT, 'pages/demo');
// 本轮（第 65 轮）补齐的属性：必须真正被组件引用，防止回退
const FIXED = {
  't-calendar': ['title', 'switchMode'],
  't-grid': ['gutter'],
  't-overlay': ['duration'],
  't-qrcode': ['iconSize', 'level'],
  't-color-picker': ['format', 'enableAlpha'],
  't-input': ['maxcharacter'],
  't-textarea': ['readonly', 'maxcharacter'],
  't-cascader': ['subTitles'],
  't-avatar': ['hideOnLoadFailed'],
  // 第 66 轮补齐
  't-watermark': ['lineSpace', 'movable', 'moveInterval', 'rotate'],
  't-cascader': ['defaultValue', 'checkStrictly', 'filterable'],
  't-textarea': ['confirmType'],
  't-color-picker': ['usePopup'],
  't-image-viewer': ['maxZoom'],
  't-tree-select': ['multiple'],
  't-form': ['resetType', 'showErrorMessage'],
  // 第 67 轮补齐（易补的布尔/标量）
  't-loading': ['progress'], 't-skeleton': ['delay'], 't-navbar': ['placeholder'],
  't-indexes': ['stickyOffset'], 't-rate': ['iconPrefix'], 't-grid-item': ['url'],
  't-tree-select': ['customValue'], 't-count-down': ['splitWithUnit', 'content'],
  't-dropdown-menu': ['closeOnClickOverlay', 'duration', 'zIndex'],
  't-tabs': ['bottomLineMode'], 't-overlay': ['preventScrollThrough'],
  // 第 68 轮补齐（table / message / watermark 成组）
  't-table': ['tableLayout', 'cellEmptyContent', 'rowKey', 'fixedRows', 'height', 'maxHeight', 'loadingProps'],
  't-message': ['defaultVisible', 'single', 'gap', 'marquee', 'offset', 'zIndex'],
  't-watermark': ['x', 'y', 'zIndex', 'removable'],
  // 第 69 轮补齐（calendar / pull-down-refresh 成组）
  't-calendar': ['defaultValue', 'visible', 'minDate', 'maxDate', 'allowSameDay', 'autoClose', 'popupProps', 'localeText'],
  't-pull-down-refresh': ['defaultValue', 'loadingProps', 'enableBackToTop', 'enablePassive', 'lowerThreshold', 'upperThreshold', 'showScrollbar', 'scrollIntoView'],
  // 第 70 轮补齐（checkbox/radio 对称 + swiper）
  't-checkbox': ['checkAll', 'contentDisabled', 'maxContentRow', 'maxLabelRow', 'readonly'],
  't-radio': ['allowUncheck', 'contentDisabled', 'maxContentRow', 'maxLabelRow', 'readonly'],
  't-swiper': ['nextMargin', 'previousMargin', 'easingFunction', 'snapToEdge', 'imageProps'],
  // 第 71 轮补齐（对象透传成组打通，UTSJSONObject 范式）
  't-cascader': ['popupProps'], 't-color-picker': ['popupProps'], 't-picker': ['popupProps'],
  't-date-time-picker': ['popupProps', 'steps'], 't-drawer': ['overlayProps'], 't-toast': ['overlayProps'],
  't-avatar': ['imageProps'], 't-image-viewer': ['imageProps'], 't-upload': ['imageProps'],
  't-tabs': ['animation', 'stickyProps'], 't-form': ['errorMessage'], 't-watermark': ['watermarkContent'],
  // 第 72 轮补齐（picker / upload 成组）
  't-picker': ['defaultValue', 'visibleItemCount', 'usePopup', 'itemHeight', 'keys'],
  't-upload': ['allowUploadDuplicateFile', 'gutter', 'mediaType', 'sizeLimit', 'gridConfig', 'transition'],
  // 第 73 轮补齐（最后 20 项公开 API，正式收口）
  't-date-time-picker': ['defaultValue', 'showWeek', 'usePopup', 'format', 'customLocale'],
  't-form': ['rules', 'submitWithWarningMessage'], 't-image-viewer': ['defaultVisible', 'lazy'],
  't-tabs': ['swipeable', 'sticky'], 't-cascader': ['keys'], 't-drawer': ['destroyOnClose'],
  't-input': ['allowInputOverMax'], 't-popover': ['closeOnClickOutside'], 't-qrcode': ['statusRender'],
  't-swipe-cell': ['fullSwipe'], 't-textarea': ['allowInputOverMax'], 't-tree-select': ['keys'], 't-watermark': ['offset'],
};
// 官方 README 未列出该属性：属于附属子组件内部字段或非公开 API，
// 单列统计落盘，既不计入白名单预算也不算"待补"，避免把内部字段误当公开 API 缺口
const UNOFFICIAL = {
  't-checkbox-group': ['relationKey', 'keys', 'name', 'readonly'],
  't-grid-item': ['imageProps', 'badgeProps', 'jumpType', 'theme'],
  't-radio-group': ['relationKey', 'keys', 'name', 'readonly'],
  't-tab-panel': ['value', 'lazy', 'badgeProps'],
  't-dropdown-item': ['keepLabelActive', 'keys'],
  't-form-item': ['labelWidth', 'showErrorMessage'],
  't-side-bar-item': ['value', 'badgeProps'], 't-step-item': ['extra', 'icon'],
  't-tab-bar-item': ['url', 'linkType'], 't-indexes': ['showFullIndex'],
};
const unofficialSet = new Set(Object.entries(UNOFFICIAL).flatMap(([c, ks]) => ks.map(k => `${c}.${k}`)));
// 蒸汽模式底层不支持：官方靠 relations 把容器配置派发给 slot 内的 FormItem，
// UTS 无 relations 且 slot 内容不在父模板里，无法由 t-form 派发；upload 依赖系统文件选择器/拖拽事件
// 原因分组：FORM_RELATIONS（官方 relations 派发）/ WX_NATIVE（小程序或原生输入图片能力）
// / CUSTOM_NAVBAR（自定义 navbar 布局偏移，蒸汽模式无系统栏信息）/ FUNCTION_PROP（UTS prop 不支持函数类型）
const ALLOW = {
  't-form': ['colon', 'labelWidth', 'requiredMark', 'requiredMarkPosition', 'scrollToFirstError'],
  't-upload': ['draggable', 'source', 'config'],
  't-checkbox': ['relationKey'], 't-radio': ['relationKey'],
  't-link': ['navigatorProps'],
  't-input': ['cursorColor', 'clearTrigger'], 't-textarea': ['cursorColor', 'fixed'],
  't-search': ['clearTrigger', 'confirmHold', 'cursorSpacing', 'adjustPosition', 'alwaysEmbed', 'holdKeyboard'],
  't-image': ['webp', 'tId', 'showMenuByLongpress'], 't-color-picker': ['fixed'],
  't-calendar': ['format', 'usingCustomNavbar'],
  't-cascader': ['filter'], 't-date-time-picker': ['filter', 'formatter'],
  't-action-sheet': ['usingCustomNavbar'], 't-dialog': ['usingCustomNavbar'],
  't-drawer': ['usingCustomNavbar'], 't-fab': ['usingCustomNavbar'], 't-guide': ['usingCustomNavbar'],
  't-image-viewer': ['usingCustomNavbar'], 't-overlay': ['usingCustomNavbar'],
  't-picker': ['usingCustomNavbar'], 't-pull-down-refresh': ['usingCustomNavbar'], 't-toast': ['usingCustomNavbar'],
};
const allowSet = new Set(Object.entries(ALLOW).flatMap(([c, ks]) => ks.map(k => `${c}.${k}`)));
const kebab = n => n.replace(/([A-Z])/g, '-$1').toLowerCase();
const rows = [], demoUsed = [];
for (const c of fs.readdirSync(C)) {
  const p = path.join(C, c, c + '.uvue');
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const m = s.match(/defineProps\(\{([\s\S]*?)\n\}\);/);
  if (!m) continue;
  const names = [...m[1].matchAll(/^\s*([A-Za-z][A-Za-z0-9]*)\s*:\s*\{/gm)].map(x => x[1]);
  const dead = names.filter(n => (s.match(new RegExp('\\b' + n + '\\b', 'g')) || []).length <= 1);
  if (dead.length) rows.push({ comp: c, props: names.length, dead });
  const comp = c.slice(2);
  const dp = path.join(D, comp, comp + '.uvue');
  const tpl = fs.existsSync(dp) ? fs.readFileSync(dp, 'utf8').split('<template>')[1].split('</template>')[0] : '';
  for (const n of dead) {
    if (new RegExp('(?:^|\\s)[:@]?' + kebab(n) + '=').test(tpl)) demoUsed.push(`${c}.${n}`);
  }
}
const deadSet = new Set(rows.flatMap(r => r.dead.map(n => `${r.comp}.${n}`)));
const fixedList = Object.entries(FIXED).flatMap(([c, ks]) => ks.map(k => `${c}.${k}`));
const fixedFail = fixedList.filter(k => deadSet.has(k));
const actionable = demoUsed.filter(k => !allowSet.has(k) && !unofficialSet.has(k));
const unofficialDead = [...deadSet].filter(k => unofficialSet.has(k));
const publicPending = [...deadSet].filter(k => !unofficialSet.has(k) && !allowSet.has(k));
const staleAllow = [...allowSet].filter(k => !deadSet.has(k));
const CHECKS = [
  { id: 'prop.components', desc: '扫描 ≥ 88 个带 defineProps 的组件', pass: fs.readdirSync(C).filter(c => fs.existsSync(path.join(C, c, c + '.uvue'))).length >= 88,
    got: fs.readdirSync(C).filter(c => fs.existsSync(path.join(C, c, c + '.uvue'))).length },
  { id: 'prop.fixed', desc: `累计补齐的 ${fixedList.length} 个属性全部被组件引用`, pass: fixedFail.length === 0, got: fixedFail.join(', ') || '0' },
  { id: 'prop.allowlist', desc: '底层不支持白名单条目均对应真实死属性（无过期项）', pass: staleAllow.length === 0, got: staleAllow.join(', ') || '0' },
  { id: 'prop.demo-used', desc: 'demo 已传值但未生效且无原因白名单的属性 = 0（基线 33 → 20 → 13 → 0）', pass: actionable.length === 0, got: actionable.length },
  { id: 'prop.actionable', desc: '去除白名单与非公开字段后，公开 API 待补 = 0（收口防回归）', pass: publicPending.length === 0, got: publicPending.join(', ') || '0' },
  { id: 'prop.unofficial', desc: '非公开/附属字段单独归类且不超过 26 项', pass: unofficialDead.length <= 26, got: unofficialDead.length },
  { id: 'prop.allowlist.budget', desc: '带原因白名单总数 ≤ 40（防用白名单掩盖可补项）', pass: allowSet.size <= 40, got: allowSet.size },
  { id: 'prop.dead-budget', desc: '死属性总数 ≤ 66（基线 201 → … → 86 → 66，防新增）', pass: rows.reduce((n, r) => n + r.dead.length, 0) <= 66,
    got: rows.reduce((n, r) => n + r.dead.length, 0) },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'prop-usage.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS,
  fixedList, demoUsed, unofficialDead, publicPending, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
if (demoUsed.length) console.log('\ndemo 已传值但未生效：\n  ' + demoUsed.join('\n  '));
console.log(`\n属性活性门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
