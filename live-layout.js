// A presentation graph. A node represents a real rack module or an instrument.
// Routing, including invalid/inert connections, is always owned by the rack.
export const W=200, H=124, GRID=12;
export const snap=n=>Math.round(n/GRID)*GRID;
const families=['#ff8466','#55ddc3','#b49bff','#edc574','#68b9f3','#e8a6c5'];
export const kinds={audio:'#fa876a',gate:'#f8c668',pitch:'#6fbeff',cv:'#50d8b8',signal:'#b69dfd'};
export function makeGraph(state,ports,connections,all=false) {
  const owners=new Map(), list=new Map();
  for(const group of state.instruments){
    for(const id of group.members)owners.set(id,group.id);
    list.set(group.id,{id:group.id,name:group.name,type:'Instrument',members:group.members,
      color:families[(Number(group.id.slice(1))-1)%families.length]});
  }
  for(const {module:id} of ports.values()){
    if(owners.has(id))continue;
    const item=state.instances.find(m=>m.id===id);
    const type=item?.type||id;
    const color=({Clock:'#f4c565',Keyboard:'#75b8ff',LFO:'#5cdbbd',Mixer:'#e5ad76',Output:'#ff6b52',Scope:'#64c9dc',Sequencer:'#b199fa',Phrase:'#b199fa','ADSR Envelope':'#ba9cfc',Oscillator:'#ff8861','Clock Divider':'#f4c565'})[type]||'#6ed7bd';
    owners.set(id,id);
    list.set(id,{id,name:item?.name||type,type,members:[id],color});
  }
  const used=new Set(['Output']);
  const edges=[];
  for(const cord of connections){
    const a=ports.get(cord.source),b=ports.get(cord.input);
    const from=owners.get(a.module),to=owners.get(b.module);
    used.add(from);used.add(to);
    if(from===to)continue;
    const live=cord.status==='active';
    if(live && list.get(from).type==='Sequencer' && list.get(to).type==='Instrument')list.get(from).color=list.get(to).color;
    edges.push({...cord,from,to,kind:a.kind,live});
  }
  const nodes=[...list.values()].filter(n=>all||used.has(n.id));
  for(const node of nodes){
    node.inputs=edges.filter(e=>e.to===node.id);
    node.outputs=edges.filter(e=>e.from===node.id);
  }
  return {nodes,edges,owners};
}

// Place sources to the left and consumers to the right. Instruments can form
// a cycle after grouping even if the underlying modules form a DAG.
export function arrange(nodes,vertical=false) {
  const ranks=new Map(), todo=new Set(nodes);
  while(todo.size){
    let next=[...todo].filter(n=>n.inputs.every(e=>!e.live||ranks.has(e.from)));
    if(!next.length)next=[[...todo][0]];
    for(const n of next){
      const incoming=n.inputs.filter(e=>e.live&&ranks.has(e.from)).map(e=>ranks.get(e.from)+1);
      ranks.set(n.id,Math.max(0,...incoming));todo.delete(n);
    }
  }
  const columns=[];
  for(const n of nodes)(columns[ranks.get(n.id)]??=[]).push(n);
  const points={};
  // Keep parallel voices and their drivers on the same row.
  const order=n=>{
    const group=n.type==='Instrument'?n.id:n.outputs.find(e=>/^i\d+$/.test(e.to))?.to;
    return group?Number(group.slice(1)):n.type==='Scope'?999:30;
  };
  // A monitor fed directly from a source can sit beside that source,
  // leaving parallel lanes free for the different voices.
  for(const n of [...(columns[1]||[])]){
    if(n.type==='Scope' && !n.outputs.length && columns[0].length<columns[1].length-1){
      columns[1].splice(columns[1].indexOf(n),1);
      columns[0].push(n);
    }
  }
  const max=Math.max(1,...columns.map(c=>c.length));
  columns.forEach((col,i)=>{
    col.sort((a,b)=>order(a)-order(b));
    col.forEach((n,j)=>{
      const row=(max-col.length)/2+j;
      points[n.id]=vertical ? {x:snap(row*228),y:i*180} : {x:i*276,y:snap(row*168)};
    });
  });
  return points;
}
export function fit(points,w,h){
  const xs=Object.values(points).map(p=>p.x),ys=Object.values(points).map(p=>p.y);
  if(!xs.length)return {x:0,y:0,z:1};
  const l=Math.min(...xs),t=Math.min(...ys),width=Math.max(...xs)-l+W,height=Math.max(...ys)-t+H;
  const z=Math.max(.04,Math.min(1.35,(w-24)/(width+48),(h-18)/(height+48)));
  return {z,x:(w-width*z)/2-l*z,y:(h-height*z)/2-t*z};
}
export function restorePositions(defaults,saved){
  const result={...defaults};
  for(const id of Object.keys(result)){
    const p=saved?.[id];
    if(p && [p.x,p.y].every(x=>Number.isFinite(x)&&Math.abs(x)<=50000))result[id]={x:p.x,y:p.y};
  }
  return result;
}
export function place(points,id,x,y){
  const dest={x:snap(x),y:snap(y)};
  // In a dense row a drop can clip two cards. Pick the largest overlap.
  let hit,area=0;
  for(const [key,p] of Object.entries(points)){
    if(key===id)continue;
    const overlap=Math.max(0,W-Math.abs(p.x-dest.x))*Math.max(0,H-Math.abs(p.y-dest.y));
    if(overlap>area){area=overlap;hit=key;}
  }
  if(hit)return {...points,[hit]:points[id],[id]:points[hit]};
  return {...points,[id]:dest};
}
export function jackY(edges,e){return Math.round(H/2+(edges.indexOf(e)-(edges.length-1)/2)*Math.min(22,86/edges.length));}
export function wire(points,nodes,e,vertical=false) {
  if(vertical){
    const a=points[e.from],b=points[e.to];
    const x=a.x+W/2+jackY(nodes.get(e.from).outputs,e)-H/2, y=a.y+H;
    const u=b.x+W/2+jackY(nodes.get(e.to).inputs,e)-H/2,v=b.y;
    const dy=Math.max(30,(v-y)/2);
    if(v>y+16)return 'M'+x+' '+y+' C'+x+' '+(y+dy)+' '+u+' '+(v-dy)+' '+u+' '+v;
    const bend=Math.min(a.x,b.x)-18;
    return 'M'+x+' '+y+' C'+x+' '+(y+28)+' '+bend+' '+(y+28)+' '+bend+' '+y+' V'+v+' C'+bend+' '+(v-28)+' '+u+' '+(v-28)+' '+u+' '+v;
  }
  const a=points[e.from],b=points[e.to],x=a.x+W,y=a.y+jackY(nodes.get(e.from).outputs,e),u=b.x,v=b.y+jackY(nodes.get(e.to).inputs,e);
  const dx=Math.min(150,Math.max(32,(u-x)*.52));
  if(u>x+20)return 'M'+x+' '+y+' C'+(x+dx)+' '+y+' '+(u-dx)+' '+v+' '+u+' '+v;
  const bend=Math.max(a.y,b.y)+H+18;
  return 'M'+x+' '+y+' C'+(x+30)+' '+y+' '+(x+30)+' '+bend+' '+x+' '+bend+' H'+u+' C'+(u-30)+' '+bend+' '+(u-30)+' '+v+' '+u+' '+v;
}
export function layoutKey(lesson,nodes,edges){
  const signature=JSON.stringify([nodes.map(n=>[n.id,n.type,n.name,n.members]),edges.map(e=>[e.source,e.input]).sort()]);
  let hash=2166136261;
  for(let i=0;i<signature.length;i++)hash=Math.imul(hash^signature.charCodeAt(i),16777619);
  return 'patchlab-live-v1-'+lesson+'-'+(hash>>>0).toString(36);
}
