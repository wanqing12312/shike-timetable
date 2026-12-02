(function () {
  const plugin = globalThis.Capacitor?.Plugins?.CalendarImport;
  const actions = document.getElementById('calendarActions');
  if (!globalThis.Capacitor?.isNativePlatform?.() || !plugin) return;

  const memo = globalThis.ShikeMemo;
  const configKey = 'shike.calendar.import.v1';
  const importButton = document.getElementById('calendarImportButton');
  const configureButton = document.getElementById('calendarConfigureButton');
  const status = document.getElementById('calendarImportStatus');
  const dialog = document.getElementById('calendarImportDialog');
  const choices = document.getElementById('calendarChoices');
  const daysField = document.getElementById('calendarImportDays');
  const errorField = document.getElementById('calendarDialogError');
  let busy = false;
  actions.hidden = false;

  function readConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(configKey) || 'null');
      if (Array.isArray(saved?.calendarIds) && saved.calendarIds.length && [30, 90, 365].includes(saved.days)) {
        return { calendarIds: saved.calendarIds.map(Number).filter(Number.isFinite), days: saved.days };
      }
    } catch { /* The user can select calendars again. */ }
    return null;
  }

  function showStatus(message, isError = false) {
    status.hidden = false;
    status.textContent = message;
    status.dataset.state = isError ? 'error' : 'ready';
  }

  function setBusy(value) {
    busy = value;
    importButton.disabled = value;
    configureButton.disabled = value;
    document.getElementById('calendarDialogImport').disabled = value;
  }

  async function requestAccess() {
    const result = await plugin.requestAccess();
    if (!result.granted) throw new Error('未获得日历读取权限。请在系统设置中允许拾课访问日历。');
  }

  async function selectCalendars() {
    if (busy) return;
    setBusy(true);
    errorField.textContent = '';
    try {
      await requestAccess();
      const result = await plugin.listCalendars();
      const calendars = Array.isArray(result.calendars) ? result.calendars : [];
      if (!calendars.length) throw new Error('没有找到可读取的手机日历。请先在日历应用中启用日历账户。');
      const saved = readConfig();
      choices.replaceChildren();
      for (const calendar of calendars) {
        const label = document.createElement('label');
        label.className = 'calendar-choice';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = String(calendar.id);
        checkbox.checked = saved ? saved.calendarIds.includes(Number(calendar.id)) : calendars.length === 1;
        const name = document.createElement('span');
        name.textContent = calendar.name || '未命名日历';
        const account = document.createElement('small');
        account.textContent = calendar.account || '本机日历';
        label.append(checkbox, name, account);
        choices.appendChild(label);
      }
      daysField.value = String(saved?.days || 90);
      dialog.showModal();
    } catch (error) {
      showStatus(error.message || '读取日历失败', true);
    } finally {
      setBusy(false);
    }
  }

  async function importEvents(config) {
    if (busy) return;
    setBusy(true);
    showStatus('正在读取手机日历…');
    try {
      await requestAccess();
      const available = await plugin.listCalendars();
      const visibleIds = new Set((available.calendars || []).map(calendar => Number(calendar.id)));
      if (!config.calendarIds.some(id => visibleIds.has(id))) {
        throw new Error('先前选择的日历已不可用，请点“选择日历”重新设置。');
      }
      const start = Date.now();
      const end = start + config.days * 86400000;
      const result = await plugin.listEvents({ start, end, calendarIds: config.calendarIds });
      const stats = memo.importCalendar(result.events || []);
      globalThis.ShikeMemoPage.render();
      showStatus(`导入完成：新增 ${stats.added} 条，更新 ${stats.updated} 条，未变化 ${stats.unchanged} 条` +
        (stats.conflicts ? `；${stats.conflicts} 条已在备忘录修改，未覆盖` : '') +
        (stats.ignored ? `；${stats.ignored} 条此前已删除，未重新导入` : '') +
        (stats.invalid ? `；${stats.invalid} 条数据无效，已跳过` : '') + '。');
    } catch (error) {
      showStatus(error.message || '导入日历失败', true);
    } finally {
      setBusy(false);
    }
  }

  importButton.addEventListener('click', async () => {
    const config = readConfig();
    if (config?.calendarIds.length) await importEvents(config);
    else await selectCalendars();
  });
  configureButton.hidden = false;
  configureButton.addEventListener('click', selectCalendars);
  document.getElementById('calendarDialogClose').addEventListener('click', () => dialog.close());
  document.getElementById('calendarDialogCancel').addEventListener('click', () => dialog.close());
  document.getElementById('calendarResetIgnoredButton').addEventListener('click', () => {
    if (!confirm('允许再次导入此前从备忘录删除的日程？')) return;
    memo.resetIgnored();
    errorField.textContent = '已清除已删除日程的忽略记录。下次导入时会重新添加。';
  });
  document.getElementById('calendarDialogImport').addEventListener('click', async () => {
    const calendarIds = [...choices.querySelectorAll('input:checked')].map(input => Number(input.value));
    if (!calendarIds.length) { errorField.textContent = '请至少选择一个日历'; return; }
    const config = { calendarIds, days: Number(daysField.value) };
    localStorage.setItem(configKey, JSON.stringify(config));
    dialog.close();
    await importEvents(config);
  });
})();
