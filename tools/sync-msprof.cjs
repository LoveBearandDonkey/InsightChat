/* Only the collection workspace is exposed in the demo WebView. */
const fs = require('node:fs');
const path = require('node:path');
const {root, toolchain, toolchainSnapshot} = require('./demo-assets-common.cjs');

const output = path.join(root, 'demo/vendor/msprof');
const lab = 'msProf/性能采集实验台.html';
const bridge = '<script src="../../webview-theme.js" data-webview-theme="msprof"></script>\n' +
  '<script src="../../msprof-webview.js"></script>';
const files = [
  lab,
  ...[
    'lab-theme.css', 'launch-script-workbench.css', 'capture-environment.css',
    'launch-script-import.js', 'capture-volume.js', 'capture-environment.js',
    'capture-code-files.js', 'launch-script-samples.js', 'launch-script-workbench.js',
  ].map(file => 'msProf/' + file),
  ...['CLI', 'pyTorch', 'mindspore', 'ascend', 'overview', 'timeline', '内存', '通信', '通信热力', '算子']
    .map(file => 'pic/' + file + '.png'),
  'vendor/prismjs/prism-1.30.0.js', 'vendor/prismjs/LICENSE',
];

// History owns the conversation. Reuse the lab's plan builder, including all
// dependencies between the scene, the manual fields, the script and the estimate.
function embedScenarios(html) {
  const start = html.indexOf('const example=aiExamples[key];workflow.mode=');
  const end = html.indexOf('aiDemo.applied={key};', start);
  if (start < 0 || end < 0) throw new Error('msProf 嵌入接口已变更：采集场景初始化');
  const apply = 'function applyCaptureScenario(key){\n' +
    ' if(!Object.hasOwn(aiExamples,key))return;\n ' + html.slice(start, end) + 'update();\n}\n';

  const embedded = html
    .replace(/<style>\s*\.config-view-tabs #config-tab-ai\{[\s\S]*?<\/style>/, '')
    .replace(/<button [^>]*id="config-tab-ai"[^>]*>.*?<\/button>/, '')
    .replace(/<div [^>]*id="config-view-ai"[\s\S]*?(?=<details class="scene")/, '')
    .replace(/<section class="ev-ai-map"[^>]*>.*?<\/section>/g, '')
    .replace(/const aiDemo=\{[\s\S]*?(?=let configView='scene';)/, () => apply)
    .replace(/function setConfigView\(view\)\{[\s\S]*?(?= if\(view==='manual'\))/,
      "function setConfigView(view){\n if(!['scene','manual'].includes(view))return;\n configView=view;\n")
    .replace(/^ if\(view==='ai'.*\n/m, '')
    .replace(/ const example=configView==='ai'.*\n return example.*\n/, " return '';\n")
    .replace(/\/\/ Open the matching AI example[\s\S]*?(?=window\.captureCodeFiles=)/, '')
    .replace("configView==='ai'||", '')
    .replaceAll('aiDemo.applied=null;', '')
    .replaceAll('renderAiDemo();', '')
    .replaceAll('resetAiDemo();', '')
    .replace('resetAi:resetAiDemo', 'resetAi(){}');
  if (!embedded.includes('function applyCaptureScenario(key)') ||
      /config-(tab|view)-ai|\baiDemo\b|renderAiDemo|resetAiDemo|startAiQuestion/.test(embedded)) {
    throw new Error('msProf 嵌入接口已变更：聊天页签或采集场景');
  }
  return embedded;
}

function adapt(html) {
  for (const marker of ['class="body-grid"', 'class="controls"', 'id="controls-header"', 'class="preview"',
    'class="command-panel"', '采集配置', '成本与产物大小预估', '可选采集方案', 'id="reset"',
    'const aiExamples=', 'const aiDemo=', "let configView='scene';", '</head>', '</body>']) {
    if (!html.includes(marker)) throw new Error('msProf 嵌入接口已变更：' + marker);
  }
  return embedScenarios(html)
    // Theme and navigation belong to the host. Skip unrelated standalone tabs.
    .replace(/<script src="(?:lab-theme|advanced-capture|cross-layer|cluster-capture|\.\.\/msModeling\/hardware-twin)\.js"[^>]*><\/script>\n/g, '')
    .replace(/<link rel="stylesheet" href="(?:advanced-capture|cross-layer)\.css">\n/g, '')
    .replace(/<a [^>]*id="gitcode-source"[^>]*>.*?<\/a>/, '')
    .replaceAll('../vendor/msds/', '../msmodeling/vendor/msds/')
    .replace('../vendor/prismjs/', 'prismjs/')
    .replaceAll('src="../pic/', 'src="pic/')
    .replace("window.innerWidth<=760?'.body-grid':'.controls'", "'.controls'")
    .replace('</head>', '<link rel="stylesheet" href="../../msprof-webview.css">\n</head>')
    .replace('</body>', bridge + '\n</body>');
}

function assets() {
  return files.map(file => {
    const source = fs.readFileSync(path.join(toolchain, file));
    const content = file === lab ? adapt(source.toString('utf8').replace(/\r\n/g, '\n')) : source;
    return [file.replace(/^(msProf|vendor)\//, ''), content];
  });
}

module.exports = {...toolchainSnapshot('msProf', output, assets), files, lab};
