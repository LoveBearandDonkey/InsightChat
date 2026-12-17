/* Publishing is deliberately read-only with respect to the snapshots. */
const fs=require('node:fs');
const path=require('node:path');
const {root}=require('./demo-assets-common.cjs');
const {verify}=require('./demo-assets.cjs');
const timelineFiles=[
  'index.html','diagnosis.html','sample/capture.json',
  'src/main.js','src/render.js','src/diagnosis.js','src/diagnosis.css','src/static-timeline.js',
  'src/msds/tokens.css','src/msds/calculate.css','src/msds/chase.css','src/msds/buttons.css',
];
async function pack(){
  await verify(); // Fail before touching the output if any snapshot is stale.
  const timeline=path.join(root,'timeline-kit');
  const timelineAssets=timelineFiles.map(file=>[file,fs.readFileSync(path.join(timeline,file))]);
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
  fs.mkdirSync(path.join(output,'app'));
  for(const file of ['code-change.js','code-change.css','preview-toggle.css'])fs.copyFileSync(path.join(root,'app',file),path.join(output,'app',file));
  for(const [file,content] of timelineAssets){
    const destination=path.join(output,'timeline-kit',file);
    fs.mkdirSync(path.dirname(destination),{recursive:true});
    fs.writeFileSync(destination,content);
  }
  fs.writeFileSync(path.join(output,'index.html'),'<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=demo/"><a href="demo/">Open demo</a>\n');
  fs.writeFileSync(path.join(output,'.nojekyll'),'');
  console.log('Verified static demo package: '+output);
  return output;
}
module.exports={pack};
if(require.main===module)pack().catch(error=>{console.error(error.message);process.exitCode=1;});
