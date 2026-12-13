import {storeName,storeKey} from './stores.js?v=36';
import {prepareCardPhoto} from './card-photo.js?v=35';

const $ = id => document.getElementById(id);
export function loyaltyViews({state,save}) {
  const dialog = $('loyalty-dialog'),input = $('loyalty-store'),file = $('loyalty-file');
  let working = false,generation = 0,requested = '',message = '',failed = false;
  const selected = () => storeName(input.value);
  const cardFor = store => state().cards?.find(card=>storeKey(card.store) === storeKey(store));
  function collapse() {
    dialog.classList.remove('card-expanded');
    $('loyalty-photo').setAttribute('aria-label','Amplia la foto de la targeta');
    $('loyalty-photo').setAttribute('aria-pressed','false');
  }

  function open(store) {
    if (working || !state().account) return;
    requested = '';
    input.value = storeName(store || state().activeStore || state().cards?.[0]?.store || state().stores[0] || '');
    message = ''; failed = false;
    collapse();
    render();
    if (!dialog.open) dialog.showModal();
    $('loyalty-close').focus();
  }
  function openMarket() {
    requested = state().activeStore;
    render();
  }
  function render() {
    const data = state(),store = selected(),card = store && cardFor(store);
    $('loyalty').hidden = !data.account;
    $('loyalty').disabled = working;
    const names = [...new Map([...data.stores,...(data.cards ?? []).map(c=>c.store)].map(s=>[storeKey(s),storeName(s)])).values()].sort((a,b)=>a.localeCompare(b,'ca'));
    const list = $('loyalty-stores');
    const signature = JSON.stringify(names);
    if (list.dataset.names !== signature) { list.replaceChildren(...names.map(s=>new Option(s,s))); list.dataset.names = signature; }
    const entry = $('market-card');
    entry.hidden = !data.account || !data.activeStore;
    entry.textContent = (cardFor(data.activeStore || '') ? '▤ Targeta de ' : '+ Targeta de ') + data.activeStore;
    entry.disabled = working;
    entry.dataset.unavailable = String(working);
    const image = $('loyalty-image');
    $('loyalty-photo').hidden = !card;
    if (card) {
      if (image.getAttribute('src') !== card.photo) image.src = card.photo;
      image.alt = 'Targeta de fidelització de ' + store;
    } else image.removeAttribute('src');
    $('loyalty-upload').textContent = card ? 'Canvia la foto' : '+ Afegeix una foto';
    $('loyalty-delete').hidden = !card;
    input.disabled = working;
    $('loyalty-close').disabled = working;
    for (const id of ['loyalty-upload','loyalty-delete','loyalty-file']) {
      const disabled = working || data.locked || !data.writable || !store;
      $(id).dataset.unavailable = String(disabled); $(id).disabled = disabled;
    }
    for (const id of ['loyalty-store','loyalty-close']) $(id).dataset.unavailable = String(working);
    $('loyalty-status').textContent = message || data.notice || (!data.cards ? 'Carregant les targetes…' : !store ? 'Tria un supermercat.' : !card ? 'Encara no heu desat cap targeta d’aquest supermercat.' : 'Toca la foto per ampliar-la.');
    $('loyalty-status').classList.toggle('error',failed);
    $('loyalty-status').classList.toggle('success',Boolean(message && !working && !failed));
    if (requested && data.cards) {
      const wanted = requested; requested = '';
      if (cardFor(wanted)) open(wanted);
    }
  }
  async function mutate(photo,store,original,version) {
    const notice = await save(store,original,photo);
    if (generation !== version) return;
    message = notice || (photo === null ? 'Targeta eliminada.' : 'Foto desada i compartida.');
  }
  $('loyalty').onclick = () => open();
  $('market-card').onclick = () => open(state().activeStore);
  $('loyalty-close').onclick = () => dialog.close();
  input.onchange = () => { input.value = selected(); message = ''; failed = false; collapse(); render(); };
  input.oninput = () => { message = ''; failed = false; render(); };
  $('loyalty-upload').onclick = () => file.click();
  file.onchange = async () => {
    const chosen = file.files[0],store = selected(),original = cardFor(store),version = generation;
    if (!chosen || working) return;
    if (!state().writable) { file.value = ''; failed = true; message = 'Cal connexió per desar una foto. Torna-ho a provar quan en tinguis.'; render(); return; }
    working = true; failed = false; message = 'Preparant i desant la foto…'; render();
    try {
      const photo = await prepareCardPhoto(chosen);
      if (generation === version) await mutate(photo,store,original,version);
    } catch (error) { if (generation === version) { failed = true; message = !error.code && error.message || 'No s’ha pogut desar la foto. Comprova la connexió i torna-ho a provar.'; } }
    finally { if (generation === version) { working = false; file.value = ''; render(); } }
  };
  $('loyalty-delete').onclick = async () => {
    const store = selected(),original = cardFor(store),version = generation;
    if (!original || working || !state().writable || !window.confirm('Vols eliminar la targeta de ' + store + '?')) return;
    working = true; failed = false; message = 'Eliminant la targeta…'; render();
    try { await mutate(null,store,original,version); }
    catch (error) { if (generation === version) { failed = true; message = !error.code && error.message || 'No s’ha pogut eliminar la targeta. Torna-ho a provar.'; } }
    finally { if (generation === version) { working = false; render(); } }
  };
  $('loyalty-photo').onclick = () => {
    const expanded = dialog.classList.toggle('card-expanded');
    $('loyalty-photo').setAttribute('aria-label',expanded ? 'Redueix la foto de la targeta' : 'Amplia la foto de la targeta');
    $('loyalty-photo').setAttribute('aria-pressed',String(expanded));
  };
  dialog.addEventListener('cancel',event=>{ if (working) event.preventDefault(); });
  return {render,openMarket,reset() {
    generation++; working = false; requested = ''; message = ''; failed = false; input.value = ''; file.value = ''; collapse();
    $('loyalty-image').removeAttribute('src'); dialog.close();
  }};
}
