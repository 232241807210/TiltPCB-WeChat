// Generate private working copies without overwriting local AppIDs.
const { copyFileSync, constants } = require('node:fs');
const { resolve } = require('node:path');

for (const variant of ['game', 'touch']) {
  const template = resolve(__dirname, '..', 'config', variant + '.project.json');
  const target = resolve(__dirname, '..', variant, 'project.config.json');
  try {
    copyFileSync(template, target, constants.COPYFILE_EXCL);
    console.log('已创建 ' + variant + '/project.config.json');
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    console.log('保留现有配置 ' + variant + '/project.config.json');
  }
}
