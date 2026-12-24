#!/usr/bin/env node
/** 几何门禁：基于逐页 CDP 指纹，检出像 slider 那样"根组件宽/高为 0 导致看不见也点不到"的退化。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(TOOLS, 'out');
const UI = path.join(OUT, 'ui');
// 分割线本身 1px、弹层默认隐藏/被限宽，属合理零尺寸
const ALLOW = new Set(['t-divider', 't-picker', 't-date-time-picker', 't-color-picker', 't-image-viewer', 't-cascader']);
const files = fs.readdirSync(UI).filter(f => f.startsWith('page-') && f.endsWith('.json'));
const zero = [], allowed = [];
let nodes = 0;
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(path.join(UI, f), 'utf8'));
  for (const n of d.fingerprint?.nodes ?? []) {
    const root = (n.cls || '').split(' ')[0];
    if (!root.startsWith('t-') || root.includes('__')) continue;
    nodes++;
    const r = n.rect || {};
    if ((r.w ?? 0) < 4 || (r.h ?? 0) < 4) {
      const item = { page: d.url, cls: root, w: r.w, h: r.h };
      if (ALLOW.has(root)) allowed.push(item); else zero.push(item);
    }
  }
}
const CHECKS = [
  { id: 'geometry.pages', desc: '逐页指纹文件 ≥ 88', pass: files.length >= 88, got: files.length },
  { id: 'geometry.nodes', desc: '统计 ≥ 1500 个根组件节点', pass: nodes >= 1500, got: nodes },
  { id: 'geometry.zero', desc: '排除弹层/分割线后零尺寸根组件 = 0', pass: zero.length === 0, got: zero.slice(0, 8).map(z => `${z.cls}@${z.page}`).join(', ') || '0' },
  { id: 'geometry.allowed', desc: '白名单零尺寸不超过 20 个', pass: allowed.length <= 20, got: allowed.length },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'geometry.json'), JSON.stringify({ at: new Date().toISOString(), pass, pages: files.length, nodes, checks: CHECKS, zero, allowed }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n几何门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
