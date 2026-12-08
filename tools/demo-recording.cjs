const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");

const repository = path.resolve(__dirname, "..");
const sharedRepository = process.env.DEMO_RECORDING_ROOT || path.resolve(repository, "..", "demo-recording");
const recorder = path.join(path.resolve(sharedRepository), "record.cjs");

async function resolveLocalUrl(file) {
  const relative = path.relative(repository, file);
  if (!relative.toLowerCase().startsWith("demo" + path.sep)) return undefined;

  // The standard preview entry point syncs and watches InsightChat's generated demo assets.
  const url = "http://127.0.0.1:2027/" + relative.split(path.sep).map(encodeURIComponent).join("/");
  const serving = async () => (await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(1500) })).ok;
  if (await serving().catch(() => false)) return url;

  const logDir = path.join(process.env.LOCALAPPDATA, "InsightChat", "DemoRecording");
  fs.mkdirSync(logDir, { recursive: true });
  const logPath = path.join(logDir, "demo-preview.log");
  const log = fs.openSync(logPath, "w");
  const child = spawn(process.execPath, [path.join(repository, "demo", "server.cjs")], {
    cwd: repository, detached: true, windowsHide: true, stdio: ["ignore", log, log],
  });
  fs.closeSync(log);
  let previewError;
  child.on("error", (error) => { previewError = error; });
  child.unref();
  for (let attempt = 0; attempt < 90 && child.exitCode === null && !previewError; attempt++) {
    if (await serving().catch(() => false)) return url;
    await delay(500);
  }
  const details = previewError?.message || fs.readFileSync(logPath, "utf8").trim().split(/\r?\n/).slice(-4).join("\n");
  throw new Error(`Demo preview did not start. ${details}\nLog: ${logPath}`);
}

async function main() {
  if (!fs.existsSync(recorder)) {
    throw new Error(`Demo recorder not found at ${recorder}. Put the demo-recording repository next to InsightChat or set DEMO_RECORDING_ROOT.`);
  }
  await require(recorder).run({
    resolveLocalUrl,
    usage: 'Usage: npm run record:demo -- "<URL or HTML path>" [--size 1920x1080|screen-16:9]',
  });
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
