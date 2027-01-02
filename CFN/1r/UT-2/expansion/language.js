// French is the source language of the game and saved conversations. Keep a
// reversible presentation layer so changing language never replays an action.
window.echoSpanish = (() => {
  const key = 'marcbook-echo-language';
  const picker = document.getElementById('echo-language');
  const translations = new Map();
  const originals = new WeakMap();
  const fragments = new WeakMap();
  const attrs = ['aria-label', 'aria-description', 'title', 'placeholder', 'alt'];
  const excluded = 'script, style, #echo-language button, #teacher-content, dd[lang="ca"], #term-meaning';
  const source = value => value.trim().replace(/\s+/g, ' ');
  let language = 'fr';
  try { if (localStorage.getItem(key) === 'es') language = 'es'; } catch { /* Optional preference. */ }
  const url = new URL(location.href);
  const requested = url.searchParams.get('lang');
  if (requested === 'es' || requested === 'fr') language = requested;
  function remember() {
    try { localStorage.setItem(key, language); } catch { /* Works for the current page. */ }
    if (url.searchParams.has('lang')) {
      const current = new URL(location.href);
      current.searchParams.set('lang', language);
      history.replaceState(history.state, '', current);
    }
  }

  // Most entries are whole sentences. For messages assembled with measurements,
  // match the longest authored fragments once, never the translated result.
  const byFirst = new Map();
  function add(entries) {
    for (const [fr, es] of Object.entries(entries)) translations.set(source(fr), es);
  }
  function compile() {
    for (const fr of translations.keys()) {
      if (!fr) continue;
      const variants = byFirst.get(fr[0]) || [];
      variants.push(fr);
      byFirst.set(fr[0], variants);
    }
    for (const variants of byFirst.values()) variants.sort((a,b) => b.length - a.length);
  }
  const letter = c => !!c && /\p{L}/u.test(c);
  function translate(value) {
    const phrase = source(value);
    if (!phrase || !/\p{L}/u.test(phrase)) return value;
    let result = translations.get(phrase);
    if (!result) {
      result = '';
      for (let i = 0; i < phrase.length;) {
        const match = byFirst.get(phrase[i])?.find(part =>
          !(letter(phrase[i - 1]) && letter(part[0])) &&
          phrase.startsWith(part, i) &&
          !(letter(part.at(-1)) && letter(phrase[i + part.length])));
        if (match) {
          result += translations.get(match);
          i += match.length;
        } else result += phrase[i++];
      }
      result = result.replace(/« +/g, '«').replace(/ +([»?!:])/g, '$1');
    }
    if (result === phrase) return value;
    return value.replace(value.trim(), () => result);
  }

  function original(node, name = '') {
    const current = name ? node.getAttribute(name) : node.data;
    const previous = originals.get(node)?.[name];
    return previous && previous.display === current ? previous.fr : current;
  }
  function localize(node, name = '') {
    const fr = original(node, name);
    if (!fr) return;
    const display = language === 'es' ? translate(fr) : fr;
    if (display === (name ? node.getAttribute(name) : node.data)) return;
    const record = originals.get(node) || {};
    record[name] = {fr, display};
    originals.set(node, record);
    if (name) node.setAttribute(name, display);
    else node.data = display;
  }
  function render(node) {
    if (fragments.has(node)) return;
    if (node.nodeType === Node.TEXT_NODE) {
      if (/\p{L}/u.test(node.data)) localize(node);
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.matches(excluded)) {
      for (const attr of attrs) if (node.hasAttribute(attr)) localize(node, attr);
      for (const child of node.childNodes) render(child);
    }
  }
  // A glossary link splits a single authored sentence into several nodes. Keep
  // them together for restoring the sentence and for saving hints in French.
  function trackLinks(node, fragment) {
    const group = {node, parts: [...fragment.childNodes]};
    for (const part of group.parts) fragments.set(part, group);
  }
  function text(node) {
    const group = fragments.get(node);
    if (group) return group.parts[0] === node ? original(group.node) : '';
    if (node.nodeType === Node.TEXT_NODE) return original(node);
    return Array.from(node.childNodes, text).join('');
  }
  function removeLinks() {
    for (const link of document.querySelectorAll('.science-term')) {
      const group = fragments.get(link);
      if (!group || !link.isConnected) continue;
      link.before(group.node);
      for (const part of group.parts) part.remove();
    }
  }
  const observer = new MutationObserver(records => {
    if (language !== 'es') return;
    for (const record of records) {
      const node = record.target;
      const container = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      if (!node.isConnected || container?.closest(excluded)) continue;
      if (record.type === 'attributes') localize(node, record.attributeName);
      else if (record.type === 'characterData') render(node);
      else for (const added of record.addedNodes) if (added.isConnected) render(added);
    }
  });
  function display(lang) {
    observer.disconnect();
    removeLinks();
    language = lang;
    document.documentElement.lang = lang;
    for (const help of document.querySelectorAll('.word-help summary span[lang]')) {
      help.lang = lang === 'es' ? 'es' : 'ca';
    }
    for (const button of picker.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.lang === lang));
    }
    render(document.documentElement);
    if (lang === 'es') observer.observe(document.documentElement, {
      childList: true, subtree: true, characterData: true, attributeFilter: attrs
    });
  }
  function start(refreshTerms) {
    compile();
    display(language);
    if (requested === 'es' || requested === 'fr') remember();
    picker.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.lang === language) return;
      display(button.lang);
      refreshTerms();
      remember();
    });
  }
  return {add, start, text, original, removeLinks, trackLinks};
})();
