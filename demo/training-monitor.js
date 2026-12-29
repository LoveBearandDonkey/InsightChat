/* Adapt training-monitoring-v2 to the eight-card run. The host owns navigation
   and the run clock. A dashboard or a detail tab can be destroyed at any time. */
window.MS_CAPTURE_MONITOR=(()=>{
  'use strict';
  const attrs=['data-capture-run','data-batch','data-shard','data-dc-point'];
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
  // Send measurements and named commands only. V2 owns the actual chart,
  // native dock, time machine and layout in both the published and offline page.
  const action = (action,label,primary=false) => ({action,label,primary});
  const point = (point,label,index) => ({point,label,index});
  function summary(s) {
    switch(s.phase) {
      case 'starting':return ['轻量监控','每 5 步汇总一次步耗时和通信等待。',[]];
      case 'alert':return ['第 4 批出现慢步','步均耗时从 0.80 秒升至 1.08 秒，增加 35%。Rank 2 最长等待 84 ms，建议补采同组通信。',[action('propose','查看 Agent 建议',true)]];
      case 'configure':return ['补采方案待确认',s.summary,[action('confirm','返回确认卡片',true)]];
      case 'review':return ['已复现等待，建议继续训练',`Rank 2 的 Notify_Wait 持续 86.365 ms，末批步耗时已回落到 ${s.sec(s.pieces.at(-1).stepMs)} 秒。`,[action('resume','继续训练',true),action('confirm','分析与其他方案')]];
      case 'finishing':return [s.decision+'中','已保留本次补采和初判结果。',[]];
      case 'done':return ['训练与采集均已完成',s.fullGroup?'6,000 步训练结果已归档，可在时间线上核对四卡到达时间。':'6,000 步训练结果已归档，可在时间线上核对 Rank 2 的通信等待。',[action('insight','导入 Insight 查看时间线',true),action('replay','重新演示')]];
      default:return ['动态补采 · '+s.phaseName,s.summary+'，已落盘 '+s.total+' MiB。',[action('confirm','查看对话')]];
    }
  }

  function measurements(s) {
    const captured=s.started && !['alert','batch'].includes(s.point);
    if (captured) {
      const shard=s.pieces[s.shard];
      const steps=s.pieces.map(p=>3980+p.end);
      const values=s.pieces.map(p=>p.ready?p.stepMs/1000:null);
      const range=s.complete ? `第 ${s.shard+1} 批 · 步均 ${s.sec(shard.stepMs)} s · R2 等待 ${shard.waitMs} ms` :
        `${s.seconds} / ${s.plan.duration} 秒`;
      return {
        metric:{label:'分片平均步耗时（秒）',range,steps,values,domain:[0.6,1.2],
          anomalies:s.complete?[steps[0]]:[]},
        shards:s.pieces.map((p,i)=>({...point('shard',p.label,i),disabled:!p.ready,selected:s.shard===i && p.ready,
          title:`第 ${i+1} 批 · ${2*i}–${p.end} 秒 · ${p.ready?'已落盘':'等待写入'}`})),
      };
    }
    const steps=Array.from({length:20},(_,i)=>3961+i);
    const values=s.batches.flatMap((batch,i)=>batch.steps.map(v=>i<s.batchCount?v/1000:null));
    const batch=s.batches[s.selected];
    const range=batch ? `Step ${s.range(s.selected)} · 步均 ${batch.mean} s · R2 等待 ${batch.wait} ms` : '等待首批数据';
    return {
      metric:{label:'单步耗时（秒）',range,steps,values,domain:[0.5,1.3],
        anomalies:steps.filter((_,i)=>values[i]>1.15)},
      shards:[],
    };
  }

  function boardState(s) {
    const [heading,finding,actions]=summary(s);
    if(s.complete)actions.push(['batch','alert'].includes(s.point)?point('result','对照补采'):point('alert','回看慢步'));
    if(s.started)actions.push(action('details','采集详情'));
    const artifacts=[];
    if(s.complete){
      artifacts.push({name:'性能数据',text:s.directory,link:s.phase==='done'?action('insight','打开 Insight',true):point('result','查看初判')});
      if(s.extraRanks)artifacts.push({name:'Rank '+s.extraRanks,text:'./prof_attach/group_2'});
      artifacts.push({name:'分析结果',text:'Rank 2 · Notify_Wait 86.365 ms',link:action('confirm','关联对话')});
    }
    artifacts.push({name:'训练断点',text:s.batchCount?'checkpoint-3960 · 已保存':'正在准备断点'});
    if(s.phase==='done')artifacts.push({name:'训练结果',text:'checkpoint-6000 · 已归档',link:action('replay','重新演示')});
    const log=s.events.map(([step,text])=>({name:'Step '+s.number(step),text}));
    const feed=s.events.map(([, ,key,i],j)=>({...log[j],link:point(key,'定位',i)}));
    const events=s.events.filter(([, ,key])=>!['shard','batch'].includes(key)).map(([step,text,key])=>({
      step, name:text.split(/[，。]/)[0], detail:text, type:({alert:'warn',checkpoint:'artifact',artifacts:'artifact',result:'notify'})[key]||'event',
    }));
    return {
      model:s.model,step:s.step,target:s.target,phase:s.phase,status:s.status,dock:s.dock,pending:s.pending,
      heading,finding,actions,artifacts,feed,log:log.reverse(),events,...measurements(s),
      summary:s.started?`已落盘 ${s.ready} / ${s.max} 批`:`已落盘 ${s.batchCount} / 4 批`,
    };
  }

  function create(pane,dispatch) {
    pane.classList.add('dc-view','dc-board-pane');
    let frame,latest,markReady;
    const firstUpdate=new Promise(resolve=>{markReady=resolve;});
    const send=()=>frame?.contentWindow?.postMessage({type:'training-monitor:state',run:latest},'*');
    const receive=e=>{
      if(!frame?.isConnected || e.source!==frame.contentWindow || e.origin!=='null' ||
         e.data?.type!=='training-monitor:command')return;
      if(e.data.kind==='ready')markReady();
      else dispatch(e.data);
    };
    window.addEventListener('message',receive);
    const loaded=window.MS_TRAINING_MONITORING.render(pane,embedded=>{
      frame=embedded;
      if(latest)send();
    });
    return {
      // Start the 8-second window after V2 has applied the first measurements.
      ready:loaded.then(()=>frame && firstUpdate),
      update(s){latest=boardState(s);send();},
      destroy(){markReady();window.removeEventListener('message',receive);},
    };
  }
  function details(pane,s) {
    if(!pane.firstElementChild)pane.innerHTML='<main class="dc-ui dc-details" aria-label="msProf 动态采集"></main>';
    const ui=pane.firstElementChild;
    const state={connecting:'连接中',recording:'采集中',flushing:'正在写盘',parsing:'已断开'}[s.phase]||(s.complete?'已完成':'可连接');
    const rows=s.plan.ranks.map(i=>`<tr class="${i===2?'dc-hot':''}"><td>Rank ${i}</td><td>NPU ${i}</td><td>${4212+i}</td><td>${28+i}</td><td>${state}</td></tr>`).join('');
    const files=s.pieces.map((p,i)=>`<tr><td>${p.ready?link('shard','part_'+p.label,i):'part_'+p.label}</td>
      <td>${2*i}–${p.end} s</td><td>${p.ready?p.size+' MiB':'—'}</td><td>${p.ready?'已落盘':'待写入'}</td><td>${s.complete?p.waitMs+' ms':'—'}</td></tr>`).join('');
    const controls=s.button('confirm',s.complete?'查看初判':'查看对话');
    ui.dataset.phase=s.phase;
    fill(ui,`<header class="dc-row"><div><h2>动态采集</h2><span class="dc-meta"> ${s.model} · npu-dev-01 · Dynamic Attach</span></div>
      <div class="dc-checks">${s.button('monitor','返回监控大盘')}${controls}</div></header>
      <section class="msds-panel"><h3>目标进程 · ${s.count} 个</h3>
        <p>${s.summary}</p>
        <table><thead><tr><th>Rank</th><th>设备</th><th>宿主机 PID</th><th>容器 PID</th><th>状态</th></tr></thead>
          <tbody>${rows}</tbody></table>
        <p class="dc-meta">动态采集已启用，已核对进程 socket。排除启动器 PID 4201，Rank 2 与 Rank 0、1、3 同组。</p>
      </section>
      ${s.started?`<section class="msds-panel"><h3>分片与完整性</h3>${shards(s)}
        <p><code>${s.directory}</code>${s.extraRanks?' · Rank '+s.extraRanks+' 另存 ./prof_attach/group_2':''}</p>
        <table><thead><tr><th>分片</th><th>时间窗</th><th>大小</th><th>状态</th><th>R2 等待</th></tr></thead><tbody>${files}</tbody></table>
        <p class="dc-meta">${s.complete?'分片已齐，已完成解析。':'等待写盘和解析。'}${s.plan.host?'已选择 Host 调度。':'未采 Host 调度。'}</p></section>`:''}
      <section class="msds-panel"><h3>分批性能 · 轻量监控</h3>${s.trend}${s.batchList}</section>`);
  }
  return {create,details};
})();
