import fs from 'node:fs';
import path from 'node:path';

const HX_APPS = ['starter-vue3-hx', 'starter-vue2-hx'];
const REQUIRED = ['App.vue', 'main.js', 'manifest.json', 'pages.json'];

let failed = 0;
for (const app of HX_APPS) {
  const root = path.join('apps', app);
  const missing = REQUIRED.filter((file) => !fs.existsSync(path.join(root, file)));
  const configOk = fs.existsSync(path.join(root, 'vite.config.js')) || fs.existsSync(path.join(root, 'vue.config.js'));
  const modulesDir = path.join(root, 'uni_modules');
  const modulesOk = fs.existsSync(modulesDir) && !fs.lstatSync(modulesDir).isSymbolicLink();
  const pluginOk = fs.existsSync(path.join(modulesDir, 'tdesign-uniapp', 'package.json'));
  const pagesJson = fs.existsSync(path.join(root, 'pages.json'))
    ? JSON.parse(fs.readFileSync(path.join(root, 'pages.json'), 'utf-8').replace(/\r/g, ''))
    : { pages: [] };
  const hasComment = pagesJson.pages.some((page) => page.path === 'pages-more/comment/comment');

  const errors = [
    ...missing.map((file) => `缺少 ${file}`),
    ...(configOk ? [] : ['缺少 vite.config.js / vue.config.js']),
    ...(modulesOk ? [] : ['uni_modules 不是实体目录']),
    ...(pluginOk ? [] : ['缺少 uni_modules/tdesign-uniapp/package.json']),
    ...(hasComment ? [] : ['pages.json 缺少 comment 入口']),
  ];
  failed += errors.length;
  console.log(`${errors.length ? 'FAIL' : 'PASS'} ${app}${errors.length ? ` -> ${errors.join('; ')}` : ''}`);
}

process.exitCode = failed ? 1 : 0;
