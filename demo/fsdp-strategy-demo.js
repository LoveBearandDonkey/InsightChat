/* Scripted conversation for the strategy map's built-in FSDP Turbo case. */
window.MS_FSDP_DEMO = (() => {
  const title = 'FSDP Turbo 策略地图';
  const url = 'https://lovebearanddonkey.github.io/AI-Development-Toolchain/FSDP%20Turbo/01-%E7%AD%96%E7%95%A5%E5%9C%B0%E5%9B%BE.html';
  const question = '我有一个 FSDP Turbo 的 24 层 MoE 训练任务，在 8 张 64 GiB 卡上运行，每卡预留 4 GiB。保持模型、批量和序列长度，怎么把最坏 Rank 的峰值压到 60 GiB 以内，同时尽量减少步时开销？请比较局部重计算、局部 Swap 和混合方案。';
  const introduction = '按每卡 64 GiB、预留 4 GiB 计算，可用显存预算是 60 GiB。策略地图在同一 24 层、8 Rank 案例上模拟激活驻留与整步耗时。全保留基线的设备峰值为 63.00 GiB，比预算高 3.00 GiB，预计整步 100.00 ms。以下模块采用策略地图从 L0 开始的层号。';
  const sections = [
    { title: '先定位峰值', body: '全保留基线里，参数、优化器状态和运行时开销与若干层仍待反向使用的激活叠加。候选范围围绕 Rank 2 和 Rank 3 的峰值窗口展开。每释放一组激活，峰值时刻和最坏 Rank 都可能变化。判断是否达标时，应重新比较 8 个 Rank 的设备峰值，并同时看相应主机的总内存。' },
    { title: '方案一 · 局部重计算', body: '在前向中释放下面模块的激活，在反向消费点重建。该候选预计节省 3.08 GiB，整步增加 3.55 ms。处理范围涉及七个模块，特别是 Rank 3 的两层 LayerNorm，单个模块的节省量小，组合起来才足以接近预算。最坏 Rank 3 仅剩约 0.08 GiB 预算余量，训练短跑时要观察分配抖动是否会越过预算线。', rules: [
      ['Rank 2 · L6 重计算', 'model.layers.6.attention', 'model.layers.6.moe'],
      ['Rank 3 · L9 重计算', 'model.layers.9.attention', 'model.layers.9.input_layernorm', 'model.layers.9.post_attention_layernorm'],
      ['Rank 3 · L10 重计算', 'model.layers.10.input_layernorm', 'model.layers.10.post_attention_layernorm'],
    ] },
    { title: '方案二 · 局部 Swap', body: '对 Attention 和 MoE 的四个激活做换出和预取，整步预计增加 5.90 ms。设备峰值降到 58.88 GiB，容量余量约为 1.13 GiB。换出会增加主机侧驻留量，预取若跨过反向的消费点，会把拷贝等待推上关键路径。应分别查看 Rank 2 和 Rank 3 的时间线，检查 Attention 的回迁是否挤占集合通信窗口，以及与其他 Rank 共用主机时的总峰值。', rules: [
      ['Rank 2 · L6 与 L7 Swap', 'model.layers.6.attention', 'model.layers.7.moe'],
      ['Rank 3 · L9 与 L10 Swap', 'model.layers.9.attention', 'model.layers.10.moe'],
    ] },
    { title: '方案三 · 重计算与 Swap 混合', body: '在相同的四个模块上按代价分配动作。L6 和 L9 的 Attention 在案例里补算较便宜，重计算后可以减少回迁需求。L7 和 L10 的 MoE 保留 Swap，避开代价更高的补算。这个组合把最坏峰值压到 58.63 GiB，整步只增加 1.10 ms，最坏 Rank 从原先的热点转到 Rank 0。即使 Rank 0 没有改模块，它的原有峰值仍会限制整个作业的预算余量。', rules: [
      ['Rank 2 · L6 重计算', 'model.layers.6.attention'],
      ['Rank 2 · L7 Swap', 'model.layers.7.moe'],
      ['Rank 3 · L9 重计算', 'model.layers.9.attention'],
      ['Rank 3 · L10 Swap', 'model.layers.10.moe'],
    ] },
  ];
  const headers = ['方案', '峰值 GiB', '节省 GiB', '整步 ms', '增加 ms'];
  const rows = [
    ['全保留基线', '63.00', '—', '100.00', '—'],
    ['局部重计算', '59.92', '3.08', '103.55', '+3.55'],
    ['局部 Swap', '58.88', '4.13', '105.90', '+5.90'],
    ['混合', '58.63', '4.38', '101.10', '+1.10'],
  ];
  const closing = [
    ['如何选', '在同一预算下，混合方案有约 1.38 GiB 的最坏 Rank 余量，步时增加也是三个候选中最少的，适合优先复验。主机容量紧张时，可同时保留局部重计算作为备选，重点确认它只有约 0.08 GiB 的预算余量能否覆盖真实运行波动。局部 Swap 则用来隔离搬运成本，复验时应单独记录换出、预取与等待。'],
    ['如何复验', '保持模型、全局批量、序列长度、精度设置和数据顺序一致。先用全保留基线记录各 Rank 的显存峰值和整步耗时，再按候选模块逐项应用，使用相同的预热和采样窗口，记录峰值时刻的驻留张量、主机内存、Swap 等待和 loss。若显存越过 60 GiB、整步耗时超出预期或 loss 发生异常偏移，回退到已验证配置，再核对模块范围和预取时点。'],
    ['在图上核对范围', '点击推荐卡，对照高亮模块和容量曲线，再切换 Rank 检查峰值与余量。点击「自定义」后可切换重计算或 Swap，并在画布中点选或拖选模块。选好范围后点击「应用方案」，把当前范围和预估指标带回 VS Code 聊天框。'],
  ];

  function answer(esc) {
    const comparison = '以下为合成案例预估。设备峰值取所有 Rank 的最大值，节省量和额外步时均相对全保留基线，数值各自四舍五入。';
    const table = `<div class="chat-table-scroll" role="region" aria-label="显存收益和步时开销" tabindex="0"><table><thead><tr>${headers.map(label => `<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name, ...values]) => `<tr><th scope="row">${esc(name)}</th>${values.map(value => `<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const markdownTable = [headers, [':---', '---:', '---:', '---:', '---:'], ...rows].map(row => `| ${row.join(' | ')} |`).join('\n');
    const label = `打开 ${title}`;
    return {
      html: `<p>${esc(introduction)}</p>` + sections.map(({title, body, rules}) =>
        `<p><strong>${esc(title)}。</strong>${esc(body)}</p>` + (rules ? `<ul>${rules.map(([action, ...modules]) => `<li>${esc(action)}<br>${modules.map(module => `<code>${esc(module)}</code>`).join('、')}</li>`).join('')}</ul>` : '')).join('') +
        `<p>${esc(comparison)}</p>${table}` + closing.map(([heading, body]) => `<p><strong>${esc(heading)}。</strong>${esc(body)}</p>`).join('') +
        `<p><a href="${url}" data-action="fsdp-map" aria-controls="editorContent"><span class="codicon codicon-link" aria-hidden="true"></span>${esc(label)}</a></p>`,
      copyText: [introduction, ...sections.map(({title, body, rules}) => `**${title}。**${body}` + (rules ? '\n\n' + rules.map(([action, ...modules]) => `- ${action}：${modules.map(module => `\`${module}\``).join('、')}`).join('\n') : '')),
        comparison, markdownTable, ...closing.map(([heading, body]) => `**${heading}。**${body}`), `[${label}](${url})`].join('\n\n'),
    };
  }

  const policyNames = { recompute: '局部重计算', swap: '局部 Swap', keep: '保留' };
  const planStart = '请按 FSDP Turbo 策略地图选中的';
  function formatPlan(plan) {
    const policies = Object.entries(policyNames).flatMap(([policy, label]) => {
      const modules = plan.rules.filter(rule => rule.policy === policy)
        .map(rule => `${rule.path || rule.target}${Number.isInteger(rule.rank) ? `（Rank ${rule.rank}）` : ''}`);
      return modules.length ? [`- ${label}：${modules.join('、')}`] : [];
    });
    const budget = `${plan.budget.total} GiB/卡，预留 ${plan.budget.reserve} GiB，可用 ${plan.budget.available} GiB/卡`;
    const step = Number.isFinite(plan.stepMs) ? `，预计整步 ${plan.stepMs.toFixed(2)} ms` : '';
    const peak = `最坏 Rank ${plan.rank} 的峰值 ${plan.peakGiB.toFixed(2)} GiB${step}，${plan.feasible ? '设备和主机均满足容量约束' : '存在设备或主机容量超限'}`;
    const checkpoint = plan.checkpoint ? `\n\nCheckpoint 与算子缓存配置\n\`\`\`json\n${JSON.stringify(plan.checkpoint, null, 2)}\n\`\`\`` : '';
    return `${planStart}「${plan.name}」生成配置变更建议和短跑复验计划。\n案例 ${plan.caseId}，后端 ${plan.backend}，预算 ${budget}。\n\n策略范围\n${policies.join('\n') || '- 保留原有激活策略'}${checkpoint}\n\n${plan.dataLevel === 'synthetic' ? '合成案例预估' : '当前案例评估'}显示，${peak}。请保持模型、批量、序列长度和数值策略，复验各 Rank 的显存峰值、主机内存、步时和 loss，并给出回退条件。`;
  }

  return { title, question, answer, formatPlan,
    isQuestion: value => value.includes(question) || (/FSDP\s*Turbo/i.test(value) && /显存|寻优|重计算|Swap/i.test(value)),
    isPlan: value => value.includes(planStart) };
})();
