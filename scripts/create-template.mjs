import fs from 'node:fs';
import path from 'node:path';

const name = process.argv[2];
const out = process.argv[3] || name;
if (!name) {
  console.error('用法: node scripts/create-template.mjs <app 名> [输出目录]');
  console.error('可选 app:', fs.readdirSync('apps').join(', '));
  process.exit(1);
}
const src = path.join('apps', name);
if (!fs.existsSync(src)) {
  console.error(`不存在 apps/${name}`);
  process.exit(1);
}
if (fs.existsSync(out)) {
  console.error(`输出目录已存在: ${out}`);
  process.exit(1);
}
const IGNORE = new Set(['node_modules', 'dist', 'unpackage', '.git', '.DS_Store']);
fs.cpSync(src, out, { recursive: true, filter: (source) => !IGNORE.has(path.basename(source)) });
console.log(`已生成模板: ${out}（来自 apps/${name}）`);
