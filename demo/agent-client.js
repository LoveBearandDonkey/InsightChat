/* Standalone msAgent shell for the shared Demo conversation and Webviews. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=name=>`<span class="codicon codicon-${name}" aria-hidden="true"></span>`;
  const svgIcon=name=>`<span class="agent-svg-icon agent-svg-icon-${name}" aria-hidden="true"></span>`;
  // SVG geometry matches app/pages/chat.html window and sidebar controls.
  const windowIcons={
    minimize:`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10"></path></svg>`,
    maximize:`<svg class="agent-window-max-icon" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx=".5"></rect></svg>`,
    restore:`<svg class="agent-window-restore-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 5V2.5h8.5V11H11M2.5 5H11v8.5H2.5z"></path></svg>`,
    close:`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 3.5 9 9m0-9-9 9"></path></svg>`
  };
  const windowIcon=name=>windowIcons[name];
  const CHAT=window.MS_AGENT_CHAT;
  const {mountTurnNavigation,previewText}=window.MSI_CHAT_TURNS;
  const userName=DEMO.user?.name||'LinLan_AscendLab',userInitial=Array.from(userName.trim())[0]?.toUpperCase()||'L';
  const desktop=$('msiDesktop'),ide=document.querySelector('.ide');
  const snapshot=()=>window.MS_DEMO?.getSnapshot()||{project:DEMO.project,files:{...DEMO.files},stage:0};
  const host=window.MS_DEMO;
  let mode='gui',previewOpen=false,noticeTimer=null;
  let activeTopicPage=null;
  let filter='',externalClient='vscode',mcpTab='provider',providerEnabled=true;
  let activeDialog=null,dialogReturnFocus=null,titleEditId=null;
  const current=()=>host.chatState();
  const toolCatalog=window.MS_AGENT_TOOL_CATALOG;
  const capabilities=[
    {id:'task',name:'任务与产物',enabled:true,description:'共享任务、运行记录与产物引用'},
    {id:'training',name:'训练配置',enabled:true,description:'配置来源、交叉约束与受限验证'},
    {id:'precision',name:'精度对齐',enabled:false,description:'可比性、语义映射与精度取证'},
    {id:'memory',name:'显存与 OOM',enabled:false,description:'内存现场、容量分析与实验'},
    {id:'performance',name:'性能分析',enabled:true,description:'Profiling 分析、对比与实验'},
    {id:'operator',name:'算子工程',enabled:false,description:'算子剖析、生成与正确性检查'},
    {id:'modeling',name:'建模与仿真',enabled:false,description:'服务仿真、候选排序与校准'}
  ].map(group=>{const items=toolCatalog.tools.filter(tool=>tool.group===group.id);return{...group,items,tools:items.length};});
  const expandedToolGroups=new Set(['task']);
  const mcpEndpoint='http://127.0.0.1:20270/mcp';
  const themes=[{id:'chase',label:'追光',mode:'dark',brand:''},{id:'calc',label:'计算',mode:'light',brand:'calc'},{id:'infinite',label:'新无限',mode:'light',brand:''}];
  const themeKey='msagent-demo-theme-v1';let themeId=themes[0].id;
  try{const saved=localStorage.getItem(themeKey);if(themes.some(t=>t.id===saved))themeId=saved;}catch(_){}
  const requestedTheme=new URLSearchParams(location.search).get('agentTheme');if(themes.some(t=>t.id===requestedTheme))themeId=requestedTheme;
  function themeIcon(mode){const path=mode==='dark'?'M12 3a6.5 6.5 0 0 0 7.8 8.8A8 8 0 1 1 12 3z':'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4';return '<svg class="agent-theme-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"></path></svg>';}

  const frame=document.createElement('section');frame.id='agentClient';frame.className='agent-client';frame.hidden=true;frame.setAttribute('aria-label','MindStudio Agent 独立客户端');
  frame.innerHTML=`
    <header class="agent-titlebar" id="agentTitlebar">
      <div class="agent-title-left">
        <button id="agentSidebarToggle" type="button" title="收起对话侧栏" aria-label="收起对话侧栏" aria-controls="agentTopics" aria-expanded="true"><span class="agent-sidebar-menu-icon" aria-hidden="true"></span></button>
        <button id="agentHome" class="agent-brand-lockup" type="button" title="新对话" aria-label="MS Agent 新对话">
          <span class="agent-brand-logo"><img src="assets/agent-brand-logo.svg" width="24" height="24" alt="" draggable="false"></span>
          <span class="agent-brand">MS Agent</span>
        </button>
        <div class="agent-mode-switch" role="tablist" aria-label="客户端形态">
          <button id="agentGuiMode" role="tab" aria-selected="true" title="GUI · 图形界面" aria-label="GUI · 图形界面">${svgIcon('gui')}</button>
          <button id="agentTuiMode" role="tab" aria-selected="false" title="TUI · 终端界面" aria-label="TUI · 终端界面">${svgIcon('terminal')}</button>
        </div>
      </div>
      <div class="agent-title-right"><button id="agentThemeToggle" class="agent-theme-toggle" type="button" aria-label="切换客户端主题"></button><button id="agentPreviewToggle" class="preview-toggle" type="button" aria-controls="agentPreview" aria-expanded="false" aria-label="???????" title="???????"><span class="preview-toggle-icon" aria-hidden="true"></span></button><button id="agentMinimize" class="agent-window-button" title="最小化" aria-label="最小化 msAgent">${windowIcon('minimize')}</button><button id="agentMaximize" aria-pressed="false" class="agent-window-button" title="最大化" aria-label="最大化 msAgent">${windowIcon('maximize')}</button><button id="agentClose" class="agent-window-button agent-window-close" title="关闭" aria-label="关闭 msAgent">${windowIcon('close')}</button></div>
    </header>
    <div id="agentGui" class="agent-gui">
      <aside id="agentTopics" class="agent-topics">
        <div class="agent-topic-actions" role="group" aria-label="快捷入口">
          <button id="agentNewTopic" type="button"><img class="agent-newchat-icon" src="assets/insight-chat/newchat.svg" alt=""><span>新对话</span></button>
          <button type="button" data-agent-page aria-controls="agentTopicPage">${icon('library')}<span>案例&amp;资产库</span></button>
          <button type="button" data-agent-page aria-controls="agentTopicPage">${icon('type-hierarchy')}<span>自动工作流</span></button>
          <button id="agentModeling" type="button" data-agent-page aria-controls="agentTopicPage">${icon('tools')}<span>工具集</span></button>
          <button id="agentMonitoring" type="button" data-agent-page aria-controls="agentTopicPage">${icon('dashboard')}<span>监控大盘</span><i id="agentRunBadge" hidden></i></button>
          <button type="button" data-agent-page aria-controls="agentTopicPage">${icon('account')}<span>我与昇腾</span></button>
        </div>
        <section class="agent-project-group" aria-labelledby="agentProjectGroup">
          <div id="agentProjectGroup" class="agent-topic-group">
            <span>项目</span>
            <span class="agent-topic-group-icon agent-project-add" aria-hidden="true">${icon('add')}</span>
          </div>
          <div class="agent-project-row">${icon('folder')}<span>Level2</span></div>
        </section>
        <div id="agentTopicGroup" class="agent-topic-group">
          <span id="agentTopicGroupLabel">对话历史</span>
          <button id="agentSearchToggle" class="agent-topic-group-icon" type="button" aria-label="搜索对话历史" title="搜索对话历史" aria-controls="agentTopicSearch" aria-expanded="false">${icon('search')}</button>
        </div>
        <input id="agentTopicSearch" class="agent-topic-search" type="search" aria-label="搜索对话历史" placeholder="搜索对话…" hidden>
        <nav id="agentTopicList" aria-labelledby="agentTopicGroupLabel"></nav>
        <div class="agent-topic-bottom"><button id="agentMcpStatus" class="agent-mcp-status" type="button" title="打开 MCP 配置"><i aria-hidden="true"></i><span>MCP已就绪</span></button><button id="agentSettings" type="button">${icon('settings-gear')}<span>设置</span></button><div id="agentWorkspace" class="agent-user-profile" aria-label="当前用户：${esc(userName)}"><span class="agent-user-avatar" aria-hidden="true">${esc(userInitial)}</span><span class="agent-user-name">${esc(userName)}</span></div></div>
      </aside>
      <section id="agentTopicPage" class="agent-topic-page" aria-labelledby="agentTopicPageTitle" hidden>
        <h1 id="agentTopicPageTitle" tabindex="-1"></h1>
        <div id="agentMonitoringContent" class="agent-topic-webview" hidden>
          <div id="agentTrainingBoard" hidden></div>
          <div id="agentTrainingTwin" hidden></div>
        </div>
      </section>
      ${CHAT.template}
      <section id="agentTui" class="agent-tui" aria-label="msAgent TUI" hidden>
        <div class="chat-turn-transcript"><div id="agentTuiLog" class="agent-tui-log"></div></div>
        <div class="agent-tui-statusline">
          <div id="agentTuiHint" aria-hidden="true"><span></span><code></code></div>
          <button id="agentTuiTail" type="button" hidden><kbd>Ctrl+End</kbd> 回到最新</button>
        </div>
        <div id="agentTuiCompletions" class="agent-tui-completions" role="listbox" aria-label="命令补全" hidden></div>
        <form id="agentTuiForm">
          <label for="agentTuiInput"><span>msAgent</span> ❯</label>
          <input id="agentTuiInput" autocomplete="off" spellcheck="false" role="combobox" aria-label="TUI 输入" aria-autocomplete="list" aria-controls="agentTuiCompletions" aria-expanded="false" placeholder="描述任务，或输入 / 查看命令">
          <button type="button" id="agentTuiStop" aria-label="停止响应" hidden>/stop</button>
        </form>
        <footer><span><kbd>/</kbd> 命令　<kbd>Tab</kbd> 补全　<kbd>↑↓</kbd> 历史　<kbd>Enter</kbd> 发送</span><code id="agentTuiDirectory"></code></footer>
      </section>
      <div id="agentPreviewResize" class="agent-preview-resize" role="separator" aria-label="调整对话与预览宽度" aria-orientation="vertical" tabindex="0" hidden></div><section id="agentPreview" class="agent-preview" aria-label="预览区" hidden><header><div id="agentPreviewTabs" role="tablist" aria-label="Webview 页签"></div><button id="agentPreviewClose" title="收起拓展窗口" aria-label="收起拓展窗口">${icon('close')}</button></header><div class="agent-preview-address" id="agentPreviewAddress" role="group" aria-label="Webview 地址栏" hidden></div><div id="agentPreviewContent" class="agent-preview-content" role="tabpanel"></div></section>
    </div>
    <div id="agentNotice" class="agent-notice" role="status" hidden></div>`;
  desktop.append(frame);
  const conversation=$('agentConversation'),tui=$('agentTui');
  $('agentGuiMode').setAttribute('aria-controls',conversation.id);
  $('agentTuiMode').setAttribute('aria-controls',tui.id);
  const topicTooltip=document.createElement('div');topicTooltip.id='agentTopicTooltip';topicTooltip.className='agent-topic-tooltip';topicTooltip.setAttribute('role','tooltip');topicTooltip.hidden=true;frame.append(topicTooltip);
  const taskbarButton=$('taskbarAgent');
  $('hostMode').querySelector('[value="msagent"]').textContent='msAgent 独立客户端';

  const dialogLayer=document.createElement('div');dialogLayer.id='agentDialogLayer';dialogLayer.className='agent-modal-layer';dialogLayer.hidden=true;frame.append(dialogLayer);
  const modal=document.createElement('dialog');modal.id='agentMcpDialog';modal.className='agent-settings-dialog wzh-settings-dialog';modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','trainChatSettingsTitle');dialogLayer.append(modal);
  const settingsView=window.MS_AGENT_SETTINGS.mount(modal,{renderMcp});
  function dialogControls(dialog){return [...dialog.querySelectorAll('button,input,select,textarea,summary,a[href],[tabindex]')].filter(el=>el.tabIndex>=0&&!el.disabled&&!el.closest('[hidden],[inert]'));}
  function openDialog(dialog){if(activeDialog===dialog)return;if(activeDialog)closeDialog(false);dialogReturnFocus=document.activeElement;activeDialog=dialog;dialog.open=true;dialogLayer.hidden=false;frame.classList.add('has-dialog');for(const child of frame.children){if(child!==dialogLayer&&child.id!=='agentNotice')child.setAttribute('inert','');}dialogControls(dialog)[0]?.focus();}
  function closeDialog(restoreFocus=true){if(!activeDialog)return;activeDialog.open=false;activeDialog=null;dialogLayer.hidden=true;frame.classList.remove('has-dialog');for(const child of frame.children)child.removeAttribute('inert');const target=dialogReturnFocus;dialogReturnFocus=null;if(restoreFocus&&desktop.dataset.activeWindow==='agent'&&target?.isConnected&&!frame.hidden)target.focus();}

  function applyTheme(id,persist=false){const t=themes.find(t=>t.id===id)||themes[0];themeId=t.id;const next=themes[(themes.indexOf(t)+1)%themes.length];for(const element of [frame,modal]){element.dataset.msTheme=t.id;element.dataset.themeId=t.id;element.dataset.theme=t.mode;if(t.brand)element.dataset.brand=t.brand;else delete element.dataset.brand;}$('agentThemeToggle').innerHTML=themeIcon(t.mode);$('agentThemeToggle').title='当前主题：'+t.label+'（点击切换到'+next.label+'）';$('agentThemeToggle').setAttribute('aria-label',$('agentThemeToggle').title);$('agentThemeToggle').setAttribute('aria-pressed',String(t.mode==='light'));if(persist)try{localStorage.setItem(themeKey,t.id);}catch(_){}host.setAgentTheme(t.id);}
  function notify(text){$('agentNotice').textContent=text;$('agentNotice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('agentNotice').hidden=true,3400);}
  function activate(which='agent'){
    const agentActive=which==='agent';
    const changed=frame.classList.contains('is-active')!==agentActive;
    desktop.dataset.activeWindow=which;
    host.setAgentHost(agentActive);
    frame.classList.toggle('is-active',agentActive);
    $('hostMode').value=agentActive?'msagent':'ide';
    if(changed){
      $('nativeMenu').hidden=true;
      syncConversationPresentation();
      syncTuiWelcome();
    }
  }
  const wm=window.MS_FLOATING_WINDOW({
    desktop,frame,header:$('agentTitlebar'),layout:window.MS_DEMO_WINDOW_LAYOUT,
    onActivate:()=>activate(),
    onVisibility:(visible,maximized)=>{
      taskbarButton.classList.toggle('is-active',visible);
      $('agentMaximize').innerHTML=windowIcon(maximized?'restore':'maximize');
      $('agentMaximize').setAttribute('aria-pressed',String(maximized));
      $('agentMaximize').title=maximized?'还原':'最大化';
      if(!visible&&desktop.dataset.activeWindow==='agent')activate('main');
    },
  });
  // Keep launch state in this document only. Reloading starts a fresh visit.
  let firstOpen=true,closedView=null;
  function showNewChat(){
    closeDialog(false);
    showPreview(false);
    setMode('gui');
    // The shared IDE chat cancels a running reply when starting a new session.
    if(!current().busy)newTopic();
  }
  function open(){
    wm.open();
    // Preserve the live run and its confirmation card when switching from VS Code.
    const run=window.MS_DYNAMIC_CAPTURE;
    if(run && snapshot().active===run.boardTab){
      firstOpen=false;
      closedView=null;
      showMonitoring();
      return;
    }
    if(run && current().id===run.history.id && !activeTopicPage){
      firstOpen=false;
      closedView=null;
      setMode('gui');
      if(snapshot().active===run.tab)host.openWebview(run.tab);
      return;
    }
    if(firstOpen){
      firstOpen=false;
      showNewChat();
      return;
    }
    if(closedView){
      // The window retains its page and GUI/TUI mode. The IDE can change
      // the shared conversation or selected preview while the window is closed.
      const {chatId,previewId}=closedView;
      closedView=null;
      const thread=current();
      if(!activeTopicPage&&!thread.busy){
        if(chatId&&chatId!==thread.id)host.selectChatHistory(chatId);
        else if(!chatId&&thread.messages.length)host.newChat();
      }
      if(previewId){
        const {selected,tabs}=host.webviewState();
        if(selected!==previewId&&tabs.some(tab=>tab.id===previewId))host.openWebview(previewId);
      }
    }
    render();
    if(activeDialog)dialogControls(activeDialog)[0]?.focus();
  }
  function closeAgent(){
    const thread=current();
    closedView={
      chatId:thread.messages.length?thread.id:null,
      previewId:$('agentPreview').hidden?null:host.webviewState().selected,
    };
    wm.hide();
  }
  function updateConversationVisibility(){
    conversation.hidden=Boolean(activeTopicPage)||mode!=='gui';
    tui.hidden=Boolean(activeTopicPage)||mode!=='tui';
  }
  function setMode(next){
    const changed=mode!==next;
    const restoreInputFocus=changed&&(mode==='gui'?conversation:tui).contains(document.activeElement);
    mode=next;
    if(activeTopicPage){
      previewOpen=false;
      setTopicPage(null);
    }else updateConversationVisibility();
    $('agentGuiMode').setAttribute('aria-selected',String(mode==='gui'));
    $('agentTuiMode').setAttribute('aria-selected',String(mode==='tui'));
    render();
    if(changed&&mode==='tui'&&current().messages.length)$('agentTuiLog').scrollTop=$('agentTuiLog').scrollHeight;
    if(restoreInputFocus)$(mode==='gui'?'agentChatInput':'agentTuiInput').focus({preventScroll:true});
  }
  function hideTopicTooltip(){topicTooltip.hidden=true;$('agentTopicList').querySelectorAll('[aria-describedby]').forEach(b=>b.removeAttribute('aria-describedby'));}
  function showTopicTooltip(button){
    const entry=host.chatHistory().find(item=>item.id===button?.dataset.topic);
    if(!entry)return;
    hideTopicTooltip();topicTooltip.textContent=entry.title;topicTooltip.hidden=false;
    button.setAttribute('aria-describedby',topicTooltip.id);
    const bounds=frame.getBoundingClientRect(),rect=button.getBoundingClientRect();
    topicTooltip.style.left=Math.max(8,Math.min(rect.right-bounds.left+8,frame.clientWidth-topicTooltip.offsetWidth-8))+'px';
    topicTooltip.style.top=Math.max(8,Math.min(rect.top-bounds.top,frame.clientHeight-topicTooltip.offsetHeight-8))+'px';
  }
  function renderTopics(){
    const {id,title}=current(),list=host.chatHistory().filter(entry=>entry.title.toLowerCase().includes(filter.toLowerCase()));
    const selectedId=activeTopicPage?null:id;
    hideTopicTooltip();
    const markup=list.map(entry=>'<button data-topic="'+esc(entry.id)+'" class="'+(entry.id===selectedId?'selected':'')+'" aria-current="'+(entry.id===selectedId?'page':'false')+'"><span class="agent-topic-copy">'+esc(entry.title)+'</span></button>').join('');
    if ($('agentTopicList').dataset.markup!==markup) {
      $('agentTopicList').dataset.markup=markup;
      $('agentTopicList').innerHTML=markup||'<p class="agent-no-topics">没有匹配的对话</p>';
    }
    $('agentTopicTitleButton').title=title+'（点击重命名）';
  }
  function setTopicSearchOpen(open) {
    const input=$('agentTopicSearch'),toggle=$('agentSearchToggle');
    input.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(open) {
      input.focus();
      return;
    }
    input.value=filter='';
    renderTopics();
    toggle.focus();
  }
  function setSidebarCollapsed(collapsed){
    const button=$('agentSidebarToggle'),sidebar=$('agentTopics');
    const focusToggle=collapsed&&sidebar.contains(document.activeElement);
    clearTimeout(drawerTimer);
    frame.classList.toggle('is-sidebar-collapsed',collapsed);
    frame.classList.remove('is-sidebar-drawer-open');
    sidebar.inert=collapsed;
    button.setAttribute('aria-expanded',String(!collapsed));
    button.title=collapsed?'展开对话侧栏':'收起对话侧栏';
    button.setAttribute('aria-label',button.title);
    hideTopicTooltip();
    if(focusToggle)button.focus({preventScroll:true});
  }
  let drawerTimer;
  function setSidebarDrawer(open){
    if(!frame.classList.contains('is-sidebar-collapsed'))return;
    clearTimeout(drawerTimer);
    const button=$('agentSidebarToggle');
    if(!open&&$('agentTopics').contains(document.activeElement))button.focus({preventScroll:true});
    frame.classList.toggle('is-sidebar-drawer-open',open);
    $('agentTopics').inert=!open;
    button.setAttribute('aria-expanded',String(open));
    button.title=open?'固定对话侧栏':'展开对话侧栏';
    button.setAttribute('aria-label',button.title);
  }
  function scheduleDrawerClose(){
    clearTimeout(drawerTimer);
    drawerTimer=setTimeout(()=>{
      if(!$('agentSidebarToggle').matches(':hover')&&!$('agentTopics').matches(':hover'))setSidebarDrawer(false);
    },160);
  }
  function beginTopicTitleEdit(){if(!$('agentTopicTitleInput').hidden)return;titleEditId=current().id;$('agentTopicTitleInput').value=current().title;$('agentTopicTitleButton').hidden=true;$('agentTopicTitleInput').hidden=false;$('agentTopicTitleInput').focus();$('agentTopicTitleInput').select();}
  function endTopicTitleEdit(commit){const input=$('agentTopicTitleInput');if(input.hidden)return;const id=titleEditId,next=input.value.trim();input.hidden=true;$('agentTopicTitleButton').hidden=false;titleEditId=null;if(commit&&next&&id===current().id)host.renameChat(next);}
  const transcript=$('chatMessages');
  const chatInput=$('agentChatInput'),chatForm=$('agentChatForm');
  let welcomeHero,stopWelcome;
  function syncChatScroll(){
    const remaining=transcript.scrollHeight-transcript.scrollTop-transcript.clientHeight;
    $('agentChatJump').classList.toggle('is-visible',remaining>64);
    const pinned=transcript.querySelector('.wzh-chat-qcard.is-pinned');
    const top=transcript.scrollTop;
    transcript.classList.toggle('is-fade-top',top>8&&!pinned);
    transcript.classList.toggle('is-fade-bottom',remaining>8);
    if(pinned){
      const gap=pinned.getBoundingClientRect().top-transcript.getBoundingClientRect().top;
      pinned.classList.toggle('is-stuck',top>8&&gap<=8);
    }
  }
  function syncConversationPresentation(){
    const visible=mode==='gui'&&!activeTopicPage&&!frame.hidden&&desktop.dataset.activeWindow==='agent';
    const hero=visible?transcript.querySelector('.wzh-chat-welcome-hero'):null;
    if(hero!==welcomeHero){
      stopWelcome?.();
      welcomeHero=hero;
      stopWelcome=hero?CHAT.playWelcome(hero):null;
    }
    if(visible){
      CHAT.resizeQuestions(transcript);
      syncChatScroll();
    }
  }
  function syncComposer(){
    const state=host.composerState();
    if(chatInput.value!==state.draft)chatInput.value=state.draft;
    CHAT.updateInput(chatInput,$('agentChatHighlight'));
    $('agentChatSend').hidden=state.busy;
    $('agentChatSend').disabled=state.busy||!state.draft.trim();
    $('agentChatStop').hidden=!state.busy;
    $('agentChatJump').classList.toggle('is-thinking',state.busy);
    $('agentChatClean').hidden=$('agentChatCleanDivider').hidden=!state.draft;
    chatForm.classList.toggle('is-flowing',state.busy&&!state.draft);
    $('agentComposeMode').querySelector('span').textContent=state.mode;
    const path=state.context||'';
    $('agentContext').hidden=!path;
    $('agentContextFile').title=path;
    $('agentContextName').textContent=path.split('/').pop();
  }
  // Real text cells, so the banner remains selectable and maps to ANSI output.
  const tuiWordmark=[
    '███╗   ███╗███████╗ █████╗  ██████╗ ███████╗███╗   ██╗████████╗',
    '████╗ ████║██╔════╝██╔══██╗██╔════╝ ██╔════╝████╗  ██║╚══██╔══╝',
    '██╔████╔██║███████╗███████║██║  ███╗█████╗  ██╔██╗ ██║   ██║   ',
    '██║╚██╔╝██║╚════██║██╔══██║██║   ██║██╔══╝  ██║╚██╗██║   ██║   ',
    '██║ ╚═╝ ██║███████║██║  ██║╚██████╔╝███████╗██║ ╚████║   ██║   ',
    '╚═╝     ╚═╝╚══════╝╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝  ╚═══╝   ╚═╝   '
  ];
  const tuiCompactWordmark=[
    ['█   █',' ███',' ██ ',' ███','████','█  █','████'],
    ['██ ██','█   ','█  █','█   ','█   ','██ █',' ██ '],
    ['█ █ █',' ██ ','████','█ ██','███ ','█ ██',' ██ '],
    ['█   █','   █','█  █','█  █','█   ','█  █',' ██ '],
    ['█   █','███ ','█  █',' ██ ','████','█  █',' ██ '],
  ].map(row=>row.join(' '));
  const tuiWordmarkRows=rows=>rows.map((row,index)=>`<span style="--tui-line:${index}">${esc(row)}</span>`).join('\n');
  const tuiSkills=['ascend_pytorch_profiler_db_explorer','cluster-fast-slow-rank-detector','github-raw-fetch','mindstudio_profiler_data_check','op-mfu-calculator'];
  let visibleTuiWelcome=null;
  let tuiMessageMarkup=[];
  function tuiWelcome(){return `<fieldset class="agent-tui-welcome">
      <legend class="agent-tui-banner-title">会话环境</legend>
      <div class="agent-tui-wordmark" role="img" aria-label="MSAGENT">
        <pre style="--tui-rows:${tuiWordmark.length}" aria-hidden="true">${tuiWordmarkRows(tuiWordmark)}</pre>
        <pre class="agent-tui-wordmark-compact" style="--tui-rows:${tuiCompactWordmark.length}" aria-hidden="true">${tuiWordmarkRows(tuiCompactWordmark)}</pre>
      </div>
      <p class="agent-tui-tagline">MindStudio 一站式调试调优 Agent。<span>支持性能、精度、算子等场景问题定位。</span></p>
      <div class="agent-tui-config">
        <dl class="agent-tui-runtime"><div><dt>Agent</dt><dd>MindStudio Agent</dd></div><div><dt>Model</dt><dd>自动选择 <small>演示</small></dd></div><div class="agent-tui-mcp-row"><dt>MCP <span id="agentTuiMcpCount"></span></dt><dd><ul id="agentTuiServices" class="agent-tui-tree"></ul></dd></div></dl>
        <div class="agent-tui-skills"><h3>Skills <span>${tuiSkills.length} 项预置</span></h3><ul class="agent-tui-tree">${tuiSkills.map(s=>'<li><code>'+esc(s)+'</code></li>').join('')}</ul></div>
      </div>
    </fieldset><div class="agent-tui-start"><span>试试</span><button type="button" data-tui-suggest>检查 64 → 32 卡的训练配置</button><span class="agent-tui-enter" aria-hidden="true">↵</span></div><div class="agent-tui-quick-commands" aria-label="终端快捷命令"><button type="button" data-tui-command="/help">/help <span>命令</span></button><button type="button" data-tui-command="/mcp">/mcp <span>服务</span></button><button type="button" data-tui-command="/new">/new <span>新对话</span></button><button type="button" data-tui-command="/replay">/replay <span>重播欢迎动画</span></button></div>`;}
  function playTuiWelcome(welcome=$('agentTuiLog').querySelector('.agent-tui-welcome')){
    if(!welcome)return;
    welcome.classList.remove('is-entering');
    void welcome.offsetWidth;
    welcome.classList.add('is-entering');
  }
  function syncTuiWelcome(thread=current()){
    const visible=!frame.hidden&&!tui.hidden&&desktop.dataset.activeWindow==='agent'&&!thread.messages.length;
    const welcome=visible?$('agentTuiLog').querySelector('.agent-tui-welcome'):null;
    if(welcome===visibleTuiWelcome)return;
    visibleTuiWelcome=welcome;
    if(welcome)playTuiWelcome(welcome);
  }
  function updateTuiServices(){const list=$('agentTuiServices');if(!list)return;const enabled=capabilities.filter(s=>s.enabled);$('agentTuiMcpCount').textContent=providerEnabled?'(1)':'(0)';list.innerHTML=providerEnabled?'<li><code>mindstudio</code> · '+enabled.length+' 个能力分组 · '+enabled.reduce((n,s)=>n+s.tools,0)+' tools</li>':'<li class="is-disabled">MindStudio MCP 未开启 · <code>/mcp</code> 配置</li>';}
  function showTuiStatus(text,error=false){
    const status=$('agentTuiStatus'),log=$('agentTuiLog');
    status.textContent=text;
    status.classList.toggle('is-error',error);
    status.hidden=!text;
    if(text)log.scrollTop=log.scrollHeight;
  }
  const tuiArtifacts=new Map([
    ['fsdp-config',{target:'model-config',tab:'@fsdp',hash:'#memory-modeling'}],
    ['fsdp-map',{target:'fsdp',tab:'@fsdp',hash:'#strategy-simulation',title:window.MS_FSDP_DEMO.title}],
    ...Object.entries(window.MS_MSPROF_DEMO.views).map(([action,view])=>[action,{target:action,tab:'@msprof',title:view.label,action}]),
    ['inference-view',{target:'inference',tab:'@inference',title:window.MS_INFERENCE_DEMO.title}],
    ['evidence',{target:'evidence',tab:'@s1',label:'配置证据',href:'task.html'}],
    ['task',{target:'task',tab:'@task',label:'配置任务'}],
    ['repair-review',{target:'diff',tab:'@repair',label:'代码变更'}],
  ]);
  function tuiArtifactLink(node){
    const artifact=tuiArtifacts.get(node.dataset.action);
    const result=node.dataset.mindspeedResult;
    const round=node.dataset.constraintPreview;
    const target=artifact?.target||(result?'mindspeed/'+result:round?'constraint/'+round:'');
    if(!target)return '';
    const label=artifact?.label||(round?node.previousElementSibling?.textContent:node.textContent)?.trim();
    if(!label)return '';
    const url=new URL(node.getAttribute('href')||artifact?.href||'#agentPreview',document.baseURI);
    if(!['http:','https:','file:'].includes(url.protocol))return '';
    return `<a class="agent-tui-link" href="${esc(url.href)}" data-tui-preview="${esc(target)}" aria-controls="agentPreview" aria-description="在右侧预览区打开，或输入 /preview ${esc(target)}"><span>${esc(label)}</span><code>/preview ${esc(target)}</code></a>`;
  }
  function tuiText(text){
    const tokens=/(?<metric>(?<![\w.])[+-]?\d+(?:\.\d+)?(?:[–~]\d+(?:\.\d+)?)?[ \t]*(?:GiB|MiB|GB|MB|ms(?:\/token)?|req\/s|tokens\/s|%)(?![\w/]))|(?<reference>\b(?:TP|PP|EP|DP|GBS|MBS)\s*=\s*\d+\b|\b[\w.-]+\.(?:yaml|yml|json|csv|py|sh|db)\b)/g;
    let result='',start=0;
    for(const match of text.matchAll(tokens)){
      const kind=match.groups.metric?'metric':'reference';
      result+=esc(text.slice(start,match.index))+`<span class="agent-tui-${kind}">${esc(match[0])}</span>`;
      start=match.index+match[0].length;
    }
    return result+esc(text.slice(start));
  }
  function tuiTable(table){
    const rows=Array.from(table.rows,row=>Array.from(row.cells,cell=>cell.textContent.trim().replace(/\s+/g,' ')));
    if(!rows.length)return '';
    const width=text=>Array.from(text).reduce((count,c)=>count+(/[\u2e80-\u9fff\uf900-\ufaff\uff01-\uff60]/.test(c)?2:1),0);
    const sizes=rows[0].map((_,i)=>Math.max(...rows.map(row=>width(row[i]||''))));
    const headerCount=table.tHead?.rows.length||0;
    const numeric=sizes.map((_,i)=>rows.slice(headerCount).some(row=>/[0-9]/.test(row[i]||''))
      && rows.slice(headerCount).every(row=>/^(?:[+-]?\d+(?:\.\d+)?%?|—|–|-)?$/.test(row[i]||'')));
    const border=text=>`<span class="agent-tui-table-border">${text}</span>`;
    const rule=(left,joint,right)=>border(left+sizes.map(size=>'─'.repeat(size+2)).join(joint)+right);
    const divider=border('│');
    const lines=rows.map((row,index)=>divider+' '+sizes.map((size,i)=>{
      const value=row[i]||'';
      const pad=' '.repeat(size-width(value));
      const status=value==='达标'?' is-passed':value==='未达标'?' is-failed':'';
      const tone=index<headerCount?' is-header':status;
      return `<span class="agent-tui-cell${numeric[i]?' is-numeric':''}${tone}" style="inline-size:${size}ch">${numeric[i]?pad+esc(value):esc(value)+pad}</span>`;
    }).join(' '+divider+' ')+' '+divider);
    if(headerCount)lines.splice(headerCount,0,rule('├','┼','┤'));
    lines.unshift(rule('┌','┬','┐'));
    lines.push(rule('└','┴','┘'));
    const label=table.parentElement?.getAttribute('aria-label')||'对比表';
    return `<figure class="agent-tui-table-group"><figcaption><span aria-hidden="true">▦</span> ${esc(label)}</figcaption><pre class="agent-tui-table" tabindex="0" aria-label="${esc(label)}">${lines.join('\n')}</pre></figure>`;
  }
  function tuiReply(message){
    if(!message.html)return `<p class="agent-tui-plain">${esc(message.plain||'')}</p>`;
    const template=document.createElement('template');
    template.innerHTML=message.html;
    function write(node){
      if(node.nodeType===Node.TEXT_NODE)return tuiText(node.textContent);
      if(node.nodeType!==Node.ELEMENT_NODE)return '';
      if(node.hasAttribute('data-constraint-answer')){
        return `<p data-tui-constraint-answer="${esc(node.dataset.constraintAnswer)}" hidden></p>`;
      }
      if(node.matches('[hidden],[aria-hidden="true"],script,style,iframe,svg,img'))return '';
      const link=tuiArtifactLink(node);
      if(link)return node.tagName==='A'?link:`<p>${link}</p>`;
      if(node.matches('button'))return '';
      if(node.matches('.constraint-tool-call'))return `<section class="agent-tui-tool-group">${Array.from(node.childNodes,write).join('')}</section>`;
      if(node.matches('.constraint-inline-card')){
        const artifact=node.querySelector('[data-constraint-preview]');
        return artifact?`<p>${tuiArtifactLink(artifact)}</p>`:'';
      }
      if(node.tagName==='TABLE')return tuiTable(node);
      if(node.tagName==='BR')return '<br>';
      if(node.tagName==='PRE')return `<pre>${esc(node.textContent)}</pre>`;
      if(node.tagName==='CODE')return `<code>${esc(node.textContent)}</code>`;
      if(node.tagName==='LI'){
        const parts=Array.from(node.childNodes),split=parts.findIndex(part=>part.nodeName==='BR');
        const paths=parts.slice(split+1).filter(part=>part.nodeName==='CODE');
        if(split>0&&paths.length&&parts.slice(split+1).every(part=>part.nodeName==='CODE'||(part.nodeType===Node.TEXT_NODE&&/^[、,\s]*$/.test(part.textContent)))){
          return `<li class="agent-tui-rule"><span>${parts.slice(0,split).map(write).join('')}</span><ul aria-label="模块路径">${paths.map(path=>`<li>${write(path)}</li>`).join('')}</ul></li>`;
        }
      }
      const body=Array.from(node.childNodes,write).join('');
      if(!body.trim())return '';
      if(node.tagName==='SUMMARY')return `<p class="agent-tui-tool"><span aria-hidden="true">◇</span> <code>${body}</code></p>`;
      const tag=node.localName;
      if(node.matches('p,ul,ol,li,code,strong,b,em,small')){
        const heading=node.matches('strong,b')&&node.parentElement?.matches('p')
          &&node===node.parentElement.firstChild&&/[。：:]$/.test(node.textContent.trim());
        if(heading)return `<span class="agent-tui-heading" role="heading" aria-level="3">${body.replace(/[。:：]\s*$/,'')}</span>`;
        if(node.matches('strong,b'))return `<span class="agent-tui-emphasis">${body}</span>`;
        return `<${tag}>${body}</${tag}>`;
      }
      return body;
    }
    return Array.from(template.content.childNodes,write).join('');
  }
  function updateTuiConstraintAnswers(){
    const log=$('agentTuiLog');
    const follow=log.scrollHeight-log.scrollTop-log.clientHeight<24;
    const answers=new Map(Array.from(transcript.querySelectorAll('[data-constraint-answer]'),el=>[el.dataset.constraintAnswer,el.textContent.trim()]));
    for(const reply of log.querySelectorAll('[data-tui-constraint-answer]')){
      const text=answers.get(reply.dataset.tuiConstraintAnswer)?.replace('卡片中的每套方案','预览中的每套方案')||'';
      if(reply.textContent!==text){
        reply.innerHTML=tuiText(text);
        reply.hidden=!text;
      }
    }
    if(follow)log.scrollTop=log.scrollHeight;
  }
  function updateTuiProgress({busy,draft}){
    const log=$('agentTuiLog'),progress=$('agentTuiProgress');
    const follow=log.scrollHeight-log.scrollTop-log.clientHeight<24;
    progress.hidden=!busy;
    const label=progress.querySelector('[role="status"]');
    const phase=draft?.phase;
    const state=busy?({tool:'正在读取工具结果',output:'正在输出'}[phase]||draft?.pendingLabel||'等待回复'):'';
    if(label.textContent!==state)label.textContent=state;
    const text=busy&&draft?.html?plain(draft.html,'table,details,button,a,[hidden],[aria-hidden="true"]'):'';
    const output=progress.querySelector('.agent-tui-draft');
    if(output.textContent!==text)output.innerHTML=tuiText(text);
    output.hidden=!text;
    if(follow)log.scrollTop=log.scrollHeight;
    updateTuiTail();
  }
  function renderTui(){
    const thread=current(),log=$('agentTuiLog');
    const topicChanged=log.dataset.topic!==thread.id;
    if(topicChanged){
      updateTuiLinkHint(null);
      tuiMessageMarkup=[];
      log.dataset.topic=thread.id;
      log.innerHTML=`<div class="agent-tui-launch" aria-label="启动命令示例"><span id="agentTuiProject"></span><span class="agent-tui-shell-prompt" aria-hidden="true">❯</span><code>uv run msagent</code></div>
        ${tuiWelcome()}
        <div class="agent-tui-transcript" role="log" aria-live="polite" aria-label="终端对话"></div>
        <div id="agentTuiProgress" hidden><span class="agent-tui-spinner" aria-hidden="true"></span> <span role="status"></span><div class="agent-tui-draft" hidden></div></div>
        <p id="agentTuiStatus" class="agent-tui-status" role="status" hidden></p>`;
    }
    const workspace=snapshot();
    const directory='~/'+workspace.project;
    $('agentTuiProject').textContent=directory;
    $('agentTuiDirectory').textContent=directory;
    const output=log.querySelector('.agent-tui-transcript');
    const markup=thread.messages.map((m,index)=>m.role==='user'
      ? '<div class="agent-tui-request"><span class="agent-tui-shell-prompt" aria-hidden="true">❯</span><span>'+esc(plain(m.html))+'</span></div>'
      : '<div class="agent-tui-response" data-message-index="'+index+'"><span class="agent-tui-response-marker" aria-hidden="true">●</span>'+tuiReply(m)+'</div>');
    const firstChange=markup.findIndex((message,index)=>message!==tuiMessageMarkup[index]);
    if(firstChange!==-1||markup.length!==tuiMessageMarkup.length){
      const follow=topicChanged||log.scrollHeight-log.scrollTop-log.clientHeight<24;
      const start=firstChange===-1?markup.length:firstChange;
      while(output.children.length>start)output.lastElementChild.remove();
      output.insertAdjacentHTML('beforeend',markup.slice(start).join(''));
      tuiMessageMarkup=markup;
      updateTuiConstraintAnswers();
      if(follow)log.scrollTop=thread.messages.length?log.scrollHeight:0;
    }
    const suggestion=DEMO.stories.find(story=>story.id===workspace.story)||DEMO.stories[0];
    const suggestButton=log.querySelector('[data-tui-suggest]');
    log.querySelector('.agent-tui-start').hidden=thread.messages.length>0;
    suggestButton.textContent=suggestion.id==='S1'?'检查 64 → 32 卡的训练配置':suggestion.title;
    suggestButton.dataset.tuiSuggest=suggestion.prompt;
    updateTuiServices();
    syncTuiWelcome(thread);
    $('agentTuiStop').hidden=!thread.busy;
    updateTuiProgress(thread);
  }
  function plain(html,omit){
    const template=document.createElement('template');
    template.innerHTML=html;
    if(omit)template.content.querySelectorAll(omit).forEach(node=>node.remove());
    template.content.querySelectorAll('br').forEach(node=>node.replaceWith('\n'));
    template.content.querySelectorAll('p,li,pre').forEach(node=>node.append('\n'));
    return template.content.textContent.trim();
  }
  const tuiLog=$('agentTuiLog');
  const updateGuiTurns=mountTurnNavigation($('agentMessages'),transcript,{
    getMessage:index=>transcript.children[index],getPreview:turnPreview,keyScope:frame,
  });
  const updateTuiTurns=mountTurnNavigation(tuiLog.parentElement,tuiLog,{
    getMessage:index=>tuiLog.querySelector('.agent-tui-transcript')?.children[index],getPreview:turnPreview,keyScope:frame,
  });
  function turnPreview({replies,pending}){
    for(const {message,index} of replies){
      const body=transcript.children[index]?.querySelector('.wzh-chat-answer');
      const constraint=body?.querySelector('[data-constraint-answer]');
      const toolLabel=body?.querySelector('.constraint-inline-heading>span');
      const text=previewText(constraint?.textContent||
        plain(message.html||'','.constraint-tool-call, table, pre, [hidden], [aria-hidden="true"], button')||
        toolLabel?.textContent||message.plain||'');
      if(text)return text;
    }
    return pending?'正在回复…':'';
  }
  function renderTurnNavigation(thread){
    const turns=[];
    thread.messages.forEach((message,index)=>{
      if(message.role==='user')turns.push({index,question:previewText(plain(message.html)),replies:[]});
      else turns.at(-1)?.replies.push({message,index});
    });
    if(turns.length)turns.at(-1).pending=thread.busy;
    updateGuiTurns(thread.id,turns);
    updateTuiTurns(thread.id,turns);
  }
  function render(){
    const thread=current();
    $('agentTopicTitle').textContent=thread.title;
    $('agentTaskLabel').textContent=thread.taskId||'';
    renderTopics();renderTui();updateMcpStatus();syncComposer();syncConversationPresentation();
    renderTurnNavigation(thread);
  }
  // Both tasks live in the same top-level page. Navigation never depends on the active chat.
  function showMonitoredTask(capture=window.MS_DYNAMIC_CAPTURE?.active){
    const run=window.MS_DYNAMIC_CAPTURE;
    const board=$('agentTrainingBoard'),twin=$('agentTrainingTwin');
    let chooser=$('agentTrainingChoice');
    if(!chooser && run && location.protocol!=='data:' && !window.__capturePage){
      chooser=document.createElement('select');
      chooser.id='agentTrainingChoice';
      chooser.setAttribute('aria-label','切换训练任务');
      chooser.innerHTML='<option value="capture">'+run.model+'</option><option value="twin">openPangu · 预训练</option>';
      chooser.onchange=()=>showMonitoredTask(chooser.value==='capture');
      $('agentTopicPageTitle').after(chooser);
    }
    if(chooser)chooser.value=capture?'capture':'twin';
    board.hidden=!capture;
    twin.hidden=!!capture;
    if(capture)run.mountBoard(board);
    else if(!twin.firstElementChild)window.MS_TRAINING_MONITORING.render(twin);
  }
  function showMonitoring(){
    if(restoreMonitorSidebar){setSidebarCollapsed(false);restoreMonitorSidebar=false;}
    if(activeTopicPage===$('agentMonitoring'))showMonitoredTask();
    else setTopicPage($('agentMonitoring'));
  }
  function showCaptureChat(){
    showPreview(false);
    setMode('gui');
  }
  function setTopicPage(button){
    if(button===activeTopicPage)return;
    activeTopicPage?.removeAttribute('aria-current');
    activeTopicPage=button;
    const open=Boolean(button);
    const title=$('agentTopicPageTitle');
    const monitoring=$('agentMonitoringContent');
    frame.classList.toggle('has-topic-page',open);
    $('agentTopicPage').hidden=!open;
    monitoring.hidden=button!==$('agentMonitoring');
    if(!monitoring.hidden)showMonitoredTask();
    const chooser=$('agentTrainingChoice');
    if(chooser)chooser.hidden=monitoring.hidden;
    updateConversationVisibility();
    updatePreviewVisibility();
    if(open){
      button.setAttribute('aria-current','page');
      title.textContent=button===$('agentMonitoring')?'监控大盘':button.textContent.trim();
      title.focus({preventScroll:true});
    }
    renderTopics();
    syncConversationPresentation();
  }
  function selectTopic(id){
    endTopicTitleEdit(true);
    setTopicPage(null);
    host.selectChatHistory(id);
    // Reopening the active topic reuses the rendered terminal transcript.
    if(mode==='tui')followTuiTail();
    [...$('agentTopicList').querySelectorAll('[data-topic]')].find(button=>button.dataset.topic===id)?.focus({preventScroll:true});
  }
  function newTopic(){setTopicPage(null);host.newChat();$(mode==='gui'?'agentChatInput':'agentTuiInput').focus();}
  function updatePreviewVisibility(){
    const visible=previewOpen&&!activeTopicPage;
    frame.classList.toggle('has-preview',visible);
    $('agentPreview').hidden=!visible;$('agentPreviewResize').hidden=!visible;
    const toggle=$('agentPreviewToggle');
    toggle.title=visible?'收起右侧拓展栏':'展开右侧拓展栏';
    toggle.setAttribute('aria-expanded',String(visible));
    toggle.setAttribute('aria-label',toggle.title);
  }
  function showPreview(open){
    previewOpen=open;
    updatePreviewVisibility();
    if(!open&&restoreMonitorSidebar){setSidebarCollapsed(false);restoreMonitorSidebar=false;}
    if(open)renderPreview();
  }
  function openPreview(){
    setTopicPage(null);
    showPreview(true);
    const {selected}=host.webviewState();
    if(!selected)host.openWebview('@task');
  }
  const previewContent=$('agentPreviewContent'),gui=$('agentGui');
  let restoreMonitorSidebar=false;
  function collapseSidebarForNarrowPreview(){
    if(frame.hidden||$('agentPreview').hidden||frame.classList.contains('is-sidebar-collapsed'))return;
    // The preview animates from zero even when its final width is ample.
    if(gui.getAnimations().some(a=>a.transitionProperty==='grid-template-columns'))return;
    if(previewContent.getBoundingClientRect().width<780){
      if(host.webviewState().selected===window.MS_DYNAMIC_CAPTURE?.tab)restoreMonitorSidebar=true;
      setSidebarCollapsed(true);
    }
  }
  new ResizeObserver(()=>requestAnimationFrame(collapseSidebarForNarrowPreview)).observe(previewContent);
  gui.addEventListener('transitionend',event=>{
    if(event.target===gui&&event.propertyName==='grid-template-columns')collapseSidebarForNarrowPreview();
  });
  function renderPreview(){
    const {tabs,selected}=host.webviewState();
    const tablist=$('agentPreviewTabs'),bar=$('agentPreviewAddress'),panel=previewContent;
    const markup=tabs.map(({id,title},index)=>{
      const active=id===selected;
      return '<div class="agent-preview-tab'+(active?' is-selected':'')+'"><button id="agent-webview-tab-'+index+'" role="tab" type="button" aria-controls="agentPreviewContent" aria-selected="'+active+'" tabindex="'+(active?'0':'-1')+'" data-preview-tab="'+esc(id)+'" title="'+esc(title)+'">'+esc(title)+'</button><button type="button" tabindex="-1" data-preview-close="'+esc(id)+'" title="关闭 '+esc(title)+'" aria-label="关闭 '+esc(title)+'">'+icon('close')+'</button></div>';
    }).join('');
    if(tablist.dataset.markup!==markup){tablist.dataset.markup=markup;tablist.innerHTML=markup;}
    const active=tablist.querySelector('[aria-selected="true"]');
    if(active)panel.setAttribute('aria-labelledby',active.id);else panel.removeAttribute('aria-labelledby');
    bar.hidden=!active;
    if(active)host.renderWebviewAddress(bar,selected);
  }
  function updateMcpStatus(){const status=$('agentMcpStatus');status.innerHTML='<i aria-hidden="true"></i><span>'+(providerEnabled?'MCP已就绪':'MCP未开启')+'</span>';status.classList.toggle('is-disconnected',!providerEnabled);status.title=(providerEnabled?'MindStudio MCP 服务已就绪，等待客户端接入':'MindStudio MCP 服务未开启')+'（演示状态）';settingsView.ready(providerEnabled);updateTuiServices();}
  function openSettings(section='general',tab='provider'){mcpTab=tab;settingsView.show(section);settingsView.ready(providerEnabled);openDialog(modal);settingsView.center();modal.querySelector('[data-settings-section="'+section+'"]')?.focus();}
  function openMcp(tab='provider'){openSettings('msagent-mcp',tab);}
  function clientConfig(){
    if(externalClient==='codex')return '[mcp_servers.mindstudio]\nurl = '+JSON.stringify(mcpEndpoint);
    if(externalClient==='other')return mcpEndpoint;
    const entry=externalClient==='gemini'?{httpUrl:mcpEndpoint}:externalClient==='cursor'?{url:mcpEndpoint}:{type:'http',url:mcpEndpoint};
    return JSON.stringify(externalClient==='vscode'?{servers:{mindstudio:entry}}:{mcpServers:{mindstudio:entry}},null,2);
  }
  function renderCapability(group){return '<article class="wzh-skills-item" role="listitem"><div class="wzh-skills-row"><span class="msagent-mcp-tool-icon" aria-hidden="true">'+svgIcon('tools')+'</span><div class="wzh-skills-copy"><strong class="wzh-skills-name">'+esc(group.name)+'</strong><span class="wzh-skills-description">'+esc(group.description)+'</span></div><button class="wzh-skills-switch" type="button" role="switch" aria-checked="'+group.enabled+'" data-capability="'+group.id+'" aria-label="'+(group.enabled?'停用':'启用')+group.name+'能力"></button></div><details class="msagent-tool-group" data-tool-group="'+group.id+'"'+(expandedToolGroups.has(group.id)?' open':'')+'><summary>'+icon('chevron-right')+group.tools+' tools</summary><ul class="msagent-tool-list">'+group.items.map(tool=>'<li data-tool-name="'+esc(tool.name)+'"><code>'+esc(tool.name)+'</code><p>'+esc(tool.description)+'</p></li>').join('')+'</ul></details></article>';}
  function renderMcp(){
    modal.querySelectorAll('[data-mcp-tab]').forEach(b=>{const selected=b.dataset.mcpTab===mcpTab;b.classList.toggle('selected',selected);b.classList.toggle('is-active',selected);b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;});
    const host=$('agentMcpBody'),scrollTop=host.scrollTop,enabled=capabilities.filter(s=>s.enabled),toolCount=enabled.reduce((n,s)=>n+s.tools,0),totalTools=capabilities.reduce((n,s)=>n+s.tools,0);
    host.setAttribute('aria-labelledby',mcpTab==='services'?'agentMcpServicesTab':'agentMcpProviderTab');
    if(mcpTab==='services'){
      host.innerHTML='<section class="msagent-mcp-service" aria-label="MindStudio MCP 服务"><header><div><strong>MindStudio MCP</strong><span class="msagent-mcp-badge '+(providerEnabled?'':'is-paused')+'">'+(providerEnabled?'已就绪':'未开启')+'</span></div><button id="agentProviderToggle" class="wzh-skills-switch" type="button" role="switch" aria-checked="'+providerEnabled+'" aria-label="启用 MindStudio MCP 服务"></button></header><div class="msagent-mcp-address"><code>'+mcpEndpoint+'</code><button type="button" data-copy-config="endpoint">复制地址</button></div></section><div class="msagent-mcp-tools-heading">Tools <span class="wzh-skills-group-count">'+toolCount+' / '+totalTools+'</span></div><div class="wzh-skills-list msagent-mcp-tools-list" role="list" aria-label="MindStudio MCP 工具分组">'+capabilities.map(renderCapability).join('')+'</div><p class="msagent-mcp-note">演示配置，连接与工具开关仅在当前页面生效。</p>';
      host.querySelector('.msagent-mcp-note').insertAdjacentHTML('afterbegin','<a href="'+esc(encodeURI(toolCatalog.source.path))+'" target="_blank" rel="noopener noreferrer">示例工具清单</a> · ');
      host.scrollTop=scrollTop;return;
    }
    const clients=[['vscode','VS Code',icon('vscode')],['cursor','Cursor',svgIcon('cursor')],['codex','Codex',svgIcon('codex')],['claudecode','Claude Code','<img class="agent-external-icon" src="../src/pic/icon/claudecode.svg" alt="" aria-hidden="true">'],['gemini','Gemini','<img class="agent-external-icon" src="../src/pic/icon/google-gemini.svg" alt="" aria-hidden="true">'],['other','其他宿主',icon('ellipsis')]];
    const instructions=externalClient==='vscode'?'<p>1. 在 VS Code 打开工作区的 <code>.vscode/mcp.json</code>。</p><p>2. 合并下面的 MindStudio MCP 配置，再通过宿主连接。</p>':externalClient==='cursor'?'<p>1. 在 Cursor 的 MCP 配置中添加 HTTP 服务。</p><p>2. 合并下面的 MindStudio MCP 配置，不覆盖已有服务。</p>':externalClient==='codex'?'<p>1. 打开 Codex 的 <code>~/.codex/config.toml</code>。</p><p>2. 合并下面的 TOML 配置，再检查 MindStudio MCP 连接状态。</p>':externalClient==='claudecode'?'<p>1. 打开项目根目录的 <code>.mcp.json</code>，合并下面的服务配置。</p><p>2. 在 Claude Code 中按提示批准项目服务，再输入 <code>/mcp</code> 检查连接。</p>':externalClient==='gemini'?'<p>1. 打开 Gemini CLI 的 <code>~/.gemini/settings.json</code>。</p><p>2. 合并下面的 HTTP MCP 配置，重启后输入 <code>/mcp</code> 检查连接。</p>':'<p>在支持 HTTP MCP 的同机 Agent 中添加下面的统一服务地址。</p>';
    host.innerHTML='<div class="msagent-mcp-external"><nav class="msagent-mcp-clients" aria-label="外部宿主">'+clients.map(([id,name,clientIcon])=>'<button type="button" class="'+(id===externalClient?'selected':'')+'" data-external-client="'+id+'" aria-pressed="'+(id===externalClient)+'">'+clientIcon+'<span>'+name+'</span></button>').join('')+'</nav><section class="msagent-mcp-manual"><h4>手动配置</h4><div class="msagent-mcp-route">外部 Agent → MindStudio MCP → 已启用领域 tools</div>'+instructions+(!providerEnabled?'<p>MCP 服务未开启；请在“MCP 设置”中开启后接入。</p>':'')+'<div class="msagent-mcp-config"><button type="button" data-copy-config="snippet" title="复制配置" aria-label="复制配置">'+icon('copy')+'</button><pre>'+esc(clientConfig())+'</pre></div><p class="msagent-mcp-note">演示配置 · 127.0.0.1 仅用于同机接入。</p></section></div>';
    host.scrollTop=scrollTop;
  }
  async function copy(text,button){try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(text);if(button){const original=button.innerHTML;button.innerHTML=icon('check');setTimeout(()=>button.innerHTML=original,1200);}else notify('已复制');}catch(_){notify('当前浏览器未允许复制，可选择配置文本手动复制。');}}

  $('desktopAgent').onclick=open;
  $('agentHome').onclick=showNewChat;
  taskbarButton.onclick=()=>{
    if(wm.visible&&desktop.dataset.activeWindow==='agent')return wm.hide();
    open();
  };
  document.addEventListener('msagent:open',open);
  document.addEventListener('msi:window-activated',()=>activate('main'));
  ide.addEventListener('pointerdown',()=>activate('main'),{capture:true});
  $('showDesktop').addEventListener('click',()=>wm.hide());
  $('agentMinimize').onclick=()=>wm.hide();
  $('agentClose').onclick=closeAgent;
  $('agentMaximize').onclick=()=>wm.maximize();$('agentGuiMode').onclick=()=>setMode('gui');$('agentTuiMode').onclick=()=>setMode('tui');$('agentSidebarToggle').onclick=()=>setSidebarCollapsed(!frame.classList.contains('is-sidebar-collapsed'));$('agentNewTopic').onclick=newTopic;
  $('agentTopicTitleButton').onclick=beginTopicTitleEdit;$('agentTopicTitleInput').onblur=()=>endTopicTitleEdit(true);$('agentTopicTitleInput').onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();endTopicTitleEdit(e.key==='Enter');$('agentTopicTitleButton').focus();}};
  $('agentThemeToggle').onclick=()=>applyTheme(themes[(themes.findIndex(t=>t.id===themeId)+1)%themes.length].id,true);
  $('agentSidebarToggle').addEventListener('pointerenter',()=>setSidebarDrawer(true));
  $('agentSidebarToggle').addEventListener('pointerleave',scheduleDrawerClose);
  $('agentTopics').addEventListener('pointerenter',()=>clearTimeout(drawerTimer));
  $('agentTopics').addEventListener('pointerleave',scheduleDrawerClose);
  $('agentSidebarToggle').addEventListener('keydown',e=>{
    if(e.key!=='ArrowDown'||!frame.classList.contains('is-sidebar-collapsed'))return;
    e.preventDefault();
    setSidebarDrawer(true);
    $('agentNewTopic').focus();
  });
  frame.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&frame.classList.contains('is-sidebar-drawer-open')){
      e.stopPropagation();
      setSidebarDrawer(false);
    }
  });
  $('agentTopicList').onclick=e=>{const button=e.target.closest('[data-topic]');if(button)selectTopic(button.dataset.topic);};
  $('agentSearchToggle').onclick=()=>setTopicSearchOpen($('agentTopicSearch').hidden);
  $('agentTopicSearch').oninput=e=>{filter=e.target.value;renderTopics();};
  $('agentTopicSearch').onkeydown=e=>{
    if(e.key!=='Escape'||e.isComposing)return;
    e.preventDefault();
    e.stopPropagation();
    setTopicSearchOpen(false);
  };
  frame.querySelectorAll('[data-agent-page]').forEach(button=>{
    button.onclick=()=>button===$('agentMonitoring') ? showMonitoring() : setTopicPage(button);
  });
  $('agentTopics').addEventListener('scroll',hideTopicTooltip,{passive:true});
  $('agentTopicList').addEventListener('pointerover',e=>{const button=e.target.closest('[data-topic]');if(button&&!button.contains(e.relatedTarget))showTopicTooltip(button);});$('agentTopicList').addEventListener('pointerout',e=>{const button=e.target.closest('[data-topic]');if(button&&!button.contains(e.relatedTarget))hideTopicTooltip();});$('agentTopicList').addEventListener('focusin',e=>{const button=e.target.closest('[data-topic]');if(button)showTopicTooltip(button);});$('agentTopicList').addEventListener('focusout',hideTopicTooltip);$('agentTopicList').addEventListener('scroll',hideTopicTooltip,{passive:true});window.addEventListener('resize',hideTopicTooltip);
  $('agentTuiStop').onclick=host.stopChat;
  $('agentChatStop').onclick=host.stopChat;
  $('agentConversationNew').onclick=newTopic;
  $('agentChatClean').onclick=()=>{host.setChatDraft('');chatInput.focus();};
  $('agentContextRemove').onclick=()=>{host.setContext('');chatInput.focus();};
  $('agentAttachContext').onclick=e=>host.chooseContext(e.currentTarget);
  $('agentComposeMode').onclick=e=>host.chooseChatMode(e.currentTarget);
  chatInput.oninput=()=>host.setChatDraft(chatInput.value);
  chatInput.onscroll=()=>$('agentChatHighlight').scrollTop=chatInput.scrollTop;
  chatInput.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!$('agentChatSend').disabled)chatForm.requestSubmit();}
  };
  chatForm.onsubmit=e=>{
    e.preventDefault();
    if(!$('agentChatSend').disabled)host.submitChat(chatInput.value);
  };
  $('agentChatJump').onclick=()=>{transcript.scrollTop=transcript.scrollHeight;syncChatScroll();};
  transcript.addEventListener('scroll',syncChatScroll,{passive:true});
  transcript.addEventListener('click',e=>{
    if(!frame.contains(transcript))return;
    const card=e.target.closest('.wzh-chat-qcard.is-clampable');
    if(!card||e.target.closest('[data-source],a'))return;
    const selection=window.getSelection();
    if(selection&&!selection.isCollapsed&&card.contains(selection.anchorNode))return;
    CHAT.updateQuestionToggle(card,!card.classList.contains('is-collapsed'));
  });
  new ResizeObserver(syncConversationPresentation).observe(transcript);
  // When the WebView opens, the same draft wraps to more lines in the narrower chat.
  let composerWidth;
  new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    if (!width || width===composerWidth) return;
    composerWidth=width;
    if (chatInput.value) CHAT.updateInput(chatInput,$('agentChatHighlight'));
  }).observe(chatForm);
  new MutationObserver(records=>{
    if(records.some(({target})=>(target.nodeType===Node.ELEMENT_NODE?target:target.parentElement)?.closest('[data-constraint-answer]')))updateTuiConstraintAnswers();
  }).observe(transcript,{subtree:true,childList:true,characterData:true});
  const commands=[];
  let commandIndex=0;
  let historyDraft='';
  const tuiInput=$('agentTuiInput'),completionList=$('agentTuiCompletions');
  const tuiCommands=[
    ['/help','查看命令'],['/preview','在右侧预览'],['/new','新建对话'],
    ['/copy table','复制最近的线框表格'],['/gui','切换图形界面'],['/mcp','配置服务'],
    ['/status','查看任务状态'],['/stop','停止响应'],['/replay','重播欢迎动画'],
  ];
  let tuiMatches=[],completionIndex=-1;
  function closeTuiCompletions(){
    tuiMatches=[];
    completionIndex=-1;
    completionList.hidden=true;
    tuiInput.setAttribute('aria-expanded','false');
    tuiInput.removeAttribute('aria-activedescendant');
  }
  function renderTuiCompletions(){
    closeTuiCompletions();
    const text=tuiInput.value.trimStart();
    if(!text.startsWith('/'))return;
    let choices=tuiCommands;
    if(text.startsWith('/preview ')){
      const targets=new Map(Array.from(tuiArtifacts.values(),item=>[item.target,item.title||item.label]));
      for(const link of tui.querySelectorAll('[data-tui-preview]'))targets.set(link.dataset.tuiPreview,link.firstElementChild.textContent);
      choices=Array.from(targets,([target,title])=>['/preview '+target,title]);
    }
    tuiMatches=choices.filter(([command])=>command.startsWith(text)&&command!==text).slice(0,5);
    if(!tuiMatches.length)return;
    completionList.innerHTML=tuiMatches.map(([command,label],index)=>
      `<div id="agentTuiOption${index}" role="option" aria-selected="false"><code>${esc(command)}</code><span>${esc(label)}</span></div>`
    ).join('');
    completionList.hidden=false;
    tuiInput.setAttribute('aria-expanded','true');
  }
  function selectTuiCompletion(index){
    completionList.children[completionIndex]?.setAttribute('aria-selected','false');
    completionIndex=index;
    const option=completionList.children[index];
    option.setAttribute('aria-selected','true');
    tuiInput.setAttribute('aria-activedescendant',option.id);
  }
  function fillTuiCompletion([command],offerTargets){
    tuiInput.value=command==='/preview'&&offerTargets?command+' ':command;
    if(offerTargets&&command==='/preview')renderTuiCompletions();
    else closeTuiCompletions();
  }
  async function copyTuiTable(){
    const table=Array.from(tui.querySelectorAll('.agent-tui-table')).at(-1);
    if(!table)return showTuiStatus('当前对话没有表格');
    const topic=current().id;
    let result,failed=false;
    try{
      await navigator.clipboard.writeText(table.textContent);
      result='已复制线框表格';
    }catch(_){failed=true;result='无法写入剪贴板，请选择表格文本手动复制。';}
    if(current().id===topic)showTuiStatus(result,failed);
  }
  function openTuiArtifact(target,link){
    const artifact=Array.from(tuiArtifacts.values()).find(artifact=>artifact.target===target);
    if(artifact?.tab==='@fsdp')return host.openStrategy(artifact.hash);
    if(artifact?.tab==='@repair')return host.openRepairReview(link?.closest('[data-message-index]')?.dataset.messageIndex);
    if(artifact)return host.openWebview(artifact.tab,artifact.action);
    const reference=link||Array.from(tui.querySelectorAll('[data-tui-preview]')).find(link=>link.dataset.tuiPreview===target);
    if(reference&&target.startsWith('mindspeed/'))return host.openMindspeed(target.slice('mindspeed/'.length),reference.href);
    if(reference&&target.startsWith('constraint/'))return host.openWebview('@'+target);
    showTuiStatus('找不到预览目标：'+target,true);
  }
  $('agentTuiForm').onsubmit=e=>{
    e.preventDefault();
    const text=$('agentTuiInput').value.trim();
    if(!text)return;
    tuiInput.value='';commands.push(text);commandIndex=commands.length;historyDraft='';
    closeTuiCompletions();
    showTuiStatus('');
    if(text==='/replay'){playTuiWelcome();$('agentTuiLog').scrollTop=0;return;}
    if(text==='/gui')return setMode('gui');
    if(text==='/preview')return openPreview();
    if(text.startsWith('/preview '))return openTuiArtifact(text.slice('/preview '.length).trim());
    if(text==='/mcp')return openMcp();
    if(text==='/new'||text==='/clear')return newTopic();
    if(text==='/stop')return host.stopChat();
    if(text==='/copy table')return copyTuiTable();
    if(text==='/help')return showTuiStatus(tuiCommands.map(([command,label])=>command.padEnd(12)+label).join('\n')+'\n\nTab 补全 · ↑↓ 历史 · Ctrl+C 停止 · Ctrl+End 回到最新');
    if(text==='/status')return showTuiStatus(current().taskId||'当前对话尚无任务');
    if(text.startsWith('/'))return showTuiStatus('未知命令，输入 /help 查看可用命令。',true);
    host.submitChat(text);
  };
  $('agentTuiLog').onclick=e=>{
    const link=e.target.closest('[data-tui-preview]');
    if(link){e.preventDefault();openTuiArtifact(link.dataset.tuiPreview,link);return;}
    const command=e.target.closest('[data-tui-command]');
    if(command){$('agentTuiInput').value=command.dataset.tuiCommand;$('agentTuiForm').requestSubmit();if(mode==='tui'&&!activeDialog)$('agentTuiInput').focus();return;}
    const suggestion=e.target.closest('[data-tui-suggest]');
    if(suggestion){host.submitChat(suggestion.dataset.tuiSuggest);$('agentTuiInput').focus();}
  };
  function updateTuiLinkHint(link){
    const click=navigator.platform.includes('Mac')?'⌘+单击':'Ctrl+单击';
    const hint=$('agentTuiHint');
    if(link?.matches('.agent-tui-table')){
      hint.firstElementChild.textContent='←→ 横向滚动 · ';
      hint.lastElementChild.textContent='/copy table';
      return;
    }
    hint.firstElementChild.textContent=link?click+' 或 Enter 打开 · ':'';
    hint.lastElementChild.textContent=link?'/preview '+link.dataset.tuiPreview:'';
  }
  const tuiHintTarget='[data-tui-preview],.agent-tui-table';
  tuiLog.addEventListener('pointerover',e=>updateTuiLinkHint(e.target.closest(tuiHintTarget)));
  tuiLog.addEventListener('pointerleave',()=>updateTuiLinkHint(document.activeElement?.closest(tuiHintTarget)));
  tuiLog.addEventListener('focusin',e=>updateTuiLinkHint(e.target.closest(tuiHintTarget)));
  tuiLog.addEventListener('focusout',e=>updateTuiLinkHint(e.relatedTarget?.closest?.(tuiHintTarget)));
  function updateTuiTail(){
    $('agentTuiTail').hidden=tui.hidden||tuiLog.scrollHeight-tuiLog.scrollTop-tuiLog.clientHeight<=48;
  }
  function followTuiTail(){
    tuiLog.scrollTop=tuiLog.scrollHeight;
    updateTuiTail();
  }
  tuiLog.addEventListener('scroll',updateTuiTail,{passive:true});
  new ResizeObserver(updateTuiTail).observe(tuiLog);
  $('agentTuiTail').onclick=()=>{followTuiTail();tuiInput.focus({preventScroll:true});};
  tuiInput.addEventListener('input',()=>{commandIndex=commands.length;renderTuiCompletions();});
  tuiInput.addEventListener('blur',closeTuiCompletions);
  completionList.addEventListener('pointerdown',e=>e.preventDefault());
  completionList.addEventListener('click',e=>{
    const option=e.target.closest('[role="option"]');
    if(option)fillTuiCompletion(tuiMatches[Array.from(completionList.children).indexOf(option)],true);
  });
  tuiInput.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if((e.ctrlKey||e.metaKey)&&e.key==='End'){
      e.preventDefault();
      followTuiTail();
      return;
    }
    if(e.ctrlKey&&e.key.toLowerCase()==='c'&&current().busy&&tuiInput.selectionStart===tuiInput.selectionEnd&&window.getSelection()?.isCollapsed){
      e.preventDefault();
      host.stopChat();
      return;
    }
    const arrow=e.key==='ArrowUp'||e.key==='ArrowDown';
    if(!completionList.hidden){
      if(e.key==='Escape'){
        e.preventDefault();
        e.stopPropagation();
        closeTuiCompletions();
      }else if(e.key==='Tab'&&!e.shiftKey){
        e.preventDefault();
        fillTuiCompletion(tuiMatches[Math.max(0,completionIndex)],true);
      }else if(arrow){
        e.preventDefault();
        const direction=e.key==='ArrowUp'?-1:1;
        const next=completionIndex<0?(direction<0?tuiMatches.length-1:0):(completionIndex+direction+tuiMatches.length)%tuiMatches.length;
        selectTuiCompletion(next);
      }else if(e.key==='Enter'&&completionIndex>=0){
        fillTuiCompletion(tuiMatches[completionIndex],false);
      }
      return;
    }
    if(e.key==='Tab'&&!e.shiftKey&&tuiInput.value==='/preview'){
      e.preventDefault();
      fillTuiCompletion(['/preview'],true);
      return;
    }
    if(!arrow||!commands.length)return;
    e.preventDefault();
    if(commandIndex===commands.length)historyDraft=tuiInput.value;
    commandIndex=Math.max(0,Math.min(commands.length,commandIndex+(e.key==='ArrowUp'?-1:1)));
    tuiInput.value=commandIndex===commands.length?historyDraft:commands[commandIndex];
  });
  document.addEventListener('msdemo:reply-progress',e=>{
    if(!tui.hidden&&!frame.hidden)updateTuiProgress({busy:true,draft:{html:e.detail,phase:'output'}});
  });
  function closePreviewTab(id){
    host.closeWebview(id);
    if(!host.webviewState().tabs.length)showPreview(false);
    focusPreviewTab();
  }
  function focusPreviewTab(){
    ($('agentPreviewTabs').querySelector('[aria-selected="true"]')||$('agentPreviewToggle')).focus();
  }
  $('agentPreviewToggle').onclick=()=>$('agentPreview').hidden?openPreview():showPreview(false);
  $('agentPreviewClose').onclick=()=>{showPreview(false);$('agentPreviewToggle').focus();};
  $('agentPreviewTabs').onclick=e=>{
    const close=e.target.closest('[data-preview-close]'),tab=e.target.closest('[data-preview-tab]');
    if(close)return closePreviewTab(close.dataset.previewClose);
    if(tab){host.openWebview(tab.dataset.previewTab);focusPreviewTab();}
  };
  $('agentPreviewTabs').addEventListener('keydown',e=>{
    if(!e.target.matches('[role="tab"]'))return;
    const buttons=[...$('agentPreviewTabs').querySelectorAll('[role="tab"]')];
    if(e.key==='Delete'){e.preventDefault();closePreviewTab(e.target.dataset.previewTab);return;}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const index=e.key==='Home'?0:e.key==='End'?buttons.length-1:(buttons.indexOf(e.target)+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length;
    buttons[index].click();
  });
  $('agentTopicMenu').onclick=()=>{
    if(frame.classList.contains('is-sidebar-collapsed'))setSidebarCollapsed(false);
    setTopicSearchOpen(true);
  };
  $('agentSettings').onclick=()=>openSettings('general');$('agentMcpStatus').onclick=()=>openMcp('provider');$('agentMcpClose').onclick=()=>closeDialog();$('agentMcpDone').onclick=()=>closeDialog();$('agentSettingsCancel').onclick=()=>closeDialog();
  modal.addEventListener('toggle',e=>{const group=e.target.dataset?.toolGroup;if(!group)return;if(e.target.open)expandedToolGroups.add(group);else expandedToolGroups.delete(group);},true);
  modal.addEventListener('click',e=>{
    const tab=e.target.closest('[data-mcp-tab]');if(tab){mcpTab=tab.dataset.mcpTab;renderMcp();$('agentMcpBody').scrollTop=0;return;}
    const capability=e.target.closest('[data-capability]');if(capability){const id=capability.dataset.capability,s=capabilities.find(s=>s.id===id);s.enabled=!s.enabled;updateMcpStatus();renderMcp();modal.querySelector('[data-capability="'+id+'"]').focus();return;}
    if(e.target.closest('#agentProviderToggle')){providerEnabled=!providerEnabled;updateMcpStatus();renderMcp();$('agentProviderToggle').focus();return;}
    if(e.target.closest('[data-manage-capabilities]')){$('agentMcpServicesTab').click();$('agentMcpServicesTab').focus();return;}
    const client=e.target.closest('[data-external-client]');if(client){externalClient=client.dataset.externalClient;renderMcp();$('agentMcpBody').scrollTop=0;modal.querySelector('[data-external-client="'+externalClient+'"]').focus();return;}
    const b=e.target.closest('[data-copy-config]');if(b)copy(b.dataset.copyConfig==='endpoint'?mcpEndpoint:clientConfig(),b);
  });
  dialogLayer.addEventListener('click',e=>{if(e.target===dialogLayer)closeDialog();});
  modal.addEventListener('cancel',e=>{e.preventDefault();closeDialog();});
  modal.addEventListener('close',()=>{if(activeDialog===modal)closeDialog();});
  modal.querySelector('[data-msagent-mcp-tabs]').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const buttons=[...modal.querySelectorAll('[data-mcp-tab]')];let index=buttons.indexOf(e.target);index=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length;buttons[index].click();buttons[index].focus();});
  document.addEventListener('keydown',e=>{if(!activeDialog||desktop.dataset.activeWindow!=='agent'||!frame.contains(e.target))return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeDialog();return;}if(e.key!=='Tab')return;const controls=dialogControls(activeDialog),first=controls[0],last=controls.at(-1);if(!controls.length)return;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}},true);
  document.addEventListener('msdemo:training-notice',e=>{
    if(host.isAgentHost()&&(activeTopicPage!==$('agentMonitoring')||$('agentTrainingBoard').hidden)) notify(e.detail);
  });
  document.addEventListener('msdemo:state-changed',render);
  document.addEventListener('msdemo:chat-changed',render);
  document.addEventListener('msdemo:composer-changed',syncComposer);
  document.addEventListener('msdemo:webviews-changed',renderPreview);
  document.addEventListener('msdemo:reveal-webview',()=>{
    setTopicPage(null);
    showPreview(true);
  });
  function setPreviewWidth(requested){const panel=mode==='gui'?conversation:tui,available=panel.getBoundingClientRect().width+$('agentPreview').getBoundingClientRect().width;if(!available)return;const max=Math.max(0,available-380),min=Math.min(available/2,max),width=Math.min(max,Math.max(min,requested));frame.style.setProperty('--agent-preview-track',(width/(available-width))+'fr');$('agentPreviewResize').setAttribute('aria-valuemin',String(Math.round(min/available*100)));$('agentPreviewResize').setAttribute('aria-valuemax',String(Math.round(max/available*100)));$('agentPreviewResize').setAttribute('aria-valuenow',String(Math.round(width/available*100)));}
  $('agentPreviewResize').addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();const start=event.clientX,width=$('agentPreview').getBoundingClientRect().width;document.body.classList.add('is-agent-dragging');const move=e=>setPreviewWidth(width+start-e.clientX);const end=()=>{document.body.classList.remove('is-agent-dragging');window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);};window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);});$('agentPreviewResize').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();setPreviewWidth($('agentPreview').getBoundingClientRect().width+(e.key==='ArrowLeft'?20:-20));});
  document.addEventListener('keydown',e=>{if(desktop.dataset.activeWindow!=='agent'||activeDialog)return;if(e.ctrlKey&&e.key.toLowerCase()==='n'){e.preventDefault();newTopic();}if(e.ctrlKey&&e.key.toLowerCase()==='b'){e.preventDefault();setSidebarCollapsed(!frame.classList.contains('is-sidebar-collapsed'));}if(e.key==='Escape'){hideTopicTooltip();if(current().busy)host.stopChat();}});
  window.MS_AGENT=Object.freeze({open,showMonitoring,showCaptureChat,getState:()=>({mode,themeId,activeId:current().id,previewType:$('agentPreview').hidden?null:host.webviewState().selected,visible:wm.visible,topics:host.chatHistory(),mcpReady:providerEnabled,endpoint:mcpEndpoint,capabilities:capabilities.map(s=>({id:s.id,enabled:s.enabled,tools:s.tools})),exposedTools:capabilities.filter(s=>s.enabled).reduce((n,s)=>n+s.tools,0)})});
  setSidebarCollapsed(false);applyTheme(themeId);render();updatePreviewVisibility();activate('main');
  if(new URLSearchParams(location.search).get('app')==='msagent')open();
})();
