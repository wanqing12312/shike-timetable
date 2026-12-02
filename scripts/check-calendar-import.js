const assert = require('node:assert/strict');
const memo = require('../features/memo.js');

function storage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

const local = storage();
memo.create('原有备忘', '', '2026-12-02', local);
const allDay = { calendarId: 1, eventId: 11, occurrence: 0, begin: Date.UTC(2026, 11, 3), end: Date.UTC(2026, 11, 5), allDay: true, title: '两天活动', description: '详情', location: '礼堂' };
const timed = { calendarId: 1, eventId: 12, occurrence: 0, begin: new Date(2026, 11, 6, 10, 30).getTime(), end: new Date(2026, 11, 6, 12, 0).getTime(), allDay: false, title: '会议', description: '', location: '' };

assert.deepEqual(memo.importCalendar([allDay, timed], local), { added: 2, updated: 0, unchanged: 0, conflicts: 0, ignored: 0, invalid: 0 });
assert.equal(memo.read(local).length, 3);
assert.equal(memo.read(local).find(item => item.title === '两天活动').endDate, '2026-12-04');
assert.equal(memo.read(local).find(item => item.title === '会议').startTime, '10:30');
assert.deepEqual(memo.importCalendar([allDay, timed], local), { added: 0, updated: 0, unchanged: 2, conflicts: 0, ignored: 0, invalid: 0 });

const changed = { ...timed, title: '会议改期', begin: new Date(2026, 11, 7, 10, 30).getTime(), end: new Date(2026, 11, 7, 12, 0).getTime() };
assert.equal(memo.importCalendar([allDay, changed], local).updated, 1);
assert.equal(memo.read(local).find(item => item.calendarSource?.key === '1:12:0').dueDate, '2026-12-07');

const imported = memo.read(local).find(item => item.calendarSource?.key === '1:12:0');
memo.update(imported.id, { body: '我的补充' }, local);
assert.equal(memo.importCalendar([{ ...changed, title: '再次改期' }], local).conflicts, 1);
assert.equal(memo.read(local).find(item => item.id === imported.id).body, '我的补充');

const deleted = memo.read(local).find(item => item.calendarSource?.key === '1:11:0');
memo.remove(deleted.id, local);
assert.equal(memo.importCalendar([allDay], local).ignored, 1);
assert.equal(memo.read(local).length, 2);
assert.equal(memo.read(local).find(item => item.title === '原有备忘').dueDate, '2026-12-02');

console.log('Calendar import mapping, updates, conflicts and duplicate handling: OK');
