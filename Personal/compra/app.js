import { observeAccount, login, logout } from './firebase.js';
import { categories, entriesFor, suggestions, key } from './catalog.js';
import { calendarDay, dueProducts } from './recommendations.js';
import { change, watch, watchMemory, watchPatterns, postpone, watchSharing, setGuest, current, saveProduct, setBought, addLines, restore, Duplicate, ProductError } from './shopping.js?v=3';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const tabs = Object.keys(categories);
const labels = {menjar:'Menjar', llar:'Neteja i llar'};
let memory = {}, manualCategory = false, manualQuantity = false;
let patterns = {}, recommendationErrors = new Set();
let today = calendarDay(Date.now());
let tab = 'menjar';
let uid, session = 0, busy = false, editing, lists = {}, subscriptions = [], deletions = [];
let account, ownerId, stopSharing, invitations = [], guestEmail, sharingBusy = false;
const pending = product => !product.bought;
const collator = new Intl.Collator('ca', {sensitivity:'base', numeric:true});

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function feedback(text, error = false) {
  $('#feedback').textContent = text;
  $('#feedback').classList.toggle('error', error);
}

function formStatus(text, success = false) {
  const node = $('dialog[open] .form-status');
  if (node) {
    node.textContent = text;
    node.classList.toggle('success', success);
  }
}

function row([id, product]) {
  const container = element('div', undefined, product.bought ? 'row done' : 'row');
  const label = element('label', undefined, 'check');
  const check = element('input');
  check.type = 'checkbox';
  check.checked = product.bought;
  check.setAttribute('aria-label', (product.bought ? 'Torna a pendents ' : 'Marca com a comprat ') + product.name);
  check.onchange = () => write(tab, (products, allow) => setBought(products, id, !product.bought, allow));
  label.append(check);
  const text = element('div', undefined, 'task-text');
  text.append(element('span', product.name, 'task-name'));
  const detail = [product.quantity, product.bought && product.category].filter(Boolean).join(' · ');
  if (detail) text.append(element('span', detail, 'quantity'));
  const edit = element('button', 'Edita', 'edit');
  edit.setAttribute('aria-label', 'Edita ' + product.name);
  edit.onclick = () => openEditor({id, product});
  container.append(label, text, edit);
  return container;
}

function renderRecommendations() {
  const container = $('#recommended-products');
  const message = text => container.replaceChildren(element('p', text));
  if (!uid || !lists[tab]) { container.replaceChildren(); return; }
  if (recommendationErrors.has(tab)) { message('No s’han pogut carregar les propostes. Recarrega la llista.'); return; }
  if (!patterns[tab] || !memory[tab] || !tabs.every(t => lists[t])) {
    message('Carregant les propostes…');
    return;
  }
  const pendingNames = new Set(Object.values(lists).flatMap(list =>
    Object.values(list).filter(pending).map(p => key(p.name))));
  const entries = catalog();
  const due = dueProducts(patterns[tab], pendingNames, entries, today);
  if (!due.length) {
    message(patterns[tab].length ? 'Avui no hi ha cap proposta.' :
      'Quan apunteu un producte en tres dies diferents, us el proposarem quan acostumi a tocar.');
    return;
  }
  container.replaceChildren(...due.map(proposal => {
    const {name, interval} = proposal;
    const fields = entries.get(key(name)) ?? {name, category:'Altres', quantity:''};
    const row = element('div', undefined, 'recommendation');
    const text = element('div', undefined, 'task-text');
    const rhythm = interval === 1 ? 'Cada dia' : 'Cada ' + interval + ' dies, aproximadament';
    text.append(element('strong', fields.name), element('span', [rhythm, fields.quantity].filter(Boolean).join(' · '), 'quantity'));
    const actions = element('div', undefined, 'actions');
    const add = element('button', '+ Afegeix', 'primary');
    add.setAttribute('aria-label', 'Afegeix ' + fields.name + ' a pendents');
    add.onclick = () => {
      const entry = {id:crypto.randomUUID(), name:fields.name};
      write(tab, products => {
        const purchased = Object.entries(products).find(([,p]) => p.bought && key(p.name) === key(entry.name));
        if (purchased) setBought(products, purchased[0], false, false);
        else addLines(products, [entry]);
      }, () => feedback('«' + fields.name + '» afegit a pendents.'),
      {proposal, autoCategory:true, autoQuantity:true});
    };
    const later = element('button', 'Ajorna 7 dies');
    later.setAttribute('aria-label', 'Ajorna ' + fields.name + ' 7 dies');
    later.onclick = () => perform(tab, () => postpone(uid, ownerId, tab, proposal, fields),
      () => feedback('«' + fields.name + '» ajornat una setmana.'));
    add.disabled = later.disabled = busy;
    actions.append(add, later);
    row.append(text, actions);
    return row;
  }));
}

function refreshDate() {
  const currentDay = calendarDay(Date.now());
  if (currentDay !== today) { today = currentDay; renderRecommendations(); }
}
document.addEventListener('visibilitychange', refreshDate);
window.setInterval(refreshDate, 60000);

function controls() {
  for (const node of all('nav button,#content button,#content input,#undo,dialog button,dialog input,dialog textarea,dialog select')) {
    node.disabled = busy;
  }
  $('#active-list').disabled = busy || sharingBusy;
  for (const node of all('#sharing button,#sharing input')) node.disabled = busy || sharingBusy;
}

function render() {
  for (const button of all('[data-tab]')) {
    const section = button.dataset.tab;
    const count = lists[section] ? Object.values(lists[section]).filter(pending).length : '–';
    button.querySelector('.count').textContent = count;
    button.setAttribute('aria-pressed', String(section === tab));
    button.setAttribute('aria-label', labels[section] + (typeof count === 'number' ? ', ' + count + ' pendents' : ''));
  }
  $('#content').hidden = !lists[tab];
  const entries = Object.entries(lists[tab] ?? {}).sort((a,b) => collator.compare(a[1].name,b[1].name));
  const groups = [];
  for (const category of categories[tab]) {
    const rows = entries.filter(([,p]) => pending(p) && p.category === category);
    if (!rows.length) continue;
    const section = element('section', undefined, 'group');
    section.dataset.category = category;
    section.append(element('h3', category), ...rows.map(row));
    groups.push(section);
  }
  $('#pending').replaceChildren(...(groups.length ? groups : [element('p', 'Cap producte pendent.', 'empty-message')]));
  const bought = entries.filter(([,p]) => p.bought);
  $('#purchased-count').textContent = bought.length;
  $('#purchased-list').replaceChildren(...(bought.length ? bought.map(row) : [element('p', 'Encara no hi ha productes comprats.')]));
  const last = deletions.at(-1);
  $('#undo-bar').hidden = !last;
  $('#deleted').textContent = last ? 'Has eliminat «' + last.product.name + '».' : '';
  renderRecommendations();
  controls();
}

function write(section, modify, success, options) {
  return perform(section, allow => change(uid, ownerId, section, products => modify(products, allow), options), success);
}

async function perform(section, operation, success) {
  if (busy || !uid || !lists[section]) return;
  const version = session;
  const report = (text, error = false) => { feedback(text, error); formStatus(text); };
  busy = true;
  controls();
  report('Desant…');
  const timer = setTimeout(() => {
    if (session === version) report('Esperant confirmació de Firestore. Mantén la llista oberta.');
  }, 6000);
  try {
    if (!navigator.onLine) throw new Error('offline');
    let result;
    try {
      result = await operation(false);
    } catch (error) {
      if (session !== version || !(error instanceof Duplicate)) throw error;
      if (!window.confirm(error.message + ' Vols afegir-lo igualment?')) {
        report('S’ha conservat la llista.');
        return;
      }
      result = await operation(true);
    }
    if (session !== version) return;
    feedback('Canvi desat.');
    success?.(result);
  } catch (error) {
    if (session !== version) return;
    const reason = error instanceof ProductError ? error.message :
      error.code === 'permission-denied' ? 'Aquest compte no té permís.' : 'Comprova la connexió i torna-ho a provar.';
    report('No s’ha pogut desar. ' + reason, true);
  } finally {
    clearTimeout(timer);
    if (version === session) {
      busy = false;
      render();
      if ($('#editor').open && !editing) $('#name').focus();
    }
  }
}

for (const button of all('[data-tab]')) button.onclick = () => {
  tab = button.dataset.tab;
  try { localStorage.setItem('marcbook-compra-tab-' + uid, tab); } catch {}
  $('#purchased').open = false;
  render();
};

function catalog() {
  return entriesFor(tab, lists[tab], memory[tab]);
}

function hideSuggestions() {
  $('#suggestions').hidden = true;
  $('#suggestions').replaceChildren();
}

function refreshSuggestions() {
  if (editing || !$('#editor').open) return;
  const entries = catalog();
  const name = $('#name').value;
  const exact = entries.get(key(name));
  if (!manualCategory) $('#category').value = exact?.category ?? 'Altres';
  if (!manualQuantity) $('#quantity').value = exact?.quantity ?? '';
  const matches = suggestions(entries, name);
  const rows = matches.map(product => {
    const row = element('div', undefined, 'suggestion');
    const select = element('button', product.name, 'pick');
    const add = element('button', '+', 'quick-add');
    select.type = add.type = 'button';
    add.setAttribute('aria-label', 'Afegeix ' + product.name);
    select.append(element('small', [product.category, product.quantity].filter(Boolean).join(' · ')));
    const choose = () => {
      $('#name').value = product.name;
      if (!manualQuantity) $('#quantity').value = product.quantity;
      if (!manualCategory) $('#category').value = product.category;
      hideSuggestions();
    };
    select.onclick = () => { choose(); $('#quantity').focus(); };
    add.onclick = () => { choose(); $('#product-form').requestSubmit(); };
    row.append(select, add);
    return row;
  });
  $('#suggestions').replaceChildren(...rows);
  $('#suggestions').hidden = !rows.length;
}
$('#name').oninput = () => refreshSuggestions();
$('#quantity').oninput = () => { manualQuantity = true; };
$('#category').onchange = () => { manualCategory = true; };

function openEditor(record) {
  editing = record;
  manualCategory = manualQuantity = false;
  hideSuggestions();
  $('#remember-quantity').checked = true;
  $('#editor-title').textContent = record ? 'Edita el producte' : 'Afegeix un producte';
  $('#name').value = record?.product.name ?? '';
  $('#quantity').value = record?.product.quantity ?? '';
  $('#category').replaceChildren(...categories[tab].map(c => new Option(c, c)));
  $('#category').value = record?.product.category ?? 'Altres';
  $('#remove').hidden = !record;
  $('#editor').showModal();
  formStatus('');
  $('#name').focus();
}

$('#add').onclick = () => openEditor();
$('#product-form').onsubmit = event => {
  event.preventDefault();
  const fields = {name:$('#name').value.trim(), quantity:$('#quantity').value.trim(), category:$('#category').value};
  if (!fields.name) { formStatus('Escriu el nom del producte.'); $('#name').focus(); return; }
  const id = editing?.id ?? crypto.randomUUID();
  const original = editing?.product;
  write(tab, (products, allow) => saveProduct(products, id, fields, original, allow), () => {
    if (original) { $('#editor').close(); return; }
    $('#name').value = $('#quantity').value = '';
    $('#category').value = 'Altres';
    manualCategory = manualQuantity = false;
    $('#remember-quantity').checked = true;
    hideSuggestions();
    formStatus('«' + fields.name + '» afegit.', true);
  }, {autoCategory:!manualCategory, autoQuantity:!manualQuantity, rememberQuantity:$('#remember-quantity').checked});
};
$('#remove').onclick = () => {
  const {id} = editing;
  const section = tab;
  write(section, products => {
    const product = current(products, id);
    delete products[id];
    return product;
  }, product => {
    deletions.push({tab:section, id, product});
    $('#editor').close();
  });
};
$('#undo').onclick = () => {
  const last = deletions.at(-1);
  write(last.tab, (products, allow) => restore(products, last, allow), () => {
    deletions.pop();
    feedback('Producte recuperat a ' + labels[last.tab] + '.');
  }, {undo:true});
};

$('#paste').onclick = () => {
  $('#lines').value = '';
  $('#paste-hint').textContent = 'S’afegiran a ' + labels[tab] + '. Els productes coneguts recuperen la categoria i la quantitat. Els nous van a Altres. Se saltaran els repetits.';
  $('#importer').showModal();
  formStatus('');
  $('#lines').focus();
};
$('#paste-form').onsubmit = event => {
  event.preventDefault();
  const names = $('#lines').value.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
  if (!names.length) { formStatus('Escriu almenys un producte.'); return; }
  if (names.some(name => name.length > 200)) { formStatus('Cada nom pot tenir fins a 200 caràcters.'); return; }
  const entries = names.map(name => ({name, id:crypto.randomUUID()}));
  write(tab, products => addLines(products, entries), added => {
    $('#importer').close();
    feedback('Productes afegits: ' + added + '. Repetits omesos: ' + (names.length - added) + '.');
  }, {autoCategory:true, autoQuantity:true});
};

for (const button of all('[data-close]')) button.onclick = () => button.closest('dialog').close();
for (const dialog of all('dialog')) dialog.oncancel = event => { if (busy) event.preventDefault(); };
$('#login').onclick = async () => {
  $('#login').disabled = true;
  try { await login(); }
  catch { feedback('No s’ha pogut entrar. Comprova la connexió i permet la finestra de Google.', true); }
  finally { $('#login').disabled = false; }
};
$('#logout').onclick = async () => {
  try { await logout(); }
  catch { feedback('No s’ha pogut tancar la sessió. Torna-ho a provar.', true); }
};

function showSharing() {
  const options = [new Option('La meva llista', uid)];
  for (const invite of invitations) options.push(new Option('Llista de ' + invite.email, invite.id));
  $('#active-list').replaceChildren(...options);
  $('#active-list').value = ownerId ?? uid;
  $('#choose-list').hidden = !invitations.length;
  $('#sharing').hidden = !uid || ownerId !== uid;
  $('#share-form').hidden = guestEmail !== '';
  $('#shared-with').hidden = !guestEmail;
  $('#guest-label').textContent = guestEmail ? 'Comparteixes la llista amb ' + guestEmail + '.' : '';
  controls();
}

function openList(id) {
  const version = ++session;
  for (const stop of subscriptions) stop();
  subscriptions = [];
  ownerId = id;
  lists = {};
  memory = {};
  patterns = {};
  recommendationErrors.clear();
  hideSuggestions();
  deletions = [];
  busy = false;
  editing = null;
  for (const dialog of all('dialog')) { dialog.close(); dialog.querySelector('form').reset(); }
  $('#purchased').open = $('#sharing').open = false;
  feedback(id ? 'Carregant la llista…' : '');
  showSharing();
  render();
  if (!id) return;
  for (const section of tabs) {
    subscriptions.push(watchPatterns(uid, id, section, loaded => {
      if (session !== version) return;
      patterns[section] = loaded;
      if (tab === section) renderRecommendations();
    }, () => {
      if (session !== version) return;
      recommendationErrors.add(section);
      renderRecommendations();
    }));
    subscriptions.push(watchMemory(uid, id, section, entries => {
      if (session !== version) return;
      memory[section] = entries;
      if (tab === section) {
        renderRecommendations();
        if (!busy) refreshSuggestions();
      }
    }, () => {
      if (session !== version) return;
      delete memory[section];
      recommendationErrors.add(section);
      renderRecommendations();
      hideSuggestions();
      feedback('No s’ha pogut carregar la memòria dels productes. Recarrega la llista.', true);
    }));
    subscriptions.push(watch(uid, id, section, (products, fromCache) => {
      if (session !== version || (fromCache && !lists[section])) return;
      const loading = !lists[section];
      lists[section] = products;
      if (loading && tabs.every(t => lists[t])) feedback('');
      render();
    }, error => {
      if (session !== version) return;
      if (error.code === 'permission-denied' && id !== uid) {
        returnToOwn();
        return;
      }
      delete lists[section];
      if (section === tab) for (const dialog of all('dialog[open]')) dialog.close();
      render();
      feedback('No s’ha pogut carregar ' + labels[section] + '. Comprova el compte i la connexió i recarrega la pàgina.', true);
    }));
  }
}

function rememberList(id) {
  try { localStorage.setItem('marcbook-compra-llista-' + uid, id); } catch {}
}

function returnToOwn() {
  rememberList(uid);
  openList(uid);
  $('#list-notice').textContent = 'La llista compartida ja no està disponible. Tens oberta la teva llista.';
}

$('#active-list').onchange = event => {
  const id = event.target.value;
  rememberList(id);
  $('#list-notice').textContent = '';
  openList(id);
};

async function updateGuest(email) {
  if (!account || uid !== ownerId || sharingBusy || guestEmail === undefined) return;
  const user = account;
  sharingBusy = true;
  controls();
  $('#share-status').textContent = 'Desant el permís…';
  try {
    await setGuest(user, guestEmail, email);
    if (account !== user) return;
    $('#guest-email').value = '';
    $('#share-status').textContent = email ? 'Accés activat.' : 'Accés retirat.';
  } catch (error) {
    if (account === user) $('#share-status').textContent = error instanceof ProductError ? error.message :
      'No s’ha pogut desar el permís. Comprova la connexió i torna-ho a provar.';
  } finally {
    if (account === user) { sharingBusy = false; controls(); }
  }
}

$('#share-form').onsubmit = event => {
  event.preventDefault();
  const email = $('#guest-email').value.trim().toLowerCase();
  if (email === account?.email.toLowerCase()) {
    $('#share-status').textContent = 'Escriu el correu del compte de la teva parella.';
    return;
  }
  updateGuest(email);
};
$('#revoke').onclick = () => updateGuest('');
$('#copy-link').onclick = async () => {
  const url = new URL('./', location.href).href;
  const user = account;
  try {
    await navigator.clipboard.writeText(url);
    if (account === user) $('#share-status').textContent = 'Enllaç copiat. Ja el pots passar a la teva parella.';
  } catch {
    if (account === user) $('#share-status').textContent = 'Enllaç per compartir: ' + url;
  }
};

observeAccount(user => {
  stopSharing?.();
  account = user;
  uid = user?.uid;
  invitations = [];
  guestEmail = undefined;
  sharingBusy = false;
  $('#share-status').textContent = $('#list-notice').textContent = $('#guest-email').value = '';
  tab = 'menjar';
  let preferred = uid;
  try {
    if (localStorage.getItem('marcbook-compra-tab-' + uid) === 'llar') tab = 'llar';
    preferred = localStorage.getItem('marcbook-compra-llista-' + uid) || uid;
  } catch {}
  $('#login').disabled = false;
  $('#workspace').hidden = $('#logout').hidden = !user;
  $('#access').hidden = Boolean(user);
  $('#account').textContent = user?.email ?? '';
  openList(preferred === uid ? uid : null);
  if (!user) return;
  stopSharing = watchSharing(user, email => {
    if (account !== user) return;
    guestEmail = email;
    showSharing();
  }, incoming => {
    if (account !== user) return;
    invitations = incoming;
    const selected = ownerId || preferred;
    if (selected !== uid && !incoming.some(entry => entry.id === selected)) returnToOwn();
    else if (!ownerId) openList(selected);
    else showSharing();
  }, source => {
    if (account !== user) return;
    if (source === 'own') {
      guestEmail = undefined;
      $('#share-status').textContent = 'No s’ha pogut consultar el permís. Recarrega la pàgina.';
    } else {
      invitations = [];
      if (ownerId !== uid) openList(uid);
      $('#list-notice').textContent = 'No s’han pogut consultar les llistes compartides. Recarrega la pàgina.';
    }
    showSharing();
  });
});
