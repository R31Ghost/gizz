// Persistence boundary for learner-owned data. Only immutable records cross it.
export function createPracticeStore(storage, now = () => new Date().toISOString()) {
  const progressKey = 'patchlab-progress-v1';
  const libraryKey = 'patchlab-instruments-v1';
  const validProgress = row => Number.isInteger(row?.lesson) && row.lesson > 0
    && typeof row.example === 'string' && Number.isInteger(row.step) && row.step >= 0 && row.step <= 4;
  const validCopy = row => typeof row?.id === 'string' && typeof row.name === 'string'
    && row.snapshot?.version === 1 && Array.isArray(row.snapshot.instances)
    && Array.isArray(row.snapshot.cables) && Array.isArray(row.snapshot.ports);
  function read(key) {
    const raw = storage.getItem(key);
    if (raw === null) return [];
    const invalid = 'Unrecognized local save. Existing data was kept.';
    let data;
    try { data = JSON.parse(raw); } catch { throw Error(invalid); }
    const valid = key === progressKey ? validProgress : validCopy;
    if (data?.version !== 1 || !Array.isArray(data.records) || !data.records.every(valid)) throw Error(invalid);
    return data.records;
  }
  function write(key, records) {
    storage.setItem(key, JSON.stringify({version:1,records}));
  }
  return {
    progress: () => read(progressKey),
    checkpoint(lesson, example, step, passed = false) {
      const rows = read(progressKey);
      const previous = rows.find(row => row.lesson === lesson);
      const updatedAt = now();
      const record = {lesson, example, step, updatedAt,
        completedAt:previous?.completedAt || (passed ? updatedAt : null)};
      if (!validProgress(record)) throw Error('Invalid progress record.');
      write(progressKey, [...rows.filter(row => row.lesson !== lesson), record]);
      return record;
    },
    instruments: () => read(libraryKey),
    saveInstrument(name, snapshot) {
      const records = read(libraryKey);
      name = name.trim();
      if (!name || name.length > 48) throw Error('Use a name with 1–48 characters.');
      if (records.some(row => row.name.toLowerCase() === name.toLowerCase())) throw Error('That name is taken. Give this version a new name.');
      const record = {id:crypto.randomUUID(),name,updatedAt:now(),snapshot};
      if (!validCopy(record)) throw Error('Incomplete instrument.');
      write(libraryKey,[...records,record]);
      return record.id;
    },
    removeInstrument(id) {
      write(libraryKey,read(libraryKey).filter(row => row.id !== id));
    }
  };
}
