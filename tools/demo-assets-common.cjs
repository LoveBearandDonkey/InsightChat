const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const toolchain=path.resolve(process.env.AI_DEVELOPMENT_TOOLCHAIN_ROOT||path.join(root,'../AI-Development-Toolchain'));
const upstream=path.resolve(process.env.MINDSPEED_CONFIG_MCP_ROOT||path.join(root,'../mindspeed-config-mcp'));
const hash=value=>createHash('sha256').update(value).digest('hex');
const normalizedHash=value=>hash(value.toString('utf8').replace(/\r\n/g,'\n'));
const json=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
function sourceFingerprint(){
  const helper=path.join(upstream,'tools/demo-source-fingerprint.cjs');
  delete require.cache[require.resolve(helper)];
  const {fingerprint}=require(helper);
  return fingerprint(upstream);
}
// Match text across Windows and Linux checkouts, keeping binary assets byte-exact.
function toolchainSnapshot(name, output, assets) {
  const normalize = (file, data) => /\.(html|css|js|svg)$|\/LICENSE$/.test(file)
    ? data.toString('utf8').replace(/\r\n/g, '\n') : data;
  function inspect() {
    return assets().map(([file, content]) => {
      const target = path.join(output, file);
      // Trim indentation on empty lines when generating pages. Keep the check
      // against the on-disk snapshot strict, including any added whitespace.
      const source = normalize(file, content);
      const data = /\.(html|js)$/.test(file) ? source.replace(/^[ \t]+$/gm, '') : source;
      const digest = hash(data);
      let matches = false;
      try { matches = digest === hash(normalize(file, fs.readFileSync(target))); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      return {file, target, data, digest, matches};
    });
  }
  return {
    sync(check = false) {
      for (const {file, target, data, matches} of inspect()) {
        if (matches) continue;
        if (check) throw new Error(name + ' 快照需要同步：' + file);
        fs.mkdirSync(path.dirname(target), {recursive:true});
        fs.writeFileSync(target, data);
      }
    },
    signature: () => inspect().map(({file, digest, matches}) => [file, digest, matches]),
  };
}
module.exports={root,upstream,hash,normalizedHash,json,sourceFingerprint,toolchain,toolchainSnapshot};
