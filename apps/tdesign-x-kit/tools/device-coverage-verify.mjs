#!/usr/bin/env node
/** 真机巡检覆盖度门禁：统计 demo 页的真机截图覆盖（iOS 蒸汽模式基座）。 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(TOOLS, '..');
const OUT = path.join(TOOLS, 'out');
const pj = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages.json'), 'utf8'));
const demos = pj.pages.map(p => p.path).filter(p => p.startsWith('pages/demo/'));
const shot = p => path.join(OUT, 'device', p.replace(/\//g, '-') + '.png');
const covered = demos.filter(p => {
  const f = shot(p);
  return fs.existsSync(f) && fs.statSync(f).size > 10000;
});
const missing = demos.filter(p => !covered.includes(p));
const rate = +(covered.length / demos.length).toFixed(3);
const CHECKS = [
  { id: 'device.coverage.rate', desc: '真机截图覆盖 = 100%（棘轮满额）', pass: rate >= 1, got: `${covered.length}/${demos.length} = ${rate}` },
  { id: 'device.coverage.index', desc: '入口与总览页均有截图', pass: fs.existsSync(path.join(OUT, 'device', 'pages-showcase-showcase.png')), got: fs.existsSync(path.join(OUT, 'device', 'pages-showcase-showcase.png')) },
];
const pass = CHECKS.every(c => c.pass);
fs.writeFileSync(path.join(OUT, 'device-coverage.json'), JSON.stringify({ at: new Date().toISOString(), pass, rate, checks: CHECKS, covered, missing }, null, 2));
for (const c of CHECKS) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.id}  got=${c.got}`);
console.log(`\n真机巡检覆盖度门禁 ${CHECKS.filter(c => c.pass).length}/${CHECKS.length} → ${pass ? 'PASS' : 'FAIL'}`);
if (missing.length) console.log('未巡检：' + missing.join(', '));
process.exit(pass ? 0 : 1);
