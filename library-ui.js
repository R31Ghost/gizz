import { captureInstrument, insertInstrument } from './instrument-library.js';
import { moduleCatalog } from './module-instances.js';
import { lessons, lessonUrl } from './lessons.js';
import { action, element, popup } from './studio-ui.js';

export function openLibrary(store, lesson, rack) {
  const win=popup('My library');
  const status=element('p','library-status');
  status.setAttribute('role','status');
  const groups=element('div','library-groups');
  const list=element('div','library-saved');
  const progress=element('div','library-progress');
  const warn=error=>{status.textContent=error.name==='QuotaExceededError' ? 'Storage is full. No changes saved.' : error.message;};
  win.body.append(element('p','subtle','Saved in this browser. Instruments include settings, internal cables and exposed jacks. Connect external signals after adding a copy.'),status,groups,list,progress);
  function render(){
    groups.replaceChildren();
    list.replaceChildren(element('h3','','Saved instruments'));
    progress.replaceChildren(element('h3','','Lesson progress'));
    if(rack){
      groups.append(element('h3','','Save from this rack'));
      if(rack.state.instruments.length){
        const picker=element('select');
        picker.setAttribute('aria-label','Instrument to save');
        for(const item of rack.state.instruments)picker.append(new Option(item.name,item.id));
        const name=element('input');
        name.setAttribute('aria-label','Library name');name.maxLength=48;
        const sync=()=>name.value=rack.state.instruments.find(g=>g.id===picker.value).name;
        picker.addEventListener('change',sync);sync();
        const controls=element('div','save-row');
        controls.append(picker,name,action('Save copy',()=>{
          try{
            const item=rack.state.instruments.find(group=>group.id===picker.value);
            const snapshot=captureInstrument(item,rack.state,rack.cables(),rack.descriptors(),rack.ports);
            store.saveInstrument(name.value,snapshot);
            status.textContent=name.value.trim()+' saved on this device.';
            render();
          }catch(error){warn(error);}
        },'save','primary'));
        groups.append(controls);
      }else groups.append(action('Group modules into an instrument',()=>{win.dialog.close();rack.group();},'patch'));
    }
    try {
      const records=store.instruments();
      if(!records.length)list.append(element('p','subtle','Group modules in Lessons 3–7 to save a reusable instrument. Lesson 7 has three ready to try.'));
      for(const row of records){
        const line=element('div','library-row');
        const title=element('strong','',row.name);
        const types=row.snapshot.instances.map(m=>m.type);
        const minimum=Math.max(...types.map(type=>moduleCatalog[type]?.phase||7));
        title.append(element('small','',types.join(' · ')));
        line.append(title);
        if(rack && lesson>=minimum)line.append(action('Add to rack',()=>{
          try{
            const result=insertInstrument(row,lesson,rack.state,rack.cables());
            rack.add(result);win.dialog.close();
          }catch(error){warn(error);}
        },null,'primary'));
        else {const link=element('a','','Open lesson '+minimum);link.href=lessonUrl(minimum);line.append(link);}
        const remove=action('Remove',()=>{
          if(!remove.dataset.confirm){remove.dataset.confirm='yes';remove.textContent='Confirm removal';return;}
          try{store.removeInstrument(row.id);status.textContent='Removed saved copy. The current rack is unchanged.';render();}catch(error){warn(error);}
        });
        line.append(remove);list.append(line);
      }
      const rows=store.progress();
      for(const [i,course] of lessons.entries()){
        const record=rows.find(r=>r.lesson===i+1);
        const link=element('a','library-row',course.title);
        link.href=lessonUrl(i+1);
        link.append(element('small','',record?.completedAt?'Completed':record?'In progress · '+record.example:'Start'));
        progress.append(link);
      }
    }catch(error){warn(error);}
  }
  render();win.open();
}
