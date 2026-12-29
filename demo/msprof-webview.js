/* Keep one live lab so changing sides never resets the form, estimate or script. */
(() => {
  const grid = document.querySelector('#lab-panel .body-grid');
  const config = grid.querySelector('.controls');
  const estimate = grid.querySelector('.preview');
  const plans = grid.querySelector('.command-panel');
  const configHeader = config.querySelector('.controls-header');
  config.setAttribute('role', 'region');
  configHeader.append(document.getElementById('reset'));
  estimate.querySelector('.preview-header').removeAttribute('data-workflow-capture-preview');
  grid.insertBefore(estimate, plans);

  function rail(panel, name, label) {
    panel.id = 'msprof-' + name;
    panel.tabIndex = -1;
    const title = panel.querySelector('.controls-title, .terminal-title');
    title.id = panel.id + '-title';
    panel.setAttribute('aria-labelledby', title.id);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'capture-rail capture-rail-' + name;
    button.textContent = label;
    button.setAttribute('aria-label', '展开' + label);
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => { location.hash = '#capture-' + name; });
    panel.before(button);
    return button;
  }
  const configRail = rail(config, 'config', '采集配置');
  const plansRail = rail(plans, 'plans', '可选采集方案');

  // Only loading a new history scenario should seed the form. Rail switches
  // update the hash without overwriting edits or rerunning the preset.
  const scenario = new URLSearchParams(location.search).get('scenario');
  if (scenario) applyCaptureScenario(scenario);

  function captureChanges() {
    if (window.launchScriptWorkbench.active) {
      // Imported scripts expose a compact diff. Keep the same context as the lab
      // without copying the rest of a user's script into the conversation.
      const name = document.getElementById('launch-file-path').title.split(/[\\/]/).pop();
      const rows = Array.from(document.querySelectorAll('#launch-diff > *'), row => {
        if (row.classList.contains('launch-diff-skipped')) return {type:'context', text:row.textContent};
        const [before, after, , code] = row.children;
        const type = row.classList.contains('launch-diff-add') ? 'add' : row.classList.contains('launch-diff-remove') ? 'remove' : 'context';
        return {type, oldLine:Number(before.textContent), newLine:Number(after.textContent), text:code.textContent};
      });
      return [{name, rows}];
    }
    return window.captureCodeFiles.files.map(({name, before, content}) => ({
      name,
      rows: before === undefined
        ? content.split('\n').map((text, index) => ({type:'add', newLine:index+1, text}))
        : window.CaptureCodeFiles.diff(before, content),
    }));
  }

  if (window.parent !== window) {
    const hostOrigin = window.origin === 'null' ? '*' : window.origin;
    const footer = document.createElement('footer');
    footer.className = 'capture-actions';
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.className = 'msds-button msds-button--primary msds-button--large';
    apply.textContent = '应用方案';
    apply.title = '按当前采集方案修改代码';
    footer.append(apply);
    plans.append(footer);

    // The lab already validates every capture method before enabling Copy.
    const copy = document.getElementById('copy');
    let busy = false;
    function syncApply() {
      apply.disabled = busy || copy.disabled;
    }
    new MutationObserver(syncApply).observe(copy, {attributeFilter:['disabled']});
    syncApply();
    window.addEventListener('message', event => {
      if (event.source !== window.parent || (hostOrigin !== '*' && event.origin !== hostOrigin)) return;
      if (event.data?.type === 'insightchat:msprof-pane') {
        const {hash, instant} = event.data;
        if (hash !== '#capture-config' && hash !== '#capture-plans') return;
        location.hash = hash;
        // A closed preview has no previous frame to animate when the host reopens it.
        if (instant) showPane();
        return;
      }
      if (event.data?.type !== 'insightchat:msprof-busy') return;
      busy = event.data.busy;
      syncApply();
    });
    apply.addEventListener('click', () => {
      window.parent.postMessage({type:'insightchat:msprof-apply', files:captureChanges()}, hostOrigin);
    });
  }

  function showPane() {
    const showPlans = location.hash === '#capture-plans';
    const active = showPlans ? plans : config;
    const moveFocus = document.activeElement === (showPlans ? plansRail : configRail);
    grid.dataset.pane = showPlans ? 'plans' : 'config';
    config.hidden = plansRail.hidden = showPlans;
    plans.hidden = configRail.hidden = !showPlans;
    configRail.setAttribute('aria-expanded', String(!showPlans));
    plansRail.setAttribute('aria-expanded', String(showPlans));
    if (moveFocus) active.focus({preventScroll:true});
  }
  showPane();
  window.addEventListener('hashchange', () => {
    if ((location.hash === '#capture-plans') === !plans.hidden) return;
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(showPane);
    } else showPane();
  });
})();
