import { popup, element } from './studio-ui.js';
import { addModuleDetails } from './module-details.js';

export function setupRackLayout(bay, cableLayer, restoreButton, onChange, storageKey = 'patchlab-rack-layout-v1', fallbackKey = storageKey) {
  const modules = [...bay.querySelectorAll('.module')];
  const keyOf = (module) => module.dataset.moduleId || module.querySelector('h3').textContent;
  const names = new Map(modules.map((module) => [keyOf(module), module]));
  const original = [...names.keys()];
  let order = [...original];
  let collapsed = new Set();
  let pointer;
  let savedOrder = [];
  let savedCollapsed = new Set();

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem(fallbackKey));
    if (Array.isArray(saved?.order)) {
      savedOrder = saved.order.filter((key) => typeof key === 'string');
      order = [...new Set([...saved.order.filter((name) => names.has(name)), ...original])];
    }
    if (Array.isArray(saved?.collapsed)) {
      savedCollapsed = new Set(saved.collapsed);
      collapsed = new Set(saved.collapsed.filter((name) => names.has(name)));
    }
  } catch {
    // Layout changes still work without browser storage.
  }

  const actions = new Map();
  function button(text, label, handler) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.setAttribute('aria-label', label);
    element.addEventListener('click', handler);
    return element;
  }

  function render(notify = true) {
    let position = 0;
    order.forEach((name) => {
      const module = names.get(name);
      const { fold, handle } = actions.get(name);
      const label = module.querySelector('h3').textContent;
      handle.setAttribute('aria-label', 'Move ' + label + '. Tap for positions, drag or use arrow keys.');
      const closed = collapsed.has(name);
      module.classList.toggle('module-collapsed', closed);
      fold.textContent = closed ? 'Expand' : 'Collapse';
      fold.setAttribute('aria-label', (closed ? 'Expand ' : 'Collapse ') + label);
      fold.setAttribute('aria-expanded', !closed);
      if (module.dataset.instrumentId) return;
      if (bay.children[position] !== module) bay.insertBefore(module, bay.children[position] ?? cableLayer);
      position++;
    });
    if (notify) onChange();
  }

  function save() {
    try {
      savedOrder = [...order];
      savedCollapsed = new Set(collapsed);
      localStorage.setItem(storageKey, JSON.stringify({ order, collapsed: [...collapsed] }));
    } catch {
      // Layout changes still work without browser storage.
    }
  }

  function move(name, index) {
    if (index < 0 || index >= order.length || order[index] === name) return;
    order = order.filter((item) => item !== name);
    order.splice(index, 0, name);
    render();
    save();
  }

  function choosePosition(name,handle) {
    const label=key=>names.get(key).querySelector('h3').textContent;
    const win=popup('Move '+label(name));
    win.body.append(element('p','subtle','Choose a position in this pane. Other modules shift to make space.'));
    const visible=order.filter(key=>!names.get(key).dataset.instrumentId);
    for(const [i,key] of visible.entries()){
      const row=button(String(i+1).padStart(2,'0')+'   '+label(key),'Move to position '+(i+1),()=>{
        win.dialog.close();
        move(name,order.indexOf(key));
        handle.focus({preventScroll:true});
        names.get(name).scrollIntoView({block:'nearest'});
      });
      row.className='move-slot';
      if(name===key){row.textContent+='   ·   Current';row.disabled=true;}
      win.body.append(row);
    }
    win.open();
  }
  function install(name, module) {
    const controls = document.createElement('div');
    controls.className = 'module-actions';
    const handle = document.createElement('span');
    handle.textContent = '⠿ Move';
    handle.className = 'module-handle';
    handle.tabIndex = 0;
    handle.setAttribute('role', 'button');
    handle.title = 'Drag or tap to position ' + name;
    handle.setAttribute('aria-label', 'Move ' + name + '. Tap for positions, drag or use arrow keys.');
    const fold = button('Collapse', 'Collapse ' + name, () => {
      if (!collapsed.delete(name)) collapsed.add(name);
      render();
      save();
    });
    const body = module.querySelector('.module-controls');
    body.id ||= 'rack-body-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    fold.setAttribute('aria-controls', body.id);
    controls.append(handle, fold);
    const header = module.querySelector('.module-head');
    header.prepend(controls);
    addModuleDetails(header.querySelector('h3'), module.dataset.moduleType || header.querySelector('h3')?.textContent);
    actions.set(name, { fold, handle });
    let suppressClick=false;
    handle.addEventListener('click',()=>{if(!suppressClick)choosePosition(name,handle);});
    handle.addEventListener('keydown', (event) => {
      if(event.key==='Enter'||event.key===' '){event.preventDefault();choosePosition(name,handle);return;}
      const delta = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
      if (!delta) return;
      event.preventDefault();
      const visible=order.filter(key=>!names.get(key).dataset.instrumentId);
      move(name,order.indexOf(visible[visible.indexOf(name)+delta]));
      handle.focus();
    });
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || pointer) return;
      suppressClick=false;handle.setPointerCapture(event.pointerId);
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    function destination(event) {
      if (!pointer || pointer.id !== event.pointerId) return;
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 5) return;
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.module');
      if(target?.parentElement===bay)return target;
      const rect=bay.getBoundingClientRect?.();
      if(!rect || event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)return;
      let distance=Infinity,closest;
      for(const candidate of names.values()){
        if(candidate.parentElement!==bay)continue;
        const r=candidate.getBoundingClientRect();
        const d=Math.hypot(event.clientX-(r.left+r.width/2),event.clientY-(r.top+r.height/2));
        if(d<distance){distance=d;closest=candidate;}
      }
      return closest;
    }
    handle.addEventListener('pointermove', (event) => {
      if(!pointer||pointer.id!==event.pointerId)return;
      if(Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>5){
        suppressClick=true;
        const scroll=bay.closest?.('[data-rack-viewport]');
        if(scroll?.getBoundingClientRect){
          const r=scroll.getBoundingClientRect();
          if(event.clientY<r.top+46)scroll.scrollTop-=20;
          if(event.clientY>r.bottom-46)scroll.scrollTop+=20;
        }
      }
      const target = destination(event);
      for (const candidate of names.values()) candidate.dataset.dropTarget = candidate === target && candidate !== module;
    });
    const finish = (event) => {
      if (!pointer || pointer.id !== event.pointerId) return;
      const target = event.type === 'pointerup' ? destination(event) : undefined;
      pointer = undefined;
      for (const candidate of names.values()) delete candidate.dataset.dropTarget;
      if (target) move(name, order.indexOf(keyOf(target)));
      if(suppressClick)setTimeout(()=>suppressClick=false,250);
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('lostpointercapture', finish);
  }

  for (const [name, module] of names) install(name, module);

  restoreButton.addEventListener('click', () => {
    order = [...original];
    collapsed.clear();
    render();
    save();
  });
  render();
  if (fallbackKey !== storageKey) save();
  return {
    add(module, renderNow = true) {
      const key = keyOf(module);
      if (names.has(key)) return;
      names.set(key, module);
      const type = module.dataset.moduleType;
      const sibling = type && order.findLast((id) => {
        const candidate = names.get(id);
        return candidate !== module && (candidate.dataset.moduleType || candidate.querySelector('h3').textContent) === type;
      });
      original.splice(sibling ? original.indexOf(sibling) + 1 : original.length, 0, key);
      order.splice(sibling ? order.indexOf(sibling) + 1 : order.length, 0, key);
      if (savedOrder.includes(key)) order = [...new Set([...savedOrder.filter((id) => names.has(id)), ...order])];
      if (savedCollapsed.has(key)) collapsed.add(key);
      install(key, module);
      if (renderNow) render();
    },
    remove(key, renderNow = true) {
      names.delete(key);
      actions.delete(key);
      order = order.filter((id) => id !== key);
      const index = original.indexOf(key);
      if (index !== -1) original.splice(index, 1);
      collapsed.delete(key);
      if (renderNow) render();
    },
    refresh(notify = true) { render(notify); },
  };
}
