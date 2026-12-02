/* Preserves the strategy map layout and connects Apply to the chat host. */
(function (root, adapt) {
  if (typeof module === 'object' && module.exports) module.exports = adapt;
  else root.adaptFsdpWebview = adapt;
})(globalThis, function adaptFsdpWebview(html, scrollbarUrl) {
  function replaceOnce(original, replacement) {
    const start = html.indexOf(original);
    if (start < 0 || html.indexOf(original, start + original.length) >= 0) {
      throw new Error(`FSDP strategy map integration point changed: ${original}`);
    }
    html = html.slice(0, start) + replacement + html.slice(start + original.length);
  }

  replaceOnce('</head>', `<style>
  .strategy-toolbar-band { display: none; }
  </style>
  </head>`);
  replaceOnce('.live-capacity-apply{display:block;width:100%;min-height:36px;margin-top:16px}', `.live-capacity-apply{display:block;width:100%;min-height:36px;margin-top:16px}
  @container strategy-layout (width > 790px){
   .live-capacity-apply-dock{position:sticky;bottom:-16px;background:var(--surface-1);margin-top:16px;padding:8px 0 4px}
   .live-capacity-apply-dock .live-capacity-apply{margin:0}
  }`);
  replaceOnce('const fineCapacityApply=\'<button type="button" class="primary live-capacity-apply">应用方案</button>\';',
    'const fineCapacityApply=\'<div class="live-capacity-apply-dock"><button type="button" class="primary live-capacity-apply">应用方案</button></div>\';');

  const clickHandler = ' if(t.dataset.step!==void 0){this.goToStep(Number(t.dataset.step));return;}';
  replaceOnce(clickHandler, ` if(t.matches('.live-capacity-apply')&&!this.busy){
    const d=fineState(),context=fineCapacityPreview(),preview=finePreviewRecommendation();
    const custom=fineCustomOpen&&fineDraftReady(d)&&!context.draftUnassessed;
    if(context.error||(!preview&&!custom)){
     this.error=context.error||'请选择推荐方案，或先配置自定义策略。';this.draw();return;
    }
    const candidate=preview?.row??context.current;
    const draft=!preview&&custom?fineCompiledDraft(d):null;
    const rules=preview?.row.rules??draft.rules;
    const topRank=fineWorst(candidate.memory);
    const payload={
     type:'insightchat:fsdp-plan',name:preview?.row.name??'自定义策略',
     backend:d.backend,caseId:B.id,dataLevel:B.data_level,budget:fineBudget(d),
     rules:(draft?.checkpoint?.moduleRules??rules).map(rule=>{
      const module=B.modules.find(item=>item.id===rule.target);
      return {...rule,path:module?.path,rank:module?.rank};
     }),
     checkpoint:draft?.checkpoint?.memory??null,
     stepMs:candidate.predicted_step_ms,feasible:candidate.memory.feasible,
     rank:topRank.rank,peakGiB:topRank.peak_bytes/P
    };
    window.parent.postMessage(payload,location.origin==='null'?'*':location.origin);
    return;
   }
  ${clickHandler}`);

  replaceOnce(' get canCompare(){', ` recommendationSummary(){
  const model=fineRecommendations();
  if(!model.base||!model.rows)return null;
  const describe=candidate=>({id:candidate.id,name:candidate.name,peakGiB:finePeak(candidate.memory)/P,
   stepMs:candidate.predicted_step_ms,rank:candidate.memory.worst_rank,feasible:candidate.memory.feasible,
   rules:(candidate.rules||[]).map(rule=>{
    const module=B.modules.find(item=>item.id===rule.target);
    return {policy:rule.policy,path:module?.path||rule.target,rank:module?.rank,layer:module?.layer};
   })});
  return {budget:fineBudget(),baseline:describe(model.base),candidates:model.rows.map(describe)};
 }
 get canCompare(){`);

  replaceOnce('faqDialog.addEventListener(\'close\', () => faqToggle.focus({preventScroll: true}));', `faqDialog.addEventListener('close', () => faqToggle.focus({preventScroll: true}));
  function announceEmbeddedStrategyReady() {
    if (!lab.shadowRoot?.querySelector('[data-recommend-preview]')) return;
    lab.removeEventListener('strategy-step-state', announceEmbeddedStrategyReady);
    if (window.parent !== window) window.parent.postMessage({type:'insightchat:fsdp-ready',summary:lab.recommendationSummary()}, location.origin==='null'?'*':location.origin);
  }
  lab.addEventListener('strategy-step-state', announceEmbeddedStrategyReady);
  announceEmbeddedStrategyReady();`);
  replaceOnce('</body>', '<script src="'+scrollbarUrl+'"></script>\n</body>');

  return html;
});
