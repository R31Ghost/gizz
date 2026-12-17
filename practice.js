import { createPracticeStore } from './practice-store.js';
import { lessons, lessonUrl, experiments, comparisons, meetsChallenge, voiceConnections } from './lessons.js';
import { action, element, icon, setupStudio } from './studio-ui.js';
import { openLibrary } from './library-ui.js';

export function setupPractice({lesson,examples,read,rack,editors}) {
  const first=lesson===1, course=lessons[lesson-1];
  const store=createPracticeStore({
    getItem:key=>localStorage.getItem(key),
    setItem:(key,value)=>localStorage.setItem(key,value)
  });
  const get=id=>document.getElementById(id);
  const q=sel=>document.querySelector(sel);
  const preset=get(first?'load-first-example':'voice-preset');
  const select=get(first?'first-example':'voice-example');
  const reset=get(first?'reset':'voice-reset');
  const loadExample=i=>{select.value=String(i);preset.click();};
  const {guide,drawProgress,storage}=setupStudio({lesson,examples,store,loadExample,
    library:()=>openLibrary(store,lesson,rack)});
  const saveWarning=element('p','save-warning');
  saveWarning.setAttribute('role','status');
  const title=element('header','practice-head');
  title.innerHTML=icon('guide')+'<h2>Lesson guide</h2>';
  const counter=element('span','step-count');
  title.append(counter);
  const steps=element('ol','practice-steps');
  steps.setAttribute('aria-live','polite');
  const check=element('div','knowledge');
  const insight=element('details','insight');
  const summary=element('summary');
  summary.innerHTML=icon('bulb')+'Why it works'+icon('down');
  insight.append(summary,element('p','',course.insight));
  const body=element('div','guide-body');
  body.append(steps,check,insight);
  guide.append(title,saveWarning,body);
  const expand=action('Show steps',()=>{
    const expanded=guide.classList.toggle('expanded');
    expand.setAttribute('aria-expanded',expanded);expand.querySelector('span').textContent=expanded?'Hide steps':'Show steps';
  },'down','guide-expand');
  title.append(expand);
  const recommended=examples[Number(select.value)] || examples[0];
  let example=recommended, loaded=false, played=false, changed=false, answered=false;
  let comparing=false;
  let baseline={}, lastKey='', checkpoint='', previous, lastTarget, resumeQuiz=false;
  try{previous=store.progress().find(row=>row.lesson===lesson);}catch{saveWarning.textContent='Progress unavailable in this browser.';}
  if(previous?.example)example=examples.find(item=>item.name===previous.example)||example;
  function start(item) {
    previous=null;resumeQuiz=false;example=item;loaded=true;played=comparing=changed=answered=false;
    baseline=structuredClone(item.settings);
    lastKey='';update();
  }
  preset.addEventListener('click',()=>start(examples[Number(select.value)]));
  reset.addEventListener('click',()=>{loaded=played=comparing=changed=answered=false;example=recommended;previous=null;resumeQuiz=false;lastKey='';update();});
  function track(step) {
    const stamp=[example.name,step,answered].join('|');
    if(stamp===checkpoint || (!loaded && !step))return;
    checkpoint=stamp;
    try{store.checkpoint(lesson,example.name,step,answered);saveWarning.textContent='';drawProgress();}
    catch{storage.textContent='Progress could not be saved';storage.classList.add('error');saveWarning.textContent=storage.textContent;}
  }
  function reveal(target) {
    if(target==='key')target='piano';
    if(target==='mixerC' && comparing && !editors?.get('orbits')?.window.hidden)editors.get('orbits').hide();
    if(target==='voice-level'||target==='voice-mute')editors?.get('output')?.open();
    if(target==='step'||target==='gate'||target==='long'){
      const id=target==='long'?'m4':'original';
      editors?.get('sequence:'+id)?.open();
      const page=get(id+'-page-'+(target==='step'?1:target==='long'?15:0));
      if(target!=='long')page?.click();
      target=target==='step'?'sequence-pitch-8':target==='long'?'m4-page-15':'step-2-gate';
    }
    if(target==='orbit'){editors?.get('orbits')?.open();update('orbit');return;}
    const node=resolveTarget(target);
    if(!node)return;
    if(node.closest('#sources-bay[hidden]'))get('sources-toggle').click();
    const group=node.closest('[data-instrument-id]')?.dataset.instrumentId;
    if(group)editors?.get('instrument:'+group)?.open();
    node.closest('.module-collapsed')?.querySelector('.module-actions button[aria-expanded="false"]')?.click();
    node.scrollIntoView({block:'center',inline:'nearest'});
    const focus=node.matches('input,button,select')?node:node.querySelector('button,input');
    focus?.focus({preventScroll:true});
    node.classList.add('pointed');
    setTimeout(()=>node.classList.remove('pointed'),2400);
  }
  function resolveTarget(id) {
    if(id==='step-2-gate')return q('#sequence-pitch-1')?.closest('.sequence-step')?.querySelector('button');
    if(id==='waveform')return q('.wave-picker');
    if(id==='audio')return q('[data-rack-audio]')||q('.audio-toggle');
    if(id==='clock')return q('[data-rack-play]');
    if(id==='key')return get('piano');
    if(id==='gate'||id==='step')return editors?.get('sequence:original')?.trigger;
    if(id==='long')return editors?.get('sequence:m4')?.trigger;
    if(id==='orbit')return q('[aria-controls="rack-editor-orbits"]');
    return get(id)||q('[data-port="'+id+'"]');
  }
  function knowledge(){
    check.replaceChildren();
    const feedback=element('p','feedback');
    feedback.setAttribute('role','status');
    if(answered){
      check.append(element('h3','','Lesson complete'),element('p','',course.insight));
      const next=element('a','primary',lesson<7?'Next lesson':'Revisit the first patch');
      next.href=lessonUrl(lesson<7?lesson+1:1);check.append(next);
      return;
    }
    check.append(element('h3','','Quick check'),element('p','',course.question));
    course.answers.forEach((answer,i)=>{
      const btn=action(answer,()=>{
        if(i===course.correct){answered=true;update();check.querySelector('a')?.focus({preventScroll:true});}
        else{feedback.textContent=course.hint;btn.classList.add('retry');}
      },null,'quiz-choice');
      check.append(btn);
    });
    check.append(feedback);
  }
  function update(event) {
    const state=read();
    const missing=lesson===2 ? voiceConnections.filter(([out,input])=>state.patch[input]!==out) : [];
    const connected=first?state.patched:lesson===2?!missing.length:loaded && !!state.patch.audioIn;
    if(!loaded && connected && lesson<=2){
      previous=null;example=examples[0];loaded=true;baseline={sustain:state.sustain};
    }
    const comparison=comparisons[example.name];
    const [target,task,description]=example.name==='Short pluck' && baseline.sustain>50
      ? ['sustain','Make a pluck','Lower Sustain below 25%. Hold a key again and listen for the note to fade.']
      : experiments[example.name];
    const needClock=lesson>=5;
    const audible=connected&&state.enabled&&state.running&&!state.muted&&state.level>0;
    const ready=audible && (!needClock || state.playing);
    if(ready){
      if(first||needClock||event==='key')played=true;
      if(played && !changed && (event || first)){
        if(comparing){
          if(event==='control' && comparison.test(state))changed=true;
        }else if(meetsChallenge(example.name,state,baseline,event)){
          if(comparison)comparing=true;
          else changed=true;
        }
      }
    }
    const active=answered ? 4 : resumeQuiz||changed ? 3 : !connected ? 0 : !played||!ready ? 1 : 2;
    const pointing=first?(state.selected?'input-port':'source-port'):missing[0]?(state.selected===missing[0][0]?missing[0][1]:missing[0][0]):null;
    const audioTarget=!state.enabled?'audio':state.muted?(first?'mute':'voice-mute'):!state.level?(first?'level':'voice-level'):needClock?'clock':'key';
    const message=!state.enabled?'Select Enable audio to start listening.':state.muted||!state.level?'Unmute the output and raise its level.':needClock?'Press Play clock to send pulses to the patch.':first?'Listen for a steady tone.':'Hold a key on the keyboard or press A on your computer.';
    const patchInfo=first?(state.selected?'Now select Audio in on the Output module.':'Select Audio out on the Oscillator, then Audio in on the Output.'):
      lesson===2&&missing.length?'Cable '+(6-missing.length)+' of 5 · '+missing[0][2]+' → '+missing[0][3]+'. '+missing[0][4]:'Load “'+example.name+'” to explore this lesson. You can also choose another example.';
    const tasks=[
      [first?'Connect the modules':lesson===2?'Build the voice':'Load a patch',patchInfo,pointing],
      [first?'Enable audio':needClock?'Start the clock':'Play a note',message,audioTarget],
      comparing ? [comparison.title,comparison.text,comparison.target] : [task,description,target],
      ['Quick check','Test what you heard.']
    ];
    const key=JSON.stringify([active,example.name,comparing,pointing,missing.length,audioTarget,loaded,state.muted,!!state.level]);
    if(key===lastKey)return;
    lastKey=key;
    if(lastTarget)lastTarget.classList.remove('guided-target');
    lastTarget=active<3 ? resolveTarget(tasks[active][2]) : null;
    lastTarget?.classList.add('guided-target');
    steps.replaceChildren();
    counter.textContent=Math.min(active+1,4)+' / 4';
    guide.dataset.step=active;
    tasks.forEach(([label,copy,id],i)=>{
      const li=element('li',i<active?'done':i===active?'current':'upcoming');
      const num=element('span','step-badge',String(i+1));
      if(i<active)num.innerHTML=icon('check');
      const content=element('div');
      content.append(element('h3','',label));
      if(i===active&&i<3){
        li.setAttribute('aria-current','step');
        if(i===2 && comparison) content.prepend(element('small','mini-count',comparing?'Compare · 2 of 2':'Listen · 1 of 2'));
        content.append(element('p','',copy));
        if(i===0 && previous?.step===3){
          content.append(action('Resume quick check',()=>{resumeQuiz=true;update();},'guide','primary'));
        }else if(i===0 && (lesson>1 || (previous?.step && !previous.completedAt))){
          const resume=previous?.step && !previous.completedAt;
          content.append(action(resume?'Reload '+example.name:lesson===2?'Load all 5 cables':'Load example',()=>loadExample(examples.indexOf(example)),'play','primary'));
        }
        if(id)content.append(action('Show me',()=>reveal(id),'locate','show-target'));
      }
      li.append(num,content);steps.append(li);
    });
    check.hidden=active<3;
    if(active>=3)knowledge();
    insight.hidden=answered;
    track(active);
    jump.querySelector('span').textContent=active===4?'Lesson complete':tasks[active][0];
  }
  const jump=action('Lesson guide',()=>guide.scrollIntoView({block:'start'}),'guide','guide-jump');
  guide.after(jump);
  const trackGuide=()=>jump.classList.toggle('visible',guide.getBoundingClientRect().bottom<0);
  window.addEventListener('scroll',trackGuide,{passive:true});
  window.addEventListener('resize',trackGuide);
  document.addEventListener('input',()=>update('control'));
  document.addEventListener('change',()=>update('control'));
  document.addEventListener('click',e=>{
    if(e.target.closest('dialog') || e.target.closest('.practice-guide'))return;
    const trigger=e.target.closest('button');
    const event=trigger?.id==='m4-page-15'?'long':trigger?.getAttribute('aria-controls')==='rack-editor-orbits'&&trigger.getAttribute('aria-expanded')==='true'?'orbit':trigger?.closest('.sequence-step')?'control':null;
    update(event);
  });
  update();
  return {update, clear(){resumeQuiz=loaded=played=comparing=changed=answered=false;previous=null;example=recommended;lastKey='';update();}};
}
