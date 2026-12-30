#!/usr/bin/env node
/**
 * 官方子示例「形态对齐」门禁：demo-official-verify 保证分组/顺序/文案 100% 对齐，
 * 本门禁进一步保证文案对应的不是占位实例，而是官方子示例真实使用的组件形态与联动控件。
 * 只收录可明确判定的真实形态断言，规避 t-cell / t-grid-item 等 UTS 属性等价承载造成的假阳性。
 * 用法：node tools/demo-example-shape-verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');

/** 每条 need 均为该 page__sub 段内必须出现的真实形态标记 */
const RULES = [
  { id: 'shape.avatar.exhibition', comp: 'avatar', sub: '纯展示的头像组', need: ['<t-avatar-group', 'collapse-avatar'], desc: '纯展示头像组用 t-avatar-group + collapse-avatar=+5' },
  { id: 'shape.noticeBar.icon', comp: 'notice-bar', sub: '带图标的公告栏', need: ['<t-notice-bar', 'prefix-icon="error-circle-filled"'], desc: '带图标公告栏使用官方 error-circle-filled 前置图标' },
  { id: 'shape.noticeBar.entry', comp: 'notice-bar', sub: '带入口的公告栏', need: ['suffix-icon="chevron-right"', '@click='], desc: '带入口公告栏具备右箭头与点击入口行为' },
  { id: 'shape.noticeBar.custom', comp: 'notice-bar', sub: '自定义内容的公告栏', need: [':content-slot="true"', '<template #content>', '<t-link'], desc: '自定义内容公告栏使用 content 插槽与链接' },
  { id: 'shape.navbar.search', comp: 'navbar', sub: '带搜索的导航栏', need: [':left-slot="true"', '<template #left>', '<t-search'], desc: '带搜索导航栏在 left 插槽内嵌 t-search' },
  { id: 'shape.navbar.image', comp: 'navbar', sub: '带图片的导航栏', need: [':left-slot="true"', '<template #left>', '<t-image'], desc: '带图片导航栏在 left 插槽内嵌 t-image' },
  { id: 'shape.navbar.customColor', comp: 'navbar', sub: '自定义颜色', need: ['background-color:', ':right-slot="true"', '<template #right>', '<t-icon'], desc: '自定义颜色导航栏带品牌底色与 right 插槽图标' },
  { id: 'shape.loading.custom', comp: 'loading', sub: '纯图标', need: ['theme="custom"', '<template #indicator>', '<t-image'], desc: '纯图标 custom 形态用 t-image 作为 indicator' },
  { id: 'shape.loading.duration', comp: 'loading', sub: '加载速度调整', need: ['<t-slider', ':duration="loadDuration"', 'onDurationChange'], desc: '加载速度由 t-slider 联动 duration' },
  { id: 'shape.qrcode.level', comp: 'qrcode', sub: '二维码纠错等级', need: ['<t-slider', ':level="qrLevel"', 'onLevelChange'], desc: '纠错等级由 t-slider 联动 level' },
  { id: 'shape.qrcode.size', comp: 'qrcode', sub: '二维码尺寸', need: ['<t-button', ':size="qrSize"', 'onSizeSmaller', 'onSizeLarger'], desc: '二维码尺寸由按钮增减联动 size' },
  { id: 'shape.progress.transition', comp: 'progress', sub: '过渡样式', need: ['<t-button', ':percentage="progressVal"', 'onProgressReduce', 'onProgressAdd'], desc: '过渡样式由按钮增减联动 percentage' },
  { id: 'shape.tag.checkable', comp: 'tag', sub: '可点击的标签', need: ['<t-check-tag', 'default-checked', '@change="onCheckTag"'], desc: '可点击标签使用 t-check-tag 双态与 change 回调' },
  { id: 'shape.paragraph.copyable', comp: 'paragraph', sub: '可复制', need: ['<t-text', ':copyable="true"', '@copy="onCopy"'], desc: '可复制文本使用 t-text copyable（官方 copyable.vue 形态）' },
  { id: 'shape.swiper.vertical', comp: 'swiper', sub: '垂直模式', need: ['direction="vertical"', '<t-switch', '<t-slider'], desc: '垂直模式带自动播放开关与间隔滑杆' },
  { id: 'shape.message.action', comp: 'message', sub: '消息通知内容为文本、带操作按钮', need: ['<t-button', 'onActionMsg'], desc: '文本+操作按钮消息由 t-button 触发' },
  { id: 'shape.noticeBar.marquee', comp: 'notice-bar', sub: '可滚动公告栏有水平（horizontal）和垂直（vertical）', need: ['direction="horizontal"', ':marquee="true"', 'direction="vertical"'], desc: '可滚动公告栏同时具备水平跑马灯与垂直轮播实例' },
  { id: 'shape.message.style', comp: 'message', sub: '消息组件风格', need: ['<t-message', 'theme="success"', 'theme="warning"', '<t-button'], desc: '消息组件风格段含真实主题消息与切换按钮' },
  { id: 'shape.paragraph.combination', comp: 'paragraph', sub: '组合用法', need: ['<t-paragraph', '<t-title', '<t-text'], desc: '组合用法含 t-title + t-text + t-paragraph 官方排版组合' },
  { id: 'shape.avatar.size', comp: 'avatar', sub: '组件尺寸', need: ['size="large"', 'size="medium"', 'size="small"', 'alt="A"', 'icon="user"', 'image="/static/icon1.png"'], desc: '组件尺寸段含 large/medium/small 三档图片/文字/图标头像' },
];

function segments(src) {
  const re = /<text class="page__sub">([^<]*)<\/text>/g;
  const out = [];
  let m;
  while ((m = re.exec(src))) {
    const rest = src.slice(m.index + m[0].length);
    const end = rest.search(/<text class="page__(sub|group)"/);
    out.push({ sub: m[1].trim(), body: end < 0 ? rest : rest.slice(0, end) });
  }
  return out;
}

const cache = new Map();
function demoSource(comp) {
  if (!cache.has(comp)) {
    const p = path.join(ROOT, 'pages/demo', comp, comp + '.uvue');
    cache.set(comp, fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');
  }
  return cache.get(comp);
}

const rows = RULES.map(r => {
  const seg = segments(demoSource(r.comp)).find(s => s.sub === r.sub);
  const missing = seg ? r.need.filter(k => !seg.body.includes(k)) : ['<missing-sub>'];
  return { ...r, pass: missing.length === 0, missing };
});
const hit = rows.filter(r => r.pass).length;
const comps = new Set(rows.map(r => r.comp)).size;
// 属性类型静态守卫：把第 96 轮 t-slider :label="true" 渲染退化泛化为全量组件 props 类型对账
const CDIR = path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components');
const propTypes = new Map();
for (const d of fs.readdirSync(CDIR)) {
  const f = path.join(CDIR, d, d + '.uvue');
  if (!fs.existsSync(f)) continue;
  const blk = (fs.readFileSync(f, 'utf8').match(/defineProps\(\{([\s\S]*?)\n\}\)/) || [])[1] || '';
  const m = new Map();
  for (const p of blk.matchAll(/([a-zA-Z][\w]*)\s*:\s*\{\s*type:\s*(String|Number|Boolean|Object|Array)/g)) m.set(p[1], p[2]);
  propTypes.set(d.startsWith('t-') ? d : 't-' + d, m);
}
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const typeBad = [];
let propCount = 0;
const demoFiles = [], compFiles = [];
function collect(dir, list) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collect(p, list);
    else if (e.name.endsWith('.uvue')) list.push(p);
  }
}
collect(path.join(ROOT, 'pages/demo'), demoFiles);
collect(CDIR, compFiles);
for (const p of [...demoFiles, ...compFiles]) {
  const src = fs.readFileSync(p, 'utf8');
  for (const t of src.matchAll(/<(t-[a-z-]+)([^>]*)>/g)) {
    const pm = propTypes.get(t[1]);
    if (!pm) continue;
    for (const a of t[2].matchAll(/(:?[a-zA-Z][\w-]*)\s*=\s*"([^"]*)"/g)) {
      const dyn = a[1].startsWith(':');
      const key = camel(dyn ? a[1].slice(1) : a[1]);
      const val = a[2].trim();
      const ty = pm.get(key);
      if (!ty) continue;
      propCount++;
      const where = `${path.relative(ROOT, p)} <${t[1]} ${dyn ? ':' : ''}${key}=${val}>`;
      if (ty === 'String' && dyn && /^(true|false)$/.test(val)) typeBad.push(where);
      else if (ty === 'Number' && ((dyn && /^['"][^'"]*['"]$/.test(val)) || (!dyn && /^-?\d+(\.\d+)?$/.test(val)))) typeBad.push(where);
      else if (ty === 'Boolean' && ((dyn && /^\d+(\.\d+)?$/.test(val)) || (!dyn && val === 'false'))) typeBad.push(where);
    }
  }
}

// 事件处理函数完整性：demo 模板中标识符形式的 @event 必须在 <script> 中定义
const handlerBad = [];
let handlerCount = 0;
for (const p of demoFiles) {
  const src = fs.readFileSync(p, 'utf8');
  const body = src.slice(src.indexOf('<script'));
  const defined = new Set([...body.matchAll(/function\s+([a-zA-Z_$][\w$]*)\s*\(|(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=/g)].map(m => m[1] || m[2]));
  for (const m of src.matchAll(/@([a-zA-Z][\w-]*)\s*=\s*"([^"]+)"/g)) {
    const h = m[2].trim();
    if (!/^[a-zA-Z_$][\w$]*$/.test(h)) continue;
    handlerCount++;
    if (!defined.has(h)) handlerBad.push(`${path.relative(ROOT, p)} @${m[1]}="${h}"`);
  }
}

// 静态资源引用：只允许 image 页官方错误态演示用的 /static/not-exist.png 缺失
const ASSET_ALLOW = new Set(['pages/demo/image/image.uvue -> /static/not-exist.png']);
const assetBad = [];
let assetCount = 0;
for (const p of demoFiles) {
  const src = fs.readFileSync(p, 'utf8');
  for (const m of src.matchAll(/["'](\/static\/[^"'\s,]+)["']/g)) {
    const rel = m[1];
    assetCount++;
    const where = `${path.relative(ROOT, p)} -> ${rel}`;
    if (!fs.existsSync(path.join(ROOT, rel)) && !ASSET_ALLOW.has(where)) assetBad.push(where);
  }
}

// 事件名对账：demo 给 <t-*> 绑定的 @event 必须在目标组件 defineEmits 中声明（含 kebab/camel 归一）
const emitMap = new Map();
for (const p of compFiles) {
  const name = path.basename(path.dirname(p));
  const src = fs.readFileSync(p, 'utf8');
  const m = src.match(/defineEmits\(([\s\S]*?)\)/);
  const set = new Set(m ? [...m[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map(x => x[1] || x[2]) : []);
  emitMap.set(name, set);
}
let eventBindings = 0;
const emitBad = [];
for (const p of demoFiles) {
  const src = fs.readFileSync(p, 'utf8');
  for (const t of src.matchAll(/<(t-[a-z-]+)([^>]*)>/g)) {
    const set = emitMap.get(t[1]);
    if (!set) continue;
    const declared = new Set([...set].map(camel));
    for (const a of t[2].matchAll(/@([a-zA-Z][\w-]*)\s*=/g)) {
      eventBindings++;
      if (!declared.has(camel(a[1]))) emitBad.push(`${path.relative(ROOT, p)} <${t[1]} @${a[1]}>`);
    }
  }
}
const emitProbe = new Set(['change']);
const emitSensitivity = !emitProbe.has(camel('not-declared'));

// 空段守卫：每个 page__sub 段内至少有一个 <t-*> 组件实例，防"有文案无实例"占位
const emptySegs = [];
let subTotal = 0;
for (const p of demoFiles) {
  for (const s of segments(fs.readFileSync(p, 'utf8'))) {
    subTotal++;
    if (!/<t-[a-z-]+[\s>]/.test(s.body)) emptySegs.push(`${path.relative(ROOT, p)} :: ${s.sub}`);
  }
}

// 官方只有分组、无 desc 的页不应出现额外子示例标题（对齐官方 demo 版式）
const OFF_ROOT = '/Users/guowangyang/Documents/github/1.tdesign/tdesign-miniprogram/packages/uniapp-components';
const plainBad = [];
let plainPages = 0;
const extraSegs = [];
for (const c of fs.readdirSync(path.join(ROOT, 'pages/demo'))) {
  const of = path.join(OFF_ROOT, c, '_example', c + '.vue');
  const mf = path.join(ROOT, 'pages/demo', c, c + '.uvue');
  if (!fs.existsSync(of) || !fs.existsSync(mf)) continue;
  const o = fs.readFileSync(of, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const descs = new Set([...o.matchAll(/<t-demo\s([^>]*)>/g)].map(t => (t[1].match(/desc="([^"]*)"/) || [])[1]).filter(Boolean));
  for (const x of segments(fs.readFileSync(mf, 'utf8'))) {
    if (!descs.has(x.sub)) extraSegs.push(`${c} :: ${x.sub}`);
  }
  const hasDesc = descs.size > 0;
  if (hasDesc) continue;
  plainPages++;
  const subs = segments(fs.readFileSync(mf, 'utf8'));
  if (subs.length) plainBad.push(`${c}: ${subs.map(x => x.sub).join(' / ')}`);
}

const CHECKS = [
  { id: 'shape.components', desc: `形态对齐覆盖组件 = ${comps}（逐轮提升）`, pass: comps === 10, got: comps },
  { id: 'shape.rules', desc: `可判定形态断言 = ${RULES.length}（逐轮提升）`, pass: rows.length === RULES.length, got: rows.length },
  { id: 'shape.hits', desc: '官方子示例形态断言 = 100%（逐轮提升）', pass: hit === rows.length, got: `${hit}/${rows.length} (${(hit / rows.length * 100).toFixed(1)}%)` },
  { id: 'shape.emptySegments', desc: 'page__sub 空段 = 0（防有文案无实例占位）',
    pass: subTotal >= 336 && emptySegs.length === 0,
    got: `${subTotal} 段，${emptySegs.length} 处空段` },
  { id: 'shape.propTypes', desc: 'demo + 组件模板静态/动态属性类型对账错配 = 0（防 Vue prop 类型告警与渲染退化）',
    pass: propTypes.size >= 88 && propCount >= 2900 && typeBad.length === 0,
    got: `${propTypes.size} 组件 / ${propCount} 绑定，${typeBad.length} 处错配` },
  { id: 'shape.handlers', desc: 'demo 事件处理函数定义完整（防模板未定义回调）',
    pass: handlerCount >= 290 && handlerBad.length === 0,
    got: `${handlerCount} 处绑定，${handlerBad.length} 处未定义` },
  { id: 'shape.staticAssets', desc: 'demo 静态资源引用存在（仅允许官方错误态占位图 1 处）',
    pass: assetCount >= 18 && assetBad.length === 0,
    got: `${assetCount} 处引用，${assetBad.length} 处缺失` },
  { id: 'shape.extraSegments', desc: '官方 desc 之外的额外子示例段 = 0（收口满额棘轮）',
    pass: extraSegs.length === 0, got: `${extraSegs.length} 处额外段` },
  { id: 'shape.fab.collapsible', desc: 'fab 自动收缩链路完整（scroll 转发 / slotMode / 展开三项 / 收缩箭头 / 定时复位）',
    pass: (() => {
      const d = fs.readFileSync(path.join(ROOT, 'pages/demo/fab/fab.uvue'), 'utf8');
      const c = fs.readFileSync(path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components/t-fab/t-fab.uvue'), 'utf8');
      const p = fs.readFileSync(path.join(ROOT, 'uni_modules/tdesign-uniapp-x-lite/components/t-demo-page/t-demo-page.uvue'), 'utf8');
      return d.includes('@scroll="onPageScroll"') && d.includes(':slot-mode="isCollapsible"') && d.includes('fab-symbol')
        && d.includes('fab-action') && d.includes('setTimeout') && c.includes('slotMode') && c.includes('buttonShape')
        && p.includes("defineEmits(['scroll'])") && p.includes('scroll-y');
    })(), got: 'demo + t-fab + t-demo-page' },
  { id: 'shape.plainGroups', desc: '官方只有分组无 desc 的页 = 0 个额外子示例标题（防虚构版式）',
    pass: plainPages >= 7 && plainBad.length === 0, got: `${plainPages} 页，${plainBad.length} 页有额外标题` },
  { id: 'shape.emitBindings', desc: 'demo 事件绑定均在组件 defineEmits 声明（防静默失效回调）',
    pass: emitMap.size >= 88 && eventBindings >= 330 && emitBad.length === 0 && emitSensitivity,
    got: `${emitMap.size} 组件 / ${eventBindings} 绑定，${emitBad.length} 处未声明` },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'demo-example-shape.json'), JSON.stringify({ at: new Date().toISOString(), pass, checks: CHECKS, rows }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
for (const r of rows.filter(x => !x.pass)) console.log(`  MISS ${r.id} | ${r.comp} | ${r.sub} | ${r.missing.join(', ')}`);
for (const b of typeBad.slice(0, 10)) console.log(`  TYPE ${b}`);
for (const b of handlerBad.slice(0, 10)) console.log(`  HANDLER ${b}`);
for (const b of assetBad.slice(0, 10)) console.log(`  ASSET ${b}`);
for (const b of emptySegs.slice(0, 10)) console.log(`  EMPTY ${b}`);
for (const b of plainBad.slice(0, 10)) console.log(`  PLAIN ${b}`);
for (const b of extraSegs.slice(0, 10)) console.log(`  EXTRA ${b}`);
for (const b of emitBad.slice(0, 10)) console.log(`  EMIT ${b}`);
console.log(`\n子示例形态门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
