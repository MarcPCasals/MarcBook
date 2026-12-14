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

  const forms = new Map();
  for (const [key, entry] of words) {
    for (const form of entry.dataset.forms.split('|')) forms.set(form, key);
  }
  // Match the whole expression before looking for a word such as « onde ».
  const variants = [...forms.keys()].sort((a, b) => b.length - a.length);
  const termPattern = new RegExp('(?<![\\p{L}\\p{N}])(?:' + variants.join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  const excluded = 'button, a, label, select, summary, svg, dialog, nav, .word-help, [lang="ca"], .observation-figure';
  const termDialog = el('term-dialog');
  let source;

  function linkText(node) {
    if (!node.parentElement || node.parentElement.closest(excluded)) return;
    const original = node.data;
    let end = 0;
    const result = document.createDocumentFragment();
    for (const match of original.matchAll(termPattern)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'science-term';
      button.dataset.term = forms.get(match[0].toLocaleLowerCase('fr'));
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-controls', 'term-dialog');
      button.textContent = match[0];
      result.append(original.slice(end, match.index), button);
      end = match.index + match[0].length;
    }
    if (end) {
      result.append(original.slice(end));
      node.replaceWith(result);
    }
  }
  function linkTerms(root) {
    if (root.nodeType === Node.TEXT_NODE) return linkText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.matches(excluded)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(linkText);
  }
  linkTerms(document.querySelector('main'));
  // Observe rewritten instructions and feedback, away from the animated SVG and counters.
  const observer = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) linkTerms(node);
    }
  });
  for (const area of document.querySelectorAll('.guide, #prediction, #missions, #distance-game, #echo-evidence, #hue, #stop-question, #point-feedback, #prof-messages')) {
    observer.observe(area, {childList: true, subtree: true});
  }

  function positionHelp() {
    if (!termDialog.open || !source) return;
    const word = source.getBoundingClientRect();
    const box = termDialog.getBoundingClientRect();
    const gap = 8;
    const left = Math.max(gap, Math.min(word.left, document.documentElement.clientWidth - box.width - gap));
    const lowerEdge = window.innerHeight - box.height - gap;
    const top = word.bottom + gap <= lowerEdge ? word.bottom + gap : word.top - box.height - gap;
    termDialog.style.left = left + 'px';
    termDialog.style.top = Math.max(gap, Math.min(top, lowerEdge)) + 'px';
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('.science-term');
    if (!button) return;
    source = button;
    const entry = words.get(button.dataset.term);
    el('term-title').textContent = entry.querySelector('dt').textContent;
    const meaning = entry.querySelector('dd[lang="ca"]');
    el('term-meaning').replaceChildren(...Array.from(meaning.childNodes, node => node.cloneNode(true)));
    document.dispatchEvent(new Event('echo-word-open'));
    termDialog.showModal();
    positionHelp();
  });
  termDialog.addEventListener('click', event => {
    if (event.target !== termDialog) return;
    const rect = termDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      termDialog.close();
    }
  });
  termDialog.addEventListener('close', () => {
    if (termDialog.open) return;
    source?.focus({preventScroll: true});
    source = null;
    document.dispatchEvent(new Event('echo-word-close'));
  });
  window.addEventListener('resize', positionHelp);
  window.addEventListener('scroll', positionHelp, {passive: true});
})();
