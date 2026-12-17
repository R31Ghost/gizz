import { icon, element } from './studio-ui.js';

// Keep a native range as the single accessible control. The dial is a second
// pointer surface for the same input, with a fine adjustment via Shift.
function dial(input) {
  const holder=element('div','dial');
  holder.setAttribute('aria-hidden','true');
  const ticks=Array.from({length:25},(_,i)=>'<path transform="rotate('+(-135+i*11.25)+' 50 50)" d="M50 3v'+(i%4?4:7)+'"/>').join('');
  holder.innerHTML='<svg viewBox="0 0 100 100">'+ticks+'<circle cx="50" cy="50" r="37" pathLength="360" transform="rotate(135 50 50)"/></svg><div class="dial-cap"><i></i></div>';
  input.closest('.slider-control').prepend(holder);
  const min=Number(input.min),max=Number(input.max);
  let start;
  holder.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();input.focus({preventScroll:true});holder.setPointerCapture(e.pointerId);
    start={id:e.pointerId,x:e.clientX,y:e.clientY,value:input.valueAsNumber};
  });
  holder.addEventListener('pointermove',e=>{
    if(start?.id!==e.pointerId)return;
    const delta=e.clientX-start.x+start.y-e.clientY;
    input.value=String(start.value+delta*(max-min)/(e.shiftKey?600:150));
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  holder.addEventListener('lostpointercapture',()=>{start=null;});
  holder.title='Drag up or right to increase. Hold Shift for fine control.';
  return ()=>{
    const angle=(input.valueAsNumber-min)/(max-min)*270;
    holder.style.setProperty('--turn',angle-135+'deg');
    holder.querySelector('circle').setAttribute('stroke-dasharray',angle+' 360');
    input.style.setProperty('--value',angle/2.7+'%');
  };
}

export function setupFirstPanel(){
  const get=id=>document.getElementById(id);
  const pitch=dial(get('pitch')),level=dial(get('level'));
  const box=document.querySelector('.signal-panel');
  const scale=element('div','signal-scale');
  for(const value of ['−∞','−36','−24','−12','0 dB'])scale.append(element('span','',value));
  const meter=element('div','level-meter');
  const bars=Array.from({length:36},()=>element('i'));
  meter.append(...bars);
  box.prepend(meter,scale);
  for(const input of document.querySelectorAll('.wave-picker input'))input.after(new DOMParser().parseFromString(icon(input.value),'text/html').body.firstChild);
  document.querySelector('.oscillator .module-index').textContent='01 / Source';
  document.querySelector('.output .module-index').textContent='02 / Destination';
  const output=get('mute');
  output.innerHTML=icon('speaker')+'Mute output';
  let frame=0, analyser, buffer;
  function display(){
    analyser.getFloatTimeDomainData(buffer);
    let peak=0;
    for(const sample of buffer)peak=Math.max(peak,Math.abs(sample));
    const ratio=1+20*Math.log10(Math.max(peak,0.00001))/48;
    bars.forEach((bar,index)=>bar.classList.toggle('lit',index<Math.round(ratio*bars.length)));
    frame=requestAnimationFrame(display);
  }
  return (sounding,node)=>{
    pitch();level();
    if(sounding && node && !frame){
      analyser=node;buffer=new Float32Array(node.fftSize);display();
    }else if(!sounding && frame){
      cancelAnimationFrame(frame);frame=0;bars.forEach(bar=>bar.classList.remove('lit'));
    }
  };
}
