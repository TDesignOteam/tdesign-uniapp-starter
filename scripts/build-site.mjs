import fs from 'node:fs';
import path from 'node:path';

const SITE = '_site';

// starter / starter-apply 由 workflow 构建；vue2-cli 与 HX 只搬运已有静态产物
const SOURCES = [
  { name: 'starter', dir: 'apps/starter/dist/build/h5' },
  { name: 'starter-apply', dir: 'apps/starter-apply/dist/build/h5' },
  { name: 'starter-vue2-cli', dir: 'preview/starter-vue2-cli' },
  { name: 'starter-vue3-hx', dir: 'preview/starter-vue3-hx' },
  { name: 'starter-vue2-hx', dir: 'preview/starter-vue2-hx' },
];

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(SITE, { recursive: true });

const available = [];
for (const { name, dir } of SOURCES) {
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    console.warn(`[skip] ${name}: ${dir} 没有 index.html`);
    continue;
  }
  fs.cpSync(dir, path.join(SITE, name), { recursive: true });
  available.push(name);
  console.log(`[copy] ${name} <- ${dir}`);
}

const links = available.map((name) => `<li><a href="./${name}/">${name}</a></li>`).join('\n');
fs.writeFileSync(path.join(SITE, 'index.html'), `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>TDesign Uniapp Starter 模板预览</title></head>
<body>
<h1>TDesign Uniapp Starter 模板预览</h1>
<ul>
${links}
</ul>
</body>
</html>
`);
console.log(`[site] ${available.length} apps -> ${SITE}/`);
