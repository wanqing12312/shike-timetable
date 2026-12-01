(function () {
  const memo = globalThis.ShikeMemo;
  const form = document.getElementById('memoForm');
  const list = document.getElementById('memoList');
  const idField = document.getElementById('memoId');
  const titleField = document.getElementById('memoTitle');
  const bodyField = document.getElementById('memoBody');
  const dateField = document.getElementById('memoDueDate');
  const cancel = document.getElementById('memoCancelButton');

  function resetForm() {
    form.reset();
    idField.value = '';
    cancel.hidden = true;
    document.getElementById('memoSaveButton').textContent = '保存备忘';
  }

  function render() {
    const notes = memo.read().sort((a, b) => Number(a.done) - Number(b.done) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || b.updatedAt.localeCompare(a.updatedAt));
    document.getElementById('memoCount').textContent = notes.length + ' 条';
    list.replaceChildren();
    if (!notes.length) {
      const empty = document.createElement('p');
      empty.className = 'memo-empty';
      empty.textContent = '还没有备忘。写下第一条吧。';
      list.appendChild(empty);
      return;
    }
    for (const note of notes) {
      const card = document.createElement('article');
      card.className = 'memo-card' + (note.done ? ' is-done' : '');
      const heading = document.createElement('div');
      heading.className = 'memo-card-heading';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(note.done);
      checkbox.setAttribute('aria-label', '“' + note.title + '”' + (note.done ? '已完成，取消完成' : '未完成，标记完成'));
      checkbox.addEventListener('change', () => { memo.update(note.id, { done: checkbox.checked }); render(); });
      const title = document.createElement('h3');
      title.textContent = note.title;
      heading.append(checkbox, title);
      card.appendChild(heading);
      if (note.body) { const body = document.createElement('p'); body.className = 'memo-card-body'; body.textContent = note.body; card.appendChild(body); }
      const footer = document.createElement('div');
      footer.className = 'memo-card-footer';
      const due = document.createElement('span');
      due.textContent = note.dueDate ? '日期：' + note.dueDate : '无日期';
      const actions = document.createElement('div');
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'memo-action'; edit.textContent = '编辑';
      edit.setAttribute('aria-label', '编辑“' + note.title + '”');
      edit.addEventListener('click', () => { idField.value = note.id; titleField.value = note.title; bodyField.value = note.body; dateField.value = note.dueDate; cancel.hidden = false; document.getElementById('memoSaveButton').textContent = '保存修改'; form.scrollIntoView({ behavior: 'smooth' }); titleField.focus(); });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'memo-action danger'; del.textContent = '删除';
      del.setAttribute('aria-label', '删除“' + note.title + '”');
      del.addEventListener('click', () => { if (confirm('确定删除这条备忘吗？')) { memo.remove(note.id); if (idField.value === note.id) resetForm(); render(); } });
      actions.append(edit, del); footer.append(due, actions); card.appendChild(footer); list.appendChild(card);
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    try {
      const changes = { title: titleField.value, body: bodyField.value, dueDate: dateField.value };
      if (idField.value) memo.update(idField.value, changes);
      else memo.create(changes.title, changes.body, changes.dueDate);
      resetForm(); render();
    } catch (error) { alert(error.message); }
  });
  cancel.addEventListener('click', resetForm);
  globalThis.ShikeMemoPage = { render };
  render();
})();
