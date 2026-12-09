import { initDailyPush } from './daily-push.js';
import { initAgenda } from './agenda.js?v=2';
import { defaultLabels, categoryLabel, categoryEntries } from './categories.js';
import { fallback } from './model.js';
import { observeAccount, login, logout, watchTasks, addTask, editTask, removeTask, changeCategory } from './firebase.js';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
let menu = 'personal';
try { if (localStorage.getItem('marcbook-tasques-menu') === 'feina') menu = 'feina'; } catch {}
let done = false;
let uid, unsubscribe, editing, original, tasks = [], ready = false, busy = false;
let labels = {personal:defaultLabels('personal'), feina:defaultLabels('feina')};
let categoryId;
let actionId = 0;
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function feedback(text, error = false) {
  $('#feedback').textContent = text;
  $('#feedback').classList.toggle('error', error);
}
const agenda = initAgenda(render);
const dailyPush = initDailyPush($('#daily-push'), feedback);
const badgeSupported = (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches)
  && typeof navigator.setAppBadge === 'function' && typeof window.Notification?.requestPermission === 'function';
const badgeButton = $('#enable-badge');
async function refreshBadge() {
  if (!badgeSupported) return;
  const allowed = Notification.permission === 'granted';
  badgeButton.hidden = !ready || allowed;
  if (!allowed || (uid && !ready)) return;
  const pending = tasks.filter(task => !task.done).length;
  try {
    await navigator.setAppBadge(pending); // Zero clears the Home Screen badge.
  } catch {
    if (ready) feedback('No s’ha pogut actualitzar el globus de la icona.', true);
  }
}
badgeButton.onclick = async () => {
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') await refreshBadge();
    else feedback(permission === 'denied'
      ? 'Pots activar els globus als ajustos de notificacions de Les meves tasques.'
      : 'Torna a tocar el botó quan vulguis activar el globus.');
  } catch {
    feedback('No s’ha pogut demanar permís per mostrar el globus.', true);
  }
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { agenda.refresh(); refreshBadge(); }
});
function syncControls() {
  $('#reload').disabled = busy;
  for (const b of all('[data-menu]')) b.setAttribute('aria-pressed', String(b.dataset.menu === menu));
  for (const b of all('[data-done]')) b.setAttribute('aria-pressed', String(b.dataset.done === String(done)));
  for (const b of all('#add,#categories-open,.check input,.edit')) b.disabled = !ready || busy;
}

function render() {
  const list = $('#list');
  list.replaceChildren();
  if (!uid || !ready) { syncControls(); return; }
  const inMenu = tasks.filter(t => t.menu === menu && t.done === done);
  agenda.markDates(inMenu);
  const visible = agenda.selected ? inMenu.filter(t => t.due === agenda.selected) : inMenu;
  for (const [, cat] of categoryEntries(labels[menu])) {
    const group = visible.filter(t => categoryLabel(labels[menu], t.category) === cat);
    if (!group.length) continue;
    const section = element('section', undefined, 'group');
    section.append(element('h3', cat));
    group.sort((a,b) => (a.due || '9999').localeCompare(b.due || '9999') ||
      (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0) ||
      (a.position || 0) - (b.position || 0) || a.id.localeCompare(b.id));
    for (const task of group) {
      const row = element('div', undefined, task.done ? 'row done' : 'row');
      const label = element('label', undefined, 'check');
      const check = element('input');
      check.type = 'checkbox';
      check.checked = task.done;
      check.setAttribute('aria-label', (task.done ? 'Reobre ' : 'Marca com a feta ') + task.title);
      check.onchange = () => act(() => editTask(uid, task.id, {done:!task.done}), task.done ? 'Tasca reoberta.' : 'Tasca marcada com a feta.');
      label.append(check);
      const text = element('div', undefined, 'task-text');
      text.append(element('span', task.title, 'task-name'));
      if (task.due) {
        const time = element('time', 'Límit · ' + task.due.split('-').reverse().join('/'));
        time.dateTime = task.due;
        text.append(time);
      }
      const edit = element('button', 'Edita', 'edit');
      edit.setAttribute('aria-label', 'Edita ' + task.title);
      edit.onclick = () => openEditor(task);
      row.append(label, text, edit);
      section.append(row);
    }
    list.append(section);
  }
  if (!visible.length) {
    const box = element('div', undefined, 'empty');
    box.append(element('h2', done ? 'Cap tasca feta' : 'Cap tasca pendent'),
      element('p', agenda.selected ? 'Per veure les tasques de qualsevol data, toca Tots els dies.' : done ? 'Les tasques que marquis apareixeran aquí.' : 'Afegeix una tasca amb el botó +.'));
    list.append(box);
  }
  syncControls();
}
for (const b of all('[data-menu]')) b.onclick = () => {
  menu = b.dataset.menu;
  try { localStorage.setItem('marcbook-tasques-menu', menu); } catch {}
  done = false;
  render();
};
for (const b of all('[data-done]')) b.onclick = () => { done = b.dataset.done === 'true'; render(); };

function openEditor(task) {
  editing = task?.id;
  original = task;
  $('#editor-title').textContent = editing ? 'Edita la tasca' : 'Nova tasca';
  $('#title').value = task?.title || '';
  $('#due').value = task?.due ?? agenda.selected;
  $('#category').replaceChildren(...categoryEntries(labels[menu]).map(([id, name]) => new Option(name, id)));
  $('#category').value = Object.hasOwn(labels[menu], task?.category) ? task.category : fallback;
  $('#remove').hidden = !editing;
  $('#editor .form-status').textContent = '';
  $('#editor').showModal();
  $('#title').focus();
}
$('#add').onclick = () => openEditor();
function formStatus(text) {
  const status = $('dialog[open] .form-status');
  if (status) status.textContent = text;
}
function message(error) {
  if (error.code === 'permission-denied') return 'Aquest compte no té accés. Entra amb el compte de Google autoritzat.';
  return 'Comprova la connexió i torna-ho a provar.';
}
async function act(write, success, closeAfter = false) {
  if (!uid || !ready || busy) return;
  if (!navigator.onLine) {
    const msg = 'No s’ha pogut desar. Torna-ho a provar quan tinguis connexió.';
    feedback(msg, true); formStatus(msg); render(); return;
  }
  const id = ++actionId;
  busy = true;
  const dialog = $('dialog[open]');
  const fields = dialog ? [...dialog.querySelectorAll('button,input,select,textarea')] : [];
  fields.forEach(f => f.disabled = true);
  syncControls();
  feedback('Desant…'); formStatus('Desant…');
  const timer = setTimeout(() => {
    if (id !== actionId) return;
    const msg = 'Canvi pendent de confirmació. Mantén la pàgina oberta fins que es recuperi la connexió.';
    feedback(msg); formStatus(msg);
  }, 6500);
  try {
    await write();
    if (id !== actionId) return;
    if (dialog?.id === 'categories' && !closeAfter) { formStatus(success); renderCategories(); $('#category-name').value = ''; categoryId = null; }
    else dialog?.close();
    feedback(success);
  } catch (error) {
    if (id !== actionId) return;
    const msg = 'No s’ha pogut desar. ' + (error.code ? message(error) : error.message);
    feedback(msg, true); formStatus(msg);
  } finally {
    clearTimeout(timer);
    if (id === actionId) {
      fields.forEach(f => f.disabled = false);
      busy = false;
      if ($('#categories').open) renderCategories();
      render();
    }
  }
}
$('#task-form').onsubmit = e => {
  e.preventDefault();
  const title = $('#title').value.trim();
  if (!title) { formStatus('Escriu un títol.'); $('#title').focus(); return; }
  const fields = {title, category:$('#category').value, due:$('#due').value};
  if (!editing) { act(() => addTask(uid, {...fields, menu}), 'Tasca afegida.'); return; }
  const changes = Object.fromEntries(Object.entries(fields).filter(([k,v]) => original[k] !== v));
  if (!Object.keys(changes).length) { $('#editor').close(); return; }
  act(() => editTask(uid, editing, changes), 'Canvis desats.');
};
$('#remove').onclick = () => {
  if (editing && window.confirm('Vols eliminar «' + original.title + '»?')) act(() => removeTask(uid, editing), 'Tasca eliminada.');
};
for (const b of all('[data-close]')) b.onclick = () => b.closest('dialog').close();
for (const d of all('dialog')) d.oncancel = e => { if (busy) e.preventDefault(); };

function renderCategories() {
  $('#categories-title').textContent = 'Categories · ' + (menu === 'personal' ? 'Vida personal' : 'Feina');
  $('#category-list').replaceChildren(...Object.entries(labels[menu]).map(([id, name]) => {
    const row = element('div', undefined, 'category-row');
    const rename = element('button', name, 'category-rename');
    rename.type = 'button';
    rename.disabled = busy;
    rename.setAttribute('aria-label', 'Reanomena ' + name);
    rename.onclick = () => { categoryId = id; $('#category-name').value = name; $('#category-name').focus(); };
    const remove = element('button', 'Elimina', 'text-button danger');
    remove.type = 'button';
    remove.disabled = busy;
    remove.setAttribute('aria-label', 'Elimina la categoria ' + name);
    remove.onclick = () => {
      if (confirm('Vols eliminar «' + name + '»? Les seves tasques passaran a Per classificar.'))
        act(() => changeCategory(uid, menu, id, null), 'Categoria eliminada. Les tasques són a Per classificar.');
    };
    row.append(rename, remove);
    return row;
  }));
}
$('#categories-open').onclick = () => {
  categoryId = null;
  $('#category-name').value = '';
  $('#categories .form-status').textContent = '';
  renderCategories();
  $('#categories').showModal();
};
$('#new-category').onclick = () => { categoryId = null; $('#category-name').value = ''; $('#category-name').focus(); };
$('#categories-form').onsubmit = event => {
  event.preventDefault();
  const name = $('#category-name').value.trim().normalize('NFC');
  if (busy) return;
  if (!name) {
    $('#categories').close();
    feedback('Categories desades.');
    return;
  }
  const creating = !categoryId;
  const id = categoryId || 'cat-' + crypto.randomUUID();
  act(() => changeCategory(uid, menu, id, name, creating), categoryId ? 'Categoria reanomenada.' : 'Categoria afegida.', true);
};

$('#login').onclick = async () => {
  $('#login').disabled = true;
  try { await login(); }
  catch (error) { feedback(error.code === 'auth/popup-closed-by-user' ? 'S’ha tancat l’inici de sessió.' : 'No s’ha pogut entrar. Permet la finestra de Google i comprova la connexió.', true); }
  finally { $('#login').disabled = false; }
};
$('#logout').onclick = async () => {
  try { await dailyPush.beforeLogout(); await logout(); }
  catch { feedback('No s’ha pogut tancar la sessió. Torna-ho a provar.', true); }
};
observeAccount(user => {
  unsubscribe?.();
  dailyPush.reset();
  agenda.reset();
  const current = uid = user?.uid;
  labels = {personal:defaultLabels('personal'), feina:defaultLabels('feina')};
  actionId++; busy = false; ready = false; done = false; tasks = []; original = null; editing = null;
  for (const d of all('dialog')) { d.close(); d.querySelector('form').reset(); }
  for (const field of all('dialog input,dialog select,dialog textarea,dialog button')) field.disabled = false;
  $('#login').disabled = false;
  $('#workspace').hidden = $('#logout').hidden = !user;
  $('#access').hidden = Boolean(user);
  $('#account').textContent = user?.email || '';
  feedback(user ? 'Carregant les tasques…' : '');
  refreshBadge();
  render();
  if (!user) return;
  unsubscribe = watchTasks(uid, (rows, metadata, savedLabels) => {
    if (uid !== current) return;
    if (!ready && metadata.fromCache) {
      feedback('Esperant la connexió amb el servidor…');
      return;
    }
    if (!ready) { feedback(''); dailyPush.prepare(uid); }
    labels = savedLabels;
    if ($('#categories').open) renderCategories();
    ready = true; tasks = rows; render(); refreshBadge();
  }, error => {
    if (uid !== current) return;
    ready = false; tasks = []; agenda.reset(); badgeButton.hidden = true; dailyPush.reset();
    if (badgeSupported) navigator.setAppBadge(0).catch(() => {});
    for (const d of all('dialog[open]')) d.close();
    render(); feedback('No s’han pogut carregar les tasques. ' + message(error), true);
  });
});
