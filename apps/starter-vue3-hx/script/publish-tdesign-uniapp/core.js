const fs = require('fs');
const path = require('path');
const { writeFileSync, readFileSync } = require('t-comm');


function copyDist({
  source,
  target,
  packageJson,
  readme,
  uniModulesPackageJson
}) {
  if (!fs.existsSync(source)) {
    throw new Error(`[publish-tdesign-uniapp] 源产物不存在: ${source}，请先在 tdesign-miniprogram 下执行 npm run build:uniapp`);
  }

  const targetDir = path.resolve(target);
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.cpSync(source, targetDir, { recursive: true });

  const pkg = readFileSync(uniModulesPackageJson, true)
  const newPkg = readFileSync(packageJson, true)
  pkg.version = newPkg.version
  
  writeFileSync(path.resolve(target, '../', './package.json'), pkg, true)
  writeFileSync(path.resolve(target, '../', './readme.md'), readFileSync(readme))
}

module.exports = {
  copyDist,
}
