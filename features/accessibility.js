(function () {
  const preferences = globalThis.ShikePreferences;
  let systemEnabled = false;
  let systemKnown = false;
  let listenerAttached = false;

  function active() {
    const saved = preferences.read();
    return saved.accessibilityFollowSystem ? systemEnabled : saved.accessibilityEnabled;
  }

  function apply() {
    const saved = preferences.read();
    const root = document.documentElement;
    const on = active();
    root.classList.toggle('accessibility-mode', on);
    root.classList.toggle('accessibility-large-text', on && saved.accessibilityLargeText);
    root.classList.toggle('accessibility-high-contrast', on && saved.accessibilityHighContrast);
    root.classList.toggle('accessibility-reduce-motion', on && saved.accessibilityReduceMotion);
    root.classList.toggle('accessibility-simple-list', on && saved.accessibilitySimpleList);
    if (document.readyState !== 'loading') window.dispatchEvent(new Event('shike:accessibility-changed'));
  }

  function setSystemState(value) {
    systemEnabled = Boolean(value);
    systemKnown = true;
    apply();
  }

  async function refreshSystemState() {
    const plugin = globalThis.Capacitor?.Plugins?.AccessibilityState;
    if (plugin?.getState) {
      try { setSystemState((await plugin.getState()).enabled); return; } catch { /* Keep manual mode available. */ }
    }
    systemKnown = false;
    apply();
  }

  async function connect() {
    const plugin = globalThis.Capacitor?.Plugins?.AccessibilityState;
    if (plugin?.addListener && !listenerAttached) {
      try {
        await plugin.addListener('accessibilityStateChanged', state => setSystemState(state.enabled));
        listenerAttached = true;
      } catch { /* Retry when the app resumes. */ }
    }
    await refreshSystemState();
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) connect(); });
  window.addEventListener('focus', connect);
  window.addEventListener('load', connect);
  document.addEventListener('deviceready', connect);
  apply();
  globalThis.ShikeAccessibility = { active, apply, connect, state: () => ({ systemEnabled, systemKnown, active: active() }) };
})();
