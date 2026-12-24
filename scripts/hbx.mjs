import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CLI = process.env.HBUILDERX_CLI || '/Applications/HBuilderX.app/Contents/MacOS/cli';
const ROOT = process.cwd();
const APPS = path.join(ROOT, 'apps');
const GIT_DIR = path.join(ROOT, '.git');

const HX_APPS = ['starter-vue3-hx', 'starter-vue2-hx'];
const PLUGINS = ['tdesign-uniapp', 'tdesign-uniapp-chat'];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    timeout: 600000,
    ...options,
  });
  return {
    ok: result.status === 0,
    output: `${result.stdout || ''}${result.stderr || ''}`.trim(),
  };
}

function cli(args) {
  return run(CLI, args);
}

function tail(output, count = 4) {
  return output.split('\n').slice(-count).map((line) => `    ${line}`).join('\n');
}

function projectOf(app) {
  const project = path.join(APPS, app);
  if (!fs.existsSync(path.join(project, 'manifest.json'))) {
    throw new Error(`不是 HBuilderX 工程或不存在: apps/${app}`);
  }
  return project;
}

function checkCompile(apps, withLint) {
  let failed = 0;
  for (const app of apps) {
    const project = projectOf(app);
    const compiled = cli(['launch', 'web', '--project', project, '--compile', 'true']);
    // HBuilderX 对 style/app.less 的 ifdef 提示会输出「条件编译失败,参考示例」，属已知警告
    const meaningful = compiled.output.split('\n').filter((line) => !line.includes('条件编译失败')).join('\n');
    if (compiled.ok && !/文件查找失败|编译失败|\[tsl\] ERROR/i.test(meaningful)) {
      console.log(`PASS compile apps/${app}`);
    } else {
      failed += 1;
      console.error(`FAIL compile apps/${app}\n${tail(compiled.output, 8)}`);
      if (/comment\/comment\.vue/.test(compiled.output)) {
        console.error('  提示: 插件版本低于 1.1.0，但 comment 示例已同步；需升级 uni_modules 插件或先只跑 starter-vue3-hx');
      }
    }

    // lsp lint 依赖 HBuilderX 项目平台配置且耗时较长，默认不跑
    if (withLint) {
      const lint = cli(['lsp', 'lint', '--file', path.join(project, 'App.vue'), '--project', project, '--platform', 'web']);
      if (!lint.ok || /Failed to read platform settings/i.test(lint.output)) {
        console.warn(`WARN lint apps/${app}: ${lint.output.split('\n').slice(-1)[0]}`);
      } else {
        console.log(`PASS lint apps/${app}`);
      }
    }
  }
  process.exitCode = failed ? 1 : 0;
}

function checkPlugin(dryPublish) {
  let failed = 0;
  for (const app of HX_APPS) {
    const project = projectOf(app);
    for (const plugin of PLUGINS) {
      if (!fs.existsSync(path.join(project, 'uni_modules', plugin, 'package.json'))) continue;
      const args = dryPublish
        ? ['uni_modules', '--publish', plugin, '--project', project, '--dryRun', '--json']
        : ['uni_modules', '--validate', plugin, '--project', project];
      const result = cli(args);
      if (result.ok && !/校验失败|校验不通过/i.test(result.output)) {
        console.log(`PASS ${dryPublish ? 'dry-publish' : 'validate'} ${plugin} (apps/${app})`);
        console.log(tail(result.output, 2));
      } else {
        failed += 1;
        console.error(`FAIL ${plugin} (apps/${app})\n${tail(result.output, 8)}`);
      }
    }
  }
  process.exitCode = failed ? 1 : 0;
}

function git(args, options = {}) {
  const result = run('git', args, { cwd: ROOT, ...options });
  if (!result.ok) throw new Error(`git ${args.join(' ')} 失败: ${result.output}`);
  return result.output;
}

function assertRelativeAssets(dist) {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf-8');
  const absolute = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((match) => match[1]);
  if (absolute.length) {
    throw new Error(`产物含绝对资源路径（放到站点子路径会 404）: ${absolute.slice(0, 3).join(', ')}`);
  }
}

function githubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  const result = run('git', ['credential', 'fill'], {
    input: 'protocol=https\nhost=github.com\n\n',
    cwd: ROOT,
  });
  const match = result.output.match(/^password=(.+)$/m);
  return match ? match[1].trim() : '';
}

async function dispatchPreviewUpdate() {
  const token = githubToken();
  if (!token) {
    console.warn('[warn] 未找到 GitHub token，站点需手动触发 Deploy aggregated Pages');
    return;
  }
  const response = await fetch('https://api.github.com/repos/TDesignOteam/tdesign-uniapp-starter/dispatches', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ event_type: 'preview-updated' }),
  });
  console.log(response.status === 204
    ? '[dispatch] 聚合 Pages 已触发'
    : `[warn] dispatch HTTP ${response.status}`);
}

async function publishPreview(app, dryRun) {
  const project = projectOf(app);
  const built = cli(['publish', 'web', '--project', project]);
  if (!built.ok || !/导出Web成功|编译成功/.test(built.output)) {
    console.error(tail(built.output, 10));
    throw new Error(`publish web 失败: apps/${app}`);
  }
  const dist = path.join(project, 'unpackage/dist/build/web');
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error(`未找到产物: ${dist}`);
  }
  assertRelativeAssets(dist);
  console.log(`[publish] ${dist}`);
  if (dryRun) {
    console.log('[dry-run] 跳过提交 dist/* 分支');
    return;
  }

  // 用临时索引构造 orphan 提交，不切换当前工作区
  const branch = `dist/${app}`;
  const index = `/tmp/hbx-preview-${app}.idx`;
  fs.rmSync(index, { force: true });
  const env = { ...process.env, GIT_INDEX_FILE: index };
  const add = run('git', ['--git-dir', GIT_DIR, '--work-tree', dist, 'add', '-A'], { cwd: dist, env });
  if (!add.ok) throw new Error(`git add 失败: ${add.output}`);
  const tree = run('git', ['--git-dir', GIT_DIR, 'write-tree'], { cwd: ROOT, env });
  if (!tree.ok) throw new Error(`git write-tree 失败: ${tree.output}`);
  const commit = run('git', ['--git-dir', GIT_DIR, 'commit-tree', tree.output.trim(), '-m', `chore: 更新 ${app} 的 H5 预览产物`], { cwd: ROOT });
  if (!commit.ok) throw new Error(`git commit-tree 失败: ${commit.output}`);
  git(['--git-dir', GIT_DIR, 'update-ref', `refs/heads/${branch}`, commit.output.trim()]);
  git(['push', '-f', 'origin', branch]);
  console.log(`[push] ${branch} 已更新`);
  await dispatchPreviewUpdate();
}

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const value = (name) => rest[rest.indexOf(name) + 1];

try {
  if (command === 'check-compile') checkCompile(flag('--all') ? HX_APPS : ['starter-vue3-hx'], flag('--with-lint'));
  else if (command === 'check-plugin') checkPlugin(flag('--dry-publish'));
  else if (command === 'publish-preview') {
    const app = value('--app');
    if (!app || !HX_APPS.includes(app)) throw new Error(`用法: node scripts/hbx.mjs publish-preview --app <${HX_APPS.join('|')}> [--dry-run]`);
    await publishPreview(app, flag('--dry-run'));
  } else {
    console.log('用法: node scripts/hbx.mjs <check-compile|check-plugin [--dry-publish]|publish-preview --app <name> [--dry-run]>');
    console.log('可通过 HBUILDERX_CLI 覆盖 cli 路径；publish-preview 会先 cli publish web 再提交 dist/* 分支');
  }
} catch (error) {
  console.error(`ERROR ${error.message}`);
  process.exitCode = 1;
}
