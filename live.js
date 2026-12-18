import { element as el, icon, popup } from './studio-ui.js';
import { button,change } from './live-controls.js';
import { makeGraph } from './live-layout.js';
import { mountBoard } from './live-board.js';

const glyphs={
  stage:'M3 5h18v14H3z M7 10v4m5-7v10m5-6v2',
  fit:'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  arrange:'M3 4h6v5H3z M15 4h6v5h-6z M9 15h6v5H9z M6 9v3h12V9 M12 12v3',
  undo:'M4 11h11a5 5 0 0 1 0 10h-2M10 5l-6 6 6 6',
  plug:'M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v5'
};
function glyph(id){
  return glyphs[id]?'<svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[id]+'"/></svg>':icon(id);
}
function layout(){
  const root=el('section','live-room');root.hidden=true;
  root.ariaLabel='Live performance';
  root.innerHTML=`
  <header class="lv-head">
    <div class="lv-brand">${icon('logo')}<b>Patchlab</b><em>Live</em></div>
    <button class="lv-patch" title="Choose an example"><span></span>${icon('down')}</button>
    <div class="lv-transport">
      <button class="lv-play"></button>
      <div class="lv-tempo"><button aria-label="Decrease tempo">−</button><label><input type="number" min="40" max="240" aria-label="Tempo in BPM"><span>BPM</span></label><button aria-label="Increase tempo">+</button></div>
      <button class="lv-midi" title="Connect MIDI">${glyph('plug')}<span>MIDI</span></button>
    </div>
    <div class="lv-master">
      <button class="lv-mute" aria-label="Mute output" title="Mute output">${icon('speaker')}</button>
      <input type="range" min="0" max="100" aria-label="Master level"><output></output>
    </div>
    <button class="lv-close" aria-label="Back to rack">${icon('left')} Rack</button>
  </header>
  <div class="lv-bar">
    <div class="lv-flow">Signal flow <span></span></div>
    <select class="lv-find" aria-label="Find a module"></select>
    <button class="lv-place" disabled>Move</button>
    <button class="lv-undo" title="Undo layout change" aria-label="Undo layout change">${glyph('undo')}</button>
    <button class="lv-arrange" title="Arrange by signal flow" aria-label="Auto arrange">${glyph('arrange')}<span>Arrange</span></button>
    <button class="lv-lock" title="Lock module positions" aria-label="Lock layout">${glyph('lock')}<span>Lock</span></button>
    <button class="lv-cords" title="Show or dim wires" aria-label="Show wires" aria-pressed="true">${icon('cable')}<span>Wires</span></button>
    <div class="lv-sizing"><button class="lv-minus" aria-label="Zoom out">−</button><button class="lv-zoom" title="Reset zoom"></button><button class="lv-plus" aria-label="Zoom in">+</button></div>
    <button class="lv-fit" aria-label="Fit graph" title="Fit graph">${glyph('fit')}<span>Fit</span></button>
  </div>
  <div class="lv-surface"><div class="lv-plane"><svg class="lv-wires" aria-hidden="true"></svg></div></div>
  <div class="lv-info"><span role="status"></span><div class="lv-legend"><i>Audio</i><i>Gate</i><i>Pitch</i><i>CV</i></div></div>
  <div class="lv-deck">
    <div class="lv-deck-head">
      <button class="lv-performance">${glyph('stage')} Perform</button>
      <b class="lv-inspector"></b><div class="lv-channels"></div><div class="lv-actions"></div>
    </div>
    <div class="lv-controls"></div>
    <div class="lv-snapshots"></div>
  </div>`;
  return root;
}
export function setupLive(api){
  const {state,lesson}=api;
  api.volumes={};
  const root=layout();document.body.append(root);
  const q=sel=>root.querySelector(sel);
  const launch=button('',open,'live-launch');
  launch.innerHTML=glyph('stage')+'Live';
  launch.title='Perform the current patch';
  document.querySelector('.topbar').append(launch);
  const clock=lesson>=5,level=q('.lv-master input'),bpm=q('.lv-tempo input');
  const report=text=>q('.lv-info span').textContent=text;
  const play=q('.lv-play'),mute=q('.lv-mute');
  let abort,render,frame,lastDraw=0,model,title='My patch',lastStatus='',currentPatch;
  const previous=new Set();
  const setText=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
  function draw(now=0){
    if(root.hidden)return;
    if(now-lastDraw>=(api.enabled()?40:250) || !now){
      lastDraw=now;
      const on=api.enabled(),run=api.running();
      const active=on && (!clock||state.playing);
      const mode=String(active)+String(state.muted)+String(on)+String(run)+String(state.level>0);
      if(mode!==lastStatus){
        lastStatus=mode;
        play.setAttribute('aria-pressed',active);
        play.textContent=active?'■  Stop':clock?'▶  Start demo':'▶  Enable audio';
        play.title=active?'Stop audio and clock':clock?'Enable audio and play clock':'Enable audio';
        mute.setAttribute('aria-pressed',state.muted);
        mute.ariaLabel=mute.title=state.muted?'Unmute output':'Mute output';
        root.classList.toggle('sounding',on&&run&&!state.muted&&state.level>0);
      }
      if(+level.value!==state.level)level.value=state.level;
      setText(q('.lv-master output'),state.level+'%');
      if(clock && document.activeElement!==bpm && +bpm.value!==state.bpm)bpm.value=state.bpm;
      if(api.midi && q('.lv-midi').getAttribute('aria-pressed')!==String(api.connected()))q('.lv-midi').setAttribute('aria-pressed',api.connected());
      render?.();
    }
    if(now)frame=requestAnimationFrame(draw);
  }
  // Update a silent soundcheck immediately on user action, without fast polling.
  for(const event of ['input','change','click'])root.addEventListener(event,()=>{if(!api.enabled())draw();});
  function isVertical(){
    const s=q('.lv-surface');
    return s.clientWidth<960 && s.clientHeight>s.clientWidth*.71;
  }
  function build(){
    abort?.abort();
    abort=new AbortController();
    if(currentPatch!==api.connections())api.volumes={};
    currentPatch=api.connections();
    model=makeGraph(state,api.ports,currentPatch);
    q('.lv-flow span').textContent=String(model.nodes.length).padStart(2,'0');
    q('.lv-patch span').textContent=title;
    render=mountBoard(root,model,{...api,abort:abort.signal,report,vertical:isVertical(),isVertical,reflow:build});
    const empty=!currentPatch.length;
    q('.lv-empty').hidden=!empty;
    play.disabled=empty && !api.enabled();
    report(api.pending()?'Pending cable · '+api.pending()+' · Return to Rack to finish.':empty?'Load a starting patch to perform.':'Drag modules to arrange · Tap to adjust · Drag the grid to pan');
    draw();
  }
  function rebuild(){
    if(!root.hidden && api.connections()!==currentPatch)build();
  }
  function open(){
    if(!root.hidden)return;
    root.hidden=false;
    document.body.classList.add('live-open');
    for(const n of document.querySelectorAll('body > .topbar,body > main,body > .path-sidebar')){
      if(!n.inert){n.inert=true;previous.add(n);}
    }
    build();frame=requestAnimationFrame(draw);
    (play.disabled?q('.lv-empty button'):play).focus({preventScroll:true});
  }
  function close(){
    api.releaseKeys();
    abort?.abort();
    cancelAnimationFrame(frame);
    root.hidden=true;
    document.body.classList.remove('live-open');
    for(const n of previous)n.inert=false;
    previous.clear();
    for(const n of document.querySelectorAll('[data-live-window]'))delete n.dataset.liveWindow;
    api.stopMeter();
    launch.focus({preventScroll:true});
    window.dispatchEvent(new Event('resize'));
  }
  api.editor=id=>{
    const entry=api.editors.get(id);
    if(!entry)return;
    entry.window.dataset.liveWindow='';
    entry.open();
  };
  const empty=el('div','lv-empty');
  empty.append(el('strong','','Ready for a soundcheck?'),el('p','','Choose an example, or return to the rack to build a patch.'),button('Choose example',examples));
  q('.lv-surface').after(empty);
  function examples(){
    const win=popup('Live examples');
    win.dialog.classList.add('lv-dialog');
    win.body.append(el('p','','Loading an example replaces this patch. Use Undo in the rack to restore it.'));
    api.examples.forEach((item,i)=>{
      const choice=button(item.name,()=>{win.dialog.close();api.load(i);},'sample-choice');
      choice.append(el('small','',item.hint));win.body.append(choice);
    });
    win.open();
  }
  q('.lv-patch').onclick=examples;
  q('.lv-close').onclick=close;
  play.onclick=()=>{
    if(api.enabled()&&(!clock||state.playing)){
      if(clock)api.transport();api.audio();report('Audio off · Press Start to perform again.');
    }else{
      if(!api.enabled())api.audio();
      if(clock&&!state.playing)api.transport();
      report(state.muted||state.level===0?'Output is silent. Check mute and master level.':model.nodes.some(n=>n.type==='Keyboard')?'Play A–K or select Keyboard for touch keys.':'Select a module for controls · Tap Perform to return to the mix.');
    }
    draw();
  };
  mute.onclick=()=>{document.getElementById('voice-mute').click();draw();};
  level.oninput=()=>change(document.getElementById('voice-level'),level.value);
  q('.lv-midi').hidden=!api.midi;
  q('.lv-midi').onclick=async()=>{await api.midi?.();report(api.connected()?'MIDI connected. Configure mappings in Rack.':'Check MIDI permissions or the connected device.');};
  q('.lv-tempo').hidden=!clock;
  function tempo(n){
    if(Number.isFinite(n))change(document.getElementById('bpm'),Math.max(40,Math.min(240,Math.round(n))));
    bpm.value=state.bpm;
  }
  bpm.onchange=()=>tempo(bpm.valueAsNumber);
  bpm.onkeydown=e=>{if(e.key==='Enter')bpm.blur();};
  q('.lv-tempo button:first-child').onclick=()=>tempo(state.bpm-1);
  q('.lv-tempo button:last-child').onclick=()=>tempo(state.bpm+1);
  document.getElementById('voice-preset').addEventListener('click',()=>{
    title=api.examples[Number(document.getElementById('voice-example').value)].name;
    q('.lv-patch span').textContent=title;
  });
  document.getElementById('voice-reset').addEventListener('click',()=>{title='My patch';});
  if(new URLSearchParams(location.search).get('live')==='1'){
    if(!api.connections().length)api.load(Number(document.getElementById('voice-example').value));
    open();
  }
  return {rebuild,custom(){title='My patch';}};
}
