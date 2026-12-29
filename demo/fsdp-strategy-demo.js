/* The welcome card, history and live conversation share the same two turns. */
window.MS_FSDP_DEMO = (() => {
  const title = '显存试算与策略寻优';
  const url = 'https://lovebearanddonkey.github.io/AI-Development-Toolchain/FSDP%20Turbo/01-%E7%AD%96%E7%95%A5%E5%9C%B0%E5%9B%BE.html';
  const openingQuestion = '按现在的模型配置在昇腾卡上训练，显存够不够？我想先试算一下，在哪儿可以试？';
  const question = '我有一个 24 层 MoE 训练任务，在 8 张 64 GiB 卡上运行，每卡预留 4 GiB。保持模型、批量和序列长度，怎么把最坏 Rank 的峰值压到 60 GiB 以内，同时尽量减少步时开销？请比较局部重计算、局部 Swap 和混合方案。';

  function openingAnswer() {
    const text = '可以先在「模型配置」里试算，不用占用昇腾卡。左侧可以选模型、填训练参数，中间的画布会显示模型结构。告诉我模型层数、卡数、每卡显存和要预留的空间，我来算哪张卡最吃紧。';
    return {
      html: `<p>${text}</p><p><a href="${url}#memory-modeling" data-action="fsdp-config" aria-controls="editorContent"><span class="codicon codicon-link" aria-hidden="true"></span>打开模型配置</a></p>`,
      copyText: `${text}\n\n[打开模型配置](${url}#memory-modeling)`,
    };
  }

  // Recorded values for the built-in history. New replies use the map's current assessment.
  const history = {
    budget: { total:64, reserve:4, available:60 },
    baseline: { name:'原始配置', rank:3, peakGiB:67.375, stepMs:100 },
    candidates: [
      { name:'局部 Swap', rank:2, peakGiB:59.7560625, stepMs:110.7, feasible:true },
      { name:'重计算与 Swap 混合', rank:2, peakGiB:59.16875, stepMs:111.9, feasible:true },
      { name:'局部重计算', rank:2, peakGiB:59.11875, stepMs:112.59, feasible:true },
    ],
  };
  const headers = ['方案', '峰值 GiB', '节省 GiB', '步时 ms', '增加 ms'];
  function answer(esc, summary = history) {
    const {budget, baseline, candidates} = summary;
    const fixed = value => value.toFixed(2);
    const difference = value => (value > 0 ? '+' : '') + fixed(value);
    const excess = baseline.peakGiB - budget.available;
    const margin = excess > 0 ? `超出 ${fixed(excess)} GiB` : `还剩 ${fixed(-excess)} GiB`;
    const introduction = `每卡可用 ${budget.available} GiB。按原配置试算，Rank ${baseline.rank} 的显存峰值最高，预计为 ${fixed(baseline.peakGiB)} GiB，${margin}。`;
    const rows = [
      [baseline.name, fixed(baseline.peakGiB), '—', fixed(baseline.stepMs), '—'],
      ...candidates.map(item => [item.name, fixed(item.peakGiB), fixed(baseline.peakGiB-item.peakGiB),
        fixed(item.stepMs), difference(item.stepMs-baseline.stepMs)]),
    ];
    const table = `<div class="chat-table-scroll" role="region" aria-label="显存收益和步时开销" tabindex="0"><table><thead><tr>${headers.map(label => `<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name, ...values]) => `<tr><th scope="row">${esc(name)}</th>${values.map(value => `<td>${esc(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const markdownTable = [headers, [':---', '---:', '---:', '---:', '---:'], ...rows].map(row => `| ${row.join(' | ')} |`).join('\n');
    const feasible = candidates.filter(item => item.feasible).sort((a,b) => a.stepMs-b.stepMs);
    const fastest = feasible[0];
    const safest = feasible.slice().sort((a,b) => a.peakGiB-b.peakGiB)[0];
    const headroom = item => fixed(budget.available-item.peakGiB);
    let recommendation = '目前没有同时满足设备和主机内存约束的方案，请检查预算和模块范围。';
    if (fastest) {
      recommendation = `满足容量约束的方案中，${fastest.name} 步时最短，显存余量为 ${headroom(fastest)} GiB。`;
      if (safest !== fastest) recommendation += `改用「${safest.name}」后，每步多用 ${fixed(safest.stepMs-fastest.stepMs)} ms，余量增至 ${headroom(safest)} GiB。`;
    }
    const details = candidates.map(item => {
      const groups = new Map();
      for (const {policy, path, rank} of item.rules || []) {
        const label = `Rank ${rank} · ${policyNames[policy] || policy}`;
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(path);
      }
      return {name:item.name, groups, text:`峰值出现在 Rank ${item.rank}，${item.feasible?'满足设备和主机容量约束':'存在容量超限'}。`};
    });
    const verification = '以上是仿真估算。点「一键寻优」可以对照高亮模块和显存曲线。应用方案后，先用相同负载短跑，核对各卡显存、主机内存、步时和 loss。';
    const link = '打开内存仿真';
    return {
      html: `<p>${esc(introduction)}</p>${table}<p>${esc(recommendation)}</p>` +
        `<details><summary>查看各方案的峰值与复验方法</summary>${details.map(({name, text, groups}) =>
          `<p><strong>${esc(name)}。</strong>${esc(text)}</p>` + [...groups].map(([label, paths]) =>
            `<p>${esc(label)}<br>${paths.map(path => `<code>${esc(path)}</code>`).join('、')}</p>`).join('')).join('')}<p>${verification}</p></details>` +
        `<p><a href="${url}#strategy-simulation" data-action="fsdp-map" aria-controls="editorContent"><span class="codicon codicon-link" aria-hidden="true"></span>${link}</a></p>`,
      copyText: [introduction, markdownTable, recommendation, ...details.map(({name, text, groups}) =>
        [`**${name}。**${text}`, ...[...groups].map(([label, paths]) => `- ${label}：${paths.join('、')}`)].join('\n')),
        verification, `[${link}](${url}#strategy-simulation)`].join('\n\n'),
    };
  }

  const policyNames = { recompute: '局部重计算', swap: '局部 Swap', keep: '保留' };
  const planStart = '请按策略地图选中的';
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
    return `${planStart}「${plan.name}」生成配置变更建议和短跑复验计划。\n案例 ${plan.caseId}，预算 ${budget}。\n\n策略范围\n${policies.join('\n') || '- 保留原有激活策略'}${checkpoint}\n\n${plan.dataLevel === 'synthetic' ? '合成案例预估' : '当前案例评估'}显示，${peak}。请保持模型、批量、序列长度和数值策略，复验各 Rank 的显存峰值、主机内存、步时和 loss，并给出回退条件。`;
  }

  return { title, url, openingQuestion, openingAnswer, question, answer, formatPlan,
    isOpening: value => value.includes(openingQuestion) || (/昇腾/.test(value) && /在哪|哪里|哪儿/.test(value) && /放得下|显存|试算/.test(value)),
    isQuestion: value => value.includes(question) || (/24\s*层\s*MoE/i.test(value) && /重计算|Swap/i.test(value)) || (/FSDP\s*Turbo/i.test(value) && /显存|寻优|重计算|Swap/i.test(value)),
    isPlan: value => value.includes(planStart) };
})();
