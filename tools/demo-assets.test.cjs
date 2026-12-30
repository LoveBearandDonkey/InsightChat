const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {hash,upstream}=require('./demo-assets-common.cjs');
const {verifyPackage}=require('./sync-mindspeed-pages.cjs');
const {files:modelingFiles}=require('./sync-msmodeling.cjs');
const {strategyFile}=require('./sync-fsdp-strategy-map.cjs');
const msprof=require('./sync-msprof.cjs');
const {desktopAssets}=require('./package-demo.cjs');
const {fingerprint,WORKBENCH_INPUTS}=require(path.join(upstream,'tools/demo-source-fingerprint.cjs'));
function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'insight-demo-assets-'));
  t.after(()=>{
    assert.ok(path.resolve(root).startsWith(path.resolve(os.tmpdir())+path.sep+'insight-demo-assets-'));
    fs.rmSync(root,{recursive:true,force:true});
  });
  const source=path.join(root,'mindspeed-config-mcp'),project=path.join(root,'InsightChat');
  const put=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);};
  for(const input of WORKBENCH_INPUTS){
    if(path.extname(input))put(path.join(source,input),'source\n');
    else put(path.join(source,input,'source.js'),'source\n');
  }
  fs.copyFileSync(path.join(upstream,'tools/demo-source-fingerprint.cjs'),path.join(source,'tools/demo-source-fingerprint.cjs'));
  for(const file of ['demo-assets-common.cjs','demo-assets.cjs','sync-constraint-lens.cjs','sync-mindspeed-pages.cjs','sync-msmodeling.cjs','sync-fsdp-strategy-map.cjs','sync-msprof.cjs','package-demo.cjs']){
    put(path.join(project,'tools',file),fs.readFileSync(path.join(__dirname,file)));
  }
  put(path.join(project,'demo/fsdp-webview-source.js'),fs.readFileSync(path.join(__dirname,'../demo/fsdp-webview-source.js')));
  for(const file of ['app/pages/chat.html','app/desktop-launcher.js','app/desktop-launcher.css',...desktopAssets]){
    const from=path.join(__dirname,'..',file),to=path.join(project,file);
    fs.mkdirSync(path.dirname(to),{recursive:true});
    fs.cpSync(from,to,{recursive:true});
  }
  for(const file of ['index.html','diagnosis.html','sample/capture.json','sample/replay.json','sample/details.json','src/main.js','src/render.js','src/diagnosis.js',
    'src/diagnosis.css','src/replay.js','src/flow-lanes.js','src/msds/tokens.css','src/msds/calculate.css','src/msds/chase.css','src/msds/buttons.css']){
    put(path.join(project,'timeline-kit',file),fs.readFileSync(path.join(__dirname,'../timeline-kit',file)));
  }
  put(path.join(project,'timeline-kit/original/asset-manifest.json'),' {"files":{"main":"./static/main.js"}}');
  put(path.join(project,'timeline-kit/original/index.html'),'<script src="./static/main.js"></script>');
  put(path.join(project,'timeline-kit/original/LICENSE'),'fixture license');
  put(path.join(project,'timeline-kit/original/static/main.js'),'fixture bundle');
  put(path.join(project,'timeline-kit/timeline.local.json'),'local session metadata');
  put(path.join(project,'timeline-kit/vendor/Timeline/index.html'),'local installation');
  const tabs=['worldsize-v2','heads','layers','compatibility','capacity'];
  const lens='mindspeed-constraint-lens/v1\n'+tabs.map(id=>`<button role="tab" data-case="${id}">${id}</button>\n'${id}':{question:'test question'}\n`).join('');
  put(path.join(source,'apps/web/prototypes/constraint-lens.html'),lens);
  const directory=path.join(project,'demo/vendor/mindspeed');
  const html='<!doctype html><p>mindspeed-config-demo/v1</p>\n';
  put(path.join(directory,'index.html'),html);
  put(path.join(directory,'manifest.json'),JSON.stringify({execution_mode:'browser-local-config-core',mcp_protocol_endpoint:false,
    sha256:hash(html),source_snapshot:fingerprint(source)}));
  put(path.join(directory,'SHA256SUMS'),hash(html)+'  index.html\n');
  put(path.join(directory,'README.md'),'fixture');put(path.join(directory,'.nojekyll'),'');
  put(path.join(project,'src/pic/icon/demo.svg'),'<svg/>');
  const modeling=path.join(root,'AI-Development-Toolchain');
  const modelingPage=path.join(modeling,'msModeling/部署方案评估.html');
  const strategyPage=path.join(modeling,strategyFile);
  for(const file of [...modelingFiles,...msprof.files])put(path.join(modeling,file),'fixture\n');
  put(path.join(modeling,msprof.lab),`<html><head></head><body><div class="body-grid"><div class="controls">
    <header id="controls-header"><div>采集配置</div><button id="reset"></button></header>
    <button data-config-view="scene">场景化配置</button><button data-config-view="manual">手动配置</button>
    <button id="config-tab-ai" data-config-view="ai">AI帮配</button>
    <div id="config-view-ai"><section>AI 帮配</section></div>
    <details class="scene"></details></div>
    <section class="command-panel">可选采集方案</section><aside class="preview">成本与产物大小预估</aside></div>
    <script>
const aiExamples={framework:{},lightweight:{},evidence:{}};
const aiDemo={};
function applyAiExample(key){
 const example=aiExamples[key];workflow.mode='capture';codeMethod=example.method;
 aiDemo.applied={key};update();
}
let configView='scene';
    </script></body></html>`);
  const page='<html><head></head><body><header class="flow-header"></header><button id="download-plan">Export</button><script>function plan(){}</script><script src="prototype-flow.js"></script></body></html>';
  put(modelingPage,page);
  put(path.join(modeling,'msModeling/硬件画像.html'),page);
  put(strategyPage,`<!doctype html><html><head></head><body><script>
function capacityAction(showApply) {
 const action=showApply?'':' data-optimize-first';
 return '<footer class="live-capacity-actions"><button type="button" class="msds-button live-capacity-apply"'+action+'>'+(showApply?'应用方案':'一键寻优')+'</button></footer>';
}
class StrategyLab {
 evaluateModel({capacity,safety,loadScale,exact,devices,pp,tp,cp,structureFallback}){
  const {rules,checkpoint}=fineCompiledDraft();
 }
 get canCompare(){return true;}
}
function readEditorStructure(reset=false, inspection=inspectModelStructure()) {
  const structure=inspection;
  lab.setModelStructure(structure,reset,modelStrategy.value);
  return structure;
}
function launchAssessment(recordHistory=true){
  const structure=readEditorStructure(false,inspection);
  jobValidation.hidden=true;
  return switchWorkspace('evaluate',()=>lab.evaluateModel({capacity,safety,loadScale,exact,devices,pp,tp,cp,structureFallback}),recordHistory);
}
function onClick(t){
 if(t.dataset.step!==void 0){this.goToStep(Number(t.dataset.step));return;}
}
function switchWorkspace(hash,recordHistory=true){
 history.pushState(null,'',hash);
 if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  return document.startViewTransition(() => {});
 }
}
if(location.hash==='#strategy-simulation')launchAssessment(false);
const strategyToolbar = document.querySelector('.strategy-toolbar');
faqDialog.addEventListener('close', () => faqToggle.focus({preventScroll: true}));
</script></body></html>`);
  const env={...process.env,MINDSPEED_CONFIG_MCP_ROOT:source,AI_DEVELOPMENT_TOOLCHAIN_ROOT:modeling};
  const run=(script,...args)=>spawnSync(process.execPath,[path.join(project,'tools',script),...args],{
    cwd:project,env,encoding:'utf8'});
  assert.equal(run('demo-assets.cjs').status,0);
  return {source,project,directory,modelingPage,strategyPage,env,put,run};
}
test('source fingerprint follows edits, additions, deletions and ignores checkout newlines',t=>{
  const f=fixture(t),before=fingerprint(f.source).sha256;
  const file=path.join(f.source,'apps/mcp-server/ui/src/source.js');
  fs.writeFileSync(file,'source\r\n');assert.equal(fingerprint(f.source).sha256,before);
  fs.writeFileSync(file,'edited\n');assert.notEqual(fingerprint(f.source).sha256,before);
  fs.writeFileSync(file,'source\n');assert.equal(fingerprint(f.source).sha256,before);
  fs.writeFileSync(path.join(path.dirname(file),'new.js'),'new');assert.notEqual(fingerprint(f.source).sha256,before);
  fs.unlinkSync(file);assert.notEqual(fingerprint(f.source).sha256,before);
});
test('self-consistent old package is still rejected after source changes',t=>{
  const f=fixture(t);verifyPackage(f.directory,fingerprint(f.source));
  fs.appendFileSync(path.join(f.source,'apps/mcp-server/ui/src/source.js'),'new UI');
  assert.throws(()=>verifyPackage(f.directory,fingerprint(f.source)),/stale/);
});
test('corrupted HTML and missing assets cannot pass verification',t=>{
  const f=fixture(t);
  fs.appendFileSync(path.join(f.directory,'index.html'),'tampered');
  assert.throws(()=>verifyPackage(f.directory,fingerprint(f.source)),/checksum/);
  assert.notEqual(f.run('demo-assets.cjs','--check').status,0);
  fs.writeFileSync(path.join(f.directory,'index.html'),'<!doctype html><p>mindspeed-config-demo/v1</p>\n');
  fs.unlinkSync(path.join(f.directory,'README.md'));
  assert.throws(()=>verifyPackage(f.directory,fingerprint(f.source)),/Missing workbench asset/);
});
test('publish gate accepts fresh snapshots and refuses both kinds of stale input without overwriting output',t=>{
  const f=fixture(t);
  assert.equal(f.run('demo-assets.cjs','--check').status,0);
  const packageResult=f.run('package-demo.cjs');assert.equal(packageResult.status,0,packageResult.stderr);
  for(const file of ['app/pages/chat.html','app/desktop-launcher.js','app/desktop-launcher.css']){
    assert.ok(fs.existsSync(path.join(f.project,'dist/demo-pages',file)));
  }
  const notepadIcon='src/pic/Windows_Notepad_icon.png';
  assert.deepEqual(fs.readFileSync(path.join(f.project,'dist/demo-pages',notepadIcon)),
    fs.readFileSync(path.join(f.project,notepadIcon)));
  const timeline=path.join(f.project,'dist/demo-pages/timeline-kit');
  for(const file of ['index.html','diagnosis.html','sample/capture.json','sample/replay.json','sample/details.json','src/replay.js','src/flow-lanes.js',
    'original/index.html','original/static/main.js','original/LICENSE'])assert.ok(fs.existsSync(path.join(timeline,file)));
  for(const file of ['timeline.local.json','vendor','server.js'])assert.ok(!fs.existsSync(path.join(timeline,file)));
  const output=path.join(f.project,'dist/demo-pages/index.html');
  fs.writeFileSync(output,'previous valid package');
  fs.appendFileSync(path.join(f.source,'apps/web/prototypes/constraint-lens.html'),'\nchanged lens');
  assert.notEqual(f.run('package-demo.cjs').status,0);
  assert.equal(fs.readFileSync(output,'utf8'),'previous valid package');
  assert.equal(f.run('sync-constraint-lens.cjs').status,0);
  fs.appendFileSync(path.join(f.source,'packages/config-core/src/source.js'),'changed core');
  assert.notEqual(f.run('package-demo.cjs').status,0);
  assert.equal(fs.readFileSync(output,'utf8'),'previous valid package');
});
test('missing upstream cannot be mistaken for an up-to-date snapshot',t=>{
  const f=fixture(t);
  fs.renameSync(path.join(f.source,'apps/mcp-server/ui/src'),path.join(f.source,'apps/mcp-server/ui/missing'));
  assert.notEqual(f.run('demo-assets.cjs','--check').status,0);
});
test('msModeling assessment changes also invalidate the publish gate',t=>{
  const f=fixture(t);
  fs.appendFileSync(f.modelingPage,'\n<!-- Changed upstream -->');
  const result=f.run('package-demo.cjs');
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/msModeling/);
  assert.equal(f.run('demo-assets.cjs').status,0);
  assert.equal(f.run('demo-assets.cjs','--check').status,0);
});
test('FSDP source changes invalidate the package and sync refreshes the adapted snapshot',t=>{
  const f=fixture(t);
  const output=path.join(f.project,'demo/vendor/fsdp-strategy-map/index.html');
  const original=fs.readFileSync(f.strategyPage,'utf8');
  fs.writeFileSync(f.strategyPage,original.replace(/\n/g,'\r\n'));
  assert.equal(f.run('demo-assets.cjs','--check').status,0);
  fs.appendFileSync(f.strategyPage,'\n<!-- Changed FSDP strategy map -->');
  const stale=f.run('package-demo.cjs');
  assert.notEqual(stale.status,0);
  assert.match(stale.stderr,/FSDP/);
  assert.equal(f.run('demo-assets.cjs').status,0);
  const generated=fs.readFileSync(output,'utf8');
  assert.match(generated,/Changed FSDP strategy map/);
  assert.match(generated,/#model-form-panel\s*\{\s*position:\s*relative\b/);
  assert.match(generated,/insightchat:fsdp-plan/);
  assert.match(generated,/\.live-capacity-apply:not\(\[data-optimize-first\]\)/);
  // Only the completed reply requests a switch in the visible configuration frame.
  assert.match(generated,/location\.hash !== '#memory-modeling'/);
  assert.match(generated,/readEditorStructure\(false,inspection,!prepareOnly\)/);
  assert.match(generated,/if\(prepareOnly\)return [^;]+;\s*jobValidation.hidden=true;\s*return switchWorkspace\('evaluate'/);
  assert.match(generated,/'insightchat:fsdp-prepared',launchAssessment\(false,true\)/);
  assert.match(generated,/'insightchat:fsdp-compute'[\s\S]*await lab\.evaluateModel\(config\.inputs,config\.draft\)/);
  assert.match(generated,/'insightchat:fsdp-show'\)\s*\{\s*await launchAssessment\(\)/);
  assert.doesNotMatch(generated,/lab\.selectInitialRecommendation\(\)/);
  assert.equal(f.run('package-demo.cjs').status,0);
});
test('msProf verifies the embedded lab, calculation sources and view images before packaging',t=>{
  const f=fixture(t);
  const source=f.env.AI_DEVELOPMENT_TOOLCHAIN_ROOT;
  const folder=path.join(f.project,'demo/vendor/msprof');
  const html=fs.readFileSync(path.join(folder,path.basename(msprof.lab)),'utf8');
  assert.match(html,/>采集配置</);
  assert.deepEqual([...html.matchAll(/data-config-view="([^"]+)"/g)].map(match=>match[1]),['scene','manual']);
  assert.doesNotMatch(html,/config-view-ai|AI帮配|aiDemo/);
  assert.match(html,/function applyCaptureScenario\(key\)[\s\S]*codeMethod=example.method;[\s\S]*update\(\)/);
  assert.match(html,/msprof-webview\.css/);
  assert.match(html,/msprof-webview\.js/);
  fs.appendFileSync(path.join(source,'msProf/capture-volume.js'),'// changed estimate\n');
  const stale=f.run('package-demo.cjs');
  assert.notEqual(stale.status,0);
  assert.match(stale.stderr,/msProf.*capture-volume\.js/);
  assert.equal(f.run('demo-assets.cjs').status,0);
  assert.equal(f.run('demo-assets.cjs','--check').status,0);
  fs.unlinkSync(path.join(folder,'pic/通信.png'));
  assert.notEqual(f.run('demo-assets.cjs','--check').status,0);
  fs.writeFileSync(path.join(source,msprof.lab),'<html></html>');
  assert.match(f.run('demo-assets.cjs').stderr,/msProf 嵌入接口/);
});
test('constraint snapshot remains valid across Windows and Linux source checkouts',t=>{
  const f=fixture(t),file=path.join(f.source,'apps/web/prototypes/constraint-lens.html');
  const original=fs.readFileSync(file,'utf8');
  fs.writeFileSync(file,original.replace(/\n/g,'\r\n'));
  assert.equal(f.run('sync-constraint-lens.cjs').status,0);
  fs.writeFileSync(file,original);
  const check=f.run('sync-constraint-lens.cjs','--check');
  assert.equal(check.status,0,check.stderr);
});
test('parallel sync commands serialize and leave verified snapshots',async t=>{
  const f=fixture(t),{spawn}=require('node:child_process');
  const start=()=>new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[path.join(f.project,'tools/demo-assets.cjs')],{
      cwd:f.project,env:f.env,stdio:'ignore'});
    child.on('error',reject);child.on('exit',resolve);
  });
  assert.deepEqual(await Promise.all([start(),start()]),[0,0]);
  assert.equal(f.run('demo-assets.cjs','--check').status,0);
});
test('watcher updates a changed source page and repairs modified target HTML',async t=>{
  const f=fixture(t),{spawn}=require('node:child_process');
  const child=spawn(process.execPath,[path.join(f.project,'tools/demo-assets.cjs'),'--watch'],{
    cwd:f.project,env:f.env,stdio:['pipe','pipe','pipe']});
  t.after(()=>{child.stdin.end();child.kill();});
  let log='';child.stdout.on('data',chunk=>{log+=chunk;});child.stderr.on('data',chunk=>{log+=chunk;});
  const until=async predicate=>{
    const deadline=Date.now()+12000;
    while(!predicate()){
      assert.ok(Date.now()<deadline,log);
      await new Promise(resolve=>setTimeout(resolve,100));
    }
  };
  await until(()=>log.includes('Watching upstream pages'));
  const source=path.join(f.source,'apps/web/prototypes/constraint-lens.html');
  const target=path.join(f.project,'demo/vendor/constraint-lens/index.html');
  fs.appendFileSync(source,'\nnew upstream styling');
  await until(()=>fs.readFileSync(target,'utf8').endsWith('new upstream styling'));
  fs.appendFileSync(target,'\nmanual edit');
  await until(()=>fs.readFileSync(target,'utf8')===fs.readFileSync(source,'utf8'));
  const strategyTarget=path.join(f.project,'demo/vendor/fsdp-strategy-map/index.html');
  fs.appendFileSync(f.strategyPage,'\n<!-- New strategy layout -->');
  await until(()=>fs.readFileSync(strategyTarget,'utf8').includes('New strategy layout'));
  const adapter=path.join(f.project,'demo/fsdp-webview-source.js');
  fs.writeFileSync(adapter,fs.readFileSync(adapter,'utf8').replace('insightchat:fsdp-show','insightchat:fsdp-show-updated'));
  await until(()=>fs.readFileSync(strategyTarget,'utf8').includes('insightchat:fsdp-show-updated'));
  child.stdin.end();child.kill();
  await new Promise(resolve=>child.once('exit',resolve));
});
