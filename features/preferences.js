(function () {
  const key = 'shike.preferences.v1';
  const defaults = { theme: 'light', startPage: 'schedule', weekMode: 'last', accessibilityFollowSystem: false, accessibilityEnabled: false, accessibilityLargeText: true, accessibilityHighContrast: true, accessibilityReduceMotion: true, accessibilitySimpleList: true };
  const allowed = { theme: ['light', 'dark', 'system'], startPage: ['schedule', 'memo'], weekMode: ['last', 'current'], accessibilityFollowSystem: [true, false], accessibilityEnabled: [true, false], accessibilityLargeText: [true, false], accessibilityHighContrast: [true, false], accessibilityReduceMotion: [true, false], accessibilitySimpleList: [true, false] };

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
      return Object.fromEntries(Object.entries(defaults).map(([name, fallback]) =>
        [name, allowed[name].includes(saved[name]) ? saved[name] : fallback]));
    } catch { return { ...defaults }; }
  }

  let preferences = read();
  if (/;\s*wv\)/.test(navigator.userAgent) || globalThis.Capacitor?.isNativePlatform?.()) {
    document.documentElement.classList.add('native-app');
  }
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const dark = preferences.theme === 'dark' || (preferences.theme === 'system' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#101827' : '#f5f7fb');
    globalThis.Capacitor?.Plugins?.StatusBar?.setBackgroundColor({ color: dark ? '#101827' : '#172a4a' }).catch(() => {});
    globalThis.Capacitor?.Plugins?.StatusBar?.setStyle({ style: dark ? 'DARK' : 'LIGHT' }).catch(() => {});
  }
  function update(name, value) {
    if (!allowed[name]?.includes(value)) return;
    preferences[name] = value;
    localStorage.setItem(key, JSON.stringify(preferences));
    if (name === 'theme') applyTheme();
  }
  media.addEventListener?.('change', applyTheme);
  applyTheme();
  window.addEventListener('load', applyTheme, { once: true });
  globalThis.ShikePreferences = { read: () => ({ ...preferences }), update };
})();
