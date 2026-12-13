import {purchaseTotal,purchaseDates,latestCycle,stockReviewDay} from './stock-review.js?v=24';
import {compareOffers,unitRate} from './prices.js?v=36';
import {storeLogo,storeSymbol,storeName,storeKey,unifyOffers} from './stores.js?v=36';
import {loyaltyViews} from './loyalty.js?v=36';
import {watchCards,changeCard} from './loyalty-store.js?v=36';
import {observeActivity} from './activity.js?v=35';
import {recordVisit, availabilityByStore} from './availability.js?v=36';
import {priceViews} from './price-views.js?v=38';
import {productViews} from './product-view.js?v=36';
import {recipeViews} from './recipe-views.js?v=24';
import {recipeOrigin} from './recipes.js?v=24';
import { observeAccount, login, logout } from './firebase.js?v=26';
import { categories, entriesFor, suggestions, key } from './catalog.js?v=11';
import { calendarDay, dueProducts, favoriteProducts } from './recommendations.js?v=23';
import { answerStockReview, saveVisit, watchOffers, changeOffer, migratedTrip, editCatalog, setFavorite, change, watch, watchMemory, watchPatterns, postpone, watchSharing, setGuest, current, saveProduct, setBought, addLines, restore, Duplicate, ProductError, watchRecipes, saveRecipe, deleteRecipe, setInStock, cancelRecipe, applyRecipe, cookRecipe } from './shopping.js?v=36';

import { writeRecipeDraft, saveCardsSnapshot, saveOffersSnapshot, saveRecipesSnapshot, readTrip, saveCatalogSnapshot, savePatternSnapshot, saveSnapshot, queueChange, finishChange, forgetTrip, transferPending, tripOwners, projectChanges } from './trip.js?v=35';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const tabs = Object.keys(categories);
const labels = {menjar:'Menjar', llar:'Neteja i llar'};
let memory = {}, manualCategory = false, manualQuantity = false;
let editingCatalog;
let patterns = {}, recommendationErrors = new Set();
let today = calendarDay(Date.now());
let tab = 'menjar';
let uid, session = 0, busy = false, editing, lists = {}, subscriptions = [], deletions = [];
let undoTimer;
let membershipsReady = false;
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

let trip, serverLists = {}, confirmed = new Set(), writingLocal = false;
let storageFailed = false, syncing = false, retryTimer, syncMessage = '';
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('marcbook-compra-trip') : null;
const offlineFor = section => !navigator.onLine || !confirmed.has(section);
const queueFor = section => offlineFor(section) || Boolean(trip?.pending.length);
const canReplay = () => navigator.onLine && trip?.pending.length && confirmed.has(trip.pending[0].section);

let liveOffers, offerError = false, visitId;
let liveCards,cardError = false;
function storeObservations() {
  const observations = new Map();
  for (const section of tabs) {
    for (const product of catalog(section).values()) {
      if (product.availability?.length) {
        const id = key(product.name);
        observations.set(id,[...(observations.get(id) || []),...product.availability]);
      }
    }
  }
  return new Map([...observations].map(([id,history]) => [id,availabilityByStore(history)]));
}
function currentOffers() {
  const saved = liveOffers ?? trip?.offers;
  if (!saved) return;
  const offers = unifyOffers(saved);
  for (const action of trip?.pending ?? []) {
    if (action.type === 'catalog' && action.original && action.fields) {
      for (let i = 0; i < offers.length; i++) {
        if (key(offers[i].product) === key(action.original.name)) offers[i] = {...offers[i], product:action.fields.name};
      }
    }
    if (action.type !== 'price') continue;
    const offer = {...action.fields,store:storeName(action.fields.store),updatedAt:action.at};
    const index = offers.findIndex(o => key(o.product) === key(offer.product) && storeKey(o.store) === storeKey(offer.store));
    if (index < 0) offers.push(offer);
    else offers[index] = offer;
  }
  return offers;
}

const loyalty = loyaltyViews({
  state() {
    const cards = cardError ? undefined : liveCards ?? trip?.cards;
    return {account:Boolean(uid && ownerId),cards,
      stores:[...(currentOffers() ?? []).map(o=>o.store),...[...storeObservations().values()].flat().map(o=>o.store)],
      activeStore:document.body.classList.contains('market-mode') ? $('#market-store').value : '',
      writable:navigator.onLine && Boolean(liveCards) && !cardError && !busy && !writingLocal,
      locked:busy || writingLocal,
      notice:cardError ? 'No s’han pogut carregar les targetes. Comprova la connexió i recarrega.' : !navigator.onLine ? 'Sense cobertura. Pots consultar les targetes desades en aquest dispositiu.' : ''};
  },
  async save(store,original,photo) {
    const version = session,user = uid,owner = ownerId;
    const result = await changeCard(user,owner,store,original,photo);
    if (version !== session) return;
    liveCards = (liveCards ?? trip?.cards ?? []).filter(card=>storeKey(card.store) !== storeKey(store));
    if (result) liveCards.push(result);
    cardError = false;
    loyalty.render();
    try { await saveCardsSnapshot(user,owner,liveCards); }
    catch { return 'La targeta s’ha desat, però no s’ha pogut preparar per consultar-la sense cobertura.'; }
  }
});

const prices = priceViews({
  state() {
    const offers = currentOffers();
    const online = navigator.onLine && confirmed.size > 0;
    const writable = online && Boolean(liveOffers) && !offerError && !busy && !writingLocal && !trip?.pending.some(a => a.type === 'price');
    let notice = '';
    if (offerError) notice = 'No s’han pogut carregar els preus. Comprova la connexió i recarrega la pàgina.';
    else if (!navigator.onLine) notice = offers ? 'Sense cobertura. Veus els últims preus desats al dispositiu.' : 'Obre la llista amb connexió per carregar els preus.';
    else if (!offers || !tabs.every(t => lists[t])) notice = 'Carregant les dades de compra…';
    return {lists, observations:storeObservations(), offers:offerError ? [] : offers ?? [], ready:Boolean(offers) && !offerError, writable, marketWritable:Boolean(offers) && !offerError && !busy && !writingLocal, notice, locked:busy || writingLocal};
  },
  names:() => tabs.flatMap(t => [...catalog(t).values()].map(p => p.name)),
  findProduct(name) {
    for (const section of tabs) {
      const product = catalog(section).get(key(name));
      if (product) return {section,product};
    }
  },
  addProduct(name) {
    for (const section of tabs) {
      const product = catalog(section).get(key(name));
      if (product) return addFromCatalog(product, true, section);
    }
  },
  save(original, fields, market, newSection) {
    const section = tabs.find(t => confirmed.has(t)) ?? tabs.find(t => lists[t]);
    const saved = () => {
      if (market) rememberStore(fields.store);
      $('#price-editor').close();
    };
    const area = market && tabs.find(t => catalog(t).has(key(fields.product)));
    const sighting = area && makeSighting(area,catalog(area).get(key(fields.product)),true);
    const local = market ? () => storeAction({type:'price',section,original,fields,sighting,at:Date.now()},saved) : undefined;
    if (local && queueFor(section)) return local();
    if (!section || !navigator.onLine) { formStatus('Cal connexió per desar un preu.'); return; }
    perform(section, () => changeOffer(uid, ownerId, original, fields, false, newSection, sighting), saved, local);
  },
  check:({section,id,product}) => toggleProduct(section, id, product)
});

let liveRecipes, recipeLoadError = false;
function kitchenState() {
  let recipes = liveRecipes ?? trip?.recipes;
  for (const action of trip?.pending ?? []) {
    if (!recipes || action.type !== 'catalog' || !action.original || !action.fields || action.original.name === action.fields.name) continue;
    recipes = recipes.map(recipe => ({...recipe, ingredients:recipe.ingredients.map(ingredient =>
      ingredient.section === action.section && key(ingredient.name) === key(action.original.name)
        ? {...ingredient, name:action.fields.name} : ingredient)}));
  }
  const ready = !recipeLoadError && Boolean(recipes && lists.menjar && (memory.menjar ?? trip?.catalog?.menjar));
  const writable = ready && navigator.onLine && Boolean(liveRecipes && memory.menjar) && confirmed.has('menjar') && !trip?.pending.length && !busy && !writingLocal;
  let notice = '';
  if (recipeLoadError) notice = 'No s’han pogut carregar les receptes. Recarrega la pàgina amb connexió.';
  else if (!navigator.onLine) notice = ready ? 'Sense cobertura. Pots consultar les receptes i el rebost desats. Per fer-hi canvis cal connexió.' : 'Obre la cuina amb connexió una primera vegada.';
  else if (!ready) notice = 'Carregant la cuina compartida…';
  else if (trip?.pending.length) notice = 'Esperant que se sincronitzin els canvis de la compra…';
  else if (!writable && !busy && !writingLocal) notice = 'Esperant confirmació de la connexió amb la llar…';
  return {recipes:recipes ?? [], drafts:trip?.recipeDrafts ?? {}, catalog:tabs.flatMap(section => [...catalog(section).values()].map(p => ({...p,section}))), products:lists, ready, writable, notice};
}

const kitchenAction = operation => async (...args) => {
  if (!ownerId || !kitchenState().writable) throw new Error('Espera que la cuina estigui sincronitzada i torna-ho a provar.');
  try {
    return await operation(uid, ownerId, ...args);
  } catch (error) {
    if (error instanceof ProductError) throw error;
    throw new Error(error.code === 'permission-denied' ? 'Aquest compte no té permís per desar aquest canvi.' : 'No s’ha pogut desar el canvi. Comprova la connexió i torna-ho a provar.');
  }
};
const kitchen = recipeViews({
  openProduct:entry => finder.open(entry),
  onResult(message) {
    if ($('#product-browser').open) $('#lookup-recipe-message').textContent = message;
  },
  async storeDraft(id, draft) {
    const version = session, user = uid, owner = ownerId;
    if (!user || !owner) throw new Error('Obre la llar per desar l’esborrany.');
    const updated = await writeRecipeDraft(user,owner,id,draft);
    if (session === version) { trip = updated; channel?.postMessage({user,owner}); }
  },
  state:kitchenState, saveRecipe:kitchenAction(saveRecipe), deleteRecipe:kitchenAction(deleteRecipe),
  setStock:kitchenAction(setInStock), planRecipe:kitchenAction(applyRecipe), finishRecipe:kitchenAction(cookRecipe), cancelPlan:kitchenAction(cancelRecipe)
});

const finder = productViews({
  saveStockQuantity(section,product,quantity,success) {
    perform(section, () => setInStock(uid,ownerId,section,product,!!product.inStock,quantity),success);
  },
  openRecipe(id) {
    const recipe = kitchenState().recipes.find(r => r.id === id);
    if (recipe) kitchen.openReview(recipe);
    else $('#lookup-recipe-message').textContent = 'Aquesta recepta ja no és disponible.';
  },
  state() {
    const {catalog, recipes} = kitchenState();
    const offers = currentOffers();
    return {
      catalog, products:lists, offers:offerError ? undefined : offers,
      recipes:recipeLoadError ? undefined : recipes,
      offersNotice:offerError ? 'No s’han pogut carregar els preus.' : !offers ? 'Preus pendents de carregar.' : '',
      recipesNotice:recipeLoadError ? 'No s’han pogut carregar les receptes.' : !(liveRecipes ?? trip?.recipes) ? 'Receptes pendents de carregar.' : '',
      listReady:tabs.every(section => lists[section]), locked:busy || writingLocal || !ownerId,
      stockReady:Object.fromEntries(tabs.map(section => [section,Boolean(memory[section] ?? trip?.catalog?.[section])])),
      online:Object.fromEntries(tabs.map(section => [section,!queueFor(section)])),
      alias(section, name) {
        return (memory[section] ?? trip?.catalog?.[section] ?? []).find(p => key(p.name) === key(name))?.renamedTo;
      }
    };
  },
  add:(product,section) => addFromCatalog(product,true,section,finder.message),
  stock(section,product) {
    const {name,quantity,category} = product;
    const original = {name,quantity,category,inStock:Boolean(product.inStock)};
    const fields = {name,quantity,category,inStock:!original.inStock};
    const local = () => storeAction({type:'catalog',section,original,fields,observedAt:Date.now()}, () => finder.message('Canvi desat al dispositiu. Pendent de sincronitzar.'));
    if (queueFor(section)) return local();
    return perform(section, () => setInStock(uid,ownerId,section,product,fields.inStock), () => finder.message('Rebost actualitzat.'), local);
  },
  updateQuantity({section,id,product},quantity,success) {
    return write(section, products => {
      const row = current(products,id);
      if (row.bought || key(row.name) !== key(product.name)) throw new ProductError('La llista ha canviat. Torna a obrir el producte.');
      saveProduct(products,id,{quantity},product,false);
    }, success, {rememberQuantity:false});
  }
});

function navigate() {
  const page = all('.screen-nav a').find(a => a.hash === location.hash)?.dataset.screen ?? 'llista';
  if (document.body.dataset.page === 'cataleg' && page === 'llista') $('#catalog-panel').open = false;
  document.body.dataset.page = page;
  const area = ['llista','cataleg'].includes(page) ? 'compra' : page === 'rebost' ? 'rebost' : page === 'receptes' ? 'cuina' : 'preus';
  for (const link of all('.mobile-nav a')) {
    if (link.dataset.area === area) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
  for (const link of all('.screen-nav a')) {
    if (link.dataset.screen === page) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  $('#list-screen').hidden = !['llista','cataleg'].includes(page);
  $('#market').hidden = page !== 'llista';
  $('#plan-screen').hidden = page !== 'on-comprar';
  $('#prices-screen').hidden = page !== 'preus';
  $('#recipes-screen').hidden = page !== 'receptes';
  $('#pantry-screen').hidden = page !== 'rebost';
  if (page === 'cataleg') $('#catalog-panel').open = true;
  prices.render();
  kitchen.render();
}
for (const link of all('.mobile-nav a')) link.addEventListener('click', () => window.scrollTo(0,0));
window.addEventListener('hashchange', navigate);
navigate();

function connectionStatus() {
  const node = $('#connection');
  const count = trip?.pending.length ?? 0;
  const offline = !navigator.onLine || Boolean(lists[tab] && !confirmed.has(tab));
  document.body.classList.toggle('offline-trip', offline);
  const shell = document.documentElement.dataset.shell;
  let text = '';
  if (storageFailed) text = 'No es pot desar la compra en aquest dispositiu.';
  else if (offline && !lists[tab]) text = 'Sense cobertura. Cal obrir aquesta llista amb connexió una primera vegada.';
  else if (count) text = (offline ? 'Sense cobertura · ' : '') + count +
    (count === 1 ? ' canvi per sincronitzar.' : ' canvis per sincronitzar.');
  else if (offline) text = 'Sense cobertura · Pots afegir i marcar productes.';
  else if (shell === 'ready' && navigator.serviceWorker?.controller && tabs.every(t => trip?.sections[t])) text = 'Disponible sense cobertura';
  else if (shell === 'failed' || !('serviceWorker' in navigator)) text = 'Cal connexió per tornar a obrir l’app.';
  else text = 'Preparant la compra sense cobertura…';
  node.textContent = [text, syncMessage].filter(Boolean).join(' ');
  node.classList.toggle('attention', Boolean(offline || count || storageFailed || syncMessage));
}

function displayTrip() {
  lists = {};
  for (const section of tabs) {
    const base = serverLists[section] ?? trip?.sections[section];
    if (base) lists[section] = projectChanges(base, trip?.pending ?? [], section);
  }
  render();
}

async function loadTrip(version = session) {
  if (!uid || !ownerId) return;
  try {
    const saved = await readTrip(uid, ownerId);
    if (session !== version) return;
    trip = saved;
    storageFailed = false;
    displayTrip();
    if (tabs.every(t => lists[t]) && $('#feedback').textContent === 'Carregant la llista…') feedback('');
    flushTrip();
  } catch {
    if (session === version) { storageFailed = true; connectionStatus(); }
  }
}

async function storeAction(action, success) {
  if (writingLocal || !uid || !ownerId) return;
  const version = session;
  const user = uid, owner = ownerId;
  writingLocal = true;
  controls();
  try {
    const updated = await queueChange(user, owner, {...action, token:crypto.randomUUID()});
    channel?.postMessage({user, owner});
    if (session !== version) return;
    trip = updated;
    storageFailed = false;
    displayTrip();
    feedback('Canvi desat al dispositiu. Pendent de sincronitzar.');
    success?.();
    flushTrip();
  } catch {
    if (session === version) {
      storageFailed = true;
      const message = 'No s’ha pogut desar el canvi al dispositiu. Torna-ho a provar.';
      feedback(message, true);
      formStatus(message);
    }
  } finally {
    if (session === version) { writingLocal = false; render(); }
  }
}

// Reapply the user's intention to fresh server rows. A concurrent edit to the
// quantity or category survives, and deleting a checked product wins over a tap.
function replay(action, products) {
  const skipped = [];
  if (action.type === 'check') {
    const row = products[action.id];
    if (!row || ((action.options?.purchase || action.options?.favoriteName) && key(row.name) !== key(action.name))) skipped.push(action.name);
    else setBought(products, action.id, action.bought, action.allowDuplicate);
  } else {
    for (const {id, fields} of action.entries) {
      if (products[id]) continue;
      try { saveProduct(products, id, fields, null, action.allowDuplicate); }
      catch (error) {
        if (!(error instanceof Duplicate)) throw error;
        skipped.push(fields.name);
      }
    }
  }
  return {products, skipped};
}

async function syncAction(user, owner, action) {
  let result;
  try {
    if (action.type === 'catalog') {
      await editCatalog(user, owner, action.section, action.original, action.fields, true, action.observedAt);
      result = {skipped:[]};
    } else if (action.type === 'visit') {
      await saveVisit(user,owner,action.section,action.sighting.product,action.sighting.observation);
      result = {skipped:[]};
    } else if (action.type === 'price') {
      await changeOffer(user, owner, action.original, action.fields, true,null,action.sighting);
      result = {skipped:[]};
    } else result = await change(user, owner, action.section, products => replay(action, products), action.options);
  } catch (error) {
    if ((['price','catalog','visit'].includes(action.type) || action.options?.purchase) && error instanceof ProductError) {
      result = {skipped:[(action.fields?.product ?? action.fields?.name ?? action.original?.name ?? action.name ?? action.sighting?.product.name) + ' — ' + error.message]};
    } else if (error instanceof Duplicate) result = {skipped:[action.name]};
    else throw error;
  }
  const saved = await finishChange(user, owner, action.token, action.section, result.products);
  channel?.postMessage({user, owner});
  return {saved, skipped:result.skipped};
}

async function withTripLock(user, owner, work) {
  if (navigator.locks) return navigator.locks.request('compra:' + user + ':' + owner, work);
  return work();
}

async function recoverTrips(user, owner, version) {
  try {
    for (const previous of await tripOwners(user)) {
      if (version !== session || previous === owner) continue;
      const old = await readTrip(user, previous);
      if (!old.pending.length) {
        if (previous !== user) await forgetTrip(user, previous);
        continue;
      }
      let route;
      try { route = await migratedTrip(user, previous); }
      catch (error) { if (error.code !== 'permission-denied') throw error; }
      if (version !== session) return;
      if (route?.ownerId === owner) {
        await transferPending(user, previous, owner, route.rowIds);
        channel?.postMessage({user, owner});
        await loadTrip(version);
      } else if (previous !== user) {
        await forgetTrip(user, previous);
        feedback('No s’han pogut sincronitzar els canvis d’una llista a la qual ja no tens accés.', true);
      }
    }
  } catch {
    if (version === session) feedback('No s’han pogut recuperar els canvis pendents del dispositiu. Recarrega amb connexió.', true);
  }
}

async function flushTrip() {
  if (syncing || !canReplay() || !uid || !ownerId) return;
  const version = session, user = uid, owner = ownerId;
  syncing = true;
  const drain = async () => {
    let saved = await readTrip(user, owner);
    while (session === version && navigator.onLine && saved.pending.length) {
      const action = saved.pending[0];
      if (!confirmed.has(action.section)) break;
      const result = await syncAction(user, owner, action);
      saved = result.saved;
      if (session !== version) return;
      if (result.skipped.length) syncMessage = 'Canvi omès perquè la llista ja havia canviat: ' + result.skipped.join(', ') + '.';
      trip = saved;
      displayTrip();
    }
    if (session === version) { trip = saved; displayTrip(); }
  };
  try {
    await withTripLock(user, owner, drain);
  } catch (error) {
    if (session === version) {
      if (error.code === 'permission-denied') { lostAccess(); return; }
      syncMessage = 'No s’ha pogut sincronitzar. El dispositiu conserva els canvis.';
      connectionStatus();
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => { retryTimer = undefined; syncMessage = ''; flushTrip(); }, 12000);
    }
  } finally {
    if (session === version) {
      syncing = false;
      if (canReplay() && !retryTimer) queueMicrotask(flushTrip);
    }
  }
}

channel?.addEventListener('message', ({data}) => {
  if (uid && data.user === uid && data.owner === ownerId) loadTrip();
});
window.addEventListener('online', () => { syncMessage = ''; render(); flushTrip(); });
window.addEventListener('offline', displayTrip);
window.addEventListener('shellchange', connectionStatus);
$('#reload').onclick = () => {
  if ((busy || sharingBusy) && !window.confirm('Hi ha un canvi pendent de confirmació. Vols recarregar la pàgina ara?')) return;
  location.reload();
};
function rememberStore(store) {
  store = storeName(store);
  $('#market-store').value = store;
  try { sessionStorage.setItem('compra-botiga-' + uid + '/' + ownerId, store); } catch {}
}
function setMarket(active) {
  document.body.classList.toggle('market-mode',active);
  $('#market').setAttribute('aria-pressed', String(active));
  try { sessionStorage.setItem('compra-mercat-' + uid, String(active)); } catch {}
  render();
}
function chooseStore() {
  const shops = [...(currentOffers() ?? []).map(o=>o.store), ...[...storeObservations().values()].flat().map(o=>o.store)];
  $('#market-stores').replaceChildren(...[...new Set(shops)].sort(collator.compare).map(s=>new Option(s,s)));
  $('#visit-store').value = $('#market-store').value;
  $('#visit-dialog').showModal(); $('#visit-store').select();
}
$('#change-store').onclick = chooseStore;
$('#market').onclick = () => document.body.classList.contains('market-mode') ? setMarket(false) : chooseStore();
$('#visit-form').onsubmit = event => {
  event.preventDefault();
  const store = storeName($('#visit-store').value);
  if (!store) { $('#visit-store').focus(); return; }
  rememberStore(store);
  visitId = crypto.randomUUID();
  try { sessionStorage.setItem('compra-visita-' + uid + '/' + ownerId,visitId); } catch {}
  $('#visit-dialog').close();
  setMarket(true);
  loyalty.openMarket();
};
function makeSighting(section,product,found) {
  const store = storeName($('#market-store').value);
  if (!visitId || !store) return;
  return {section,product:{name:product.name,quantity:product.quantity ?? '',category:product.category || 'Altres'},
    observation:{visit:visitId,store,found,at:Date.now()}};
}
function noteAvailability(section,product,found) {
  const sighting = makeSighting(section,product,found);
  if (!sighting) return chooseStore();
  const local = () => storeAction({type:'visit',section,sighting});
  if (queueFor(section)) return local();
  perform(section,()=>saveVisit(uid,ownerId,section,sighting.product,sighting.observation),undefined,local);
}

function heartButton(product) {
  const selected = product.favorite === true;
  const button = element('button', undefined, 'heart');
  const title = (selected ? 'Treu dels favorits: ' : 'Marca com a favorit: ') + product.name;
  button.type = 'button';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.setAttribute('aria-pressed', String(selected));
  button.dataset.unavailable = String(offlineFor(tab) || !memory[tab]);
  button.disabled = busy || writingLocal || button.dataset.unavailable === 'true';
  button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-heart"/></svg>';
  button.onclick = () => perform(tab, () => setFavorite(uid, ownerId, tab, product, !selected));
  return button;
}

function favoritesForTab(entries) {
  return favoriteProducts(patterns[tab] ?? trip?.patterns?.[tab] ?? [], entries, today);
}

function renderFavorites(favorites) {
  const container = $('#favorite-products');
  const pendingNames = new Set(Object.values(lists).flatMap(list => Object.values(list).filter(pending).map(p => key(p.name))));
  const rows = favorites.map(({product, pinned}) => {
    const row = element('div', undefined, 'favorite-row');
    const text = element('div', product.name, 'task-text');
    text.append(element('span', [pinned ? 'Amb cor' : 'Compra freqüent', product.quantity].filter(Boolean).join(' · '), 'quantity'));
    const already = pendingNames.has(key(product.name));
    const add = element('button', already ? 'Pendent' : '+ Apunta');
    add.setAttribute('aria-label', (already ? 'Ja està pendent: ' : 'Apunta el favorit: ') + product.name);
    add.dataset.unavailable = String(already);
    add.disabled = already || busy || writingLocal;
    add.onclick = () => addFromCatalog(product, true);
    row.append(heartButton(product), text, add);
    return row;
  });
  const message = recommendationErrors.has(tab) ? 'No s’han pogut carregar tots els favorits. Recarrega la pàgina.' :
    'Toca el cor d’un producte per tenir-lo aquí. També hi veuràs els que apunteu sovint.';
  container.replaceChildren(...(rows.length ? rows : [element('p', message)]));
}

function toggleProduct(section, id, product, market = false) {
  const action = {type:'check', section, id, name:product.name, bought:!product.bought};
  if (market && action.bought) {
    const sighting = makeSighting(section,product,true);
    if (!sighting) { render(); chooseStore(); return; }
    action.options = {sighting:{...sighting,id}};
  }
  if (market && action.bought) {
    const dialog = $('#purchase-dialog');
    const entry = catalog(section).get(key(product.name));
    $('#purchase-title').textContent = 'Compra de ' + product.name;
    $('#purchase-home').textContent = entry?.stockQuantity ? 'A casa · ' + entry.stockQuantity : '';
    $('#purchase-amount').value = product.quantity || '';
    $('#purchase-before-label').hidden = !entry?.inStock || Boolean(entry.stockQuantity);
    $('#purchase-before').value = '';
    const fields = () => ({amount:$('#purchase-amount').value.trim(),before:$('#purchase-before').value.trim()});
    function preview() {
      const {amount,before} = fields();
      try {
        const total = purchaseTotal(entry,amount,before,product.name);
        $('#purchase-preview').textContent = total ? 'Després de comprar · ' + total : 'Es desarà com a comprat sense un total exacte al rebost.';
        return true;
      } catch (error) { $('#purchase-preview').textContent = error.message; return false; }
    }
    $('#purchase-form').oninput = preview;
    $('#purchase-form').onsubmit = event => {
      event.preventDefault();
      if (!preview()) return;
      action.options.purchase = {...fields(),id,name:product.name,token:crypto.randomUUID(),at:Date.now()};
      commitCheck(action,result => {
        dialog.close();
        if (result?.skipped?.length) feedback('La llista ja havia canviat. El rebost conserva la compra registrada.');
      });
    };
    render();
    dialog.showModal(); formStatus(''); preview(); $('#purchase-amount').select();
    return;
  }
  commitCheck(action);
}

function commitCheck(action,success) {
  const {section,id} = action;
  const local = () => {
    if (!action.bought && Object.entries(lists[section]).some(([other,p]) =>
      other !== id && !p.bought && key(p.name) === key(action.name))) {
      if (!window.confirm('«' + product.name + '» ja està pendent. Vols afegir-lo igualment?')) { render(); return; }
      action.allowDuplicate = true;
    }
    return storeAction(action,success);
  };
  if (queueFor(section)) local();
  else write(section, (products, allow) => setBought(products, id, action.bought, allow), success, action.options, local);
}

function productLink(section,name) {
  const link = element('button', name, 'task-name product-link');
  link.type = 'button';
  link.setAttribute('aria-label','Obre la fitxa de ' + name);
  link.onclick = event => {
    event.stopPropagation();
    finder.open({section,name});
  };
  return link;
}

function storePriority(product) {
  if (offerError) return;
  const offers = currentOffers();
  if (!offers) return;
  const {choices,best,mixed} = compareOffers(product.name,offers);
  if (!choices.length) return;
  const logos = element('div',undefined,'store-priority');
  logos.setAttribute('role','group');
  logos.setAttribute('aria-label',mixed ? 'Preus amb mesures diferents' : 'Supermercats de més barat a més car');
  for (const offer of choices) {
    const label = offer.store + ' · ' + unitRate(offer) + (best.includes(offer) ? ' · Millor preu' : '');
    const logo = element('button',undefined,'store-option');
    logo.type = 'button';
    logo.title = label;
    logo.setAttribute('aria-label',label);
    logo.classList.toggle('best-price',best.includes(offer));
    const src = storeLogo(offer.store);
    if (src) {
      const [width,height,x,y,viewWidth,viewHeight] = storeSymbol(offer.store);
      const mark = element('span',undefined,'store-mark');
      mark.style.aspectRatio = viewWidth + '/' + viewHeight;
      const img = element('img'); img.src = src; img.alt = offer.store;
      Object.assign(img.style, {width:width/viewWidth*100+'%',height:height/viewHeight*100+'%',left:-x/viewWidth*100+'%',top:-y/viewHeight*100+'%'});
      mark.append(img);
      logo.append(mark);
    } else {
      const symbol = element('span','⌂'); symbol.setAttribute('aria-hidden','true');
      logo.append(symbol);
    }
    logo.onclick = event => { event.stopPropagation(); prices.openOffer(offer); };
    logos.append(logo);
  }
  return logos;
}

function row([id, product], entries, section, market) {
  const container = element('div', undefined, product.bought ? 'row done' : 'row');
  const label = element('label', undefined, 'check');
  const check = element('input');
  check.type = 'checkbox';
  check.checked = product.bought;
  check.setAttribute('aria-label', (product.bought ? 'Torna a pendents ' : 'Marca com a comprat ') + product.name);
  check.onchange = () => toggleProduct(section, id, product,market);
  label.append(check);
  const text = element('div', undefined, 'task-text');
  text.append(productLink(section,product.name));
  const priority = !product.bought && storePriority(product);
  const detail = [product.bought ? product.purchasedQuantity ?? product.quantity : product.quantity, product.bought && product.category].filter(Boolean).join(' · ');
  if (detail) text.append(element('span', detail, 'quantity'));
  const origin = recipeOrigin(product);
  if (origin) text.append(element('span', origin, 'quantity recipe-origin'));
  const edit = element('button', 'Edita', 'edit');
  edit.setAttribute('aria-label', 'Edita ' + product.name);
  edit.onclick = () => openEditor({id, product, section});
  text.onclick = () => {
    if (document.body.classList.contains('market-mode') && !check.disabled) check.click();
  };
  container.append(label, text);
  if (market) {
    const price = element('button', 'Preu', 'market-price');
    price.type = 'button';
    price.setAttribute('aria-label', 'Anota el preu de ' + product.name);
    price.dataset.unavailable = String(offerError || !(liveOffers ?? trip?.offers));
    price.onclick = () => prices.openMarket(product.name);
    container.append(price);
    if (!product.bought) {
      const observations = entries.get(key(product.name))?.availability ?? [];
      const missed = observations.some(o => o?.visit === visitId && !o.found);
      const availability = element('button',missed ? 'Sí que hi és' : 'No l’he trobat','market-availability');
      availability.onclick = () => noteAvailability(section,product,missed);
      if (missed) text.append(element('small','No trobat en aquesta visita','quantity'));
      container.append(availability);
    }
  } else container.append(heartButton(entries.get(key(product.name)) ?? product));
  container.append(edit);
  if (priority) container.append(priority);
  return container;
}

function renderStockReviews() {
  const panel = $('#stock-reviews'), body = $('#stock-review-body');
  const due = [];
  if (uid && ownerId) for (const section of tabs) {
    if (!lists[section] || !(memory[section] ?? trip?.catalog?.[section])) continue;
    const dates = purchaseDates(lists[section]);
    for (const entry of catalog(section).values()) {
      const cycle = latestCycle(entry,dates.get(key(entry.name)));
      const dueDay = stockReviewDay(cycle,entry);
      if (today >= dueDay) due.push({section,entry,cycle,dueDay});
    }
  }
  panel.hidden = !due.length;
  if (!due.length) { body.replaceChildren(); return; }
  due.sort((a,b) => a.dueDay-b.dueDay || a.cycle.at-b.cycle.at || collator.compare(a.entry.name,b.entry.name));
  const {section,entry,cycle,dueDay} = due[0];
  const prompt = element('strong',entry.name + ' · En queda poc?');
  const days = today-calendarDay(cycle.at);
  const detail = element('p','Fa ' + days + ' dies que el vau comprar.' + (due.length>1 ? ' Queden ' + due.length + ' productes per revisar.' : ''));
  if (!cycle.outcome && dueDay < stockReviewDay(cycle)) {
    const interval = dueDay-calendarDay(cycle.at);
    detail.textContent += ' Segons les vostres anotacions, al cap de ' + (interval === 1 ? '1 dia' : interval + ' dies') + ' ja en podria quedar poc.';
  }
  const actions = element('div',undefined,'actions');
  const alreadyPending = tabs.some(t=>Object.values(lists[t] ?? {}).some(p=>!p.bought && key(p.name) === key(entry.name)));
  const shoppingAction = alreadyPending ? 'ja és a la llista' : 'afegeix-lo';
  if (alreadyPending) detail.textContent += ' Ja el teniu apuntat.';
  const choices = [['stop',alreadyPending ? 'S’ha acabat · mantén la llista com està' : 'S’ha acabat i no en vull comprar més'],['low','En queda poc · ' + shoppingAction],['empty','No en queda · ' + shoppingAction],['still','Encara en tenim · recorda-m’ho en 7 dies']];
  for (const [outcome,label] of choices) {
    const button = element('button',label);
    button.disabled = busy || writingLocal || queueFor(section) || !memory[section];
    button.dataset.unavailable = String(queueFor(section) || !memory[section]);
    button.onclick = () => perform(section,()=>answerStockReview(uid,ownerId,section,entry.name,cycle.at,outcome),
      ()=>feedback('Resposta compartida desada · ' + entry.name));
    actions.append(button);
  }
  body.replaceChildren(prompt,detail,actions);
  if (queueFor(section)) body.append(element('p','Cal connexió per confirmar la resposta.'));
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
  const removed = new Set(memory[tab].filter(p => p.removed).map(p => key(p.name)));
  const due = dueProducts(patterns[tab], pendingNames, entries, today).filter(p => !removed.has(key(p.name)));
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
    const rhythm = proposal.duration ? (proposal.duration.kind === 'low' ? 'En sol quedar poc al cap de ' : 'Se sol acabar al cap de ') + interval + ' dies' : interval === 1 ? 'Cada dia' : 'Cada ' + interval + ' dies, aproximadament';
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
    row.append(heartButton(fields), text, actions);
    return row;
  }));
}

function refreshDate() {
  renderUndo();
  const currentDay = calendarDay(Date.now());
  if (currentDay !== today) { today = currentDay; render(); }
}
document.addEventListener('visibilitychange', refreshDate);
window.setInterval(refreshDate, 60000);

function controls() {
  loyalty.render();
  finder.render();
  prices.render();
  kitchen.render();
  for (const node of all('nav button,#content button,#content input,#undo,dialog:not(.recipe-dialog,#product-browser) :is(button,input,textarea,select)')) {
    node.disabled = busy || writingLocal || node.dataset.unavailable === 'true';
  }
  $('#reload').disabled = writingLocal;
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
  const market = document.body.classList.contains('market-mode');
  const sections = market ? tabs : [tab];
  const hasList = sections.some(section => lists[section]);
  $('#content').hidden = !hasList;
  $('#market-store-field').hidden = !market;
  if (market) {
    const stores = new Set([...(currentOffers() ?? []).map(o => o.store), ...[...storeObservations().values()].flat().map(s=>s.store)]);
    $('#market-stores').replaceChildren(...[...stores].sort(collator.compare).map(name => new Option(name,name)));
  }
  const favorites = favoritesForTab(catalog());
  const groups = [], bought = [];
  for (const section of sections) {
    const products = catalog(section);
    const entries = Object.entries(lists[section] ?? {}).sort((a,b) => collator.compare(a[1].name,b[1].name));
    const productRow = entry => row(entry, products, section, market);
    const aisles = [];
    for (const category of categories[section]) {
      const rows = entries.filter(([,p]) => pending(p) && p.category === category);
      if (!rows.length) continue;
      const aisle = element('section', undefined, 'group');
      aisle.dataset.category = category;
      aisle.append(element(market ? 'h4' : 'h3', category), ...rows.map(productRow));
      aisles.push(aisle);
    }
    if (market && (aisles.length || !lists[section])) groups.push(element('h3', labels[section], 'market-section-title'));
    if (market && !lists[section]) groups.push(element('p', 'Llista pendent de carregar.', 'empty-message'));
    groups.push(...aisles);
    bought.push(...entries.filter(([,p]) => p.bought).map(productRow));
  }
  $('#pending-title').textContent = market ? 'Compra del supermercat' : 'Pendents';
  $('#pending').replaceChildren(...(groups.length ? groups : [element('p', 'Cap producte pendent.', 'empty-message')]));
  $('#purchased-count').textContent = bought.length;
  $('#purchased-list').replaceChildren(...(bought.length ? bought : [element('p', 'Encara no hi ha productes comprats.')]));
  renderUndo();
  renderStockReviews();
  renderRecommendations();
  renderFavorites(favorites);
  renderCatalog();
  controls();
  connectionStatus();
}

function write(section, modify, success, options, whenOffline) {
  return perform(section, allow => {
    const version = session, observed = {...serverLists};
    return change(uid,ownerId,section,products=>modify(products,allow),options,sections => {
      if (version !== session) return;
      for (const [area,products] of Object.entries(sections)) {
        if (serverLists[area] !== observed[area]) continue;
        serverLists[area] = products;
        saveSnapshot(uid,ownerId,area,products).catch(() => {
          if (version === session) { storageFailed = true; connectionStatus(); }
        });
      }
      displayTrip();
    });
  },success,whenOffline);
}

async function perform(section, operation, success, whenOffline) {
  if (busy || !uid || !lists[section]) return;
  const version = session;
  const report = (text, error = false) => { feedback(text, error); formStatus(text); };
  busy = true;
  controls();
  report('Desant…');
  const timer = setTimeout(() => {
    if (session === version) report('La connexió triga a respondre. El canvi encara està pendent de confirmació.');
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
    if (whenOffline && (!navigator.onLine || error.code === 'unavailable')) {
      await whenOffline();
      return;
    }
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

for (const button of all('[data-tab]')) button.onclick = () => selectTab(button.dataset.tab);
function selectTab(section) {
  tab = section;
  $('#catalog-search').value = '';
  try { localStorage.setItem('marcbook-compra-tab-' + uid, tab); } catch {}
  $('#purchased').open = false;
  render();
}

function catalog(section = tab) {
  const entries = entriesFor(section, lists[section], memory[section] ?? trip?.catalog?.[section]);
  for (const a of trip?.pending ?? []) {
    const sighting = a.sighting || a.options?.sighting;
    if (sighting?.section === section) {
      const id = key(sighting.product.name), product = entries.get(id);
      if (product) entries.set(id,{...product,availability:recordVisit(product.availability,sighting.observation)});
    }
    if (a.section !== section) continue;
    if (a.type === 'check' && a.bought) {
      const name = key(lists[section]?.[a.id]?.name ?? a.name);
      const product = entries.get(name);
      const purchase = a.options?.purchase;
      if (product && (!purchase || product.cycle?.token !== purchase.token)) {
        let quantity = '';
        if (purchase) {
          try { quantity = purchaseTotal(product,purchase.amount,purchase.before,product.name); }
          catch { continue; }
        }
        entries.set(name,{...product,inStock:true,stockQuantity:quantity,...(purchase ? {cycle:{at:purchase.at,token:purchase.token}} : {})});
      }
    }
    if (a.type !== 'catalog') continue;
    const previous = a.original && entries.get(key(a.original.name));
    if (a.original) entries.delete(key(a.original.name));
    if (a.fields) {
      const stockChanged = 'inStock' in a.fields && a.fields.inStock !== Boolean(previous?.inStock);
      entries.set(key(a.fields.name), {...previous,...(stockChanged ? {stockQuantity:''} : {}),...a.fields,personal:true});
    }
  }
  return entries;
}

function renderCatalog() {
  const panel = $('#catalog-panel');
  const entries = catalog();
  $('#catalog-count').textContent = entries.size;
  if (!panel.open) { $('#catalog-rows').replaceChildren(); return; }
  const offline = offlineFor(tab);
  $('#catalog-new').disabled = busy || writingLocal;
  $('#catalog-status').textContent = offline ? 'Els canvis del catàleg se sincronitzaran quan torni la connexió.' : '';
  const search = key($('#catalog-search').value);
  const items = [...entries.values()].filter(p => key(p.name).includes(search))
    .sort((a,b) => collator.compare(a.name,b.name));
  const pendingRows = new Map();
  for (const section of [...tabs.filter(t => t !== tab), tab]) {
    for (const [id, product] of Object.entries(lists[section] ?? {})) {
      if (!product.bought) pendingRows.set(key(product.name), {id, product, section});
    }
  }
  const groups = [];
  for (const category of categories[tab]) {
    const members = items.filter(p => p.category === category);
    if (!members.length) continue;
    const group = element('section', undefined, 'catalog-group');
    group.dataset.category = category;
    group.append(element('h3', category));
    for (const product of members) {
      const row = element('div', undefined, 'catalog-row');
      const text = element('div', undefined, 'task-text');
      text.append(productLink(tab,product.name));
      if (product.quantity) text.append(element('span', product.quantity, 'quantity'));
      if (product.inStock) text.append(element('span', 'En tenim a casa', 'quantity'));
      const edit = element('button', 'Edita');
      edit.setAttribute('aria-label', 'Edita la fitxa de ' + product.name);
      edit.disabled = busy || writingLocal;
      edit.onclick = () => openCatalogEditor(product);
      const pendingRow = pendingRows.get(key(product.name));
      row.classList.toggle('in-list', Boolean(pendingRow));
      const add = element('button', pendingRow ? '✓ Pendent' : '+ Apunta');
      add.setAttribute('aria-label', (pendingRow ? 'Edita a la compra: ' : 'Apunta ') + product.name);
      add.dataset.unavailable = String(Boolean(pendingRow) && offlineFor(pendingRow.section));
      add.disabled = add.dataset.unavailable === 'true' || busy || writingLocal;
      add.onclick = () => {
        if (!pendingRow) return addFromCatalog(product,true);
        if (pendingRow.section !== tab) selectTab(pendingRow.section);
        openEditor(pendingRow);
      };
      row.append(heartButton(product), text, edit, add);
      group.append(row);
    }
    groups.push(group);
  }
  $('#catalog-rows').replaceChildren(...(groups.length ? groups : [element('p', 'Cap producte amb aquesta cerca.')]));
}

function addFromCatalog({name, category, quantity}, favorite = false, section = tab, notify) {
  const purchased = favorite && Object.entries(lists[section]).find(([,p]) => p.bought && key(p.name) === key(name));
  const id = purchased ? purchased[0] : crypto.randomUUID();
  const fields = {name, category, quantity};
  const options = {autoQuantity:true, autoCategory:true};
  options.favoriteName = name;
  const local = () => storeAction(purchased
    ? {type:'check', section, id, name, bought:false, options}
    : {type:'add', section, entries:[{id, fields}], options}, () => notify?.('Canvi desat al dispositiu. Pendent de sincronitzar.'));
  if (queueFor(section)) return local();
  write(section, products => {
    if (Object.values(products).some(p => !p.bought && key(p.name) === key(name))) {
      throw new ProductError('Aquest producte ja està pendent.');
    }
    if (purchased) {
      if (key(current(products, id).name) !== key(name)) throw new ProductError('El producte ha canviat. Torna a tocar el favorit.');
      setBought(products, id, false, false);
    } else saveProduct(products, id, fields, null, false);
  }, result => {
    const message = result?.skipped?.length ? 'Aquest producte ja està pendent.' : '«' + name + '» afegit a pendents.';
    feedback(message);
    notify?.(message);
  }, options, local);
}

function openCatalogEditor(product) {
  editingCatalog = product;
  $('#catalog-name').value = product?.name ?? '';
  $('#catalog-quantity').value = product?.quantity ?? '';
  $('#catalog-category').replaceChildren(...categories[tab].map(c => new Option(c,c)));
  $('#catalog-category').value = product?.category ?? 'Altres';
  $('#catalog-stock-label').hidden = false;
  $('#catalog-stock').checked = Boolean(product?.inStock);
  $('#catalog-rename-note').hidden = true;
  $('#catalog-remove').hidden = !product;
  $('#catalog-editor').showModal();
  formStatus('');
  $(product ? '#catalog-quantity' : '#catalog-name').focus();
}

$('#catalog-panel').ontoggle = () => {
  if (uid && location.hash === '#cataleg' && ownerId && !$('#catalog-panel').open) location.hash = 'llista';
  renderCatalog();
};
$('#catalog-search').oninput = renderCatalog;
$('#catalog-new').onclick = () => openCatalogEditor();
function saveCatalogChange(fields) {
  const original = editingCatalog && {name:editingCatalog.name, quantity:editingCatalog.quantity, category:editingCatalog.category};
  if (original && fields && 'inStock' in fields) original.inStock = Boolean(editingCatalog.inStock);
  const section = tab;
  const close = () => $('#catalog-editor').close();
  const local = () => {
    if (fields && (!original || key(original.name) !== key(fields.name)) && catalog(section).has(key(fields.name))) {
      formStatus('Ja hi ha un producte amb aquest nom al catàleg.');
      return;
    }
    return storeAction({type:'catalog', section, original, fields, observedAt:Date.now()}, close);
  };
  if (queueFor(section)) return local();
  perform(section, () => editCatalog(uid, ownerId, section, original, fields), close, local);
}
$('#catalog-name').oninput = () => {
  $('#catalog-rename-note').hidden = !editingCatalog || key(editingCatalog.name) === key($('#catalog-name').value);
};
$('#catalog-remove').onclick = () => {
  if (editingCatalog && window.confirm('Vols eliminar «' + editingCatalog.name + '» del catàleg compartit? Les compres i els preus es conserven.')) saveCatalogChange(null);
};
$('#catalog-form').onsubmit = event => {
  event.preventDefault();
  const fields = {name:$('#catalog-name').value.trim(), quantity:$('#catalog-quantity').value.trim(), category:$('#catalog-category').value};
  if ($('#catalog-stock').checked !== Boolean(editingCatalog?.inStock)) fields.inStock = $('#catalog-stock').checked;
  if (!fields.name) { formStatus('Escriu el nom del producte.'); return; }
  saveCatalogChange(fields);
};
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
  $('#category').replaceChildren(...categories[record?.section ?? tab].map(c => new Option(c, c)));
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
  const saved = (localOnly = false) => {
    if (original) { $('#editor').close(); return; }
    $('#name').value = $('#quantity').value = '';
    $('#category').value = 'Altres';
    manualCategory = manualQuantity = false;
    $('#remember-quantity').checked = true;
    hideSuggestions();
    formStatus('«' + fields.name + '» afegit.' + (localOnly ? ' Pendent de sincronitzar.' : ''), true);
    $('#name').focus();
  };
  const options = {autoCategory:!manualCategory, autoQuantity:!manualQuantity, rememberQuantity:$('#remember-quantity').checked};
  const section = editing?.section ?? tab;
  const local = original ? undefined : () => {
    const duplicate = Object.values(lists[section]).some(p => !p.bought && key(p.name) === key(fields.name));
    if (duplicate && !window.confirm('«' + fields.name + '» ja està pendent. Vols afegir-lo igualment?')) return;
    return storeAction({type:'add', section, entries:[{id, fields}], options, allowDuplicate:duplicate}, () => saved(true));
  };
  if (local && queueFor(section)) local();
  else write(section, (products, allow) => saveProduct(products, id, fields, original, allow), saved, options, local);
};
function renderUndo() {
  if (deletions.at(-1)?.expiresAt <= Date.now()) {
    clearTimeout(undoTimer);
    deletions = [];
  }
  const last = deletions.at(-1);
  $('#undo-bar').hidden = !last;
  $('#deleted').textContent = last ? 'Has eliminat «' + last.product.name + '».' : '';
}
function dismissUndo() {
  clearTimeout(undoTimer);
  deletions = [];
  renderUndo();
}
function showUndo(deletion) {
  clearTimeout(undoTimer);
  deletions = [{...deletion, expiresAt:Date.now() + 10000}];
  undoTimer = setTimeout(dismissUndo, 10000);
  renderUndo();
}
$('#dismiss-undo').onclick = dismissUndo;
$('#remove').onclick = () => {
  const {id} = editing;
  const section = editing.section ?? tab;
  write(section, products => {
    const product = current(products, id);
    delete products[id];
    return product;
  }, product => {
    showUndo({tab:section, id, product});
    $('#editor').close();
  });
};
$('#undo').onclick = () => {
  const last = deletions.at(-1);
  if (!last || last.expiresAt <= Date.now()) { dismissUndo(); return; }
  write(last.tab, (products, allow) => restore(products, last, allow), () => {
    dismissUndo();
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
  const saved = added => {
    $('#importer').close();
    feedback('Productes afegits: ' + added + '. Repetits omesos: ' + (names.length - added) + '.');
  };
  const section = tab;
  const options = {autoCategory:true, autoQuantity:true};
  const local = () => {
    const known = catalog();
    const pending = new Set(Object.values(lists[section]).filter(p => !p.bought).map(p => key(p.name)));
    const additions = [];
    for (const {id,name} of entries) {
      const normalized = key(name);
      if (pending.has(normalized)) continue;
      pending.add(normalized);
      const defaults = known.get(normalized);
      additions.push({id, fields:{name, quantity:defaults?.quantity ?? '', category:defaults?.category ?? 'Altres'}});
    }
    if (!additions.length) { saved(0); return; }
    return storeAction({type:'add', section, entries:additions, options}, () => saved(additions.length));
  };
  if (queueFor(section)) local();
  else write(section, products => addLines(products, entries), saved, options, local);
};

for (const button of all('[data-close]')) button.onclick = () => button.closest('dialog').close();
for (const dialog of all('dialog:not(.recipe-dialog,#product-browser)')) dialog.oncancel = event => { if (busy) event.preventDefault(); };
$('#price-editor').addEventListener('close', () => {
  const status = $('#price-form .form-status').textContent;
  if (status && $('#feedback').classList.contains('error') && $('#feedback').textContent === status) feedback('');
});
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
  const partner = ownerId === uid ? guestEmail : invitations.find(i => i.id === ownerId)?.email;
  $('#list-identity').textContent = !ownerId ? '' : partner ? 'Llista compartida amb ' + partner : 'Llista de la compra';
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
  trip = undefined;
  liveOffers = undefined;
  liveCards = undefined;
  cardError = false;
  loyalty.reset();
  liveRecipes = undefined;
  recipeLoadError = false;
  kitchen.reset();
  finder.reset();
  $('#find-product').hidden = !id;
  offerError = false;
  prices.reset();
  $('#market-store').value = '';
  visitId = undefined;
  try {
    if (id) visitId = sessionStorage.getItem('compra-visita-' + uid + '/' + id);
    if (id) $('#market-store').value = storeName(sessionStorage.getItem('compra-botiga-' + uid + '/' + id) ?? '');
  } catch {}
  serverLists = {};
  confirmed = new Set();
  syncing = writingLocal = storageFailed = false;
  syncMessage = '';
  clearTimeout(retryTimer);
  retryTimer = undefined;
  lists = {};
  memory = {};
  patterns = {};
  recommendationErrors.clear();
  hideSuggestions();
  dismissUndo();
  busy = false;
  editing = null;
  for (const dialog of all('dialog:not(.recipe-dialog,#product-browser)')) { dialog.close(); dialog.querySelector('form')?.reset(); }
  $('#catalog-panel').open = Boolean(id) && location.hash === '#cataleg';
  $('#purchased').open = $('#sharing').open = false;
  $('#catalog-search').value = '';
  editingCatalog = undefined;
  feedback(id ? 'Carregant la llista…' : '');
  if (id && document.body.classList.contains('market-mode') && (!visitId || !$('#market-store').value)) setMarket(false);
  showSharing();
  render();
  if (!id) return;
  loadTrip(version);
  const cardUser = uid,cardOwner = id;
  subscriptions.push(watchCards(cardUser,cardOwner,cards => {
    if (version !== session) return;
    liveCards = cards; cardError = false;
    loyalty.render();
    saveCardsSnapshot(cardUser,cardOwner,cards).catch(() => {
      if (version === session) feedback('No s’han pogut desar les targetes per consultar-les sense cobertura.',true);
    });
  }, error => {
    if (version !== session) return;
    liveCards = undefined; cardError = true;
    loyalty.render();
    if (error.code === 'permission-denied') saveCardsSnapshot(cardUser,cardOwner,[]).catch(()=>{});
  }));
  subscriptions.push(observeActivity(uid,id,$('#partner-activity')));
  subscriptions.push(watchRecipes(uid, id, recipes => {
    if (version !== session) return;
    liveRecipes = recipes;
    recipeLoadError = false;
    kitchen.render();
    finder.render();
    saveRecipesSnapshot(uid, id, recipes).catch(() => {
      if (version === session) feedback('No s’han pogut desar les receptes per consultar-les sense cobertura.', true);
    });
  }, () => {
    if (version !== session) return;
    recipeLoadError = true;
    liveRecipes = undefined;
    kitchen.render();
    finder.render();
  }));
  subscriptions.push(watchOffers(uid, id, offers => {
    if (version !== session) return;
    liveOffers = offers;
    offerError = false;
    render();
    saveOffersSnapshot(uid, id, offers).catch(() => {
      if (version === session) feedback('No s’han pogut desar els preus per consultar-los sense cobertura.', true);
    });
  }, () => {
    if (version !== session) return;
    offerError = true;
    liveOffers = undefined;
    prices.render();
    finder.render();
  }));
  for (const section of tabs) {
    subscriptions.push(watchPatterns(uid, id, section, loaded => {
      if (session !== version) return;
      patterns[section] = loaded;
      savePatternSnapshot(uid, id, section, loaded).catch(() => {
        if (version === session) feedback('No s’han pogut desar els habituals per consultar-los sense cobertura.', true);
      });
      if (tab === section) render();
    }, () => {
      if (session !== version) return;
      recommendationErrors.add(section);
      renderRecommendations();
    }));
    subscriptions.push(watchMemory(uid, id, section, entries => {
      if (session !== version) return;
      memory[section] = entries;
      saveCatalogSnapshot(uid, id, section, entries).catch(() => {
        if (version === session) feedback('No s’ha pogut desar el catàleg per consultar-lo sense cobertura.', true);
      });
      if (tab === section || document.body.classList.contains('market-mode')) {
        render();
        if (!busy) refreshSuggestions();
      } else {
        renderStockReviews();
        prices.render();
        finder.render();
        kitchen.render();
      }
    }, () => {
      if (session !== version) return;
      delete memory[section];
      finder.render();
      kitchen.render();
      recommendationErrors.add(section);
      renderRecommendations();
      hideSuggestions();
      feedback('No s’ha pogut carregar la memòria dels productes. Recarrega la llista.', true);
    }));
    subscriptions.push(watch(uid, id, section, (products, fromCache) => {
      if (session !== version) return;
      if (fromCache) { confirmed.delete(section); connectionStatus(); finder.render(); kitchen.render(); return; }
      confirmed.add(section);
      const loading = !lists[section];
      serverLists[section] = products;
      displayTrip();
      if (loading && tabs.every(t => lists[t])) feedback('');
      saveSnapshot(uid, id, section, products).then(saved => {
        if (session !== version) return;
        trip = saved;
        storageFailed = false;
        displayTrip();
        flushTrip();
      }).catch(() => { if (session === version) { storageFailed = true; connectionStatus(); } });
    }, error => {
      if (session !== version) return;
      if (error.code === 'permission-denied') {
        lostAccess();
        return;
      }
      delete lists[section];
      if (section === tab) for (const dialog of all('dialog[open]')) dialog.close();
      render();
      feedback('No s’ha pogut carregar ' + labels[section] + '. Comprova el compte i la connexió i recarrega la pàgina.', true);
    }));
  }
}

function lostAccess() {
  openList(null);
  membershipsReady = false;
  $('#list-notice').textContent = 'L’accés a la compra ha canviat. Recarrega la pàgina per obrir la llista compartida.';
}

function resolveHome() {
  if (!uid || guestEmail === undefined || !membershipsReady) return;
  const reciprocal = invitations.find(i => i.email.toLowerCase() === guestEmail);
  const owner = reciprocal ? [uid, reciprocal.id].sort()[0]
    : guestEmail ? uid : [...invitations].sort((a,b)=>a.id.localeCompare(b.id))[0]?.id ?? uid;
  const changed = owner !== ownerId;
  if (changed) openList(owner);
  else showSharing();
  try { localStorage.setItem('compra-llar-confirmada-' + uid, owner); } catch {}
  const link = new URL(location.href);
  if (link.searchParams.has('llista')) {
    link.searchParams.delete('llista');
    history.replaceState(history.state, '', link);
  }
  $('#list-notice').textContent = '';
  recoverTrips(uid, owner, session);
}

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
  const link = new URL('./', location.href);
  link.searchParams.set('llista', ownerId);
  const url = link.href;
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
  let preferred;
  membershipsReady = false;
  try {
    if (localStorage.getItem('marcbook-compra-tab-' + uid) === 'llar') tab = 'llar';
    preferred = localStorage.getItem('compra-llar-confirmada-' + uid);
  } catch {}
  let market = false;
  try { market = Boolean(uid) && sessionStorage.getItem('compra-mercat-' + uid) === 'true'; } catch {}
  document.body.classList.toggle('market-mode', market);
  $('#market').setAttribute('aria-pressed', String(market));
  $('#login').disabled = false;
  $('#workspace').hidden = $('#logout').hidden = !user;
  $('#access').hidden = Boolean(user);
  $('#account').textContent = user?.email ?? '';
  openList(user && !navigator.onLine && preferred ? preferred : null);
  if (!user) return;
  if (!ownerId) $('#list-notice').textContent = navigator.onLine ? 'Obrint la vostra llista…' : 'Obre la llista amb connexió una vegada per preparar la compra sense cobertura.';
  stopSharing = watchSharing(user, email => {
    if (account !== user) return;
    guestEmail = email;
    resolveHome();
  }, incoming => {
    if (account !== user) return;
    membershipsReady = true;
    invitations = incoming;
    resolveHome();
  }, () => {
    if (account !== user) return;
    $('#list-notice').textContent = 'No s’ha pogut comprovar la llista compartida. Recarrega amb connexió.';
  });
});
