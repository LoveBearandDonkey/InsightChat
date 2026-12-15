const fs = require('node:fs');
const path = require('node:path');
const {root, hash} = require('./demo-assets-common.cjs');

const source = path.resolve(process.env.AI_DEVELOPMENT_TOOLCHAIN_ROOT || path.join(root, '../AI-Development-Toolchain'));
const output = path.join(root, 'demo/vendor/msmodeling');
const assessment = 'msModeling/部署方案评估.html';
const hardware = 'msModeling/硬件画像.html';
const bridge = '<script src="../../../inference-webview.js"></script>';
const scrollbars = '<script src="../../../webview-scrollbar.js"></script>';
const files = [
  assessment, hardware, 'msModeling/文档.html',
  ...[
    'demo-charts.js', 'hardware-scene-controls.js', 'hardware-twin.css', 'hardware-twin.js',
    'modeling-explorers.css', 'modeling-explorers.js', 'modeling-theme.css', 'modeling-theme.js',
    'prototype-flow.css', 'prototype-flow.js', 'simulation-demo.js',
  ].map(file => 'msModeling/' + file),
  ...['tokens', 'calculate', 'chase'].map(name => 'vendor/msds/0.1.2/themes/' + name + '.css'),
  'pic/WAN 2.2.png', 'pic/deepseek-32.svg', 'pic/hunyuan-video.png',
];

function assets() {
  return files.map(file => {
    const original = fs.readFileSync(path.join(source, file));
    if (file !== assessment && file !== hardware) return [file, original];
    const html = original.toString('utf8').replace(/\r\n/g, '\n');
    if (!html.includes('<header class="flow-header"') || !html.includes('</head>') || !html.includes('</body>') ||
        (file === assessment && (!html.includes('id="download-plan"') || !html.includes('function plan(') ||
          !html.includes('<script src="prototype-flow.js"></script>')))) {
      throw new Error('msModeling 嵌入接口已变更：' + file);
    }
    const style = '<style>.flow-header{display:none}</style>';
    const page = html.replace('</head>', style + '\n</head>');
    const script = file === assessment ? bridge : scrollbars;
    return [file, Buffer.from(page.replace('</body>', script + '\n</body>'))];
  });
}

function normalized(file, data) {
  return /\.(html|css|js|svg)$/.test(file) ? data.toString('utf8').replace(/\r\n/g, '\n') : data;
}
function readOutput(file) {
  try { return fs.readFileSync(path.join(output, file)); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}
function match(file, expected, actual) {
  return actual && hash(normalized(file, expected)) === hash(normalized(file, actual));
}
function syncModeling(check = false) {
  for (const [file, expected] of assets()) {
    if (match(file, expected, readOutput(file))) continue;
    if (check) throw new Error('msModeling 快照需要同步：' + file);
    const target = path.join(output, file);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.writeFileSync(target, normalized(file, expected));
  }
}
function modelingSignature() {
  return assets().map(([file, data]) => {
    const expected = hash(normalized(file, data));
    return [file, expected, match(file, data, readOutput(file))];
  });
}

module.exports = {syncModeling, modelingSignature, files};
