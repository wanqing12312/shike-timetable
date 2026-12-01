(function () {
  const storageKey = 'shike.memos.v1';

  function read(storage = localStorage) {
    try {
      const value = JSON.parse(storage.getItem(storageKey) || '[]');
      return Array.isArray(value) ? value.filter(note => note && typeof note.id === 'string' && typeof note.title === 'string') : [];
    } catch { return []; }
  }

  function write(notes, storage = localStorage) {
    storage.setItem(storageKey, JSON.stringify(notes));
  }

  function create(title, body, dueDate, storage = localStorage) {
    const notes = read(storage);
    const now = new Date().toISOString();
    const note = { id: globalThis.crypto?.randomUUID?.() || String(Date.now()) + '-' + Math.random().toString(36).slice(2), title: title.trim(), body: body.trim(), dueDate: dueDate || '', done: false, createdAt: now, updatedAt: now };
    if (!note.title) throw new Error('请填写备忘标题');
    notes.unshift(note);
    write(notes, storage);
    return note;
  }

  function update(id, changes, storage = localStorage) {
    const notes = read(storage);
    const note = notes.find(item => item.id === id);
    if (!note) throw new Error('备忘不存在');
    if (changes.title !== undefined) {
      if (!changes.title.trim()) throw new Error('请填写备忘标题');
      note.title = changes.title.trim();
    }
    if (changes.body !== undefined) note.body = changes.body.trim();
    if (changes.dueDate !== undefined) note.dueDate = changes.dueDate || '';
    if (changes.done !== undefined) note.done = Boolean(changes.done);
    note.updatedAt = new Date().toISOString();
    write(notes, storage);
    return note;
  }

  function remove(id, storage = localStorage) {
    const notes = read(storage);
    const next = notes.filter(note => note.id !== id);
    if (next.length === notes.length) return false;
    write(next, storage);
    return true;
  }

  const api = { read, create, update, remove };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.ShikeMemo = api;
})();
