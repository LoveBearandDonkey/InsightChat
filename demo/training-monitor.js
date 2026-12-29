/* Adapt training-monitoring-v2 to the eight-card run. The host owns navigation
   and the run clock. A dashboard or a detail tab can be destroyed at any time. */
window.MS_CAPTURE_MONITOR=(()=>{
  'use strict';
  const v2=window.MS_TRAINING_V2;
  const tabs=['log','timeline','perf','capture','artifacts','feed'];
  const attrs=['data-capture-run','data-batch','data-shard','data-dc-point','data-setting'];
  const link=(type,label,index='')=>`<button type="button" class="dc-link" data-dc-point="${type}" data-index="${index}">${label}</button>`;
  function fill(zone,html) {
    if(zone.dcLast===html)return;
    const active=zone.contains(document.activeElement)&&document.activeElement;
    const key=active&&attrs.find(name=>active.hasAttribute(name));
    const top=zone.scrollTop;
    zone.innerHTML=html;
    zone.dcLast=html;
    if(key){
      const candidates=zone.querySelectorAll(`[${key}="${active.getAttribute(key)}"]`);
      [...candidates].find(el=>el.dataset.index===active.dataset.index&&el.value===active.value)?.focus({preventScroll:true});
    }
    zone.scrollTop=top;
  }
  function graph(container){
    const host=container.querySelector('.opv-app');
    // Native toolbar controls keep their v2 labels, projection and zoom semantics.
    // Upstream metric overlays refer to the unrelated pretraining example.
    host.querySelector('.deck-metric-dd').remove();
    host.querySelector('.opv-topbar-title').remove();
    host.querySelectorAll('.tsep').forEach(n=>n.remove());
    const stage=host.querySelector('.opv-stage');
    stage.setAttribute('aria-label',window.MS_DYNAMIC_CAPTURE.model+' 整网图');
    const client=container.closest('#agentClient');
    const theme=()=>client?.dataset.theme||'dark';
    // Thin overlapping labels in a small window while keeping native selection and zoom.
    function alignLabels({root,view}){
      if(view!=='right')return;
      let previous=-16;
      const width=root.clientWidth;
      for(const label of root.querySelectorAll('.pto-model-deck__side-label')){
        const y=parseFloat(label.style.top);
        const x=parseFloat(label.style.left);
        const room=label.classList.contains('is-left')?x:width-x;
        const hidden=y-previous<16||room<72;
        if(!hidden)previous=y;
        label.hidden=hidden;
        const title=label.textContent;
        const short=title.replace('Attention TP/SP ','').replace('Dense ','').replace('Sparse FlashAttention','Sparse Attn').replace('mHC ','').replace(' · fused A2A','');
        label.title=title;
        label.textContent=room<152?short:title;
        if(label.textContent.length*5.5+18>room)label.textContent=label.textContent.slice(0,Math.max(4,Math.floor((room-24)/5.5)))+'…';
        label.style.maxWidth=Math.max(0,room-6)+'px';
        label.previousElementSibling.classList.toggle('dc-comm-row',/AllGather|All-to-All|Reduce-Scatter|A2A/.test(title));
        label.previousElementSibling.tabIndex=hidden?-1:0;
        label.previousElementSibling.setAttribute('aria-label',title);
      }
      for(const item of root.querySelectorAll('.pto-model-deck__pp-group-label')){
        if(width<670)item.textContent=item.textContent.split(' · ')[0];
      }
    }
    const chart=v2.render(stage,{showChrome:false,initialView:'right',initialTheme:theme(),onOverlay:alignLabels,
      onNodeSelect(node,element){
        if(!node||!element)return;
        const note=container.querySelector('.dc-graph-note');
        note.textContent='已选算子 · '+element.textContent.trim();
      },
    });
    for(const n of stage.querySelectorAll('button'))n.tabIndex=-1;
    const observer=new MutationObserver(()=>chart.setTheme(theme()));
    if(client)observer.observe(client,{attributes:true,attributeFilter:['data-theme']});
    const label=host.querySelector('.wzh-graph-inline-title');
    const sync=()=>{
      for(const btn of host.querySelectorAll('[data-deck-view],[data-c]')){
        const on=btn.dataset.deckView ? btn.dataset.deckView===chart.state.view :
          btn.dataset.c===(container.classList.contains('dc-mono')?'off':'cat');
        btn.classList.toggle('on',on);
        btn.setAttribute('aria-pressed',String(on));
      }
    };
    host.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.deckView)chart.setView(b.dataset.deckView);
      if(b.dataset.c)container.classList.toggle('dc-mono',b.dataset.c==='off');
      if(b.dataset.v2==='zoomReset')chart.fit();
      if(b.dataset.v2==='zoomIn')chart.setZoom(chart.state.zoom*1.2);
      if(b.dataset.v2==='zoomOut')chart.setZoom(chart.state.zoom/1.2);
      sync();
    });
    sync();
    return {
      update(s){
        const highlight=['alert','batch','capture','shard','result'].includes(s.point)||
          (s.point==='live'&&s.phase!=='done'&&s.batchCount===4);
        const range=s.point==='result'?'3981–3982':s.point==='capture'?'3981–'+(3980+s.plan.duration):s.point==='batch'?s.range(s.selected):s.point==='alert'?'3976–3980':
          s.point==='shard'?`${3981+s.shard*2}–${3980+s.pieces[s.shard].end}`:s.point==='checkpoint'?'3960':null;
        const title=range?`整网图 · Step ${range}`:'整网图';
        if(label.textContent!==title)label.textContent=title;
        container.classList.toggle('dc-comm',highlight);
        const note=container.querySelector('.dc-graph-note');
        note.textContent=highlight?'通信算子高亮 · 待对齐同组 Rank':'按算子类别查看网络结构';
      },
      destroy(){observer.disconnect();chart.destroy();}
    };
  }
  function axis(s){
    const points=[];
    if(s.batchCount)points.push(['checkpoint','断点 3960']);
    if(s.batchCount===4)points.push(['alert','慢步 3976–3980']);
    if(s.started)points.push(['capture',`补采 3981–${3980+s.plan.duration}`]);
    if(s.complete)points.push(['result','初判完成']);
    if(s.phase==='done')points.push(['artifacts','已归档']);
    return points.map(([key,label])=>`<button type="button" data-dc-point="${key}" aria-pressed="${s.point===key}">${label}</button>`).join('')+
      (s.point!=='live'?link('live','回到最新'):'');
  }
  function notice(s){
    const b=s.button;
    switch(s.phase){
      case 'starting':return ['正在监控八卡微调','每 5 步汇总一次步耗时和通信等待。',''];
      case 'alert':return ['第 4 批慢步 · 耗时上升 35%','Rank 2 等待峰值从 21 ms 升至 84 ms。趁训练还在运行，要补采一段通信数据吗？',b('propose','查看 Agent 建议',true)];
      case 'configure':return ['补采方案待确认',`已匹配 ${s.count} 个用卡进程，计划补采 ${s.plan.duration} 秒。训练继续。`,b('confirm','返回确认卡片',true)];
      case 'review':return ['已复现等待，建议继续训练',`Rank 2 的 Notify_Wait 持续 86.365 ms，末批步耗时已回落到 ${s.sec(s.pieces.at(-1).stepMs)} 秒。`,b('resume','继续训练',true)+b('confirm','分析与其他方案')];
      case 'finishing':return [s.decision+'中','已保留本次补采和初判结果。',''];
      case 'done':return ['训练与采集均已完成','已归档 6,000 步训练结果。打开时间线，对齐 Rank 2 及其对端的到达时间。',b('insight','导入 Insight 查看时间线',true)+b('replay','重新演示')];
      default:return ['动态采集 · '+s.phaseName,s.summary,b('confirm','查看对话')];
    }
  }
  function shards(s){
    const blocks=s.pieces.map((p,i)=>{
      const name=`第 ${i+1} 批 · ${i*2}–${p.end} s · ${p.ready?'已落盘':'等待写入'}`;
      return `<button type="button" class="${p.ready?'is-written':i===s.ready?'is-writing':''}${s.complete&&p.waitMs>80?' dc-slow':''}" data-shard="${i}" title="${name}" aria-label="${name}" aria-pressed="${i===s.shard&&s.complete}" ${p.ready?'':'disabled'}>${p.label}</button>`;
    }).join('');
    const part=s.pieces[s.shard];
    return `<section class="dc-sampling">
      <div class="dc-row"><strong>动态补采 · ${s.seconds} / ${s.plan.duration} 秒</strong><span>已落盘 ${s.ready} / ${s.max} 批 · ${s.total} MiB</span></div>
      <div class="dc-shards">${blocks}</div>
      <div class="dc-meta">${s.complete?`第 ${s.shard+1} 批 · 步均 ${s.sec(part.stepMs)} s · R2 等待 ${part.waitMs} ms`:'每 2 秒写入一批，全部到齐后自动分析'}</div>
    </section>`;
  }
  function performance(s){
    const light=!s.complete||['batch','alert','checkpoint'].includes(s.point);
    const title=light?'单步耗时（秒）':'分片平均步耗时（秒）';
    const change=light?link('result','对照补采'):link('alert','回看慢步');
    const head=`<div class="dc-row dc-caption"><b>${title}</b>${s.complete?change:'<span>Step 3961–3980</span>'}</div>`;
    if(light)return head+s.trend+s.batchList;
    const part=s.pieces[s.shard];
    const bars=s.pieces.map((p,i)=>`<button type="button" data-dc-point="shard" data-index="${i}" aria-pressed="${s.shard===i}" title="第 ${i+1} 批 · R2 等待 ${p.waitMs} ms">
      <span style="--percent:${p.stepMs/12}%"><b>${s.sec(p.stepMs)}</b></span>${p.label}
      </button>`).join('');
    return head+`<div class="dc-bars" aria-label="补采分片步耗时对比">${bars}</div>
      <div class="dc-piece">
        <div><span>第 ${s.shard+1} 批 · ${s.shard*2}–${part.end} 秒</span><b>Step ${3981+s.shard*2}–${3980+part.end}</b></div>
        <div><span>平均步耗时</span><b>${s.sec(part.stepMs)} s</b></div>
        <div><span>R2 等待峰值</span><b>${part.waitMs} ms</b></div>
      </div>`;
  }
  function captureCard(s){
    const [head,text,buttons]=notice(s);
    return `<div class="dc-row dc-section-title"><h3>性能采集</h3><span class="dc-meta">轻量监控 · ${s.batchCount} / 4 批已落盘</span></div>
      <section class="dc-notice ${s.phase==='alert'||s.phase==='configure'?'dc-incident':''}">
        <div><strong>${head}</strong><span>${text}</span></div>
        <div class="dc-tools">${buttons}${s.phase!=='starting'?s.button('details','采集详情'):''}</div>
      </section>
      ${s.started&&s.dock!=='capture'?`<div class="dc-row dc-compact-status"><span>动态补采 · ${s.ready} / ${s.max} 批已落盘</span>${link('capture','查看分片')}</div>`:''}
      ${performance(s)}`;
  }
  function eventRows(s,logs){
    const events=logs?[...s.events].reverse():s.events.filter(e=>!['batch','shard'].includes(e[2])||e[3]===3);
    return events.map(([step,text,kind,i])=>`<div class="dc-entry">
      <span>Step ${s.number(step)}</span><span>${text}</span>
      ${logs?'':link(kind,kind==='result'?'查看初判':kind==='checkpoint'?'查看断点':'定位',i)}</div>`).join('');
  }
  function artifacts(s){
    const entry=(label,name,status)=>`<div class="dc-entry"><span>${label}</span><code>${name}</code><span>${status}</span></div>`;
    return (s.complete?entry('性能数据',s.directory,s.phase==='done'?s.button('insight','打开 Insight'):link('result','查看初判')):'')+
      (s.complete&&s.plan.extra?entry('扩展组','./prof_attach/group_2','Rank 4–7'):'')+
      (s.complete?entry('分析结果','Rank 2 · Notify_Wait 86.365 ms',s.button('confirm','关联对话')):'')+
      (s.batchCount?entry('训练断点','checkpoint-3960',s.point==='checkpoint'?'已定位':'已保存'):'正在准备断点')+
      (s.phase==='done'?entry('训练结果','checkpoint-6000','已归档'):'');
  }
  function dockContent(s){
    if(s.dock==='artifacts')return artifacts(s);
    if(s.dock==='feed'||s.dock==='log')return eventRows(s,s.dock==='log');
    if(s.dock==='timeline')return `<div class="dc-timeline">${s.events.slice().reverse().filter(e=>e[2]!=='shard').map(([n,t,k,i])=>`<button type="button" data-dc-point="${k}" data-index="${i??''}" title="${t}"><b>Step ${s.number(n)}</b><span>${t.split(/[，。]/)[0]}</span></button>`).join('')}</div>`;
    if(s.dock==='perf'){
      const i=s.selected,b=s.batches[i];
      if(!b)return '正在收集第一批数据';
      return `<div class="dc-kpis"><div><span>轻量监控 · 第 ${i+1} 批</span><strong>Step ${s.range(i)}</strong></div>
        <div><span>平均步耗时</span><strong>${b.mean} s</strong></div><div><span>最慢一步</span><strong>${b.peak} ms</strong></div>
        <div><span>Rank 2 等待峰值</span><strong>${b.wait} ms</strong></div>${s.button('details','查看分批数据')}</div>`;
    }
    return `<div class="dc-row"><b>${s.started?'动态补采 · '+s.phaseName:'动态采集准备就绪'}</b>${s.button('details','查看进程与分片')}</div>
    <p>${s.summary}</p>${s.started?shards(s):'确认后开始记录下一段训练数据。'}`;
  }

  let sequence=0;
  function create(pane) {
    pane.classList.add('dc-view','dc-board-pane');
    const prefix='board-'+(++sequence)+'-';
    const ui=document.createElement('main');
    ui.className='dc-ui dc-dashboard';
    const model=window.MS_DYNAMIC_CAPTURE.model;
    ui.setAttribute('aria-label','监控大盘 · '+model);
    ui.innerHTML=`<header class="dc-board-header">
      <div class="dc-row"><div class="dc-title"><h2>${model}</h2><span class="dc-state"></span><span class="dc-meta">PyTorch · 8 卡微调 · npu-dev-01</span></div>
      <span class="dc-job-count"></span></div>
      ${v2.progress}
      <div class="dc-axis-events" aria-label="训练事件"></div>
    </header>
    <div class="dc-workspace">
      <section class="dc-board-graph msds-panel"><style>${v2.css}</style>${v2.graph}
        <footer><span class="dc-graph-note"></span><span>拖动平移 · 滚轮缩放</span></footer>
      </section>
      <aside class="dc-monitor msds-panel" aria-label="采集状态"></aside>
    </div>
    <section class="dc-dock msds-panel">${v2.tabs}<div class="dc-dock-content" role="tabpanel" tabindex="0"></div></section>`;
    ui.querySelectorAll('[onclick]').forEach(b=>b.removeAttribute('onclick'));
    const q=selector=>ui.querySelector(selector);
    // More than one host can be open. Keep all fragment IDs and ARIA references local.
    for(const el of ui.querySelectorAll('[id]')){
      el.dataset.v2=el.id;
      el.id=prefix+el.id;
    }
    const v=name=>q('[data-v2="'+name+'"]');
    const toolbar=v('progressTopbar');
    toolbar.title='训练进度 · 选择下方事件回看关联数据';
    const marker=document.createElement('button');
    marker.className='dc-progress-marker';
    marker.type='button';
    marker.title='Step 3980 · 查看轻量监控告警';
    marker.setAttribute('aria-label',marker.title);
    marker.dataset.dcPoint='alert';
    v('progressTrack').append(marker);
    const meter=v('progressThumb');
    meter.removeAttribute('tabindex');
    meter.setAttribute('role','progressbar');
    meter.setAttribute('aria-label','当前训练步数');
    const menu=q('.twin-dock-tablist');
    menu.classList.add('msds-underline-tabs');
    q('[data-dock-tab=artifacts]').insertAdjacentHTML('beforebegin','<button type="button" role="tab" data-dock-tab="capture">采集</button>');
    const panel=q('.dc-dock-content');
    panel.id=prefix+'evidence';
    const controls=[...menu.querySelectorAll('[data-dock-tab]')];
    controls.forEach(btn=>{
      btn.className='msds-underline-tabs__tab';
      btn.id=prefix+btn.dataset.dockTab;
      btn.setAttribute('aria-controls',panel.id);
    });
    menu.addEventListener('keydown',event=>{
      const i=controls.indexOf(event.target);
      const target={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if(i<0||target==null)return;
      event.preventDefault();
      controls[target].focus();
      controls[target].click();
    });
    pane.replaceChildren(ui);
    const network=graph(q('.dc-board-graph'));
    const update=s=>{
      ui.dataset.phase=s.phase;
      const pending=['alert','configure','review'].includes(s.phase);
      q('.dc-state').textContent=s.status;
      q('.dc-job-count').textContent=pending?'1 项待处理':s.phase==='done'?'制品已归档':'监控中';
      q('.dc-job-count').classList.toggle('is-pending',pending);
      const progress=(s.step/s.target*100).toFixed(1)+'%';
      v('progressFill').style.width=progress;
      meter.style.left=progress;
      marker.hidden=s.batchCount<4;
      // The checkpoint, alert and follow-up capture are within 40 steps. The
      // rail marks the trigger and the event buttons resolve individual windows.
      marker.style.left=(3980/s.target*100)+'%';
      meter.setAttribute('aria-valuenow',s.step);
      meter.setAttribute('aria-valuemax',s.target);
      v('progressStepCurrent').textContent='Step '+s.number(s.step);
      v('progressStepTotal').textContent=s.number(s.target);
      v('progressElapsed').textContent=progress;
      fill(q('.dc-axis-events'),axis(s));
      network.update(s);
      fill(q('.dc-monitor'),captureCard(s).replaceAll('dc-fill',prefix+'fill'));
      for(const btn of controls){
        const current=btn.dataset.dockTab===s.dock;
        btn.setAttribute('aria-selected',String(current));
        btn.tabIndex=current?0:-1;
        if(current)panel.setAttribute('aria-labelledby',btn.id);
      }
      const switched=panel.dataset.mode!==s.dock;
      panel.dataset.mode=s.dock;
      fill(panel,dockContent(s));
      if(switched)panel.scrollTop=0;
    };
    return {update,destroy:network.destroy};
  }
  function details(pane,s) {
    const configure=s.phase==='configure';
    if(!pane.firstElementChild)pane.innerHTML='<main class="dc-ui dc-details" aria-label="msProf 动态采集"></main>';
    const ui=pane.firstElementChild;
    const toggle=(key,label)=>`<label><input type="checkbox" data-setting="${key}" ${s.plan[key]?'checked':''}>${label}</label>`;
    const settings=configure?`<div class="dc-settings">
      ${toggle('container','容器 PID')}${toggle('extra','加采 Rank 4–7')}&nbsp;HCCL 通信（必采）${toggle('host','Host 调度')}
      <div class="dc-checks">${[5,10,20].map(n=>`<label><input type="radio" name="detail-window" data-setting="duration" value="${n}" ${s.plan.duration===n?'checked':''}>${n} 秒</label>`).join('')}</div></div>`:'';
    const state={connecting:'连接中',recording:'采集中',flushing:'正在写盘',parsing:'已断开'}[s.phase]||(s.complete?'已完成':'可连接');
    const rows=Array.from({length:s.count},(_,i)=>`<tr class="${i===2?'dc-hot':''}"><td>Rank ${i}</td><td>NPU ${i}</td><td>${4212+i}</td><td>${28+i}</td><td>${state}</td></tr>`).join('');
    const files=s.pieces.map((p,i)=>`<tr><td>${p.ready?link('shard','part_'+p.label,i):'part_'+p.label}</td>
      <td>${2*i}–${p.end} s</td><td>${p.ready?p.size+' MiB':'—'}</td><td>${p.ready?'已落盘':'待写入'}</td><td>${s.complete?p.waitMs+' ms':'—'}</td></tr>`).join('');
    const controls=s.phase==='alert'?s.button('propose','查看 Agent 建议',true):configure?s.button('collect','立即补采',true):s.button('confirm',s.complete?'查看初判':'查看对话');
    ui.dataset.phase=s.phase;
    fill(ui,`<header class="dc-row"><div><h2>动态采集</h2><span class="dc-meta"> ${s.model} · npu-dev-01 · Dynamic Attach</span></div>
      <div class="dc-checks">${s.button('monitor','返回监控大盘')}${controls}</div></header>
      <section class="msds-panel"><h3>目标进程 · ${s.count} 个</h3>
        <p>${s.summary}</p>${settings}
        <table><thead><tr><th>Rank</th><th>设备</th><th>宿主机 PID</th><th>容器 PID</th><th>状态</th></tr></thead>
          <tbody>${rows}</tbody></table>
        <p class="dc-meta">动态采集已启用，已核对进程 socket。排除启动器 PID 4201，Rank 2 与 Rank 0、1、3 同组。</p>
      </section>
      ${s.started?`<section class="msds-panel"><h3>分片与完整性</h3>${shards(s)}
        <p><code>${s.directory}</code>${s.plan.extra?' · Rank 4–7 另存 ./prof_attach/group_2':''}</p>
        <table><thead><tr><th>分片</th><th>时间窗</th><th>大小</th><th>状态</th><th>R2 等待</th></tr></thead><tbody>${files}</tbody></table>
        <p class="dc-meta">${s.complete?'分片已齐，已完成解析。':'等待写盘和解析。'}${s.plan.host?'已选择 Host 调度。':'未采 Host 调度。'}</p></section>`:''}
      <section class="msds-panel"><h3>分批性能 · 轻量监控</h3>${s.trend}${s.batchList}</section>`);
  }
  return {create,details};
})();
