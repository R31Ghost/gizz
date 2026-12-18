import { lessons, lessonUrl } from './lessons.js';
import { moduleDetails } from './module-details.js';
import { moduleCatalog } from './module-instances.js';

const icons = {
  logo:'M2 10v4 M6 5v14 M10 2v20 M14 8v8 M18 4v16 M22 10v4',
  book:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  library:'M4 4v16 M8 4v16 M13 5v15 M16 4l5 15',
  menu:'M3 5h18M3 12h18M3 19h18',
  speaker:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  reset:'M3 5v6h6 M3 11a9 9 0 1 1 2.5 7',
  patch:'M4 4h16v16H4z M4 10h16M10 10v10 M7 7h.1M10 7h.1',
  examples:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
  check:'M4 12l5 5L20 6', close:'M6 6l12 12M6 18L18 6', arrow:'M4 12h16m-6-6 6 6-6 6',
  left:'M20 12H4m6-6-6 6 6 6', down:'M5 9l7 7 7-7',
  bulb:'M9 21h6M8 17c0-3-3-4-3-8a7 7 0 1 1 14 0c0 4-3 5-3 8z',
  guide:'M4 4h16v16H4z M8 9l1 1 2-2m2 1h3 M8 15l1 1 2-2m2 1h3',
  locate:'M12 2v4m0 12v4M2 12h4m12 0h4 M12 5a7 7 0 1 0 .01 0M12 11a1 1 0 1 0 .01 0',
  focus:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  cable:'M8 8v5a5 5 0 0 0 10 0v-3M5 3h6v5H5z M15 5h6v5h-6z',
  info:'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.5',
  save:'M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6',
  play:'M6 4l13 8-13 8z',
  sine:'M1 12C4 0 9 0 12 12S20 24 23 12', triangle:'M1 12l5-8 11 16 6-8',
  sawtooth:'M1 18L11 5v14L22 5v13', square:'M1 18V6h11v12h11V6',
};
export function icon(name) {
  return '<svg aria-hidden="true" class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
}
export function element(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
export function action(label, fn, symbol, cls='studio-btn') {
  const el = element('button',cls);
  el.type='button';
  if (symbol) el.innerHTML=icon(symbol);
  el.append(element('span','',label));
  el.addEventListener('click',fn);
  return el;
}
export function popup(title) {
  const dialog=element('dialog','studio-dialog');
  const head=element('header');
  const close=action('Close',()=>dialog.close(),'close','icon-only');
  close.setAttribute('aria-label','Close '+title);
  head.append(element('h2','',title),close);
  const body=element('div','dialog-content');
  dialog.setAttribute('aria-label',title);
  dialog.append(head,body);
  dialog.addEventListener('click',e=>{
    if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  return {dialog,body, open:()=>dialog.showModal()};
}
export const number = n => String(n).padStart(2,'0');

export function setupStudio({lesson,examples,store,library,loadExample}) {
  const current=lessons[lesson-1];
  const first=lesson===1;
  document.body.dataset.lesson=lesson;
  const main=document.querySelector('main');
  const nav=document.querySelector('.lesson-nav');
  const bar=document.querySelector('.topbar');
  const rack=document.querySelector('.rack');
  const intro=document.querySelector('.intro');
  const audio=bar.querySelector('.audio-toggle');
  const brand=bar.querySelector('.brand');
  brand.innerHTML=icon('logo')+'Patchlab';
  const menu=action('Lessons',()=>{const win=popup('Lessons');const list=nav.cloneNode(true);list.removeAttribute('id');win.body.append(list);win.open();},'menu','studio-btn nav-menu');
  bar.prepend(menu);
  bar.querySelector('.edition').remove();
  const links=element('div','app-links');
  links.append(action('Module guide',()=>reference(lesson),'book'),action('My library',library,'library'));
  bar.insertBefore(links,audio);
  if(lesson>=3) audio.hidden=true;
  else {
    const demo=element('a','live-launch demo-link');
    demo.href='voice.html?lesson=7&live=1';
    demo.innerHTML=icon('play')+'Live demo';
    demo.title='Open the three-track Live demo in Lesson 07';
    document.querySelector('.rack-head h2').after(demo);
  }
  const sidebar=element('aside','path-sidebar');
  const pathHead=element('div','path-head');
  const count=element('span','path-count');
  const progress=element('div','path-progress');
  pathHead.append(element('strong','','Lessons'),count);
  const storage=element('div','storage-note');
  storage.innerHTML=icon('save')+'<span>Progress on this device</span>';
  sidebar.append(pathHead,progress,nav,storage);
  main.before(sidebar);
  function drawProgress() {
    let records=[];
    try { records=store.progress(); } catch { storage.textContent='Progress unavailable on this device'; }
    const done = new Set(records.filter(r=>r?.completedAt).map(r=>r.lesson));
    count.textContent=done.size+' / 7';
    progress.replaceChildren();
    for(let i=1;i<=7;i++)progress.append(element('i',done.has(i)?'filled':''));
    nav.querySelectorAll('a').forEach((link,i)=>{
      const item=lessons[i], n=i+1;
      const badge=element('span','path-number',number(n));
      if(done.has(n)){badge.innerHTML=icon('check');badge.setAttribute('aria-label','Completed');}
      const text=element('span','path-copy');
      text.append(element('strong','',item.short||item.title),element('small','',item.modules));
      link.replaceChildren(badge,text);
      link.classList.toggle('finished',done.has(n));
      const record=records.find(r=>r?.lesson===n);
      if(record && !record.completedAt && record.step>0)link.title='In progress · '+record.example;
    });
  }
  drawProgress();
  const eyebrow=intro.querySelector('.eyebrow');
  eyebrow.textContent='Lesson '+number(lesson)+' / 07';
  intro.querySelector('h1').textContent=current.title;
  intro.querySelector('p').textContent=current.goal;
  const focus=document.getElementById('workspace-view');
  const mode=element('div','mode-switch');
  mode.append(focus);
  intro.append(mode);
  const wrapper=first ? main.querySelector('.workspace') : element('div','workspace');
  if(!first){rack.before(wrapper);wrapper.append(rack);}
  const original=first ? wrapper.querySelector('.lesson') : document.getElementById('voice-guide');
  original.hidden=true;
  const guide=element('aside','practice-guide');
  guide.setAttribute('aria-label','Lesson guide');
  wrapper.append(guide);
  const head=rack.querySelector('.rack-head');
  head.querySelector('h2').innerHTML=icon('patch')+'Patch rack';
  const reset=document.getElementById(first?'reset':'voice-reset');
  reset.innerHTML=icon('reset')+'<span>Reset</span>';
  reset.title='Reset patch';
  reset.setAttribute('aria-label','Reset patch');
  const picker=rack.querySelector('.example-picker');
  picker.hidden=true;
  document.getElementById(first?'load-first-example':'voice-preset').hidden=true;
  const samples=action('Examples',()=>{
    const win=popup('Lesson '+number(lesson)+' examples');
    win.body.append(element('p','subtle','Choose a starting patch. Loading it replaces the current rack.'+(lesson>=3?' Use Undo to go back.':'')));
    examples.forEach((item,i)=>{
      const btn=action(item.name,()=>{win.dialog.close();loadExample(i);},'play','sample-choice');
      btn.querySelector('span').append(element('small','',item.hint));
      win.body.append(btn);
    });
    win.open();
  },'examples','reset examples-btn');
  reset.before(samples);
  if(!first){
    const referenceBox=element('details','background-notes');
    referenceBox.append(element('summary','','Patching notes and signal flow'));
    original.hidden=false;
    referenceBox.append(original,document.querySelector('.unit-guide'));
    if(lesson>=3)referenceBox.append(document.getElementById('free-instructions'));
    wrapper.after(referenceBox);
    const list=document.getElementById('cable-panel');
    if(list)list.open=false;
    if(lesson>=3) {
      const toggle=document.querySelector('[data-rack-audio]');
      toggle.classList.add('primary-audio');
      const status=rack.querySelector('.rack-foot');
      const selection=rack.querySelector('.rack-patch-selection');
      selection.after(status);
      const details=action('Rack status',()=>{
        const win=popup('Rack status');
        win.body.append(element('p','',status.querySelector('p').textContent));
        win.open();
      },null,'read-status');
      details.setAttribute('aria-label','Read full rack status');
      details.textContent='…';
      status.append(details);
      const tools=rack.querySelector('.rack-tools');
      const more=action('More',()=>{
        const win=popup('Rack tools');
        for(const button of tools.querySelectorAll('button')){
          if(button===more || button.hidden)continue;
          win.body.append(action(button.textContent.trim(),()=>{
            win.dialog.close();button.click();
          },null,'sample-choice'));
        }
        win.open();
      },null,'more-tools');
      tools.append(more);
      const sources=document.getElementById('sources-toggle');
      if(lesson<5 && sources.getAttribute('aria-expanded')==='false') sources.click();
    }
  }
  const bottom=element('nav','lesson-pager');
  bottom.setAttribute('aria-label','Lesson navigation');
  for(const n of [lesson-1,lesson+1])if(n>=1&&n<=7){
    const a=element('a',n>lesson?'next':'prev');
    a.href=lessonUrl(n);
    a.innerHTML=n>lesson?'Next lesson '+icon('arrow'):icon('left')+' Previous lesson';
    bottom.append(a);
  }
  main.append(bottom);
  return {guide,drawProgress,storage};
}

function reference(lesson) {
  const win=popup('Module guide');
  const search=element('input','module-search');
  search.type='search'; search.placeholder='Find a module or signal…';
  search.setAttribute('aria-label','Find a module or signal');
  const list=element('div','reference-list');
  const all={...moduleDetails,Orbits:'Follow the actual loop counters on separate rings. One turn is one complete pattern. Select a ring to edit its sequencer.'};
  function render(){
    list.replaceChildren();
    for(const [name,detail] of Object.entries(all)){
      const model=moduleCatalog[name];
      const n=({Oscillator:1,Output:1,Keyboard:2,'ADSR Envelope':2,VCA:2,Orbits:7})[name]||model?.phase;
      const ports=name==='Keyboard'?'Pitch out, Gate out, Bend out, Velocity × Volume out, Controller CV out':name==='Output'?'Audio in':model?.ports.map(p=>p.label).join(', ')||'Uses the external sequencers';
      if(![name,detail,ports].join(' ').toLowerCase().includes(search.value.toLowerCase()))continue;
      const row=element('details');
      const summary=element('summary','',name);
      summary.append(element('small','', 'Lesson '+number(n)));
      row.append(summary,element('p','',detail),element('p','ref-ports','Full rack · '+ports));
      if(n!==lesson){const link=element('a','','Open lesson '+number(n));link.href=lessonUrl(n);row.append(link);}
      list.append(row);
    }
    if(!list.childElementCount)list.append(element('p','','No matching module. Try “gate” or “filter”.'));
  }
  search.addEventListener('input',render);
  win.body.append(search,element('p','subtle','Choose a module for its purpose and jacks. Early lessons introduce a smaller set of controls.'),list);
  render();win.open();search.focus();
}
