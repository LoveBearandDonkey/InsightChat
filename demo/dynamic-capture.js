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
  const stepMs = introductionSeconds * 1000 / (incident-openingStep);
  const attachSeconds = 0.75;
  const recommendedSeconds = 10;
  // Dynamic Attach starts after the alert. The first new shard contains the
  // level2 wait at 610657820–697022400 ns, independent of the earlier 84 ms.
  const samples = [
    [1090,86.365], [910,46], [810,22], [800,19], [810,21],
    [820,24], [800,18], [810,20], [800,19], [810,20],
  ].map(([stepMs,waitMs])=>({stepMs,waitMs}));
  const firstPrompt = model+' 八卡微调开始后，帮我盯着训练步耗时和通信等待。发现慢步提醒我，训练保持运行。';
  const alertPrompt = '大盘提示训练变慢了，慢在哪里？不停训能补采什么？选哪些 PID？';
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
  const launchControl = `<div class="dc-ui dc-launch"><span>${model} · 八卡微调<br>启动前启用动态采集，便于慢步出现时补采。</span>${button('launch','启动训练与采集',true)}</div>`;
  const history = {id, title, transcript:()=>{ activate(); return thread; }};

  let view, refresh, timer, phase, step, batchCount, selected, plan, seconds, planQuestion, proposal, analysis, shard;
  let trainingOrigin, planStep, captureStart, resultStep;
  const stepAt = time => Math.min(target, Math.floor((time-trainingOrigin)/stepMs));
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
    captureStart = planStep = resultStep = null;
    plan = {duration:recommendedSeconds, ranks:ranks.slice(0,groupSize), host:true, container:false};
    proposal = analysis = null;
    thread.splice(0, thread.length, {...question(firstPrompt), historyTitle:title},
      answer(`<p>已启动 ${model} 八卡微调。启动前已设置 <code>PROFILING_MODE=dynamic</code>。我会监控每一步的耗时和通信等待，发现慢步就通知你。关掉对话后，仍可在监控大盘查看进度。</p>${tools(button('monitor','在监控大盘查看'))}`));
    if (!starting) showAlert();
  }
  function showAlert() {
    phase = 'alert';
    dock = 'capture';
    planQuestion = question(alertPrompt);
    proposal = answer(recommendation+card());
    thread.push(planQuestion, proposal);
  }
  function update() {
    render();
    refresh(thread);
  }
  // Dynamic Attach observes a running job. Its own time window never resets
  // the training clock, including while the user is configuring or reading it.
  function runClock() {
    clearInterval(timer);
    trainingOrigin = performance.now() - step * stepMs;
    timer = setInterval(()=>{
      const now = performance.now();
      const previous = [phase,step,seconds];
      step = stepAt(now);
      if (phase === 'starting') {
        batchCount = Math.min(batches.length, Math.floor((step-checkpoint)/stepsPerBatch));
        selected = batchCount-1;
        if (step >= incident) showAlert();
      }
      if (captureStart !== null && !analysis) advanceCapture((now-captureStart)/1000);
      if (step === target && (captureStart === null || analysis)) {
        clearInterval(timer);
        phase = 'done';
        if (!analysis) proposal.html = explanation+'<p>本次训练已完成，未发起动态补采。</p>';
        thread.push(answer(`<p>训练已完成，共 ${number(target)} 步。${analysis?'补采数据已保存到 <code>'+directory+'</code>。':''}</p>${tools(button('monitor','查看监控大盘')+button('replay','重新演示'))}`));
      }
      if (phase===previous[0] && step===previous[1] && seconds===previous[2]) return;
      render();
      if (phase !== previous[0] && ['alert','review','done'].includes(phase)) {
        refresh(thread);
        const text={alert:alertTitle+'，可在监控大盘确认动态补采',review:'补采完成，训练仍在运行，可查看采集详情',done:'训练已完成'}[phase];
        document.dispatchEvent(new CustomEvent('msdemo:training-notice',{detail:model+' · '+text}));
      }
    }, 100);
  }
  function activate() {
    if (active) return;
    active = true;
    if (phase !== 'starting') runClock();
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
    const currentRun = thread[0];
    await Promise.all([...boards.values()].map(board=>board.ready));
    if (currentRun !== thread[0] || phase !== 'starting') return;
    runClock();
  }
  const ranks = Array.from({length:8},(_,rank)=>rank);
  const incidentRank = 2;
  const groupSize = 4;
  const count = () => plan.ranks.length;
  const fullGroup = () => ranks.slice(0,groupSize).every(rank=>plan.ranks.includes(rank));
  const writeInterval = 2;
  const shardCount = () => Math.ceil(plan.duration/writeInterval);
  const hostPid = rank => 4212 + rank;
  const pid = rank => plan.container ? 28 + rank : hostPid(rank);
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
    const legend = Object.entries(roleLabels).map(([type,text])=>`<span id="dc-key-${type}"><span class="dc-dot dc-${type}" aria-hidden="true"></span>${text}</span>`).join('');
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
  const mountedPlans = new WeakMap();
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
  // The dashboard and the transcript share the answer and one editable plan.
  const prior = batches.at(-2), slow = batches.at(-1);
  const alertRange = 'Step '+range(batches.length-1);
  const rise = Math.round((mean(slow)/mean(prior)-1)*100);
  const alertTitle = `${alertRange} 耗时上升 ${rise}%`;
  const peers = ranks.slice(0,groupSize).filter(rank=>rank!==incidentRank);
  const explanation =
    `<p><strong>${alertRange} 平均步耗时增加了 ${rise}%。</strong>相比前 ${stepsPerBatch} 步，平均步耗时从 ${sec(mean(prior))} 秒升至 ${sec(mean(slow))} 秒，Rank ${incidentRank} 的通信等待峰值从 ${prior.wait} ms 升至 ${slow.wait} ms。</p>`+
    `<p><strong>不用停训。</strong>建议立即补采 ${recommendedSeconds} 秒，记录 HCCL 通信和 Host 调度数据，判断 Rank ${incidentRank} 在等谁。</p>`+
    `<p>选中 Rank ${incidentRank}（宿主机 PID ${hostPid(incidentRank)}），再选同组的 Rank ${peers.join('、')}（PID ${peers.map(hostPid).join('、')}）作对照。</p>`;
  const recommendation = explanation+'<p>以下是补采方案推荐。</p>';
  // Also installed in the isolated V2 frame. Keep focus and drag state across
  // clock ticks by updating existing controls only when the plan changes.
  function bindPlan(root,onChange) {
    const slider=window.MS_SLIDER_INPUT.mountSliderInput(root.querySelector('.msds-slider-input'),{formatValue:n=>n+' 秒'});
    const container=root.querySelector('[value="container"]');
    const host=root.querySelector('[data-setting="host"]');
    const ranks=[...root.querySelectorAll('[data-setting="rank"]')];
    const labels=root.querySelectorAll('[data-pid-rank]');
    root.addEventListener('change',()=>{
      onChange({
        container:container.checked, host:host.checked, duration:slider.value,
        ranks:ranks.filter(input=>input.checked).map(input=>Number(input.value)),
      });
    });
    return state=>{
      root.querySelector('[value="'+(state.container?'container':'host')+'"][type="radio"]').checked=true;
      host.checked=state.host;
      for(const input of ranks)input.checked=state.ranks.includes(Number(input.value));
      for(const label of labels)label.textContent='PID '+state.pids[label.dataset.pidRank];
      if(slider.value!==state.duration)slider.setValue(state.duration);
    };
  }
  const planState = () => ({...plan,pids:ranks.map(pid)});
  function notePlan() {
    if (phase !== 'alert' || planStep !== null) return;
    selected = 3;
    point = 'alert';
    planStep = step;
    render();
  }
  function showPlan() {
    const current = document.querySelector('#chatMessages .dc-card');
    if (!current || phase !== 'alert') return;
    if (!mountedPlans.has(current)) mountedPlans.set(current,bindPlan(current,changePlan));
    mountedPlans.get(current)(planState());
    notePlan();
  }
  function changePlan(next) {
    if (phase !== 'alert' || !Array.isArray(next?.ranks) ||
        !Number.isInteger(next.duration) || next.duration<5 || next.duration>20 ||
        typeof next.host!=='boolean' || typeof next.container!=='boolean') return;
    plan = {
      container:next.container, host:next.host, duration:next.duration,
      ranks:ranks.filter(rank=>rank===incidentRank || next.ranks.includes(rank)),
    };
    proposal.html = recommendation+card();
    const current = document.querySelector('#chatMessages .dc-card');
    mountedPlans.get(current)?.(planState());
    render();
  }
  function collect() {
    if (phase !== 'alert') return;
    captureStart = performance.now();
    phase = 'connecting';
    dock = 'capture';
    point = 'live';
    proposal.html = explanation+`<p><strong>动态采集</strong><br>${summary()}</p>`;
    thread.push(question(`按这个方案在线补采 ${plan.duration} 秒。`),
      answer(`<p role="status"><strong>动态补采已启动，训练仍在运行。</strong></p><p>正在采集 ${count()} 个进程，持续 ${plan.duration} 秒。数据落盘后，我会核对 Rank 2 的等待时间。</p>${tools(button('monitor','去监控大盘',true))}`));
    update();
  }
  function advanceCapture(time) {
    const elapsed = time - attachSeconds;
    seconds = Math.max(0, Math.min(plan.duration, Math.floor(elapsed)));
    if (elapsed < 0) return;
    if (elapsed < plan.duration) phase = 'recording';
    else if (elapsed < plan.duration+1) phase = 'flushing';
    else if (elapsed < plan.duration+1.75) phase = 'parsing';
    else {
      phase = 'review';
      resultStep = step;
      dock = 'capture';
      point = 'result';
      const windowSamples = samples.slice(0,shardCount());
      const peak = windowSamples.reduce((a,b)=>a.waitMs>b.waitMs?a:b);
      shard = windowSamples.indexOf(peak);
      const hostFinding = plan.host ? 'Host 记录未见 Rank 2 下发滞后。' : '未采 Host，无法判断下发是否滞后。';
      const comparison = fullGroup() ? '还需对齐四卡的到达时间，才能判断等待原因。' : '同组进程未采齐，暂时无法判断 Rank 2 在等谁。';
      const period = shard===0 ? `前 ${writeInterval} 秒内` : `${shard*writeInterval}–${Math.min((shard+1)*writeInterval,plan.duration)} 秒内`;
      analysis = answer(`<p><strong>补采完成，训练仍在运行。</strong></p><p>在补采开始后的${period}，复现了 Rank 2 的通信等待，Notify_Wait 持续 <strong>${peak.waitMs} ms</strong>。随后平均步耗时逐渐回落至 ${sec(windowSamples.at(-1).stepMs)} 秒。</p><p>${hostFinding}${comparison}</p>${tools(button('details','采集详情')+button('monitor','查看监控大盘',true))}`);
      thread.push(question('补采结果怎么样？Rank 2 的通信等待复现了吗？'), analysis);
    }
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
    return `<div class="dc-grid" role="group" aria-label="训练步耗时">
      <div class="dc-batch"><span>训练步</span><span>平均步耗时</span><span>R2 等待峰值</span><span>落盘状态</span></div>
      ${batches.map((b,i)=>{
        const ready = i<batchCount;
        return `<button type="button" class="dc-batch${ready&&i===3?' dc-hot':''}" data-batch="${i}" aria-pressed="${selected===i}" ${ready?'':'disabled'}>
          <span>${range(i)}</span><span>${ready?sec(mean(b))+' s':'—'}</span><span>${ready?b.wait+' ms':'—'}</span><span>${ready?'已落盘':'等待中'}</span></button>`;
      }).join('')}
    </div>`;
  }

  // Serializable measurements only. The V2 page supplies its own presentation.
  function snapshot() {
    const max=shardCount();
    const ready=seconds===plan.duration && phase!=='flushing' ? max : Math.floor(seconds/writeInterval);
    const complete=!!analysis;
    const started=captureStart !== null;
    const status=step===target?'已完成':'进行中';
    const pending=phase==='alert';
    const bytesPerSecond=count()*(plan.host?0.5:0.3);
    // The clock advances independently of the writer. An odd final second
    // counts toward elapsed time before its data has finished flushing.
    const total=Number((Math.min(ready*writeInterval,plan.duration)*bytesPerSecond).toFixed(1));
    const pieces=samples.slice(0,max).map((sample,i)=>{
      const start=i*writeInterval;
      const end=Math.min(start+writeInterval,plan.duration);
      const endStep=started ? stepAt(captureStart+(attachSeconds+end)*1000) : null;
      return {...sample,start,end,endStep,ready:i<ready,size:((end-start)*bytesPerSecond).toFixed(1),label:String(i+1).padStart(2,'0')};
    });
    const events=[
      [0,'启动八卡微调，启用轻量监控和动态采集。','log'],
      ...(step>=checkpoint||batchCount ? [[checkpoint,'训练断点已保存。','checkpoint']] : []),
      ...batches.slice(0,batchCount).map((b,i)=>[checkpoint+(i+1)*stepsPerBatch,`Step ${range(i)} 平均步耗时 ${sec(mean(b))} 秒，Rank 2 通信等待峰值 ${b.wait} ms。`,'batch',i]),
    ];
    if (batchCount===batches.length) events.push([incident,alertTitle+'，建议补采同组通信。','alert']);
    if (planStep !== null) events.push([planStep,'已核对用卡进程，排除启动器 PID 4201。','plan']);
    if (started) events.push([stepAt(captureStart),'林工确认动态补采，'+summary()+'。','capture']);
    if (complete) events.push([resultStep,`补采完成，已落盘 ${total} MiB。Rank 2 通信等待峰值 ${Math.max(...pieces.map(p=>p.waitMs))} ms，平均步耗时回落至 ${sec(pieces.at(-1).stepMs)} 秒。`,'result']);
    if (phase==='done') events.push([target,'训练完成，训练结果已归档。','artifacts']);
    return {
      model,step,target,checkpoint,phase,status,pending,point,dock,selected,shard,batchCount,
      plan:pending?planState():null,
      ready,max,started,complete,seconds,duration:plan.duration,pieces,events:events.reverse(),total,
      monitoredSteps:Math.min(step,incident)-checkpoint,
      elapsed:phase==='recording' ? Math.min(plan.duration,(performance.now()-captureStart)/1000-attachSeconds) : seconds,
      meta:'PyTorch · 8 卡微调 · npu-dev-01',directory,summary:summary(),
      extraRanks:numberList(plan.ranks.filter(rank=>rank>=groupSize)),
      batches:batches.map((b,i)=>({range:range(i),mean:sec(mean(b)),wait:b.wait,steps:b.steps})),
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
    status.textContent='监控大盘 · '+(pending?'1 待处理':phase==='done'?'训练完成':s.started && !s.complete ? `补采 ${s.seconds}/${s.duration} 秒` : `训练 ${number(step)} 步`);
    for (const [pane,board] of boards){
      if(!pane.isConnected){ board.destroy(); boards.delete(pane); }
      else board.update(s);
    }
    if(view?.isConnected) window.MS_CAPTURE_MONITOR.details(view,{
      ...s,plan,count:count(),trend:trend(),batchList:batchList(),button,sec,
    });
  }
  function mountBoard(pane) {
    activate();
    pane.dataset.pageUrl='监控大盘 / '+model;
    if (!boards.has(pane)) boards.set(pane,window.MS_CAPTURE_MONITOR.create(pane,boardCommand,{explanation:recommendation,card:card(),bindPlan}));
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
    if(kind==='plan')changePlan(value);
    else if(kind==='action'){
      if(value==='propose')return notePlan();
      if(value==='collect')return collect();
      if(['confirm','details','insight','replay'].includes(value))act(value);
    }else if(kind==='dock' && ['log','timeline','perf','artifacts','feed','capture'].includes(value)){
      if(dock!==value){dock=value;render();}
    }else if(kind==='point'){
      if(value==='batch' && (!Number.isInteger(index)||index<0||index>=batchCount))return;
      if(value==='alert' && batchCount<batches.length)return;
      if(['batch','alert','checkpoint','result','capture','plan','artifacts','log'].includes(value))locate(value,index);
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
    if(action==='confirm'){
      showConversation();
      const next=document.querySelector('#chatMessages .dc-card input[type=radio]:checked, #chatMessages [data-capture-run="details"]');
      next?.focus({preventScroll:true});
      return;
    }
    if(action==='collect'){
      if(!visible()) showConversation();
      return collect();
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
    addEventListener('load',()=>{
      if(new URLSearchParams(location.search).get('story')===id)openDashboard();
    },{once:true});
  }
  function accepts(value,session) {
    if(value===firstPrompt)return true;
    if(phase!=='alert'||planStep!==null)return false;
    if(session===id)return /补采|动态采集|PID|现场/i.test(value);
    return /动态采集|动态补采/.test(value)&&/训练|慢步|大盘|PID/i.test(value);
  }
  function ask(value) {
    if(value===firstPrompt)return openDashboard();
    planQuestion.html = question(value).html;
    showConversation();
  }
  return {model,tab,boardTab,history,openingQuestion:firstPrompt,connect,mount,unmount,mountBoard,accepts,ask,launchControl,launch,openDashboard,get active(){return active;}};
})();
