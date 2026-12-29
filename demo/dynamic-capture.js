/* One constructed training run, shared by the VS Code and msAgent hosts.
   The lab's Dynamic Attach sequence is replayed locally. No process is contacted. */
window.MS_DYNAMIC_CAPTURE = (() => {
  'use strict';
  const tab = '@capture-monitor';
  const id = 'dynamic-capture';
  const title = '动态采集 · 训练慢步排查';
  const thread = [];
  const target = 6000;
  const incident = 3980;
  const checkpoint = 3960;
  const directory = './prof_attach/level2';
  const batches = [
    {steps:[796, 814, 788, 804, 798], wait:18},
    {steps:[810, 796, 824, 800, 820], wait:19},
    {steps:[802, 814, 788, 806, 790], wait:21},
    {steps:[824, 964, 1176, 1248, 1188], wait:84},
  ];
  // Dynamic Attach starts after the alert. The first new shard contains the
  // level2 wait at 610657820–697022400 ns, independent of the earlier 84 ms.
  const samples = [
    [1090,86.365], [910,46], [810,22], [800,19], [810,21],
    [820,24], [800,18], [810,20], [800,19], [810,20],
  ].map(([stepMs,waitMs])=>({stepMs,waitMs}));
  const choices = {
    resume: '继续训练',
    restore: '停训并从断点续训',
    restart: '从头重训',
  };
  const firstPrompt = '八卡微调开始后帮我盯着每批性能。发现慢步先提醒我，别直接停训。';
  const alertPrompt = '不停训能补采什么？选哪些 PID？';
  const host = () => window.MS_DEMO;
  const visible = () => host().chatState().id === id;
  const question = text => {
    const node = document.createElement('p');
    node.textContent = text;
    return {role:'user',html:node.outerHTML};
  };
  const answer = html => ({role:'assistant',html});
  const number = n => n.toLocaleString('en-US');
  const sec = n => (n / 1000).toFixed(2);
  const mean = batch => batch.steps.reduce((a,b)=>a+b,0) / batch.steps.length;
  const range = i => `${checkpoint+i*5+1}–${checkpoint+(i+1)*5}`;
  const button = (action,label,primary=false) => `<button type="button" class="msds-button${primary?' msds-button--primary':''}" data-capture-run="${action}">${label}</button>`;
  const tools = html => `<div class="dc-ui dc-tools">${html}</div>`;
  const decisions = tools(Object.entries(choices).map(([key,label])=>button(key,label,key==='resume')).join(''));
  const launchControl = `<div class="dc-ui dc-launch"><span>八卡微调 · 分批监控<br>启动前启用动态采集，便于慢步出现时补采。</span>${button('launch','启动训练与采集',true)}</div>`;
  const history = {id, title, transcript:()=>thread};
  let view, refresh, timer, phase, step, batchCount, selected, plan, seconds, decision, proposal, alert, analysis, shard;
  const phaseNames = {starting:'准备采集', alert:'待确认', configure:'待确认', connecting:'连接中', recording:'采集中', flushing:'正在写盘', parsing:'正在解析', review:'已落盘', finishing:'已落盘', done:'已完成'};
  function reset(starting) {
    clearInterval(timer);
    phase = starting ? 'starting' : 'alert';
    step = starting ? 0 : incident;
    batchCount = starting ? 0 : batches.length;
    selected = batchCount - 1;
    seconds = 0;
    shard = 0;
    decision = '';
    plan = {duration:10, extra:false, host:true, container:false};
    proposal = analysis = null;
    thread.splice(0, thread.length, {...question(firstPrompt), historyTitle:title},
      answer(`<p>已启动八卡微调。启动前已设置 <code>PROFILING_MODE=dynamic</code>。训练大盘会对齐每批的步耗时和通信等待。</p>${tools(button('monitor','打开训练大盘'))}`));
    alert = answer(alertText);
    if (!starting) showAlert();
  }
  const alertText = '<p><strong>第 4 批出现慢步。</strong>平均每步从 0.80 秒升到 1.08 秒，Rank 2 的通信等待峰值从 21 ms 升到 84 ms。</p><p>目前只有汇总数据。趁训练还在跑，要动态补采下一段，保留现场吗？</p>';
  function showAlert() {
    phase = 'alert';
    alert.html += tools(button('propose','查看补采方案',true));
    thread.push(alert);
  }
  function update() {
    render();
    refresh(thread);
  }
  // Leave decisions on screen until explicitly confirmed. Playback advances only
  // during start-up, sampling and the final (accelerated) training segment.
  function runClock(tick) {
    clearInterval(timer);
    const start = performance.now();
    timer = setInterval(()=>{
      const previous = [phase,step,seconds];
      const finished = tick((performance.now()-start)/1000);
      if (!finished && phase===previous[0] && step===previous[1] && seconds===previous[2]) return;
      if (finished) clearInterval(timer);
      render();
      if (finished) refresh(thread);
    }, 250);
  }
  function openDashboard() {
    host().selectChatHistory(id);
    host().openWebview(tab);
  }
  function launch() {
    reset(true);
    openDashboard();
    render();
    runClock(time=>{
      batchCount = Math.min(4,Math.floor(time / 0.8));
      step = batchCount ? checkpoint + 5*batchCount : Math.round(checkpoint*time/0.8);
      selected = batchCount-1;
      if (batchCount === 4) { showAlert(); return true; }
    });
  }
  const count = () => plan.extra ? 8 : 4;
  const shardCount = () => Math.ceil(plan.duration/2);
  const pid = rank => (plan.container ? 28 : 4212) + rank;
  const source = () => plan.container ? '容器' : '宿主机';
  const data = () => 'HCCL 通信'+(plan.host?'、Host 调度':'');
  const summary = () => `Rank 0–${count()-1} · ${source()} PID ${pid(0)}–${pid(count()-1)} · ${data()} · ${plan.duration} 秒`;
  function option(key,label) {
    return `<label class="msds-checkbox"><input type="checkbox" class="msds-checkbox__input" data-setting="${key}"${plan[key]?' checked':''}>${label}</label>`;
  }
  function card() {
    const ranks = Array.from({length:count()},(_,i)=>`<span class="${i===2?'dc-focus':''}">R${i} <b>${pid(i)}</b></span>`).join('');
    return `<section class="dc-ui dc-card msds-panel" aria-label="动态采集确认">
      <header class="msds-panel__header"><strong class="msds-panel-title">动态采集</strong><span>Dynamic Attach</span></header>
      <div class="msds-panel__body">
        <div class="dc-row"><b>目标 PID · ${source()}</b>${option('container','用容器 PID')}</div>
        <div class="dc-pids" aria-live="polite">${ranks}</div>
        <div class="dc-checks">${option('extra','加采 Rank 4–7')}</div>
        <div class="dc-checks"><span>HCCL 通信（必采）</span>${option('host','Host 调度')}</div>
        <fieldset class="msds-choice-block"><legend>采集窗口</legend><div class="msds-choice-block__options">${[5,10,20].map(n=>`<label class="msds-choice-block__option"><input type="radio" name="capture-seconds" value="${n}"${plan.duration===n?' checked':''}>${n} 秒</label>`).join('')}</div></fieldset>
        <div class="dc-row"><span>${count()} 个进程 · ${shardCount()} 批分片</span>${button('collect','立即补采',true)}</div>
      </div>
    </section>`;
  }
  const explanation = '<p>动态采集能记录接下来的通信和 Host 调度。Rank 2 是宿主机 PID 4214，建议同采 Rank 0、1、3，对齐四卡到达时间。</p>';
  function propose(prompt=alertPrompt) {
    if (phase !== 'alert') return;
    phase = 'configure';
    alert.html = alertText;
    proposal = answer(explanation+card());
    thread.push(question(prompt), proposal);
    update();
  }
  function changePlan(control) {
    if (phase !== 'configure') return;
    if (control.type === 'radio') plan.duration = Number(control.value);
    else plan[control.dataset.setting] = control.checked;
    proposal.html = explanation+card();
    // Keep the input node and keyboard focus while updating dependent fields.
    const current = control.closest('.dc-card');
    const template = document.createElement('template');
    template.innerHTML = proposal.html;
    for (const selector of ['.dc-row b','.dc-pids','.dc-row:last-child span']) {
      current.querySelector(selector).innerHTML = template.content.querySelector(selector).innerHTML;
    }
    render();
  }
  function collect() {
    if (phase !== 'configure') return;
    phase = 'connecting';
    proposal.html = explanation+`<p><strong>已确认补采</strong><br>${summary()}</p>`;
    thread.push(question(`立即补采 ${plan.duration} 秒，训练继续。`),
      answer(`<p>正在连接 ${count()} 个用卡进程。每 2 秒写入一批分片，全部到齐后我会立即分析。</p>${tools(button('monitor','查看采集进度'))}`));
    update();
    runClock(time=>{
      const elapsed = time - 0.75;
      seconds = Math.max(0,Math.min(plan.duration,Math.floor(elapsed)));
      step = incident+Math.min(plan.duration+2,Math.floor(time));
      if (elapsed < 0) return;
      if (elapsed < plan.duration) phase = 'recording';
      else if (elapsed < plan.duration+1) phase = 'flushing';
      else if (elapsed < plan.duration+1.75) phase = 'parsing';
      else {
        phase = 'review';
        const windowSamples = samples.slice(0,shardCount());
        const peak = windowSamples.reduce((a,b)=>a.waitMs>b.waitMs?a:b);
        shard = windowSamples.indexOf(peak);
        const hostFinding = plan.host ? 'Host 记录未见 Rank 2 下发滞后。' : '未采 Host，无法判断下发是否滞后。';
        analysis = answer(`<p><strong>第 ${shard+1} 批补采分片复现了慢步。</strong>Rank 2 的 Notify_Wait 持续 <strong>${peak.waitMs} ms</strong>。${hostFinding}它可能只是先到，需在时间线上对齐四卡。</p><p>末批步耗时已回落到 ${sec(windowSamples.at(-1).stepMs)} 秒，建议继续训练。若要复现，可从第 ${checkpoint} 步的断点续训。重训会保留补采数据。</p>`);
        analysis.html += decisions;
        thread.push(analysis);
        return true;
      }
    });
  }
  function finish(action) {
    if (phase !== 'review') return;
    decision = action;
    phase = 'finishing';
    const start = action==='resume' ? step : action==='restore' ? checkpoint : 0;
    step = start;
    analysis.html = analysis.html.replace(decisions,'');
    thread.push(question(choices[action]+'，保留这次补采目录。'),
      answer(action==='resume'?'<p>继续当前任务，保留补采窗口。</p>':`<p>原任务已停止，补采目录已保留。新进程已重新核对 PID，从第 ${start+1} 步开始训练。</p>`));
    update();
    runClock(time=>{
      step = Math.min(target,Math.round(start+(target-start)*time/3));
      if (step < target) return;
      phase = 'done';
      thread.push(answer(`<p><strong>训练与采集均已完成。</strong>共 6,000 步，末批平均 0.80 秒。导入 <code>${directory}</code>，在 Timeline 核对 Rank 2 的 86.365 ms 等待和对端到达时间。</p>
        ${tools(button('insight','导入 Insight 查看时间线',true)+button('replay','重新演示'))}`));
      return true;
    });
  }

  function trend() {
    const values = batches.slice(0,batchCount).flatMap(b=>b.steps);
    const x = i => 2 + i*26;
    const y = v => 96 - (v-700)*0.16;
    const points = values.map((v,i)=>`${x(i)},${y(v)}`).join(' ');
    const marks = values.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${v>=1150?4:2.5}" fill="var(${v>900?'--dc-alert':'--brand-blue'})"><title>Step ${checkpoint+i+1} · ${v} ms</title></circle>`).join('');
    const line = values.length ? `<polygon fill="url(#dc-fill)" points="2,100 ${points} ${x(values.length-1)},100"/><polyline fill="none" stroke="var(--brand-blue)" stroke-linejoin="round" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${points}"/>${marks}` : '';
    return `<div class="dc-plot" role="img" aria-label="训练步耗时趋势，单位为秒">
      <div class="dc-scale"><span>1.30</span><span>1.00</span><span>0.70</span></div>
      <div><svg viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="dc-fill" x2="0" y2="1"><stop stop-color="var(--brand-blue)" stop-opacity=".22"/><stop offset="1" stop-color="var(--brand-blue)" stop-opacity=".01"/></linearGradient></defs>
        ${[0,48,96].map(pos=>`<path d="M0 ${pos}H500" stroke="var(--divider-strong)" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>`).join('')}
        ${selected>=0?`<rect x="${Math.max(0,x(selected*5)-11)}" width="${selected===0||selected===3?118:130}" height="100" rx="4" fill="var(${selected===3?'--warning':'--brand-blue'})" opacity=".12"/>`:''}
        ${line}
      </svg><div class="dc-axis"><span>Step 3961</span><span>3965</span><span>3970</span><span>3975</span><span>3980</span></div></div>
    </div>`;
  }
  function batchList() {
    return `<div class="dc-grid" role="group" aria-label="分批性能">
      <div class="dc-batch"><span>训练步</span><span>平均步耗时</span><span>R2 等待峰值</span><span>落盘状态</span></div>
      ${batches.map((b,i)=>{
        const ready = i<batchCount;
        return `<button type="button" class="dc-batch${ready&&i===3?' dc-hot':''}" data-batch="${i}" aria-pressed="${selected===i}" ${ready?'':'disabled'}>
          <span>${range(i)}</span><span>${ready?sec(mean(b))+' s':'—'}</span><span>${ready?b.wait+' ms':'—'}</span><span>${ready?'已落盘':'等待中'}</span></button>`;
      }).join('')}
    </div>`;
  }
  function monitoring() {
    if (phase==='starting') return `<div class="dc-notice">八卡轻量监控中 · 已写入 ${batchCount} 批</div>`;
    if (phase==='configure') return `<div class="dc-notice dc-incident">
      <div><strong>Rank 2 · NPU 2 · ${source()} PID ${pid(2)}</strong><span>已核对用卡进程和动态采集 socket，排除启动器 ${plan.container?17:4201}。</span></div>
      ${button('confirm','回到确认卡片')}
    </div>`;
    if (phase==='alert') return `<div class="dc-notice dc-incident">
      <div><strong>第 4 批 · 步耗时上升 35%</strong><span>Rank 2 等待峰值达 84 ms，建议动态补采同组通信。</span></div>
      ${button('propose','查看补采方案',true)}
    </div>`;
    const max = shardCount();
    const ready = seconds===plan.duration && phase!=='flushing' ? max : Math.floor(seconds/2);
    const finished = ['review','finishing','done'].includes(phase);
    const total = count()*plan.duration*(plan.host?0.5:0.3);
    const size = (total*Math.min(2*ready,plan.duration)/plan.duration).toFixed(1);
    const shards = samples.slice(0,max).map((sample,i)=>{
      const done=i<ready;
      const end=Math.min((i+1)*2,plan.duration);
      const name=`第 ${i+1} 批 · ${i*2}–${end} s · ${done?'已落盘':'等待写入'}`;
      const label=String(i+1).padStart(2,'0');
      if (finished) return `<button type="button" class="is-written${sample.waitMs>80?' dc-slow':''}" data-shard="${i}" title="${name}" aria-pressed="${i===shard}" aria-label="${name}，等待峰值 ${sample.waitMs} 毫秒">${label}</button>`;
      return `<span class="${done?'is-written':i===ready?'is-writing':''}" title="${name}" aria-label="${name}">${label}</span>`;
    }).join('');
    const status = {connecting:'正在连接 PID',recording:'start · 训练继续',flushing:'stop · 汇总分片',parsing:'quit · 解析中'}[phase] || '已解析';
    return `<section class="dc-notice dc-sampling">
      <div class="dc-row"><strong>动态补采 · ${status}</strong><b>${seconds} / ${plan.duration} 秒</b></div>
      <div class="dc-meta">${summary()}${seconds?' · Step 3981–'+(incident+seconds):''}</div>
      <div class="dc-shards" aria-label="每两秒写入一批分片">${shards}</div>
      <div class="dc-row"><span>已落盘 ${ready} / ${max} 批 · ${size} MiB</span>
        <span>${finished?`第 ${shard+1} 批 · 步均 ${sec(samples[shard].stepMs)} s · R2 等待 ${samples[shard].waitMs} ms`:'每 2 秒写入一批分片'}</span></div>
      ${finished?`<div class="dc-row"><code>${directory}</code>${phase==='done'?button('insight','导入 Insight 查看时间线',true):phase==='review'?button('confirm','查看初判'):''}</div>`:''}
      ${finished && plan.extra?'<span class="dc-meta">Rank 4–7 单独保存在 ./prof_attach/group_2</span>':''}
    </section>`;
  }
  function render() {
    if (!view?.isConnected) return;
    const focus = view.contains(document.activeElement) ? document.activeElement.dataset : null;
    const progress = (step/target*100).toFixed(1);
    const task = phase==='done'?'训练完成':phase==='finishing'?choices[decision]+'中':'训练中';
    const picked = batches[selected];
    view.innerHTML = `<main class="dc-ui dc-dashboard" aria-label="训练大盘" data-phase="${phase}">
      <header class="dc-row"><div><h2>客服助手微调</h2><span class="dc-meta">单机 8 卡 · npu-dev-01 · PyTorch</span></div><span class="dc-state">${task}</span></header>
      <section class="dc-progress" aria-label="训练进度">
        <div class="dc-row"><span>Step <strong>${number(step)}</strong> / 6,000</span><span>Epoch ${Math.min(3,1+Math.floor(step/2000))} / 3</span><b>${progress}%</b></div>
        <progress max="${target}" value="${step}" aria-label="训练完成进度"></progress>
      </section>
      <section class="msds-panel dc-monitor" aria-labelledby="dc-monitor-title">
        <header class="msds-panel__header"><h3 class="msds-panel-title" id="dc-monitor-title">采集状态</h3><span role="status">${phase==='starting'?'轻量监控':`动态采集 · ${phaseNames[phase]}`}</span></header>
        <div class="msds-panel__body">
          ${monitoring()}
          <div class="dc-row dc-caption"><b>单步耗时（秒）</b><span>轻量监控 · ${batchCount} / 4 批已落盘</span></div>
          ${trend()}
          ${batchList()}
          ${picked?`<div class="dc-row dc-meta"><span>第 ${selected+1} 批 · 最慢一步 ${Math.max(...picked.steps)} ms</span><span>Step ${checkpoint+selected*5+1+picked.steps.indexOf(Math.max(...picked.steps))}</span></div>`:''}
        </div>
      </section>
      ${phase==='done'?`<div class="dc-row dc-meta"><span>${choices[decision]} · 末批平均 0.80 s</span>${button('replay','重新演示')}</div>`:''}
    </main>`;
    if (focus?.batch) view.querySelector(`[data-batch="${focus.batch}"]`)?.focus({preventScroll:true});
    if (focus?.shard) view.querySelector(`[data-shard="${focus.shard}"]`)?.focus({preventScroll:true});
    if (focus?.captureRun) view.querySelector(`[data-capture-run="${focus.captureRun}"]`)?.focus({preventScroll:true});
  }
  function mount(pane) {
    view = pane;
    view.classList.add('dc-view');
    view.dataset.pageUrl='训练大盘 / 客服助手微调';
    view.addEventListener('click',e=>{
      const row = e.target.closest('[data-batch]');
      if (row) { selected = Number(row.dataset.batch); render(); }
      const part = e.target.closest('[data-shard]');
      if (part) { shard = Number(part.dataset.shard); render(); }
    });
    render();
  }
  // A deck can intercept these two transitions and use its own offline pages.
  const navigate = destination => document.dispatchEvent(new CustomEvent('msdemo:capture-route',{cancelable:true,detail:destination}));
  function act(action) {
    if (action==='launch') {
      if (navigate('training')) launch();
      return;
    }
    if (action==='insight' && phase==='done') {
      if (navigate('insight')) window.open('../app/pages/chat.html?capture=level2','_blank','noopener');
      return;
    }
    if (!visible()) host().selectChatHistory(id);
    if (action==='replay' && phase==='done') return launch();
    if (action==='monitor'||action==='collect'||action==='propose') host().openWebview(tab);
    if (action==='propose') propose();
    if (action==='collect') collect();
    if (Object.hasOwn(choices,action)) finish(action);
    if (action==='confirm') refresh(thread);
    const next = document.querySelector('#chatMessages .dc-card input, #chatMessages [data-capture-run="resume"]');
    if (next && ['propose','confirm'].includes(action)) next.focus({preventScroll:true});
  }
  function connect(renderChat) {
    refresh = renderChat;
    reset(false);
    document.addEventListener('click',event=>{
      const control = event.target.closest('[data-capture-run]');
      if (control && !control.disabled) act(control.dataset.captureRun);
    });
    document.addEventListener('change',event=>{
      if (event.target.matches('#chatMessages .dc-card input')) changePlan(event.target);
    });
    addEventListener('load',()=>{
      if (new URLSearchParams(location.search).get('story')===id) openDashboard();
    },{once:true});
  }
  function accepts(value,session) {
    if (phase!=='alert') return false;
    if (session===id) return /补采|动态采集|PID|现场/i.test(value);
    return /动态采集|动态补采/.test(value) && /训练|慢步|大盘|PID/i.test(value);
  }
  function ask(value) {
    if (!visible()) openDashboard();
    propose(value);
  }
  return {tab,history,connect,mount,accepts,ask,launchControl,launch,openDashboard};
})();
