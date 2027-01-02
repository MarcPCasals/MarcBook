(() => {
  const el = id => document.getElementById(id);
  const words = new Map(Array.from(el('word-list').children, entry => [entry.dataset.word, entry]));
  const numbers = new Map([...words.keys()].map((key, index) => [key, index + 1]));
  function numberedWords(keys, compact = false) {
    const list = document.createElement('ol');
    list.className = 'numbered-lexicon';
    for (const key of keys) {
      const entry = words.get(key);
      const row = document.createElement('li');
      row.value = numbers.get(key);
      row.dataset.word = key;
      const definition = document.createElement('dl');
      const term = entry.querySelector('dt').cloneNode(true);
      const number = document.createElement('span');
      number.className = 'lexicon-number';
      number.textContent = row.value;
      number.setAttribute('aria-hidden', 'true');
      term.prepend(number);
      definition.append(term);
      definition.append(entry.querySelector('dd[lang="ca"]').cloneNode(true));
      row.append(definition);
      list.append(row);
    }
    return list;
  }
  function showWords(help, keys) {
    help.replaceChildren(help.querySelector('summary'), numberedWords(keys));
  }
  const fullList = numberedWords([...words.keys()]);
  fullList.id = 'word-list';
  el('word-list').replaceWith(fullList);
  const lexicon = el('prof-lexicon');
  const lexiconList = numberedWords([...words.keys()], true);
  lexiconList.tabIndex = 0;
  lexiconList.setAttribute('aria-label', 'Mots en français et aide en catalan');
  lexicon.append(lexiconList);
  function alignTerm() {
    const row = lexiconList.querySelector('.selected');
    if (!lexicon.open || !row) return;
    lexiconList.scrollTop = row.offsetTop - Math.max(0, (lexiconList.clientHeight - row.offsetHeight) / 2);
  }
  new ResizeObserver(alignTerm).observe(lexiconList);
  const rows = new Map(Array.from(lexiconList.children, row => {
    row.tabIndex = -1;
    row.id = 'lexicon-' + row.dataset.word;
    return [row.dataset.word, row];
  }));
  for (const help of document.querySelectorAll('[data-words]')) {
    showWords(help, help.dataset.words.split(' '));
  }
  const stageWords = [
    ['onde', 'crete', 'longueur', 'nm', 'losange'],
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
  let references = new Map();
  const activeReferences = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(key) || sessionStorage.getItem(key));
    large.checked = saved?.large === true;
    if (Array.isArray(saved?.references)) references = new Map(saved.references.filter(pair => Array.isArray(pair) && words.has(pair[0]) && typeof pair[1] === 'string'));
  } catch { /* Reading options work without browser storage. */ }
  function apply() {
    document.documentElement.classList.toggle('large-type', large.checked);
  }
  apply();
  function saveReading() {
    try { localStorage.setItem(key, JSON.stringify(window.echoReadingSnapshot())); } catch { /* The glossary also works without storage. */ }
  }
  window.echoReadingSnapshot = () => ({large: large.checked, references: [...references]});
  window.restoreEchoReading = saved => {
    large.checked = saved?.large === true;
    apply();
    references = new Map(Array.isArray(saved?.references) ? saved.references.filter(pair => Array.isArray(pair) && words.has(pair[0]) && typeof pair[1] === 'string') : []);
    activeReferences.clear();
    window.echoSpanish.removeLinks();
    linkTerms(document.querySelector('main'));
    saveReading();
  };
  window.resetEchoWordReferences = () => window.restoreEchoReading({large: large.checked});
  large.addEventListener('change', () => {
    apply();
    saveReading();
  });
  el('reading-open').addEventListener('click', () => {
    document.dispatchEvent(new Event('echo-reading-open'));
    dialog.showModal();
  });

  const spanishForms = {
    galaxie: 'galaxia|galaxias', expansion: 'expansión',
    onde: 'onda|ondas|onda luminosa|ondas luminosas', crete: 'cresta|crestas',
    longueur: 'longitud de onda|longitudes de onda', nm: 'nm|nanómetro|nanómetros',
    ecart: 'separación|separaciones|distancia entre las crestas',
    infrarouge: 'infrarrojo|infrarrojos|infrarroja|infrarrojas',
    capteur: 'sensor|sensores', spectre: 'espectro|espectros',
    raie: 'línea espectral|líneas espectrales', annee: 'año luz|años luz',
    milliard: 'mil millones', decalage: 'desplazamiento hacia el rojo',
    modele: 'modelo|modelos', losange: 'rombo|rombos'
  };
  const forms = new Map();
  let termPattern;
  function refreshTerms() {
    activeReferences.clear();
    forms.clear();
    for (const [key, entry] of words) {
      const variants = document.documentElement.lang === 'es' ? spanishForms[key] : entry.dataset.forms;
      for (const form of variants.split('|')) forms.set(form, key);
    }
    // Match the whole expression before looking for a word such as « onde ».
    const variants = [...forms.keys()].sort((a, b) => b.length - a.length);
    termPattern = new RegExp('(?<![\\p{L}\\p{N}])(?:' + variants.join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
    linkTerms(document.querySelector('main'));
  }
  const excluded = 'button, a, label, select, summary, svg, dialog, nav, .word-help, [lang="ca"], .observation-figure, [hidden], details:not([open])';
  const termDialog = el('term-dialog');
  let source;

  function referencePlace(node, term) {
    const message = node.parentElement.closest('.prof-bubble');
    if (message) return 'v2:piu:' + message.dataset.piuMessage + ':' + term;
    const stage = node.parentElement.closest('#echo-lab')
      ? el('step-count').textContent.match(/\d+/)?.[0] || '1' : 'main';
    return 'v2:' + stage + ':' + (node.parentElement.closest('[id]')?.id || 'main') + ':' + term;
  }

  function linkText(node) {
    if (!node.parentElement || node.parentElement.closest(excluded) || !node.parentElement.checkVisibility()) return;
    const original = node.data;
    let end = 0;
    const result = document.createDocumentFragment();
    const linked = new Set();
    for (const match of original.matchAll(termPattern)) {
      const term = forms.get(match[0].toLowerCase());
      const place = referencePlace(node, term);
      const savedPlace = references.get(term);
      // The first glossary action must also work with word references from older backups.
      const welcome = term === 'galaxie' && node.parentElement.closest('#echo-brief');
      // Old references included the whole sentence. Repair them at the first visible
      // occurrence; stable anchors then survive wording changes and prevent repeats.
      if (linked.has(term) || (!welcome && savedPlace?.startsWith('v2:') && savedPlace !== place) || activeReferences.get(term)?.isConnected) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'science-term';
      button.dataset.term = term;
      const inActivity = node.parentElement.closest('#echo-workspace:not(.watch-film)');
      button.setAttribute('aria-controls', inActivity ? 'prof-lexicon' : 'term-dialog');
      if (!inActivity) button.setAttribute('aria-haspopup', 'dialog');
      // Keep the counters' text unchanged; the visual reference is added in CSS.
      button.dataset.number = numbers.get(button.dataset.term);
      const help = document.documentElement.lang === 'es' ? ' · ayuda ' : ' · aide ';
      button.setAttribute('aria-label', match[0] + help + button.dataset.number);
      button.textContent = match[0];
      references.set(term, place);
      activeReferences.set(term, button);
      linked.add(term);
      result.append(original.slice(end, match.index), button);
      end = match.index + match[0].length;
    }
    if (end) {
      result.append(original.slice(end));
      window.echoSpanish.trackLinks(node, result);
      node.replaceWith(result);
      saveReading();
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
  window.echoSpanish.start(refreshTerms);
  refreshTerms();
  // Observe rewritten instructions and feedback, away from the animated SVG and counters.
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') linkTerms(record.target);
      else for (const node of record.addedNodes) linkTerms(node);
    }
  });
  for (const area of document.querySelectorAll('.guide, #prediction, #experiment, #missions, #distance-game, #echo-evidence, #hue, #stop-question, #point-feedback, #prof-messages, #echo-brief')) {
    observer.observe(area, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'data-piu-before-read']});
  }
  observer.observe(el('echo-workspace'), {attributes: true, attributeFilter: ['hidden']});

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
  let lexiconPaused = false;
  function pauseForLexicon() {
    if (lexiconPaused) return;
    lexiconPaused = true;
    document.dispatchEvent(new Event('echo-word-open'));
  }
  function closeLexicon(returnFocus = false) {
    if (!lexicon.open && !lexiconPaused) return;
    lexicon.open = false;
    rows.forEach(row => row.classList.remove('selected'));
    if (lexiconPaused) {
      lexiconPaused = false;
      document.dispatchEvent(new Event('echo-word-close'));
    }
    if (returnFocus && source?.isConnected) {
      source.focus({preventScroll: true});
      if (matchMedia('(max-width:700px)').matches) source.scrollIntoView({block: 'center'});
    }
    source = null;
  }
  lexicon.addEventListener('toggle', () => {
    if (lexicon.open) pauseForLexicon();
    else if (lexiconPaused) closeLexicon(true);
  });
  el('prof-action').addEventListener('click', () => closeLexicon(), true);
  new MutationObserver(() => closeLexicon()).observe(el('prof-context'), {childList: true});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && lexicon.open && !termDialog.open && !dialog.open) {
      event.preventDefault();
      closeLexicon(true);
    }
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('.science-term');
    if (!button) return;
    source = button;
    const entry = words.get(button.dataset.term);
    if (button.getAttribute('aria-controls') === 'prof-lexicon' && el('prof-virtuel').checkVisibility()) {
      pauseForLexicon();
      lexicon.open = true;
      const row = rows.get(button.dataset.term);
      rows.forEach(item => item.classList.toggle('selected', item === row));
      alignTerm();
      row.focus({preventScroll: true});
      if (matchMedia('(max-width:700px)').matches) el('prof-virtuel').scrollIntoView({block: 'center'});
      requestAnimationFrame(alignTerm);
      return;
    }
    el('term-title').textContent = numbers.get(button.dataset.term) + ' · ' + entry.querySelector('dt').textContent;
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
