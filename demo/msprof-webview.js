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
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(showPane);
    } else showPane();
  });
})();
