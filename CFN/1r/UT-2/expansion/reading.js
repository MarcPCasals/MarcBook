(() => {
  const el = id => document.getElementById(id);
  const dialog = el('reading-dialog');
  const large = el('large-type');
  const stepped = el('stepped-motion');
  const key = 'marcbook-echo-reading-v1';
  stepped.checked = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved) {
      large.checked = saved.large === true;
      stepped.checked = saved.stepped === true;
    }
  } catch { /* Reading options work without browser storage. */ }
  function apply() {
    document.documentElement.classList.toggle('large-type', large.checked);
  }
  apply();
  dialog.addEventListener('change', () => {
    apply();
    try { sessionStorage.setItem(key, JSON.stringify({large: large.checked, stepped: stepped.checked})); } catch {}
    document.dispatchEvent(new Event('echo-reading-change'));
  });
  el('reading-open').addEventListener('click', () => {
    document.dispatchEvent(new Event('echo-reading-open'));
    dialog.showModal();
  });
})();
