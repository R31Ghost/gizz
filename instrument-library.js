import { createModuleInstance, instanceJack, instancePorts, instanceDefaults, readInstances, availableTypes, MAX_INSTANCES } from './module-instances.js';
import { readInstruments, nextInstrumentId, instrumentInterface } from './instruments.js';

// Local module numbers in a saved voice never refer to identities in a live rack.
export function captureInstrument(group, state, cables, descriptors, ports) {
  const jacks = new Map();
  const instances = group.members.map((member, index) => {
    const {type, name} = descriptors.get(member);
    const id = 'm' + (index + 1);
    for (const [key, port] of ports) {
      if (port.module === member) jacks.set(key, instanceJack(id, port.base || key));
    }
    const existing = state.instances.find(m => m.id === member);
    const settings = existing?.settings ?? Object.fromEntries(Object.entries(instanceDefaults(type))
      .map(([key, initial]) => [key, state[key] ?? initial]));
    return createModuleInstance(type, id, name, settings);
  });
  const internal = cables.filter(pair => pair.every(key => jacks.has(key))).map(pair => pair.map(key => jacks.get(key)));
  const exposed = (group.ports ?? instrumentInterface(group.members, ports)).map(({label,jack}) => ({label,jack:jacks.get(jack)}));
  return validateInstrument({version:1,instances,cables:internal,ports:exposed});
}

export function validateInstrument(snapshot, lesson = 7) {
  if (snapshot?.version !== 1 || !snapshot.instances?.length || !Array.isArray(snapshot.cables) || !Array.isArray(snapshot.ports))
    throw Error('This saved instrument is incomplete.');
  const instances = readInstances(snapshot.instances, availableTypes(lesson));
  const jacks = instancePorts(instances);
  const members = instances.map(m => m.id);
  const [group] = readInstruments([{id:'i1',name:'Voice',members,ports:snapshot.ports}],new Set(members),jacks);
  const seen = new Set();
  const cables = snapshot.cables.map(pair => {
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] || !pair.every(key => jacks.has(key)))
      throw Error('This instrument contains a missing jack.');
    const key = [...pair].sort().join('|');
    if (seen.has(key)) throw Error('This instrument contains a duplicate cable.');
    seen.add(key);
    return [...pair];
  });
  return {version:1,instances,cables,ports:group.ports};
}

export function insertInstrument(record, lesson, state, cables) {
  const voice = validateInstrument(record.snapshot, lesson);
  if (typeof record.name !== 'string' || !record.name.trim() || record.name.length > 48) throw Error('Invalid instrument name.');
  const slots = MAX_INSTANCES - state.instances.length;
  if (voice.instances.length > slots) throw Error('Needs ' + voice.instances.length + ' free module slots. You have ' + slots + '.');
  const instances = [...state.instances], ids = new Map();
  for (const item of voice.instances) {
    const id = nextInstrumentId(instances,'m');
    ids.set(item.id,id);
    instances.push({...item,id});
  }
  const remap = key => { const [id,base] = key.split(':'); return instanceJack(ids.get(id),base); };
  const instrument = {id:nextInstrumentId(state.instruments,'i'),name:record.name,members:[...ids.values()],
    ports:voice.ports.map(p => ({...p,jack:remap(p.jack)}))};
  return {instances, instruments:[...state.instruments,instrument],instrument,
    cables:[...cables,...voice.cables.map(pair => pair.map(remap))]};
}
