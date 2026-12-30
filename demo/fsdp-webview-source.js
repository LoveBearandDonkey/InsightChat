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

  if (!/<button\b[^>]*\blive-capacity-apply\b[^>]*>/.test(html) || !html.includes('data-optimize-first')) {
    throw new Error('FSDP strategy map integration point changed: live capacity action');
  }
  // Contain the absolutely positioned range descriptions in the scrolling form.
  // Otherwise they extend the document and #memory-modeling scrolls the entire frame.
  replaceOnce('</head>', '<style>#model-form-panel{position:relative}</style>\n</head>');
  // The embedded page's base URL points to GitHub Pages. History stays in the frame.
  replaceOnce("history.pushState(null,'',hash);", "history.pushState(null,'',new URL(hash,location.href));");
  // The first turn opens the editor. Direct simulation links and hidden evaluators still run immediately.
  replaceOnce("if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){",
    "if(recordHistory&&document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){");
  replaceOnce("if(location.hash==='#strategy-simulation')launchAssessment(false);\nconst strategyToolbar",
    "const initialAssessment = location.hash === '#strategy-simulation' || (window.parent !== window && location.hash !== '#memory-modeling') ? launchAssessment(false) : null;\nconst strategyToolbar");

  // Read the same inputs as the submit button without entering the simulation.
  // The hidden evaluator uses the editor's compiled module rules, not its own defaults.
  replaceOnce('function readEditorStructure(reset=false, inspection=inspectModelStructure()) {',
    'function readEditorStructure(reset=false, inspection=inspectModelStructure(), apply=true) {');
  replaceOnce('lab.setModelStructure(structure,reset,modelStrategy.value);',
    'if(apply)lab.setModelStructure(structure,reset,modelStrategy.value);');
  replaceOnce('function launchAssessment(recordHistory=true){',
    'function launchAssessment(recordHistory=true,prepareOnly=false){');
  replaceOnce('const structure=readEditorStructure(false,inspection);',
    'const structure=readEditorStructure(false,inspection,!prepareOnly);');
  const options = '{capacity,safety,loadScale,exact,devices,pp,tp,cp,structureFallback}';
  replaceOnce("jobValidation.hidden=true;\n  return switchWorkspace('evaluate',()=>lab.evaluateModel("+options+"),recordHistory);",
    `const inputs=${options};
  if(prepareOnly)return {inputs,structure,strategy:modelStrategy.value,draft:lab.assessmentDraft(structure)};
  jobValidation.hidden=true;
  return switchWorkspace('evaluate',()=>lab.evaluateModel(inputs),recordHistory);`);
  replaceOnce(' evaluateModel('+options+'){\n  const {rules,checkpoint}=fineCompiledDraft();',
    ` assessmentDraft(structure){if(structure.key===fineWorkspaceStructure?.key)return fineCompiledDraft();}
 evaluateModel(${options},{rules,checkpoint}=fineCompiledDraft()){`);

  const clickHandler = ' if(t.dataset.step!==void 0){this.goToStep(Number(t.dataset.step));return;}';
  replaceOnce(clickHandler, ` if(t.matches('.live-capacity-apply:not([data-optimize-first])')&&!this.busy){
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
    window.parent.postMessage(payload,window.origin==='null'?'*':window.origin);
    return;
   }
  ${clickHandler}`);

  replaceOnce(' get canCompare(){', ` recommendationSummary(){
  if(fineWorkspaceMode!=='evaluate'||!V)return null;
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

  replaceOnce('</body>', `<script>
  (async () => {
    const lab = document.querySelector('strategy-lab');
    if (!lab || window.parent === window) return;
    document.querySelector('.strategy-toolbar-band')?.remove();
    document.documentElement.style.setProperty('--strategy-toolbar-height', '0px');
    const target = location.protocol === 'file:' || location.origin === 'null' ? '*' : location.origin;
    const report = (type,config) => window.parent.postMessage({type,config,summary:lab.recommendationSummary()},target);
    await initialAssessment;
    window.addEventListener('message', async event => {
      if (event.source !== window.parent) return;
      if (target !== '*' && event.origin !== target) return;
      const {type,config} = event.data || {};
      if (type === 'insightchat:fsdp-prepare') {
        report('insightchat:fsdp-prepared',launchAssessment(false,true));
      } else if (type === 'insightchat:fsdp-compute' && config) {
        lab.setModelStructure(config.structure,false,config.strategy);
        await lab.evaluateModel(config.inputs,config.draft);
        report('insightchat:fsdp-computed');
      } else if (type === 'insightchat:fsdp-show') {
        await launchAssessment();
      }
    });
    report('insightchat:fsdp-ready');
  })();
  </script>
  <script src="${scrollbarUrl}"></script>
  </body>`);

  return html;
});
