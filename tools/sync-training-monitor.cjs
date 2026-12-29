// Read the source only. Keep v2's controls and renderer, not the upstream case's step clock or warnings.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const esbuild = require('esbuild');
const entry = path.resolve(process.argv.slice(2).find(v=>!v.startsWith('--')) ||
  path.join(__dirname,'../../compute-graph-viewer-wzh/Profiling_Insight_and_Tool/training-run-twin-standalone/training-monitoring-v2.html'));
const output = path.join(__dirname,'../demo/training-monitor-source.js');
const hash = createHash('sha256');
function read(p){
  const s=fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n');
  hash.update(path.basename(p)).update(s);
  return s;
}
const doc=read(entry);
function fragment(start,stop){
  const i=doc.indexOf(start),j=doc.indexOf(stop,i);
  if(i<0||j<i||doc.indexOf(start,i+1)!==-1) throw Error('V2 layout changed at '+start);
  return doc.slice(i,j).replace(/<!--[\s\S]*?-->/g,'').replace(/>\s+</g,'><').trim();
}
function dependency(name){
  const rel='./'+name;
  if(!doc.includes('"'+rel+'"')) throw Error('Missing V2 dependency '+rel);
  return read(path.join(path.dirname(entry),rel));
}
const progress=fragment('<div class="wzh-timemachine-card wzh-tm-widget" id="progressTopbar"', '<div class="pto-ide-frame__window-actions"');
const graph=fragment('<section id="opvHost"', '<div id="modelLayerStage"');
const tabs=fragment('<div class="pto-ide-frame__terminal-tablist twin-dock-tablist"', '<button class="pto-ide-frame__window-action" id="bottomDockCloseBtn"');
for (const [source,marker] of [[graph,'id="deckStage"'],[progress,'id="progressThumb"'],[tabs,'data-dock-tab="feed"']]){
  if(!source.includes(marker)) throw Error('Missing monitor control '+marker);
}
const css=dependency('css/model-architecture-3d-deck-pattern.css').replaceAll(':root[data-theme=', '.dc-board-graph[data-theme=');
const renderer=dependency('js/model-architecture-3d-deck-pattern.js');
const themeWrite='document.documentElement.dataset.theme=state.theme';
if(!renderer.includes(themeWrite)) throw Error('V2 theme mapping has changed');
// Never mutate the IDE's theme. The renderer owns only the graph it mounts.
const body=renderer.replace(themeWrite,'root.parentElement.dataset.theme=state.theme');
const source=`(()=>{const lib={ResizeObserver:window.ResizeObserver};
  ((window)=>{${body}
  })(lib);
  window.MS_TRAINING_V2={...${JSON.stringify({progress,graph,tabs,css})},render:lib.PtoModelArchitecture3dDeck.render};
})();`;
const stamp=hash.digest('hex');
const js='/* Generated from training-monitoring-v2.html by tools/sync-training-monitor.cjs. SHA256 '+stamp+' */\n'+
  esbuild.transformSync(source,{minify:true,charset:'utf8',target:'es2022'}).code;
if(process.argv.includes('--check')){
  if(readOutput()!==js) throw Error('Refresh the V2 components with node tools/sync-training-monitor.cjs');
}else if(readOutput()!==js)fs.writeFileSync(output,js);
function readOutput(){return fs.existsSync(output)?fs.readFileSync(output,'utf8').replace(/\r\n/g,'\n'):'';}
console.log('Training monitor V2',stamp);
