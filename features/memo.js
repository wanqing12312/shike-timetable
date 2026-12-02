(function () {
  const storageKey = 'shike.memos.v1';
  const ignoredCalendarKey = 'shike.calendar.ignored.v1';

  function read(storage = localStorage) {
    try {
      const value = JSON.parse(storage.getItem(storageKey) || '[]');
      return Array.isArray(value) ? value.filter(note => note && typeof note.id === 'string' && typeof note.title === 'string') : [];
    } catch { return []; }
  }

  function write(notes, storage = localStorage) {
    storage.setItem(storageKey, JSON.stringify(notes));
  }

  function create(title, body, dueDate, storage = localStorage, extras = {}) {
    const notes = read(storage);
    const now = new Date().toISOString();
    const note = { id: globalThis.crypto?.randomUUID?.() || String(Date.now()) + '-' + Math.random().toString(36).slice(2), title: title.trim(), body: body.trim(), dueDate: dueDate || '', endDate: extras.endDate || '', startTime: extras.startTime || '', endTime: extras.endTime || '', location: extras.location || '', done: false, createdAt: now, updatedAt: now };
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
    for (const name of ['endDate', 'startTime', 'endTime', 'location']) {
      if (changes[name] !== undefined) note[name] = changes[name] || '';
    }
    if (changes.done !== undefined) note.done = Boolean(changes.done);
    note.updatedAt = new Date().toISOString();
    write(notes, storage);
    return note;
  }

  function remove(id, storage = localStorage) {
    const notes = read(storage);
    const removed = notes.find(note => note.id === id);
    const next = notes.filter(note => note.id !== id);
    if (next.length === notes.length) return false;
    write(next, storage);
    if (removed?.calendarSource?.key) {
      const ignored = readIgnored(storage);
      ignored.add(removed.calendarSource.key);
      storage.setItem(ignoredCalendarKey, JSON.stringify([...ignored]));
    }
    return true;
  }

  function readIgnored(storage = localStorage) {
    try {
      const value = JSON.parse(storage.getItem(ignoredCalendarKey) || '[]');
      return new Set(Array.isArray(value) ? value.filter(item => typeof item === 'string') : []);
    } catch { return new Set(); }
  }

  function resetIgnored(storage = localStorage) {
    storage.removeItem(ignoredCalendarKey);
  }

  function datePart(timestamp, utc = false) {
    const date = new Date(timestamp);
    const year = utc ? date.getUTCFullYear() : date.getFullYear();
    const month = (utc ? date.getUTCMonth() : date.getMonth()) + 1;
    const day = utc ? date.getUTCDate() : date.getDate();
    return [year, month, day].map((part, index) => index ? String(part).padStart(2, '0') : String(part)).join('-');
  }

  function timePart(timestamp) {
    const date = new Date(timestamp);
    return [date.getHours(), date.getMinutes()].map(part => String(part).padStart(2, '0')).join(':');
  }

  function calendarFields(event) {
    const begin = Number(event.begin);
    const end = Number(event.end);
    if (!Number.isFinite(begin) || !Number.isFinite(end) || end <= begin || !Number.isFinite(Number(event.calendarId)) || !Number.isFinite(Number(event.eventId))) return null;
    const allDay = event.allDay === true;
    return {
      title: String(event.title || '无标题日程').trim().slice(0, 100) || '无标题日程',
      body: String(event.description || '').slice(0, 5000),
      dueDate: datePart(begin, allDay),
      endDate: datePart(allDay ? end - 1 : end, allDay),
      startTime: allDay ? '' : timePart(begin),
      endTime: allDay ? '' : timePart(end),
      location: String(event.location || '').slice(0, 200)
    };
  }

  function importCalendar(events, storage = localStorage) {
    if (!Array.isArray(events)) throw new Error('日历数据格式错误');
    const notes = read(storage);
    const bySource = new Map(notes.filter(note => note.calendarSource?.key).map(note => [note.calendarSource.key, note]));
    const ignored = readIgnored(storage);
    const seen = new Set();
    const result = { added: 0, updated: 0, unchanged: 0, conflicts: 0, ignored: 0, invalid: 0 };
    const now = new Date().toISOString();
    for (const event of events) {
      const fields = event && calendarFields(event);
      if (!fields) { result.invalid++; continue; }
      const key = [event.calendarId, event.eventId, Number(event.occurrence) || 0].join(':');
      if (seen.has(key)) continue;
      seen.add(key);
      if (ignored.has(key)) { result.ignored++; continue; }
      const snapshot = JSON.stringify(Object.values(fields));
      const existing = bySource.get(key);
      if (!existing) {
        const note = { id: globalThis.crypto?.randomUUID?.() || String(Date.now()) + '-' + Math.random().toString(36).slice(2), ...fields, done: false, createdAt: now, updatedAt: now, calendarSource: { key, snapshot } };
        notes.unshift(note);
        bySource.set(key, note);
        result.added++;
      } else {
        const current = JSON.stringify(Object.keys(fields).map(name => existing[name] || ''));
        if (current !== existing.calendarSource.snapshot) { result.conflicts++; continue; }
        if (snapshot === current) { result.unchanged++; continue; }
        Object.assign(existing, fields);
        existing.calendarSource.snapshot = snapshot;
        existing.updatedAt = now;
        result.updated++;
      }
    }
    if (result.added || result.updated) write(notes, storage);
    return result;
  }

  const api = { read, create, update, remove, importCalendar, resetIgnored };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.ShikeMemo = api;
})();
