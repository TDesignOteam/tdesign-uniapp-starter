import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const APPS_ROOT = path.resolve(process.env.TDESIGN_STARTER_APPS_ROOT || path.join(ROOT, 'apps'));
const SOURCE_ROOT = path.resolve(process.env.TDESIGN_MINIPROGRAM_ROOT || path.join(ROOT, '..', 'tdesign-miniprogram'));
const SOURCE_PAGES = path.join(SOURCE_ROOT, 'packages/tdesign-uniapp/example/src/pages.json');

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);

function run(command, cmdArgs, options = {}) {
  const result = spawnSync(command, cmdArgs, {
    encoding: 'utf8',
    timeout: 600000,
    ...options,
  });
  return { ok: result.status === 0, output: `${result.stdout || ''}${result.stderr || ''}`.trim() };
}

function step(name, command, cmdArgs, options) {
  console.log(`\n==> ${name}`);
  const result = run(command, cmdArgs, { cwd: ROOT, ...options });
  if (!result.ok) throw new Error(`${name} 失败\n${result.output.split('\n').slice(-12).join('\n')}`);
  const lines = result.output.split('\n').filter(Boolean);
  console.log(lines.slice(-3).map((line) => `    ${line}`).join('\n'));
}

// 1. 源大仓同步：copy 组件、示例、infra 与 pages.json 到大仓各 app
if (!flag('--skip-init')) {
  if (!fs.existsSync(path.join(SOURCE_ROOT, 'packages/tdesign-uniapp/package.json'))) {
    throw new Error(`源大仓不存在: ${SOURCE_ROOT}（可通过 TDESIGN_MINIPROGRAM_ROOT 指定）`);
  }
  step(
    '源大仓 init',
    'pnpm',
    ['run', 'uniapp', '--', 'run', 'init'],
    {
      cwd: SOURCE_ROOT,
      env: { ...process.env, TDESIGN_STARTER_APPS_ROOT: APPS_ROOT },
    },
  );
} else {
  console.log('\n==> 跳过源大仓 init（--skip-init）');
}

// 2. post-init：各工程对 alias 的处理方式不同
const POST_INIT = [
  { app: 'starter-vue3-hx', command: 'npm', args: ['run', 'init:alias'], note: '替换为 uni_modules 相对路径' },
  { app: 'starter-vue2-hx', command: 'npm', args: ['run', 'init'], note: '样式 alias 加 ~ 前缀' },
];
for (const { app, command, args: cmdArgs, note } of POST_INIT) {
  step(`post-init ${app}（${note}）`, command, cmdArgs, { cwd: path.join(APPS_ROOT, app) });
}
console.log('\n==> starter-vue2-cli 无需 post-init（npm 包 / --alias 开关解析）');

// 3. pages.json 一致性断言
console.log('\n==> pages.json 一致性断言');
const source = fs.readFileSync(SOURCE_PAGES);
const targets = [
  'starter-vue3-hx/pages.json',
  'starter-vue2-hx/pages.json',
  'starter-vue2-cli/src/pages.json',
];
let mismatched = 0;
for (const target of targets) {
  const file = path.join(APPS_ROOT, target);
  const same = fs.existsSync(file) && fs.readFileSync(file).equals(source);
  console.log(`    ${same ? 'SAME' : 'DIFF'} ${target}`);
  if (!same) mismatched += 1;
}
if (mismatched) throw new Error(`${mismatched} 个 pages.json 与源不一致`);

// 4. 编译感知（默认只跑 starter-vue3-hx 的快门禁）
if (!flag('--skip-check')) {
  step('编译感知 check-compile', 'node', ['scripts/hbx.mjs', 'check-compile']);
} else {
  console.log('\n==> 跳过编译感知（--skip-check）');
}

console.log('\n同步完成。用法: pnpm run sync:all [-- --skip-init] [--skip-check]');
