(function () {
  const plugin = globalThis.Capacitor?.Plugins?.AppShortcut;
  if (!globalThis.Capacitor?.isNativePlatform?.() || !plugin) return;

  const shortcuts = [
    { id: 'pinduoduo-package', title: '拼多多 · 包裹', detail: '打开拼多多的包裹页面' }
  ];
  const card = document.getElementById('quickLinksCard');
  const list = document.getElementById('quickLinksList');
  const status = document.getElementById('quickLinksStatus');
  card.hidden = false;

  for (const shortcut of shortcuts) {
    const row = document.createElement('div');
    row.className = 'setting-row';
    const copy = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = shortcut.title;
    const detail = document.createElement('p');
    detail.textContent = shortcut.detail;
    copy.append(title, detail);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'outline-button';
    button.textContent = '打开';
    button.setAttribute('aria-label', '打开' + shortcut.title);
    button.addEventListener('click', async () => {
      button.disabled = true;
      status.textContent = '正在打开' + shortcut.title + '…';
      try {
        await plugin.open({ id: shortcut.id });
        status.textContent = '';
      } catch (error) {
        status.textContent = error.message || '无法打开该快捷链接';
      } finally {
        button.disabled = false;
      }
    });
    row.append(copy, button);
    list.appendChild(row);
  }
})();
