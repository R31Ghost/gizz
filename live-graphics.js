import { cutoffHz } from './modulation.js';

const two=n=>String(n).padStart(2,'0');
export const settings=(state,id)=>state.instances.find(m=>m.id===id)?.settings||state;
export const typeOf=(state,id)=>state.instances.find(m=>m.id===id)?.type||id;
export function diagram(canvas,node,state,signal){
  canvas.width=344;canvas.height=90;
  const ctx=canvas.getContext('2d');
  ctx.scale(2,2);
  let key;
  const {type,id,members,color}=node;
  const trace=(fn,ink=color,alpha=1)=>{
    ctx.beginPath();
    for(let i=0;i<=172;i++)ctx.lineTo(i,22-fn(i)*17);
    ctx.lineWidth=1.45;ctx.strokeStyle=ink;ctx.globalAlpha=alpha;ctx.stroke();ctx.globalAlpha=1;
  };
  function tick(readout) {
    const s=settings(state,id);
    const stepId=members.find(m=>['Sequencer','Phrase'].includes(typeOf(state,m)));
    const seq=stepId && settings(state,stepId);
    const step=seq?signal.step(stepId):-1;
    const envId=members.find(m=>typeOf(state,m)==='ADSR Envelope');
    const env=envId && settings(state,envId);
    const osc=members.find(m=>typeOf(state,m)==='Oscillator');
    const wave=osc && settings(state,osc).waveform;
    const transpose=osc && settings(state,osc).transpose;
    const accent=members.find(m=>typeOf(state,m)==='Accent');
    const decay=accent && settings(state,accent).accentDecay;
    const data=type==='Output'?signal.samples():null;
    const next=[step,seq?.sequenceLength,seq?.steps.map(x=>x.pitch+'/'+x.on).join(),s.mixerA,s.mixerB,s.mixerC,s.mixerD,s.bpm,s.division,s.duty,s.cutoffStep,s.resonance,s.lfoRate,s.lfoShape,transpose,s.attenuation,s.dividerRatio,env?.attack,env?.decay,env?.sustain,env?.release,wave,decay,state.level,state.muted,state.note,s.scopeWindow,s.scopeRange,signal.running()].join('|');
    if(!data && next===key)return;
    key=data?null:next;
    ctx.clearRect(0,0,172,45);
    ctx.fillStyle='#ffffff0c';
    for(let i=0;i<172;i+=12)ctx.fillRect(i,0,.7,45);
    for(let i=0;i<45;i+=11)ctx.fillRect(0,i,172,.7);
    ctx.fillStyle=color;
    let detail='';
    if(seq){
      const length=seq.sequenceLength, count=Math.min(16,length),start=length>16&&step>=0?Math.floor(step/16)*16:0;
      for(let i=0;i<count&&start+i<length;i++){
        const item=seq.steps[start+i],w=172/count,h=10+(item.pitch+12)*.77,on=start+i===step;
        ctx.fillStyle=on?'#ffffff':item.on?color:'#4a4c53';
        ctx.globalAlpha=on?1:.8;
        ctx.fillRect(i*w+2,42-(item.on?h:4),w-4,item.on?h:4);
        if(on)ctx.fillRect(i*w+2,2,w-4,2);
      }
      ctx.globalAlpha=1;
      detail='Step '+(step<0?'—':two(step+1))+' / '+two(length);
    }else if(type==='Output'){
      let peak=0;
      if(data)for(const value of data)peak=Math.max(peak,Math.abs(value));
      const db=20*Math.log10(peak);
      const ratio=Math.max(0,Math.min(1,1+db/48));
      for(let i=0;i<32;i++){
        ctx.fillStyle=i/32<ratio?i>26?'#fc7c61':'#67dfba':'#343639';
        ctx.fillRect(1+i*5.4,27,3.8,14);
      }
      trace(x=>.65+(data?data[Math.floor(x*data.length/173)]*3.5:0),'#98e6ce');
      detail=state.muted?'Muted':(peak>.00001?db.toFixed(1):'−∞')+' dBFS';
    }else if(type==='Clock'||type==='Clock Divider'){
      const divided=type==='Clock Divider';
      trace(i=>(i%(divided?78:40))<(divided?15:s.duty*.4)?.81:-.81);
      detail=divided?'Divide by '+s.dividerRatio:s.bpm+' BPM · 1/'+(s.division*4);
    }else if(type==='Mixer'){
      ['A','B','C','D'].forEach((letter,i)=>{
        const value=s['mixer'+letter];
        ctx.fillStyle='#b5b8c1';ctx.font='9px monospace';ctx.fillText(letter,0,i*11+9);
        ctx.fillStyle='#393c41';ctx.fillRect(15,i*11+2,155,6);
        ctx.fillStyle=['#ff8466','#55ddc3','#b49bff','#edc574'][i];ctx.fillRect(15,i*11+2,value*1.55,6);
      });
      detail='Channel levels';
    }else if(decay||type==='Noise'){
      trace(i=>Math.sin(83*i)*Math.cos(i*i*.51)*(decay?Math.exp(-(i%86)/(decay*.25)):1));
      detail=decay?'Decay · '+decay+' ms':'White / dark';
    }else if(wave||type==='LFO'){
      const shape=wave||s.lfoShape;
      trace(i=>{
        const phase=i/54%1;
        return shape==='sine'?Math.sin(phase*Math.PI*2):shape==='triangle'?Math.abs(phase*4-2)-1:shape==='square'?(phase<.5?1:-1):1-phase*2;
      });
      detail=wave?wave[0].toUpperCase()+wave.slice(1).replace('awtooth','aw')+' · '+(env?'ADSR':transpose+' st'):s.lfoRate+' Hz';
    }else if(env){
      const a=8+Math.min(54,env.attack*.05),b=a+Math.min(48,env.decay*.075+9),m=env.sustain/100;
      trace(i=>-1+2*(i<a?i/a:i<b?1-(1-m)*(i-a)/(b-a):i<121?m:m*(172-i)/51));
      detail='Sustain · '+env.sustain+'%';
    }else if(type==='Low-pass filter'){
      trace(i=>Math.tanh((s.cutoffStep*2-i)/17)*.83);
      detail='Cutoff · '+Math.round(cutoffHz(s.cutoffStep))+' Hz';
    }else if(type==='Keyboard'){
      for(let i=0;i<13;i++){
        ctx.fillStyle=state.note===57+i+(state.octave||0)*12?color:'#606570';
        ctx.fillRect(i*13.3,2,10,[1,4,6,9,11].includes(i)?21:40);
      }
      detail=state.note==null?'Play A – K':'Note '+state.note;
    }else if(type==='Scope'){
      const src=id==='Scope'?document.getElementById('scope-screen'):document.getElementById('body-'+id)?.querySelector('.scope-screen');
      const visible=src && !src.closest('.module-collapsed, [hidden]');
      if(visible&&signal.running())ctx.drawImage(src,0,0,172,45);
      detail=visible?s.scopeWindow+' ms · ±'+s.scopeRange+' V':'Expand in Rack';
      if(signal.running())key=null;
    }else{
      trace(i=>Math.sin(i*.17)*(s.attenuation??100)/100*Math.min(1,i/50));
      detail=type==='Attenuator'?s.attenuation+'% depth':type==='VCA'?'Gain × CV':members.length+' modules';
    }
    if(readout.textContent!==detail)readout.textContent=detail;
  }
  return tick;
}
