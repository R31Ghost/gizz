import { W,H,GRID,wire,arrange,fit,place,restorePositions,jackY,kinds,layoutKey } from './live-layout.js';
import { diagram } from './live-graphics.js';
import { button,setupDeck,setupSnapshots } from './live-controls.js';
import { element as el } from './studio-ui.js';

export function mountBoard(root,model,api){
  const {nodes,edges}=model;
  const index=new Map(nodes.map(n=>[n.id,n]));
  const q=sel=>root.querySelector(sel);
  const surface=q('.lv-surface'),plane=q('.lv-plane'),svg=q('.lv-wires');
  const cards=new Map(),paths=new Map(),ticks=[];
  const vertical=api.vertical;
  const key=layoutKey(api.lesson,nodes,edges);
  root.classList.toggle('lv-vertical',vertical);
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key));}catch{}
  const record={slots:{},locked:saved?.locked===true};
  for(const k of 'ABCD')if(saved?.slots?.[k] && typeof saved.slots[k]==='object')record.slots[k]=saved.slots[k];
  const defaults=arrange(nodes,vertical);
  const positionKey=vertical?'portrait':'landscape';
  record.portrait=saved?.portrait;record.landscape=saved?.landscape;
  let points=restorePositions(defaults,record[positionKey]);
  let view,gesture,pinch,placing,deck,ignoreClick=false;
  const history=[],pointers=new Map();
  function save(){
    try{localStorage.setItem(key,JSON.stringify({...record,[positionKey]:points}));return true;}catch{return false;}
  }
  function moveTo(id,x,y){
    const result=place(points,id,x,y);
    if(result[id].x===points[id].x&&result[id].y===points[id].y)return;
    history.push(points);points=result;commit();
  }
  function commit(){
    if(history.length>50)history.shift();
    paint();lockUI();
    if(!save())api.report('Layout changed for this session. Browser storage unavailable.');
  }
  function lockUI(){
    root.classList.toggle('lv-locked',record.locked);
    q('.lv-lock').setAttribute('aria-pressed',record.locked);
    q('.lv-lock span').textContent=record.locked?'Locked':'Lock';
    q('.lv-arrange').disabled=record.locked;
    q('.lv-undo').disabled=record.locked||!history.length;
    q('.lv-place').disabled=record.locked||!deck?.selected;
    q('.lv-place').setAttribute('aria-pressed',!!placing);
    q('.lv-place').textContent=placing?'Cancel':'Move';
    surface.classList.toggle('placing',!!placing);
  }
  function paint(temp=points){
    for(const [id,card] of cards){
      const {x,y}=temp[id];card.style.transform='translate('+x+'px,'+y+'px)';
    }
    for(const [edge,path] of paths)path.setAttribute('d',wire(temp,index,edge,vertical));
  }
  function transform(){
    root.classList.toggle('lv-small',view.z<.72);
    plane.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.z+')';
    surface.style.backgroundPosition=view.x+'px '+view.y+'px';
    q('.lv-zoom').textContent=Math.round(view.z*100)+'%';
  }
  function frame(){
    view=fit(points,surface.clientWidth,surface.clientHeight);
    transform();
  }
  function zoom(amount,anchor={x:surface.clientWidth/2,y:surface.clientHeight/2},base=view){
    const z=Math.min(2.5,Math.max(.04,base.z*amount));
    view={x:anchor.x+(base.x-anchor.x)*z/base.z,y:anchor.y+(base.y-anchor.y)*z/base.z,z};transform();
  }
  function center(node){
    const {x,y}=points[node.id];
    view.z=Math.max(.82,view.z);
    view.x=surface.clientWidth/2-(x+W/2)*view.z;
    view.y=surface.clientHeight/2-(y+H/2)*view.z;
    transform();
  }
  function select(node){
    placing=null;
    for(const [id,card] of cards)card.setAttribute('aria-pressed',node?.id===id);
    for(const [edge,path] of paths){
      const near=node && [edge.from,edge.to].includes(node.id);
      path.classList.toggle('traced',Boolean(near));
      path.classList.toggle('faded',Boolean(node&&!near));
    }
    deck.select(node);lockUI();
    q('.lv-find').value=node?.id||'';
  }
  api.select=select;
  const listen=(where,event,handler,opts={})=>where.addEventListener(event,handler,{...opts,signal:api.abort});
  const picker=q('.lv-find');
  picker.replaceChildren(new Option('Find',''));
  for(const e of edges){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.style.setProperty('--wire',e.live?kinds[e.kind]:'#828691');
    if(!e.live)path.classList.add('inert');
    paths.set(e,path);svg.append(path);
  }
  const names={Oscillator:'Source',LFO:'Modulator',Keyboard:'Controller',Sequencer:'Sequence',Phrase:'Phrase',Clock:'Transport',Mixer:'Bus',Output:'Master',Scope:'Monitor',Noise:'Source',Instrument:'Instrument'};
  for(const [i,node] of nodes.entries()){
    picker.add(new Option(node.name,node.id));
    const card=button('',()=>{if(!ignoreClick&&!placing)select(node);},'lv-node');
    card.dataset.node=node.id;
    card.setAttribute('aria-label',node.name);
    card.setAttribute('aria-pressed','false');
    card.style.setProperty('--tone',node.color);
    const line=el('span','lv-kicker');
    line.append(el('span','',String(i+1).padStart(2,'0')+'  /  '+(names[node.type]||'Processor')),el('i','lv-led'),el('b','lv-grip','⠿'));
    const display=el('canvas'),read=el('span','lv-read');
    const label=el('strong','',node.name);
    const short=node.name.replace(/ instrument$/i,'').replace(/ sequence$/i,' seq').replace('Percussion','Perc').replace('Low-pass filter','Low-pass');
    label.dataset.short=short;
    card.append(line,label,display,read);
    ticks.push([node,card,diagram(display,node,api.state,api),read]);
    for(const [side,connections] of [['in',node.inputs],['out',node.outputs]]){
      connections.forEach(e=>{
        const pin=el('i','lv-pin '+side);
        if(vertical)pin.style.left=(W/2+jackY(connections,e)-H/2)+'px';
        else pin.style.top=jackY(connections,e)+'px';
        pin.style.setProperty('--pin',e.live?kinds[e.kind]:'#888');
        pin.title=api.label(e.source)+' → '+api.label(e.input)+(e.live?'':' · '+e.status);
        card.append(pin);
      });
    }
    cards.set(node.id,card);plane.append(card);
    listen(card,'keydown',event=>{
      const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
      if(!d||record.locked)return;
      event.preventDefault();const p=points[node.id],step=GRID*(event.shiftKey?4:1);
      moveTo(node.id,p.x+d[0]*step,p.y+d[1]*step);
    });
    listen(card,'focus',()=>{if(card.matches(':focus-visible') && view){
      const r=card.getBoundingClientRect(),s=surface.getBoundingClientRect();
      if(r.left<s.left||r.top<s.top||r.right>s.right||r.bottom>s.bottom)center(node);
    }});
  }
  deck=setupDeck(root,model,api);
  setupSnapshots(q('.lv-snapshots'),deck.continuous,record,save,api.report);
  listen(picker,'change',()=>{const node=index.get(picker.value);select(node);if(node)center(node);else frame();});
  listen(q('.lv-minus'),'click',()=>zoom(1/1.25));
  listen(q('.lv-plus'),'click',()=>zoom(1.25));
  listen(q('.lv-fit'),'click',frame);
  listen(q('.lv-zoom'),'click',()=>zoom(1/view.z));
  listen(q('.lv-lock'),'click',()=>{
    record.locked=!record.locked;placing=null;cancel();lockUI();save();
    api.report(record.locked?'Positions locked. All performance controls remain available.':'Layout unlocked. Drag a module or select it and choose Move.');
  });
  listen(q('.lv-place'),'click',()=>{
    placing=placing?null:deck.selected;lockUI();
    api.report(placing?'Tap empty space to place '+index.get(placing).name+' or another module to swap.':'Move cancelled.');
  });
  listen(q('.lv-arrange'),'click',()=>{history.push(points);points=defaults;placing=null;commit();frame();api.report('Arranged by signal flow. Undo restores your layout.');});
  listen(q('.lv-undo'),'click',()=>{if(history.length){points=history.pop();placing=null;commit();}});
  listen(q('.lv-cords'),'click',()=>{
    const hidden=plane.classList.toggle('dim');
    q('.lv-cords').setAttribute('aria-pressed',!hidden);
    api.report(hidden?'Wires dimmed. Select a module to trace its cables.':'Showing all connections.');
  });
  function local(e){const s=surface.getBoundingClientRect();return {x:e.clientX-s.left,y:e.clientY-s.top};}
  function span(){const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))};}
  listen(surface,'wheel',e=>{
    if(!e.deltaY)return;e.preventDefault();zoom(Math.exp(Math.max(-.3,Math.min(.3,-e.deltaY*.002))),local(e));
  },{passive:false});
  listen(surface,'pointerdown',e=>{
    if(e.button!==0)return;
    ignoreClick=false;
    const card=e.target.closest('.lv-node'),p=local(e);
    (card||surface).setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,p);
    if(pointers.size>1){
      for(const c of cards.values())c.classList.remove('dragging','swap');
      gesture=null;pinch={...span(),base:view};paint();return;
    }
    gesture={...p,card,id:card?.dataset.node,base:view};
  });
  listen(surface,'pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    const p=local(e);pointers.set(e.pointerId,p);
    if(pinch && pointers.size>=2){
      const now=span();zoom(now.d/pinch.d,pinch,pinch.base);
      view.x+=now.x-pinch.x;view.y+=now.y-pinch.y;transform();return;
    }
    if(!gesture)return;
    const {x,y,id,card,base}=gesture,dx=p.x-x,dy=p.y-y;
    if(!gesture.drag && Math.hypot(dx,dy)<5)return;
    gesture.drag=true;
    if(card&&!record.locked&&!placing){
      card.classList.add('dragging');
      const dest={x:points[id].x+dx/view.z,y:points[id].y+dy/view.z};
      gesture.dest=dest;paint({...points,[id]:dest});
      const swap=place(points,id,dest.x,dest.y);
      for(const [key,item] of cards)item.classList.toggle('swap',key!==id&&swap[key]===points[id]);
    }else{
      view={...base,x:base.x+dx,y:base.y+dy};transform();
    }
  });
  function cancel(){
    gesture=null;pinch=null;pointers.clear();
    for(const c of cards.values())c.classList.remove('dragging','swap');paint();
  }
  listen(surface,'pointerup',e=>{
    if(!pointers.has(e.pointerId))return;
    const p=local(e);
    ignoreClick=Boolean(gesture?.drag||placing||pinch);
    if(!pinch && gesture){
      if(gesture.dest)moveTo(gesture.id,gesture.dest.x,gesture.dest.y);
      else if(!gesture.drag && placing){
        const dest=points[gesture.id]||{x:(p.x-view.x)/view.z-W/2,y:(p.y-view.y)/view.z-H/2};
        moveTo(placing,dest.x,dest.y);placing=null;lockUI();
      }else if(!gesture.drag&&!gesture.card)select(null);
    }
    cancel();setTimeout(()=>ignoreClick=false,0);
  });
  listen(surface,'pointercancel',cancel);
  listen(surface,'lostpointercapture',e=>{if(pointers.has(e.pointerId))cancel();});
  listen(window,'keydown',e=>{if(e.key==='Escape'){
    if(placing||gesture)api.report('Move cancelled. Select a module or tap Perform.');
    placing=null;cancel();lockUI();
  }});
  const observer=new ResizeObserver(()=>{
    if(!api.abort.aborted && api.isVertical()!==vertical){api.reflow();return;}
    if(!api.abort.aborted)frame();
  });observer.observe(surface);
  api.abort.addEventListener('abort',()=>{observer.disconnect();plane.querySelectorAll('.lv-node').forEach(n=>n.remove());svg.replaceChildren();},{once:true});
  paint();frame();lockUI();
  return function refresh(){
    for(const [node,card,draw,read] of ticks){
      const active=node.members.some(id=>api.active(id));
      if(card.classList.contains('on')!==active)card.classList.toggle('on',active);
      draw(read);
    }
    deck.sync();
  };
}
