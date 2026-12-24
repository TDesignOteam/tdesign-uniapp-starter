import fs from 'node:fs';

const apps = fs.readdirSync('apps', { withFileTypes: true })
  .filter((item) => item.isDirectory())
  .map((item) => item.name);

for (const name of apps) {
  const pkgPath = `apps/${name}/package.json`;
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) : {};
  const hx = fs.existsSync(`apps/${name}/manifest.json`) ? 'HBuilderX' : 'CLI';
  console.log(`${name.padEnd(24)} ${hx.padEnd(10)} ${pkg.name || '-'}`);
}
