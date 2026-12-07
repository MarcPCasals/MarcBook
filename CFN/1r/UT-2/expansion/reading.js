(() => {
  const el = id => document.getElementById(id);
  const dialog = el('reading-dialog');
  const large = el('large-type');
  const key = 'marcbook-echo-reading-v1';
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    large.checked = saved?.large === true;
  } catch { /* Reading options work without browser storage. */ }
  function apply() {
    document.documentElement.classList.toggle('large-type', large.checked);
  }
  apply();
  large.addEventListener('change', () => {
    apply();
    try { sessionStorage.setItem(key, JSON.stringify({large: large.checked})); } catch {}
  });
  el('reading-open').addEventListener('click', () => {
    document.dispatchEvent(new Event('echo-reading-open'));
    dialog.showModal();
  });
})();
