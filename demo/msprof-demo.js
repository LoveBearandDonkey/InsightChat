/* A scenario selects the initial collection settings. Its two panes share one session. */
window.MS_MSPROF_DEMO = (() => {
  const title = '性能采集实验台';
  const page = 'vendor/msprof/性能采集实验台.html';
  const views = {
    'msprof-framework': {label:'查看框架接入方案', url:page + '?scenario=framework#capture-plans'},
    'msprof-lightweight': {label:'查看轻量采集配置', url:page + '?scenario=lightweight#capture-config'},
    'msprof-evidence': {label:'查看通信与 Host 采集配置', url:page + '?scenario=evidence#capture-config'},
    'msprof-config': {label:'打开采集配置', url:page + '#capture-config'},
    'msprof-plans': {label:'查看可选采集方案', url:page + '#capture-plans'},
  };

  function reply(action, text, table = '') {
    const {label, url} = views[action];
    const link = `<a class="msds-link" href="${url}" data-action="${action}" aria-controls="editorWebviews"><span class="codicon codicon-link" aria-hidden="true"></span>${label}</a>`;
    return {
      html: `<p>${text}</p>${table}<p>${link}</p>`,
      copyText: [text, table && markdown, `[${label}](${new URL(url, document.baseURI).href})`].filter(Boolean).join('\n\n'),
    };
  }

  // Recorded from the lab's default CLI training scenario, one Rank for 10 seconds.
  const columns = ['采集策略', '性能开销', '原始数据'];
  const rows = [['轻量', '0.5%', '118 MB'], ['均衡', '3.2%', '288 MB'], ['详细', '4.6%', '298 MB']];
  const markdown = [columns, [':---', '---:', '---:'], ...rows].map(row => '| ' + row.join(' | ') + ' |').join('\n');
  const comparison = `<div class="chat-table-scroll" role="region" aria-label="采集成本预估" tabindex="0"><table>
    <thead><tr>${columns.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([name, cost, size]) => `<tr><th scope="row">${name}</th><td>${cost}</td><td>${size}</td></tr>`).join('')}</tbody>
  </table></div>`;
  const history = {
    id: 'msprof-capture', title: '性能采集与成本预估',
    rounds: [
      {
        question: '本地训练代码在 /home/user/projects/verl/train.py，启动脚本是 /home/user/projects/verl/run_train.sh，使用 verl 和 PyTorch＋昇腾适配插件。我想采一段稳定运行的性能数据，请帮我配置采集，并告诉我具体改哪里、怎么启动。',
        answer: () => reply('msprof-framework',
          '在 train.py 的训练循环里接入 torch_npu.profiler，每训练一步就调用一次 prof.step()，再用原来的 run_train.sh 启动。方案会跳过前 10 步、预热 1 步、采集 5 步，记录 CPU 和 NPU 活动，关闭堆栈和内存采集。我还没读取你的脚本，具体插入位置需要对照实际训练循环确认。'),
      },
      {
        question: '本地目录 /home/user/projects/verl/profiling/ 里有采集脚本 collect.sh 和上次的采集数据。当前这个配置，一开启 profiling 训练就明显变慢，采一次还有几个 GB。请结合目录里的配置和数据，帮我减少不必要的采集，只保留稳定阶段定位瓶颈需要的信息。堆栈等需要时再补。',
        answer: () => reply('msprof-lightweight',
          '我还没读取目录中的文件。可以先把 collect.sh 改成从第 10 秒开始采 3 秒，只保留 L0 和 AscendCL，关闭 Runtime、硬件指标、算子内存和 Host 采样。选用 db 格式，只下载解析数据。缩短窗口能减少数据量，实际训练开销还需要对照采集前后的单步耗时。'),
      },
      {
        question: '我想查 NPU 为什么在等、通信为什么慢，但上次采的数据没有通信页，也缺 Host 信息。这次该开哪些项，怎么确认采回来的数据够用？',
        answer: () => reply('msprof-evidence',
          '先检查上次的解析和导出日志，确认采集窗口覆盖了集合通信。如果需要重采，建议在第 10 到 20 秒开启 L1、Runtime、Host CPU 和内存采样，以及进程的 CPU、内存和 OS Runtime 采集。方案按 8 个 Rank 估算，输出 text 格式。采后逐个核对实际 Rank 和 Step，检查通信事件、Host 数据和解析日志。'),
      },
      {
        question: '我想用 msprof 看看训练慢在哪里。只采 1 个 Rank，跳过启动的前 10 秒，再采 10 秒。怎么选采集策略？',
        answer: () => reply('msprof-config',
          '建议先用「均衡」查看算子时间线和接口调用。如果想尽量减小对训练的影响，可以先用「轻量」。按通用 CLI 的模型训练场景估算，三档开销如下。', comparison),
      },
      {
        question: '先用均衡档。把原始数据和解析结果都下载到本地，要留多少空间？采集命令在哪里看？',
        answer: () => reply('msprof-plans',
          '预计下载约 749 MB，其中原始数据约 288 MB，解析结果约 461 MB。在「命令启动」里核对 collect.sh 中的启动命令和采集时间窗，再复制或下载脚本。修改配置后，预估和脚本会一起更新。'),
      },
    ],
  };
  return {title, views, history};
})();
