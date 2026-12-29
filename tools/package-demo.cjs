/* Publishing is deliberately read-only with respect to the snapshots. */
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('./demo-assets-common.cjs');
const {verify}=require('./demo-assets.cjs');
const desktopAssets=[
  'src/pic/Windows_Notepad_icon.png','src/pic/chrome.webp','src/pic/wallpaper.jpg','src/pic/wallpaper-light.jpg',
  'src/pic/wallpaper-purple.png','src/pic/screenimage.png','src/pic/visual upgrade',
  'release-scroll-msinsight.html','v15-report-modules-pto.html','v15-report-modules-pto.css',
  'assets/pto-design-system',
];
const timelineFiles=[
  'index.html','diagnosis.html','sample/capture.json','sample/replay.json','sample/details.json',
  'src/main.js','src/render.js','src/diagnosis.js','src/diagnosis.css','src/replay.js','src/flow-lanes.js',
  'src/msds/tokens.css','src/msds/calculate.css','src/msds/chase.css','src/msds/buttons.css',
];
async function pack(){
  await verify(); // Fail before touching the output if any snapshot is stale.
  for(const file of ['app/pages/chat.html','app/desktop-launcher.js','app/desktop-launcher.css',...desktopAssets]){
    fs.statSync(path.join(root,file));
  }
  const timeline=path.join(root,'timeline-kit');
  const timelineAssets=timelineFiles.map(file=>[file,fs.readFileSync(path.join(timeline,file))]);
  const replay=JSON.parse(timelineAssets.find(([file])=>file==='sample/replay.json')[1]);
  const details=JSON.parse(timelineAssets.find(([file])=>file==='sample/details.json')[1]);
  const ranks=replay.config.importResult.result.map(card=>card.cardName).sort().join(',');
  if(ranks!=='0,1,2,3'||replay.cards.length!==4)throw new Error('The public Timeline replay must contain all four training ranks');
  for(const {cardId} of replay.cards){
    const rank=details[cardId];
    if(!rank?.dispatch?.length||!rank.pairs?.length||!rank.overall?.data?.length)throw new Error('Missing Timeline details for '+cardId);
  }
  const bundle=path.join(timeline,'original');
  const manifest=JSON.parse(fs.readFileSync(path.join(bundle,'asset-manifest.json'),'utf8'));
  for(const file of ['index.html','LICENSE',...Object.values(manifest.files)]){
    if(!fs.statSync(path.join(bundle,file)).isFile())throw new Error(`Missing native Timeline file: ${file}`);
  }
  const output=path.join(root,'dist/demo-pages');
  if(fs.existsSync(output)){
    // A fixed, checked path: never remove user-selected output directories.
    if(path.resolve(output)!==path.resolve(root,'dist/demo-pages'))throw new Error('Invalid output path');
    fs.rmSync(output,{recursive:true,force:true});
  }
  fs.mkdirSync(output,{recursive:true});
  fs.cpSync(path.join(root,'demo'),path.join(output,'demo'),{recursive:true,
    filter:file=>!fs.statSync(file).isFile()||!file.endsWith('.cjs')});
  fs.cpSync(path.join(root,'src/pic/icon'),path.join(output,'src/pic/icon'),{recursive:true});
  fs.cpSync(path.join(root,'app'),path.join(output,'app'),{recursive:true,
    filter:file=>file!==path.join(root,'app','archive')});
  for(const file of desktopAssets){
    const destination=path.join(output,file);
    fs.mkdirSync(path.dirname(destination),{recursive:true});
    fs.cpSync(path.join(root,file),destination,{recursive:true});
  }
  for(const [file,content] of timelineAssets){
    const destination=path.join(output,'timeline-kit',file);
    fs.mkdirSync(path.dirname(destination),{recursive:true});
    fs.writeFileSync(destination,content);
  }
  fs.cpSync(bundle,path.join(output,'timeline-kit','original'),{recursive:true});
  fs.writeFileSync(path.join(output,'index.html'),'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=demo/"><a href="demo/">Open demo</a>\n');
  fs.writeFileSync(path.join(output,'.nojekyll'),'');
  console.log('Verified static demo package: '+output);
  return output;
}
module.exports={pack,desktopAssets};
if(require.main===module)pack().catch(error=>{console.error(error.message);process.exitCode=1;});
