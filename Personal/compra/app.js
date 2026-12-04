import { observeAccount, login, logout } from '../tasques/firebase.js';
import { categories, change, watch, current, saveProduct, setBought, addLines, restore, Duplicate, ProductError } from './shopping.js';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const tabs = Object.keys(categories);
const labels = {menjar:'Menjar', llar:'Neteja i llar'};
let tab = 'menjar';
let uid, session = 0, busy = false, editing, lists = {}, subscriptions = [], deletions = [];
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

function controls() {
  for (const node of all('#workspace button,#workspace input,#undo,dialog button,dialog input,dialog textarea,dialog select')) {
    node.disabled = busy;
  }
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
  controls();
}

async function write(section, modify, success) {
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
      result = await change(uid, section, products => modify(products, false));
    } catch (error) {
      if (session !== version || !(error instanceof Duplicate)) throw error;
      if (!window.confirm(error.message + ' Vols afegir-lo igualment?')) {
        report('S’ha conservat la llista.');
        return;
      }
      result = await change(uid, section, products => modify(products, true));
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

function openEditor(record) {
  editing = record;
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
    formStatus('«' + fields.name + '» afegit.', true);
  });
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
  });
};

$('#paste').onclick = () => {
  $('#lines').value = '';
  $('#paste-hint').textContent = 'S’afegiran a ' + labels[tab] + ', dins d’Altres. Se saltaran els noms repetits o ja pendents.';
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
  });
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

observeAccount(user => {
  const version = ++session;
  for (const stop of subscriptions) stop();
  subscriptions = [];
  uid = user?.uid;
  lists = {};
  deletions = [];
  busy = false;
  editing = null;
  tab = 'menjar';
  try { if (localStorage.getItem('marcbook-compra-tab-' + uid) === 'llar') tab = 'llar'; } catch {}
  for (const dialog of all('dialog')) { dialog.close(); dialog.querySelector('form').reset(); }
  $('#purchased').open = false;
  $('#login').disabled = false;
  $('#workspace').hidden = $('#logout').hidden = !user;
  $('#access').hidden = Boolean(user);
  $('#account').textContent = user?.email ?? '';
  feedback(user ? 'Carregant la llista…' : '');
  render();
  if (!user) return;
  for (const section of tabs) {
    subscriptions.push(watch(uid, section, (products, fromCache) => {
      if (session !== version || (fromCache && !lists[section])) return;
      const loading = !lists[section];
      lists[section] = products;
      if (loading && tabs.every(t => lists[t])) feedback('');
      render();
    }, () => {
      if (session !== version) return;
      delete lists[section];
      if (section === tab) for (const dialog of all('dialog[open]')) dialog.close();
      render();
      feedback('No s’ha pogut carregar ' + labels[section] + '. Comprova el compte i la connexió i recarrega la pàgina.', true);
    }));
  }
});
