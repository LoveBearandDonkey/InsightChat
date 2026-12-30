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
      const name=`分片 ${p.label} · ${p.start}–${p.end} 秒 · ${p.ready?'已落盘':'等待写入'}`;
      return `<button type="button" class="${p.ready?'is-written':i===s.ready?'is-writing':''}${s.complete&&p.waitMs>80?' dc-slow':''}" data-shard="${i}" title="${name}" aria-label="${name}" aria-pressed="${i===s.shard&&s.complete}" ${p.ready?'':'disabled'}>${p.label}</button>`;
    }).join('');
    const part=s.pieces[s.shard];
    return `<section class="dc-sampling">
      <div class="dc-row"><strong>已采集 ${s.seconds}/${s.plan.duration} 秒 · 已落盘 ${s.total} MiB</strong><span>已写入 ${s.ready}/${s.max} 个分片</span></div>
      <div class="dc-shards">${blocks}</div>
      <div class="dc-meta">${s.complete?`分片 ${part.label} · ${part.start}–${part.end} 秒 · 平均步耗时 ${s.sec(part.stepMs)} 秒 · Rank 2 等待 ${part.waitMs} ms`:'每 2 秒写入一个分片，全部落盘后自动分析'}</div>
    </section>`;
  }

  // Runs in the V2 frame. Keep the popover next to its trigger even when the
  // dock scrolls, and let the browser handle Escape, outside clicks and focus.
  function bindAdvice(bindPlan) {
    const actions=document.getElementById('captureActions');
    const bubble=document.getElementById('captureAdvice');
    const body=bubble.querySelector('.advice-body');
    const reply=document.getElementById('captureAdviceReply');
    const openChat=document.getElementById('captureAdviceOpen');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    function syncTheme(){
      bubble.dataset.msTheme=document.documentElement.dataset.theme==='dark'?'chase':'calc';
    }
    syncTheme();
    new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    const host=document.body.dataset.captureHost;
    const send=(kind,value)=>parent.postMessage({type:'training-monitor:command',kind,value},host==='null'?'*':host);
    const card=bubble.querySelector('.dc-card');
    const syncPlan=bindPlan(card,plan=>send('plan',plan));
    let lastPlan;
    window.addEventListener('message',e=>{
      if(e.source!==parent || e.origin!==host || e.data?.type!=='training-monitor:state')return;
      const plan=e.data.run.plan;
      const key=JSON.stringify(plan);
      if(plan && key!==lastPlan)syncPlan(plan);
      lastPlan=key;
    });
    card.querySelector('[data-capture-run="collect"]').addEventListener('click',()=>{
      bubble.hidePopover();
      send('action','collect');
    });
    let trigger, animation;

    // Reserve the lines of the reply so typing does not move the text.
    const walker=document.createTreeWalker(reply,NodeFilter.SHOW_TEXT);
    const parts=[];
    let length=0;
    while(walker.nextNode()){
      const node=walker.currentNode;
      parts.push({node,text:node.data,start:length,tail:document.createElement('span')});
      length+=node.length;
    }
    for(const part of parts){
      part.tail.setAttribute('aria-hidden','true');
      part.node.after(part.tail);
    }
    function typeReply(){
      const start=performance.now();
      let cardShownAt, actionsAt;
      bubble.dataset.reveal='reply';
      function tick(){
        const now=performance.now();
        const count=motion.matches?length:1+Math.floor((now-start)/24);
        for(const {node,text,start:offset,tail} of parts){
          const n=Math.max(0,count-offset);
          if(node.length!==Math.min(n,text.length)){
            node.data=text.slice(0,n);
            tail.dataset.rest=text.slice(n);
          }
          tail.classList.toggle('typing',n>0 && n<=text.length && count<length);
        }
        if(count>=length){
          if(cardShownAt===undefined){
            cardShownAt=now;
            bubble.dataset.reveal='card';
          }
          if(!motion.matches && actionsAt===undefined && now-cardShownAt>=280){
            // Bring the controls into view without scrolling past the title on
            // a narrow screen. Leave the text in place if the whole plan fits.
            const offset=Math.min(reply.offsetHeight,body.scrollHeight-body.clientHeight);
            if(offset>0)body.scrollTo({top:offset,behavior:'smooth'});
            actionsAt=now+(offset>0?240:40);
          }
          if(motion.matches || (actionsAt!==undefined && now>=actionsAt)){
            bubble.dataset.reveal='actions';
            return;
          }
        }
        animation=requestAnimationFrame(tick);
      }
      tick();
    }
    function place(){
      if(!bubble.matches(':popover-open'))return;
      if(!trigger?.getClientRects().length)return bubble.hidePopover();
      const rect=trigger.getBoundingClientRect();
      const {top,right}=actions.closest('.capture-summary').getBoundingClientRect();
      // Pick the anchor from the complete answer once, even while the card is
      // clipped. The pointer stays put when the two controls appear.
      const maxHeight=Math.min(innerHeight-24,Math.max(272,rect.top-24));
      bubble.style.maxHeight=maxHeight+'px';
      const chrome=bubble.offsetHeight-body.offsetHeight;
      const height=Math.min(maxHeight,body.scrollHeight+chrome);
      bubble.style.setProperty('--reply-height',reply.offsetHeight+'px');
      bubble.style.setProperty('--body-height',height-chrome+'px');
      const anchor=top>=height+24?top:rect.top;
      bubble.style.right=Math.max(12,Math.min(innerWidth-right,innerWidth-bubble.offsetWidth-12))+'px';
      bubble.style.bottom=Math.max(12,Math.min(innerHeight-anchor+12,innerHeight-height-12))+'px';
      bubble.style.setProperty('--tip-x',rect.left+rect.width/2-bubble.getBoundingClientRect().left+'px');
      bubble.setAttribute('data-positioned','');
    }
    function bindTrigger(){
      trigger=actions.querySelector('[data-capture-run="propose"]');
      if(trigger){
        trigger.setAttribute('popovertarget',bubble.id);
        trigger.setAttribute('aria-haspopup','dialog');
      }else if(bubble.matches(':popover-open'))bubble.hidePopover();
    }
    new MutationObserver(bindTrigger).observe(actions,{childList:true});
    bindTrigger();
    bubble.addEventListener('beforetoggle',e=>{
      cancelAnimationFrame(animation);
      bubble.removeAttribute('data-positioned');
      if(e.newState==='open'){
        body.scrollTop=0;
        typeReply();
      }
    });
    bubble.addEventListener('toggle',place);
    const resize=new ResizeObserver(place);
    resize.observe(actions);
    resize.observe(reply);
    resize.observe(card);
    window.addEventListener('resize',place);
    document.getElementById('dockPanelCapture').addEventListener('scroll',place,{passive:true});
    openChat.addEventListener('click',()=>{
      bubble.hidePopover();
      send('action','confirm');
    });
  }

  function prepareAdvice(doc,{explanation,card,bindPlan}) {
    // Older V2 releases show file counters in the dock. Use the bundled
    // dashboard until the published page includes the elapsed-time display.
    if(!doc.getElementById('captureProgress'))throw new Error('Incompatible capture panel');
    // The offline document already bundles these files. Published V2 has a
    // different base URL, so resolve the shared controls against the host.
    if(!doc.getElementById('capturePlanStyles')){
      for(const path of ['../timeline-kit/src/msds/chase.css','vendor/msds/slider-input.css','vendor/msds/choices.css','dynamic-capture.css']){
        const style=doc.createElement('link');
        style.rel='stylesheet';
        style.href=new URL(path,document.baseURI).href;
        doc.head.append(style);
      }
      const slider=doc.createElement('script');
      slider.src=new URL('vendor/msds/slider-input.js',document.baseURI).href;
      doc.head.append(slider);
    }
    doc.head.insertAdjacentHTML('beforeend',`<style>
      #captureAdvice {
        position:fixed;inset:auto;margin:0;box-sizing:border-box;overflow:visible;
        width:min(672px,100vw - 24px);padding:16px;box-shadow:0 6px 24px rgb(0 0 0 / 16%);
      }
      #captureAdvice:popover-open {display:flex;flex-direction:column}
      #captureAdvice:not([data-positioned]) {visibility:hidden}
      #captureAdvice::after {
        content:"";position:absolute;bottom:-7px;left:clamp(24px,var(--tip-x),100% - 24px);
        width:12px;height:12px;transform:translateX(-50%) rotate(45deg);
        background:var(--surface-1);border:solid color-mix(in srgb,var(--primary) 50%,var(--surface-1));
        border-width:0 1px 1px 0;pointer-events:none;
      }
      #captureAdvice .advice-body {overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scroll-padding-bottom:52px}
      #captureAdvice[data-reveal="reply"] .advice-body {max-height:var(--reply-height,0px);overflow:clip}
      #captureAdvice[data-reveal="reply"] .dc-card,
      #captureAdvice:not([data-reveal="actions"]) .advice-actions {visibility:hidden}
      @media (prefers-reduced-motion:no-preference) {
        #captureAdvice[data-reveal="card"] .advice-body {
          max-height:var(--body-height);overflow:hidden;transition:max-height 280ms ease-out;
        }
        #captureAdvice[data-reveal="actions"] .advice-actions {animation:advice-actions-in 160ms ease-out}
        @keyframes advice-actions-in {from {opacity:0;transform:translateY(-4px)}}
      }
      #captureAdviceReply p {margin:0;color:var(--foreground);font:14px/22px var(--font-sans);text-wrap:wrap}
      #captureAdviceReply p:first-child {padding-right:20px}
      #captureAdviceReply p+p {margin-top:8px}
      #captureAdviceReply [data-rest]::after {content:attr(data-rest);visibility:hidden}
      #captureAdviceReply .typing::before {
        content:"";position:absolute;width:2px;height:16px;margin-top:3px;background:var(--primary);
      }
      #captureAdviceClose {
        position:absolute;top:12px;right:8px;z-index:2;display:grid;place-items:center;width:24px;height:24px;
        border:0;border-radius:6px;color:var(--foreground-secondary);background:none;cursor:pointer;
      }
      #captureAdviceClose:hover {color:var(--foreground);background:var(--surface-2)}
      #captureAdvice .dc-card {
        --font-sans:inherit;--font-mono:inherit;--msds-ink-tertiary:inherit;
        --brand-fill:inherit;--msds-brand-on-fill:inherit;
      }
      #captureAdvice .msds-panel__body {gap:8px;padding:0 12px}
      #captureAdvice .msds-panel__header {min-height:40px;padding:8px 12px}
      #captureAdvice .advice-actions {
        position:sticky;bottom:0;display:flex;gap:8px;align-items:center;justify-content:space-between;
        padding:8px 0 12px;background:var(--surface-1);
      }
      #captureAdvice .advice-actions button {white-space:nowrap}
      #captureAdviceOpen.msds-button {
        gap:4px;padding:0;border:0;background:transparent;color:var(--brand-blue);box-shadow:none;
      }
      #captureAdviceOpen.msds-button:is(:hover,:focus-visible,:active) {color:var(--brand-blue-hover)}
      @media (max-width:400px) {
        #captureAdvice {padding:12px}
        #captureAdvice .advice-actions .msds-button--primary {padding-inline:8px}
      }
      @container dc-plan (min-width:548px) {
        #captureAdvice .dc-processes .dc-choice-grid {grid-template-columns:repeat(4,minmax(0,1fr))}
      }
    </style>`);
    doc.querySelector('#dockPanelCapture .capture-summary').insertAdjacentHTML('beforeend',`
      <div id="captureAdvice" class="msds-capability-card" data-reveal="reply" popover="auto" role="dialog" aria-label="Agent 建议">
        <button id="captureAdviceClose" type="button" popovertarget="captureAdvice" popovertargetaction="hide" aria-label="关闭建议">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8m0-8-8 8"/></svg>
        </button>
        <div class="advice-body">
          <div id="captureAdviceReply">${explanation}</div>
          ${card}
        </div>
        <div class="advice-actions">
          <button type="button" id="captureAdviceOpen" class="msds-button">在对话中打开<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8h12m-5-5 5 5-5 5"/></svg></button>
        </div>
      </div>`);
    const footer=doc.querySelector('#captureAdvice .advice-actions');
    const collect=doc.querySelector('#captureAdvice [data-capture-run="collect"]');
    collect.classList.remove('msds-button--large');
    collect.replaceWith(footer);
    footer.prepend(collect);
    const script=doc.createElement('script');
    script.textContent='('+bindAdvice.toString()+')('+bindPlan.toString()+');';
    doc.body.append(script);
  }

  function create(pane,dispatch,advice) {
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
    },doc=>prepareAdvice(doc,advice));
    return {
      // Start the 8-second window after V2 has applied the first measurements.
      ready:loaded.then(()=>frame && firstUpdate),
      update(s){latest=s;send();},
      destroy(){markReady();window.removeEventListener('message',receive);},
    };
  }
  function details(pane,s) {
    if(!pane.firstElementChild)pane.innerHTML='<main class="dc-ui dc-details" aria-label="msProf 动态采集"></main>';
    const ui=pane.firstElementChild;
    const state={connecting:'连接中',recording:'采集中',flushing:'正在写盘',parsing:'已断开'}[s.phase]||(s.complete?'已完成':'可连接');
    const rows=s.plan.ranks.map(i=>`<tr class="${i===2?'dc-hot':''}"><td>Rank ${i}</td><td>NPU ${i}</td><td>${4212+i}</td><td>${28+i}</td><td>${state}</td></tr>`).join('');
    const files=s.pieces.map((p,i)=>`<tr><td>${p.ready?link('shard','part_'+p.label,i):'part_'+p.label}</td>
      <td>${p.start}–${p.end} 秒</td><td>${p.ready?p.size+' MiB':'—'}</td><td>${p.ready?'已落盘':'待写入'}</td><td>${s.complete?p.waitMs+' ms':'—'}</td></tr>`).join('');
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
      <section class="msds-panel"><h3>训练步耗时 · 轻量监控</h3>${s.trend}${s.batchList}</section>`);
  }
  return {create,details};
})();
