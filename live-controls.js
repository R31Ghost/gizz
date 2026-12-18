import { moduleCatalog } from './module-instances.js';
import { settings,typeOf } from './live-graphics.js';
import { element as el } from './studio-ui.js';
import { playableNotes } from './play-keyboard.js';

export function button(text,fn,cls=''){
  const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;
}
export function change(field,value){
  field.value=String(value);
  field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}));
}
const titles={bpm:'Tempo',attack:'Attack',decay:'Decay',release:'Release',sustain:'Sustain',cutoffStep:'Cutoff',attenuation:'Depth',lfoRate:'LFO rate',accentDecay:'Hit decay',duty:'Pulse width'};
export function fieldsFor(node,state){
  const fields=[];
  for(const id of node.members){
    const type=typeOf(state,id);
    const spec=moduleCatalog[type];
    for(const item of spec?.controls||[]){
      const key=item.key;
      const input=document.getElementById(id===type?(key==='waveform'?'voice-wave':key):id+'-'+key);
      if(!input || !['range','select-one'].includes(input.type))continue;
      let name=titles[key]||item.label;
      if(key.startsWith('mixer'))name='Mix '+key.slice(-1);
      fields.push({node,input,key,name});
    }
  }
  return fields;
}

function dial({node,input,name},area,bind){
  const wrap=el('div','live-field');
  wrap.style.setProperty('--tone',node.color);
  const value=el('span','lv-value');
  const label=el('span','lv-label',name);
  const knob=el('div','lv-knob');
  const range=el('input');range.type='range';
  for(const key of ['min','max','step'])range[key]=input[key];
  const title=node.name+' · '+name;
  range.setAttribute('aria-label',title);wrap.title=title;
  range.addEventListener('input',()=>change(input,range.value));
  let drag;
  knob.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();range.focus({preventScroll:true});
    knob.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:+input.value};
  });
  knob.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    const d=e.clientX-drag.x+drag.y-e.clientY;
    change(input,drag.start+d*(input.max-input.min)/(e.shiftKey?580:145));
  });
  knob.addEventListener('lostpointercapture',()=>drag=null);
  knob.append(el('i'));
  let last;
  bind.push(()=>{
    if(input.value===last)return;
    last=input.value;
    range.value=last;
    const readout=input.getAttribute('aria-valuetext') || last;
    value.textContent=readout;
    range.setAttribute('aria-valuetext',readout);
    const deg=(last-input.min)/(input.max-input.min)*270;
    knob.style.setProperty('--amount',deg+'deg');
  });
  wrap.append(label,knob,value,range);area.append(wrap);
}
function choice({input,name,node},area,bind){
  const label=el('label','live-field live-choice');
  const field=el('select');
  for(const option of input.options)field.add(new Option(option.text,option.value));
  field.setAttribute('aria-label',node.name+' · '+name);
  field.addEventListener('change',()=>change(input,field.value));
  bind.push(()=>{if(field.value!==input.value)field.value=input.value;});
  label.append(el('span','lv-label',name),field);area.append(label);
}

function keyboard(area,api,bind){
  const group=el('div','lv-keys');
  for(const [shortcut,label,note,index,black] of playableNotes){
    const key=button(shortcut.toUpperCase(),()=>{},black?'black':'');
    key.style.left=((index-(black?.33:0))*12.5)+'%';
    key.setAttribute('aria-label','Play '+label);
    key.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      e.preventDefault();key.setPointerCapture(e.pointerId);api.note('live-'+e.pointerId,note);
    });
    key.addEventListener('lostpointercapture',e=>api.release('live-'+e.pointerId));
    key.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();api.note('live-key-'+note,note);}});
    const end=()=>api.release('live-key-'+note);
    key.addEventListener('keyup',end);key.addEventListener('blur',end);
    bind.push(()=>key.classList.toggle('down',api.state.note===note+(api.state.octave||0)*12));
    group.append(key);
  }
  area.append(group);
}

// Use the sequencer's working pattern, so the MIDI pads, page editor and
// touch strip always agree on gates. No independent clock is created here.
function gates(area,id,api,bind){
  const strip=el('div','lv-gates');
  const prefix=id==='Sequencer'?'sequence-pitch-':id+'-step-';
  let length=-1;
  function update(){
    const seq=settings(api.state,id);
    if(length!==seq.sequenceLength){
      length=seq.sequenceLength;
      strip.replaceChildren(...Array.from({length},(_,i)=>{
        const b=button(String(i+1).padStart(2,'0'),()=>{
          document.getElementById(prefix+i)?.closest('.sequence-step')?.querySelector('button')?.click();
          update();
        });
        b.setAttribute('aria-label','Toggle gate '+(i+1));return b;
      }));
    }
    const step=api.step(id);
    for(const [i,b] of [...strip.children].entries()){
      if(b.getAttribute('aria-pressed')!==String(seq.steps[i].on))b.setAttribute('aria-pressed',seq.steps[i].on);
      b.classList.toggle('now',i===step);
    }
  }
  const group=el('div','lv-strip');
  group.append(el('small','','Step gates · tap to toggle a rest'),strip);
  area.append(group);bind.push(update);
}

export function setupDeck(root,model,api){
  const {state}=api;
  const title=root.querySelector('.lv-inspector');
  const controls=root.querySelector('.lv-controls');
  const actions=root.querySelector('.lv-actions');
  const all=model.nodes.flatMap(n=>fieldsFor(n,state));
  const continuous=all.filter(f=>f.input.type==='range');
  const defaults=['mixerA','mixerB','mixerC','cutoffStep','resonance','decay','release','accentDecay','attenuation','lfoRate','attack','sustain','duty','transpose'];
  const preferred=defaults.map(key=>continuous.find(f=>f.key===key)).filter(Boolean);
  const performance=[...new Set([...preferred,...continuous])].slice(0,8);
  const channels=root.querySelector('.lv-channels');
  channels.replaceChildren();
  const channelRefresh=[];
  for(const f of continuous.filter(f=>/^mixer[A-D]$/.test(f.key)&&f.node.id==='Mixer')){
    const edge=f.node.inputs.find(e=>e.live&&e.input==='mixIn'+f.key.slice(-1));
    if(!edge)continue;
    const source=model.nodes.find(n=>n.id===edge.from);
    const title=source?.name.replace(/ instrument$/i,'').replace('Percussion','Perc')||f.name;
    const label=source?.type==='Instrument'?title:f.name;
    const b=button(label,()=>{
      if(+f.input.value>0){api.volumes[f.key]=f.input.value;change(f.input,0);}
      else change(f.input,api.volumes[f.key]||30);
    });
    b.style.setProperty('--tone',source.color);
    channelRefresh.push(()=>{
      const on=+f.input.value>0;
      if(b.getAttribute('aria-pressed')===String(on))return;
      b.title=b.ariaLabel=(on?'Mute ':'Unmute ')+label;
      b.setAttribute('aria-pressed',on);
    });
    channels.append(b);
  }
  const hot=root.querySelector('.lv-performance');
  let bind=[],nodeId;
  function select(node){
    api.releaseKeys();
    channels.hidden=!!node;
    nodeId=node?.id;
    bind=[];
    hot.setAttribute('aria-pressed',!node);
    controls.replaceChildren();actions.replaceChildren();
    title.textContent=node?.name||'Live controls';
    const fields=node?all.filter(f=>f.node===node):performance;
    if(node?.members.includes('Keyboard'))keyboard(controls,api,bind);
    for(const f of fields) (f.input.type==='range'?dial:choice)(f,controls,bind);
    if(node?.type==='Output')dial({input:document.getElementById('voice-level'),node,name:'Level'},controls,bind);
    if(node){
      const seq=node.members.find(id=>['Sequencer','Phrase'].includes(typeOf(state,id)));
      if(seq)gates(controls,seq,api,bind);
      if(seq)actions.append(button('Edit sequence',()=>api.editor('sequence:'+(seq==='Sequencer'?'original':seq))));
      if(node.type==='Instrument')actions.append(button('Edit instrument',()=>api.editor('instrument:'+node.id)));
      if(!controls.childElementCount)controls.append(el('p','lv-hint',seq?'Open the step editor to change notes, gates and patterns.':node.type==='VCA'?'Gain follows the patched control voltage. Adjust the envelope to change its shape.':'Use the rack to edit this module’s connections.'));
    }
    if(!node && model.nodes.some(n=>n.members.includes('Keyboard')))actions.append(button('Play keys',()=>api.select(model.nodes.find(n=>n.members.includes('Keyboard')))));
    if(api.orbits)actions.append(button('Orbits',()=>api.editor('orbits')));
    if(!controls.childElementCount)controls.append(el('p','lv-hint','Choose a patch or select a module on the board.'));
    sync();
  }
  function sync(){for(const update of channelRefresh)update();for(const update of bind)update();}
  hot.addEventListener('click',()=>api.select(null),{signal:api.abort});
  select(null);
  return {sync,select,get selected(){return nodeId;},continuous};
}

// Only continuous musical controls are recalled. Never change the routing,
// transport, master level, active notes or pattern memory.
export function setupSnapshots(container,fields,record,save,report){
  const header=el('div','lv-snapshot-head');
  const row=el('div','lv-slots');
  let writing=false,active='',history;
  function values(){return Object.fromEntries(fields.map(f=>[f.input.id,f.input.value]));}
  function recall(snapshot){
    for(const {input} of fields){
      const value=snapshot[input.id];
      if(typeof value==='string' && Number.isFinite(+value) && +value>=+input.min && +value<=+input.max && value!==input.value)change(input,value);
    }
  }
  function use(letter){
    if(writing||!record.slots[letter]){
      record.slots[letter]=values();writing=false;
      active=letter;render();
      report(save()?'Snapshot '+letter+' saved locally.':'Snapshot '+letter+' saved for this session.');
    }else{
      history=values();recall(record.slots[letter]);active=letter;render();
      report('Recalled '+letter+' · Clock position and master level preserved.');
    }
  }
  function render(){
    header.replaceChildren(el('strong','','Snapshots'));
    const store=button(writing?'Cancel':'Store',()=>{writing=!writing;render();report(writing?'Choose a slot to store the current controls.':'Store cancelled.');});
    store.disabled=!fields.length;
    header.append(store);
    if(history)header.append(button('Undo',()=>{recall(history);history=null;active='';render();report('Previous controls restored.');}));
    row.replaceChildren();
    for(const k of 'ABCD'){
      const slot=button(k,()=>use(k));
      slot.disabled=!fields.length;
      const full=!!record.slots[k];
      slot.dataset.full=full;
      slot.setAttribute('aria-pressed',active===k);
      slot.title=slot.ariaLabel=(writing||!full?'Store':'Recall')+' snapshot '+k;
      row.append(slot);
    }
    container.classList.toggle('storing',writing);
  }
  container.replaceChildren(header,row,el('small','','Tap empty to save · filled to recall'));
  render();
}
