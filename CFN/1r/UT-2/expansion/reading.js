(() => {
  const el = id => document.getElementById(id);
  const words = new Map(Array.from(el('word-list').children, entry => [entry.dataset.word, entry]));
  function showWords(help, keys) {
    const list = document.createElement('dl');
    for (const key of keys) list.append(words.get(key).cloneNode(true));
    help.replaceChildren(help.querySelector('summary'), list);
  }
  for (const help of document.querySelectorAll('[data-words]')) {
    showWords(help, help.dataset.words.split(' '));
  }
  const stageWords = [
    ['onde', 'crete', 'longueur', 'nm'],
    ['expansion', 'ecart', 'infrarouge', 'capteur'],
    ['expansion', 'longueur', 'spectre', 'raie']
  ];
  window.showEchoStageWords = step => {
    const help = el('stage-words');
    help.open = false;
    showWords(help, stageWords[step - 1]);
  };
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
