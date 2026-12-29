/* One constructed training run, shared by the VS Code and msAgent hosts.
   The lab's Dynamic Attach sequence is replayed locally. No process is contacted. */
window.MS_DYNAMIC_CAPTURE = (() => {
  'use strict';
  const tab = '@dynamic-capture';
  const boardTab = '@training-monitor';
  const boards = new Map();
  let active = false;
  let dock = 'capture';
  let point = 'live';
  const id = 'dynamic-capture';
  const model = 'Orion-Assist-32B';
  const title = '动态采集 · '+model;
  const thread = [];
  const target = 6000;
  const incident = 3980;
  const checkpoint = 3960;
  const introductionSeconds = 8;
  const finishReplaySeconds = 12;
  const directory = './prof_attach/level2';
  const batches = [
    {steps:[796, 814, 788, 804, 798], wait:18},
    {steps:[810, 796, 824, 800, 820], wait:19},
    {steps:[802, 814, 788, 806, 790], wait:21},
    {steps:[824, 964, 1176, 1248, 1188], wait:84},
  ];
  // Open on the last two completed batches, then follow the next ten steps live.
  const stepsPerBatch = batches[0].steps.length;
  const openingStep = checkpoint + 2 * stepsPerBatch;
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
  const firstPrompt = model+' 八卡微调开始后帮我盯着每批性能。发现慢步先提醒我，别直接停训。';
  const slowStepPrompt = '大盘提示第 4 批变慢了。和上一批相比，慢在哪里？';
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
  const range = i => `${checkpoint+i*stepsPerBatch+1}–${checkpoint+(i+1)*stepsPerBatch}`;
  const button = (action,label,primary=false) => `<button type="button" class="msds-button${primary?' msds-button--primary':''}" data-capture-run="${action}">${label}</button>`;
  const tools = html => `<div class="dc-ui dc-tools">${html}</div>`;
  const decisions = tools(Object.entries(choices).map(([key,label])=>button(key,label,key==='resume')).join(''));
  const launchControl = `<div class="dc-ui dc-launch"><span>${model} · 八卡微调<br>启动前启用动态采集，便于慢步出现时补采。</span>${button('launch','启动训练与采集',true)}</div>`;
  const history = {id, title, transcript:()=>{ activate(); return thread; }};
  let view, refresh, timer, phase, step, batchCount, selected, plan, seconds, decision, planQuestion, proposal, alert, analysis, shard;
  const phaseNames = {starting:'准备采集', alert:'待确认', configure:'待确认', connecting:'连接中', recording:'采集中', flushing:'正在写盘', parsing:'正在解析', review:'已落盘', finishing:'已落盘', done:'已完成'};
  function reset(starting) {
    clearInterval(timer);
    dock = 'capture';
    point = 'live';
    phase = starting ? 'starting' : 'alert';
    step = starting ? openingStep : incident;
    batchCount = (step-checkpoint)/stepsPerBatch;
    selected = batchCount - 1;
    seconds = 0;
    shard = 0;
    decision = '';
    plan = {duration:10, ranks:ranks.slice(0,groupSize), host:true, container:false};
    proposal = analysis = null;
    thread.splice(0, thread.length, {...question(firstPrompt), historyTitle:title},
      answer(`<p>已启动 ${model} 八卡微调。启动前已设置 <code>PROFILING_MODE=dynamic</code>。我会盯住分批性能，发现慢步就通知你。关掉对话后，仍可在监控大盘查看进度。</p>${tools(button('monitor','在监控大盘查看'))}`));
    alert = answer(alertText);
    if (!starting) showAlert();
  }
  const alertText = '<p><strong>'+model+' 第 4 批出现慢步。</strong>平均每步从 0.80 秒升到 1.08 秒，Rank 2 的通信等待峰值从 21 ms 升到 84 ms。</p><p>目前只有汇总数据。趁训练还在跑，要动态补采下一段，保留现场吗？</p>';
  function showAlert() {
    phase = 'alert';
    dock = 'capture';
    planQuestion = question(alertPrompt);
    proposal = answer(explanation+card());
    thread.push(question(slowStepPrompt), alert, planQuestion, proposal);
  }
  function update() {
    render();
    refresh(thread);
  }
  // Leave decisions on screen until explicitly confirmed. Playback advances only
  // during start-up, sampling and the final (accelerated) training segment.
  function runClock(tick, interval=250) {
    clearInterval(timer);
    const start = performance.now();
    timer = setInterval(()=>{
      const previous = [phase,step,seconds];
      const finished = tick((performance.now()-start)/1000);
      if (!finished && phase===previous[0] && step===previous[1] && seconds===previous[2]) return;
      if (finished) clearInterval(timer);
      render();
      if (finished) {
        refresh(thread);
        // Do not interrupt the caller's current chat, editor, or task selection.
        const text={alert:'第 4 批出现慢步，可在监控大盘确认动态补采',review:'补采初判已就绪，请在监控大盘查看',done:'训练已完成，可从制品打开 Insight'}[phase];
        if(text) document.dispatchEvent(new CustomEvent('msdemo:training-notice',{detail:model+' · '+text}));
      }
    }, interval);
  }
  function activate() {
    if (active) return;
    active = true;
    render();
  }
  function openDashboard() {
    activate();
    if (host().isAgentHost()) window.MS_AGENT.showMonitoring();
    else host().openWebview(boardTab);
  }
  function showConversation() {
    activate();
    if (host().isAgentHost()) window.MS_AGENT.showCaptureChat();
    if (!visible()||!host().isAgentHost()) host().selectChatHistory(id);
    else refresh(thread);
  }
  async function launch() {
    reset(true);
    openDashboard();
    update();
    // Give the presenter the full introduction even on a cold iframe load.
    const currentRun = alert;
    await Promise.all([...boards.values()].map(board=>board.ready));
    if (currentRun !== alert || phase !== 'starting') return;
    runClock(time=>{
      step = openingStep + Math.floor((incident-openingStep) * Math.min(1,time/introductionSeconds));
      batchCount = Math.floor((step-checkpoint)/stepsPerBatch);
      selected = batchCount-1;
      if (batchCount === batches.length) { showAlert(); return true; }
    }, 100);
  }
  const ranks = Array.from({length:8},(_,rank)=>rank);
  const incidentRank = 2;
  const groupSize = 4;
  const count = () => plan.ranks.length;
  const fullGroup = () => ranks.slice(0,groupSize).every(rank=>plan.ranks.includes(rank));
  const shardCount = () => Math.ceil(plan.duration/2);
  const pid = rank => (plan.container ? 28 : 4212) + rank;
  const source = () => plan.container ? '容器' : '宿主机';
  const data = () => 'HCCL 通信'+(plan.host?'、Host 调度':'');
  // Only combine consecutive selections. Gaps must stay visible in the run log.
  function numberList(values) {
    const labels = [];
    for (let i=0; i<values.length; i++) {
      const first = values[i];
      while (values[i+1]===values[i]+1) i++;
      labels.push(first===values[i] ? first : first+'–'+values[i]);
    }
    return labels.join('、');
  }
  const summary = () => `Rank ${numberList(plan.ranks)} · ${source()} PID ${numberList(plan.ranks.map(pid))} · ${data()} · ${plan.duration} 秒`;
  const roleLabels = {anomaly:'等待异常',peer:'同组对照',extra:'额外采集'};
  const icons = {
    cube:'<g stroke="none" fill="currentColor"><path d="M12 2 21 7 12 12 3 7Z" opacity=".22"/><path d="M3 7 12 12V22L3 17Z" opacity=".45"/><path d="M21 7 12 12V22L21 17Z" opacity=".78"/></g><path d="M12 2 21 7V17L12 22 3 17V7ZM3 7 12 12 21 7M12 12V22" stroke-width="1.5"/>',
    hccl:'<circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m10.5 7.6-4 7.6m7-7.6 4 7.6M8 18h8"/>',
    host:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
  };
  const icon = type => `<svg class="dc-symbol dc-${type}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${roleLabels[type]?icons.cube:icons[type]}</svg>`;
  function choice({type,name,description,key,value,required=false,checked=false}) {
    const process = key==='rank';
    return `<label class="msds-choice-card"${process?` title="${roleLabels[type]}"`:''}>
      <span class="msds-choice-card__body">${icon(type)}
        <span class="dc-labels"><span class="msds-choice-card__name">${name}${required?'<small>必采</small>':''}</span>
          <span class="msds-choice-card__description"${process?` data-pid-rank="${value}"`:''}>${description}</span>
        </span>
      </span>
      <input type="checkbox" class="msds-checkbox__input" name="${process?'dc-rank':'dc-metric'}" data-setting="${key}" value="${value}"${process?` aria-describedby="dc-key-${type}"`:''}${checked||required?' checked':''}${required?' disabled':''}>
    </label>`;
  }
  function processCards() {
    const legend = Object.entries(roleLabels).map(([type,text])=>`<span id="dc-key-${type}">${icon(type)}${text}</span>`).join('');
    const cards = ranks.map(rank=>{
      const required = rank===incidentRank;
      const type = required?'anomaly':rank<groupSize?'peer':'extra';
      return choice({type,name:'Rank '+rank,description:'PID '+pid(rank),key:'rank',value:rank,required,checked:plan.ranks.includes(rank)});
    }).join('');
    return `<fieldset class="dc-options dc-processes">
      <legend><span class="dc-group-title">采集进程<span class="dc-key">${legend}</span></span></legend>
      <div class="dc-choice-grid">${cards}</div>
    </fieldset>`;
  }
  function pidSelector() {
    const segment = (value,label,checked) => `<label class="msds-choice-block__option"><input type="radio" name="dc-pid-source" data-setting="container" value="${value}"${checked?' checked':''}>${label}</label>`;
    return `<fieldset class="msds-choice-block msds-choice-block--full-width"><legend>PID 类型</legend>
      <div class="msds-choice-block__options">${segment('host','宿主机 PID',!plan.container)}${segment('container','容器 PID',plan.container)}</div>
    </fieldset>`;
  }
  function windowSlider(inputId) {
    return `<div class="msds-slider-input" data-variant="value-only">
      <label class="msds-slider-input__label" for="${inputId}">采集窗口<small aria-hidden="true">5–20 秒</small></label>
      <div class="msds-slider-input__controls"><output class="msds-slider-input__output" for="${inputId}" aria-hidden="true">${plan.duration} 秒</output></div>
      <div class="msds-slider-input__slider"><input id="${inputId}" class="msds-slider-input__range" type="range" data-setting="duration" min="5" max="20" step="1" value="${plan.duration}"></div>
    </div>`;
  }
  const mountedSliders = new WeakSet();
  function card() {
    return `<section class="dc-ui dc-card msds-panel" aria-label="动态采集确认">
      <header class="msds-panel__header"><strong class="msds-panel-title">动态采集</strong></header>
      <div class="msds-panel__body">
        ${pidSelector()}
        ${processCards()}
        <fieldset class="dc-options dc-metrics">
          <legend>采集数据</legend>
          <div class="dc-choice-grid">
            ${choice({type:'hccl',name:'HCCL 通信',description:'记录通信等待时长',key:'hccl',value:'hccl',required:true})}
            ${choice({type:'host',name:'Host 调度',description:'核对 CPU 下发时间',key:'host',value:'host',checked:plan.host})}
          </div>
        </fieldset>
        ${windowSlider('dc-chat-window')}
        <button type="button" class="msds-button msds-button--primary msds-button--large" data-capture-run="collect">立即补采</button>
      </div>
    </section>`;
  }
  const explanation = '<p>可以不停训，补采 HCCL 通信和 Host 调度。Rank 2 等待过久，建议同时采集同组的 Rank 0、1、3，对比四张卡到达通信算子的时间。</p><p>以下是补采方案推荐</p>';
  function showPlan() {
    const current = document.querySelector('#chatMessages .dc-card');
    if (!current) return;
    const slider = current.querySelector('.msds-slider-input');
    if (!mountedSliders.has(slider)) {
      window.MS_SLIDER_INPUT.mountSliderInput(slider,{formatValue:n=>n+' 秒'});
      mountedSliders.add(slider);
    }
    if (phase !== 'alert') return;
    selected = 3;
    point = 'alert';
    phase = 'configure';
    render();
  }
  function changePlan(control) {
    if (phase !== 'configure' || control.disabled) return;
    const current = control.closest('.dc-card');
    switch (control.dataset.setting) {
      case 'container':
        plan.container = control.value==='container';
        for (const field of current.querySelectorAll('[data-pid-rank]')) {
          field.textContent = 'PID '+pid(Number(field.dataset.pidRank));
        }
        break;
      case 'rank':
        plan.ranks = Array.from(current.querySelectorAll('[name="dc-rank"]:checked'),input=>Number(input.value));
        break;
      case 'duration': plan.duration = control.valueAsNumber; break;
      case 'host': plan.host = control.checked; break;
      default: return;
    }
    proposal.html = explanation+card();
    render();
  }
  function collect() {
    if (phase !== 'configure') return;
    phase = 'connecting';
    dock = 'capture';
    point = 'live';
    proposal.html = explanation+`<p><strong>动态采集</strong><br>${summary()}</p>`;
    thread.push(question(`立即补采 ${plan.duration} 秒，训练继续。`),
      answer(`<p role="status"><strong>动态补采已启动，训练继续运行。</strong></p><p>本次采集 ${count()} 个进程，持续 ${plan.duration} 秒。数据会分批落盘，全部到齐后我会立即分析。</p>${tools(button('monitor','去监控大盘',true))}`));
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
        dock = 'capture';
        point = 'result';
        const windowSamples = samples.slice(0,shardCount());
        const peak = windowSamples.reduce((a,b)=>a.waitMs>b.waitMs?a:b);
        shard = windowSamples.indexOf(peak);
        const hostFinding = plan.host ? 'Host 记录未见 Rank 2 下发滞后。' : '未采 Host，无法判断下发是否滞后。';
        const comparison = fullGroup() ? '它可能只是先到，需在时间线上对齐四卡。' : '同组进程未采齐，暂时无法判断 Rank 2 在等谁。';
        analysis = answer(`<p><strong>第 ${shard+1} 批补采分片复现了慢步。</strong>Rank 2 的 Notify_Wait 持续 <strong>${peak.waitMs} ms</strong>。${hostFinding}${comparison}</p><p>末批步耗时已回落到 ${sec(windowSamples.at(-1).stepMs)} 秒，建议继续训练。若要复现，可从第 ${checkpoint} 步的断点续训。重训会保留补采数据。</p>`);
        analysis.html += decisions;
        thread.push(analysis);
        return true;
      }
    });
  }
  function finish(action) {
    if (phase !== 'review') return;
    decision = action;
    point = 'live';
    dock = 'feed';
    phase = 'finishing';
    const start = action==='resume' ? step : action==='restore' ? checkpoint : 0;
    step = start;
    analysis.html = analysis.html.replace(decisions,'');
    thread.push(question(choices[action]+'，保留这次补采目录。'),
      answer(action==='resume'?'<p>继续当前任务，保留补采窗口。</p>':`<p>原任务已停止，补采目录已保留。新进程已重新核对 PID，从第 ${start+1} 步开始训练。</p>`));
    update();
    runClock(time=>{
      step = Math.min(target,Math.floor(start+(target-start)*time/finishReplaySeconds));
      if (step < target) return;
      phase = 'done';
      dock = 'artifacts';
      thread.push(answer(`<p><strong>训练与采集均已完成。</strong>共 6,000 步，末批平均 0.80 秒。导入 <code>${directory}</code>，在 Timeline 核对 Rank 2 的 86.365 ms 等待${fullGroup()?'和对端到达时间':''}。</p>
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

  // A run publishes the same facts to the global page, the IDE tab and the optional tool.
  // Neither the transcript nor the lifetime of any of the views owns the sampler.
  function snapshot() {
    const max=shardCount();
    const ready=seconds===plan.duration && phase!=='flushing' ? max : Math.floor(seconds/2);
    const complete=!!analysis;
    const started=!!proposal && !['alert','configure'].includes(phase);
    const status=phase==='done'?'已完成':phase==='finishing'?choices[decision]+'中（加速回放）':'进行中';
    const pending=['alert','configure','review'].includes(phase);
    const bytesPerSecond=count()*(plan.host?0.5:0.3);
    const pieces=samples.slice(0,max).map((sample,i)=>{
      const end=Math.min((i+1)*2,plan.duration);
      return {...sample,end,ready:i<ready,size:((end-2*i)*bytesPerSecond).toFixed(1),label:String(i+1).padStart(2,'0')};
    });
    const events=[
      [0,'启动八卡微调，启用轻量监控和动态采集。','log'],
      ...(step>=checkpoint||batchCount ? [[checkpoint,'训练断点已保存。','checkpoint']] : []),
      ...batches.slice(0,batchCount).map((b,i)=>[checkpoint+(i+1)*stepsPerBatch,`第 ${i+1} 批已落盘，平均步耗时 ${sec(mean(b))} 秒，R2 等待峰值 ${b.wait} ms。`,'batch',i]),
    ];
    if (batchCount===4) events.push([incident,'Agent 检测到步耗时上升 35%，建议补采同组通信。','alert']);
    if (proposal && phase!=='alert') events.push([incident,'已核对用卡进程，排除启动器 PID 4201。','plan']);
    if (started) {
      events.push([incident,'林工确认动态补采，'+summary()+'。','capture']);
      pieces.slice(0,ready).forEach((p,i)=>events.push([incident+p.end,`分片 ${p.label} 已落盘 · ${p.size} MiB`,'shard',i]));
    }
    if (complete) events.push([incident+plan.duration+2,'初判完成，复现 86.365 ms 等待，末批步耗时已恢复。','result']);
    if (decision) events.push([incident+plan.duration+2,'林工选择'+choices[decision]+'，保留本次补采目录。','decision']);
    if (phase==='done') events.push([target,'训练完成，补采数据和分析结果已归档。','artifacts']);
    return {
      model,step,target,phase,status,pending,phaseName:phaseNames[phase],point,dock,selected,shard,batchCount,
      ready,max,started,complete,seconds,plan:{...plan},pieces,events:events.reverse(),
      total:(Math.min(ready*2,plan.duration)*bytesPerSecond).toFixed(1),
      decision:choices[decision],count:count(),pid,source:source(),directory,summary:summary(),
      fullGroup:fullGroup(),extraRanks:numberList(plan.ranks.filter(rank=>rank>=groupSize)),
      trend:trend(),batchList:batchList(),button,sec,number,range,
      batches:batches.map(b=>({mean:sec(mean(b)),wait:b.wait,steps:b.steps})),
    };
  }
  function render() {
    if(!active) return;
    const s=snapshot();
    const {pending}=s;
    const badge=document.getElementById('agentRunBadge');
    if (badge) {
      badge.hidden=false;
      badge.classList.toggle('is-pending',pending);
      badge.classList.toggle('is-done',phase==='done');
      badge.title=model+' · '+(pending?'1 项待处理':s.status);
      badge.setAttribute('aria-label',badge.title);
    }
    const status=document.getElementById('trainingStatus');
    status.hidden=false;
    status.textContent='监控大盘 · '+(pending?'1 待处理':phase==='done'?'训练完成':s.started ? `补采 ${s.ready}/${s.max}` : `训练 ${number(step)} 步`);
    for (const [pane,board] of boards){
      if(!pane.isConnected){ board.destroy(); boards.delete(pane); }
      else board.update(s);
    }
    if(view?.isConnected) window.MS_CAPTURE_MONITOR.details(view,s);
  }
  function mountBoard(pane) {
    activate();
    pane.dataset.pageUrl='监控大盘 / '+model;
    if (!boards.has(pane)) boards.set(pane,window.MS_CAPTURE_MONITOR.create(pane,boardCommand));
    render();
  }
  function unmount(pane) {
    boards.get(pane)?.destroy();
    boards.delete(pane);
    if(view===pane)view=null;
  }
  function mount(pane) {
    activate();
    view=pane;
    view.classList.add('dc-view');
    view.dataset.pageUrl='msProf / 动态采集 / '+model;
    render();
  }
  // Deep links from the progress axis, event feed and artifacts return to the
  // same batch. Inspecting an earlier step never rewinds the running job.
  function locate(kind,index) {
    point=kind;
    if (kind==='batch'||kind==='alert'){
      selected=kind==='alert'?3:index;
      dock='capture';
    }else if (kind==='shard'||kind==='result'||kind==='capture'){
      shard=kind==='shard'?index:0;
      dock='capture';
    }else if (kind==='checkpoint'||kind==='artifacts') dock='artifacts';
    else if (kind==='plan') dock='capture';
    else if (kind==='live') {
      selected=batchCount-1;
      dock=phase==='done'?'artifacts':phase==='review'||seconds?'capture':'feed';
    }else dock='log';
    render();
  }
  function boardCommand({kind,value,index}) {
    if(kind==='action'){
      if(['propose','confirm','details','resume','insight','replay'].includes(value))act(value);
    }else if(kind==='dock' && ['log','timeline','perf','artifacts','feed','capture'].includes(value)){
      if(dock!==value){dock=value;render();}
    }else if(kind==='point'){
      if(value==='batch' && (!Number.isInteger(index)||index<0||index>=batchCount))return;
      if(value==='shard' && (!Number.isInteger(index)||!snapshot().pieces[index]?.ready))return;
      if(value==='alert' && batchCount<batches.length)return;
      if(['batch','shard','alert','checkpoint','result','capture','plan','artifacts','log','decision'].includes(value))locate(value,index);
    }
  }
  const navigate = destination => document.dispatchEvent(new CustomEvent('msdemo:capture-route',{cancelable:true,detail:destination}));
  function act(action) {
    if(action==='launch'){
      if(active && phase!=='done') return openDashboard();
      if(navigate('training'))launch();
      return;
    }
    if(action==='monitor') return openDashboard();
    if(action==='details'){
      if(host().isAgentHost() && !visible()) showConversation();
      return host().openWebview(tab);
    }
    if(action==='insight'&&analysis) {
      if(navigate('insight')) window.open('../app/pages/chat.html?capture=level2','_blank','noopener');
      return;
    }
    if(action==='replay' && phase==='done') return launch();
    if(action==='propose'||action==='confirm'){
      showConversation();
      const next=document.querySelector('#chatMessages .dc-card input[type=radio]:checked, #chatMessages [data-capture-run="resume"]');
      next?.focus({preventScroll:true});
      return;
    }
    if(action==='collect'){
      if(!visible()) showConversation();
      return collect();
    }
    if(Object.hasOwn(choices,action)){
      finish(action);
      openDashboard();
    }
  }
  function connect(renderChat) {
    refresh=renderChat;
    reset(false);
    document.addEventListener('click',event=>{
      const control=event.target.closest('[data-capture-run],[data-batch],[data-shard],[data-dc-point]');
      if(!control||control.disabled)return;
      if(control.dataset.captureRun) return act(control.dataset.captureRun);
      if(!control.closest('.dc-details'))return;
      if(control.hasAttribute('data-batch')) locate('batch',Number(control.dataset.batch));
      else if(control.hasAttribute('data-shard')) locate('shard',Number(control.dataset.shard));
      else locate(control.dataset.dcPoint,Number(control.dataset.index));
    });
    document.addEventListener('msdemo:chat-changed',showPlan);
    document.addEventListener('change',event=>{
      if(event.target.matches('#chatMessages .dc-card [data-setting]')) changePlan(event.target);
    });
    addEventListener('load',()=>{
      if(new URLSearchParams(location.search).get('story')===id)openDashboard();
    },{once:true});
  }
  function accepts(value,session) {
    if(phase!=='alert')return false;
    if(session===id)return /补采|动态采集|PID|现场/i.test(value);
    return /动态采集|动态补采/.test(value)&&/训练|慢步|大盘|PID/i.test(value);
  }
  function ask(value) {
    planQuestion.html = question(value).html;
    showConversation();
  }
  return {model,tab,boardTab,history,connect,mount,unmount,mountBoard,accepts,ask,launchControl,launch,openDashboard,get active(){return active;}};
})();
