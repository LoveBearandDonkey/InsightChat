const fs = require('node:fs');
const path = require('node:path');
const {root, toolchain, toolchainSnapshot} = require('./demo-assets-common.cjs');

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
    'task-history.css', 'task-history.js', 'assessment-refinements.css', 'hardware-profiles.js',
    'configuration-layout.js', 'configuration-controls.js', 'report-configuration.js', 'hardware-profile-details.js',
  ].map(file => 'msModeling/' + file),
  ...['tokens', 'calculate', 'chase'].map(name => 'vendor/msds/0.1.2/themes/' + name + '.css'),
  'pic/WAN 2.2.png', 'pic/deepseek-32.svg', 'pic/hunyuan-video.png',
];

function assets() {
  return files.map(file => {
    const original = fs.readFileSync(path.join(toolchain, file));
    if (file !== assessment && file !== hardware) return [file, original];
    const html = original.toString('utf8').replace(/\r\n/g, '\n');
    if (!html.includes('<header class="flow-header"') || !html.includes('</head>') || !html.includes('</body>') ||
        (file === assessment && (!html.includes('id="download-plan"') || !html.includes('function plan(') ||
          !/<script src="prototype-flow\.js(?:\?[^"]*)?"><\/script>/.test(html)))) {
      throw new Error('msModeling 嵌入接口已变更：' + file);
    }
    const style = '<style>.flow-header{display:none}</style>';
    const page = html.replace('</head>', style + '\n</head>');
    const script = file === assessment ? bridge : scrollbars;
    return [file, Buffer.from(page.replace('</body>', script + '\n</body>'))];
  });
}

const {sync:syncModeling, signature:modelingSignature} = toolchainSnapshot('msModeling', output, assets);

module.exports = {syncModeling, modelingSignature, files};
