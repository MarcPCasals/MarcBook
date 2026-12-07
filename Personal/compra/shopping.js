import { collection, doc, query, where, onSnapshot, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import { auth, db } from './firebase.js';

import { calendarDay, isPostponed, purchasePatterns } from './recommendations.js?v=8';
import { entriesFor, initialCatalog, key } from './catalog.js';

export class ProductError extends Error {}
export class Duplicate extends ProductError {}

const shares = collection(db, 'marcbookShoppingShares');

export function watchSharing(user, own, incoming, error) {
  const unsubscribeOwn = onSnapshot(doc(shares, user.uid), {includeMetadataChanges:true}, snap => {
    if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) own(snap.data()?.guestEmail ?? '');
  }, () => error('own'));
  const invitations = query(shares, where('guestEmail', '==', user.email.toLowerCase()));
  const unsubscribeIncoming = onSnapshot(invitations, {includeMetadataChanges:true}, snap => {
    if (!snap.metadata.fromCache) incoming(snap.docs.map(d => ({id:d.id, email:d.data().ownerEmail})));
  }, () => error('incoming'));
  return () => { unsubscribeOwn(); unsubscribeIncoming(); };
}

export async function setGuest(user, previous, email) {
  const ref = doc(shares, user.uid);
  await runTransaction(db, async tx => {
    const saved = await tx.get(ref);
    if ((saved.data()?.guestEmail ?? '') !== previous) {
      throw new ProductError('El permís ha canviat en un altre dispositiu. Revisa’l i torna-ho a provar.');
    }
    if (email) tx.set(ref, {ownerEmail:user.email, guestEmail:email});
    else tx.delete(ref);
  });
}

function list(uid, ownerId, tab) {
  if (!uid || auth.currentUser?.uid !== uid) throw new ProductError('El compte ha canviat.');
  return doc(db, 'marcbookShopping', ownerId, 'lists', tab);
}

export function watch(uid, ownerId, tab, next, error) {
  return onSnapshot(list(uid, ownerId, tab), {includeMetadataChanges:true}, snap => {
    next(snap.data()?.products ?? {}, snap.metadata.fromCache);
  }, error);
}

export function watchMemory(uid, ownerId, tab, next, error) {
  const catalog = collection(list(uid, ownerId, tab), 'catalog');
  return onSnapshot(catalog, {includeMetadataChanges:true}, snapshot => {
    if (!snapshot.metadata.fromCache) next(snapshot.docs.map(record => record.data()));
  }, error);
}

export function watchPatterns(uid, ownerId, tab, next, error) {
  return onSnapshot(collection(list(uid, ownerId, tab), 'additions'), {includeMetadataChanges:true}, snapshot => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
      next(purchasePatterns(snapshot.docs.map(d => {
        const {at, items} = d.data();
        return {at:at?.toMillis(), items};
      })));
    }
  }, error);
}

async function hashId(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const id = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  return id;
}

async function catalogRef(listRef, name) {
  return doc(listRef, 'catalog', 'p-' + await hashId(key(name)));
}

function offers(uid, owner) {
  return collection(list(uid, owner, 'prices'), 'offers');
}

export function watchOffers(uid, owner, next, error) {
  return onSnapshot(offers(uid, owner), {includeMetadataChanges:true}, snapshot => {
    if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
      next(snapshot.docs.map(d => ({...d.data(), updatedAt:d.data().updatedAt.toMillis()})));
    }
  }, error);
}

export async function changeOffer(uid, owner, original, fields) {
  const {product, store} = original ?? fields;
  const ref = doc(offers(uid, owner), await hashId(JSON.stringify([key(product), key(store)])));
  return runTransaction(db, async tx => {
    const saved = (await tx.get(ref)).data();
    if (!original && saved) throw new ProductError('Aquest preu ja és a la base. Obre’l amb «Edita».');
    if (original && (!saved || saved.updatedAt.toMillis() !== original.updatedAt ||
      ['cents','size','unit'].some(k => original[k] !== saved[k]))) {
      throw new ProductError('El preu ha canviat. Tanca la fitxa i torna-la a obrir.');
    }
    if (fields) tx.set(ref, {...fields, updatedAt:serverTimestamp()});
    else tx.delete(ref);
  });
}

async function checkRecommendation(tx, uid, ownerId, tab, products, proposal) {
  const otherTab = tab === 'menjar' ? 'llar' : 'menjar';
  const entryRef = await catalogRef(list(uid, ownerId, tab), proposal.name);
  const [other, entry] = await Promise.all([tx.get(list(uid, ownerId, otherTab)), tx.get(entryRef)]);
  const wanted = key(proposal.name);
  if ([...Object.values(products), ...Object.values(other.data()?.products ?? {})]
    .some(p => !p.bought && key(p.name) === wanted)) throw new ProductError('Aquest producte ja està pendent.');
  if (isPostponed(entry.data()?.snoozedAt?.toMillis(), proposal.lastAt, calendarDay(Date.now()))) {
    throw new ProductError('Aquesta proposta ja està ajornada.');
  }
  return entry;
}

export function postpone(uid, ownerId, tab, proposal, fields) {
  const ref = list(uid, ownerId, tab);
  return runTransaction(db, async tx => {
    const listDoc = await tx.get(ref);
    const saved = await checkRecommendation(tx, uid, ownerId, tab, listDoc.data()?.products ?? {}, proposal);
    const defaults = saved.exists() ? {} : {name:proposal.name, quantity:fields.quantity, category:fields.category};
    tx.set(saved.ref, {...defaults, snoozedAt:serverTimestamp()}, {merge:true});
  });
}

export async function setFavorite(uid, ownerId, tab, {name, category, quantity}, favorite) {
  const ref = await catalogRef(list(uid, ownerId, tab), name);
  return runTransaction(db, async tx => {
    const saved = await tx.get(ref);
    const defaults = saved.exists() ? {} : {name, category, quantity};
    tx.set(ref, {...defaults, favorite}, {merge:true});
  });
}

function sameFields(a, b) {
  return a?.name === b.name && a.category === b.category && a.quantity === b.quantity;
}

// Product names identify the shared defaults used by autocomplete and restocking.
export async function editCatalog(uid, ownerId, tab, original, fields) {
  const ref = list(uid, ownerId, tab);
  const target = await catalogRef(ref, fields.name);
  return runTransaction(db, async tx => {
    const [listDoc, stored] = await Promise.all([tx.get(ref), tx.get(target)]);
    const entries = entriesFor(tab, listDoc.data()?.products, stored.exists() ? [stored.data()] : []);
    const current = entries.get(key(fields.name));
    if (!original && current) throw new ProductError('Ja hi ha un producte amb aquest nom al catàleg.');
    if (original && !sameFields(current, original)) {
      throw new ProductError('La fitxa ha canviat. Tanca-la i torna-la a obrir.');
    }
    tx.set(target, fields, {merge:true});
  });
}

// All reads precede all writes. The same transaction commits the list, its
// defaults and the dated additions, including when Firestore retries a paste.
export function change(uid, ownerId, tab, modify, options = {}) {
  const ref = list(uid, ownerId, tab);
  const eventRef = doc(collection(ref, 'additions'));
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    const before = snapshot.data()?.products ?? {};
    if (options.favoriteName) {
      const other = await tx.get(list(uid, ownerId, tab === 'menjar' ? 'llar' : 'menjar'));
      const name = key(options.favoriteName);
      if ([...Object.values(before), ...Object.values(other.data()?.products ?? {})].some(p => !p.bought && key(p.name) === name)) {
        return {products:before, skipped:[options.favoriteName]};
      }
    }
    if (options.proposal) await checkRecommendation(tx, uid, ownerId, tab, before, options.proposal);
    const products = {...before};
    const source = options.copyPersonal ? await tx.get(list(uid, uid, tab)) : undefined;
    const result = modify(products, source?.data()?.products ?? {});
    const oldByName = new Map(Object.values(before).map(p => [key(p.name), p]));
    const pendingNames = new Set(Object.values(before).filter(p => !p.bought).map(p => key(p.name)));
    const updates = [];
    const additions = [];
    for (const id of new Set([...Object.keys(before), ...Object.keys(products)])) {
      const old = before[id], item = products[id];
      if (old === item) continue;
      const nameKey = key((item ?? old).name);
      // Reactivation is a dated need, except for a freshly corrected check.
      const checkedAt = old?.boughtAt?.toMillis();
      const correction = !options.proposal && !options.favoriteName && checkedAt != null && Date.now() - checkedAt < 60000;
      if (item && !item.bought && !options.undo && (!old || (old.bought && !correction))
          && !pendingNames.has(nameKey)) {
        additions.push({name:item.name, productId:id, source:old ? 'reobert' : 'alta'});
        pendingNames.add(nameKey);
      }
      updates.push({item, old, nameKey, ref:await catalogRef(ref, (item ?? old).name)});
    }
    if (!updates.length) return result;
    const saved = await Promise.all(updates.map(entry => tx.get(entry.ref)));
    updates.forEach(({item, old, nameKey, ref:entryRef}, index) => {
      const known = saved[index].data();
      const defaults = known ?? oldByName.get(nameKey) ?? initialCatalog[tab].get(nameKey);
      if (item && (!old || options.proposal || options.favoriteName) && !options.undo && defaults) {
        if (options.autoCategory) item.category = defaults.category;
        if (options.autoQuantity) item.quantity = defaults.quantity;
      }
      // Buying, undoing and deleting preserve preferences. If a legacy row is
      // being removed this also keeps its only surviving copy of the defaults.
      const fieldsChanged = item && !options.undo && !(options.copyPersonal && known) && (!old || !sameFields(old, item));
      const source = fieldsChanged ? item : known ?? old ?? item;
      const entry = {name:source.name, category:source.category, quantity:source.quantity};
      if (fieldsChanged && (options.rememberQuantity === false || (old && old.quantity === item.quantity && key(old.name) === nameKey))) {
        entry.quantity = defaults?.quantity ?? '';
      }
      if (!sameFields(known, entry)) tx.set(entryRef, entry, {merge:true});
    });
    tx.set(ref, {products});
    if (additions.length) tx.set(eventRef, {at:serverTimestamp(), items:additions});
    return result;
  });
}

function checkPending(products, product, id, allowDuplicate) {
  if (allowDuplicate || product.bought) return;
  const exists = Object.entries(products).some(([otherId, other]) =>
    otherId !== id && !other.bought && key(other.name) === key(product.name));
  if (exists) throw new Duplicate('«' + product.name + '» ja està pendent.');
}

export function current(products, id) {
  if (!Object.hasOwn(products, id)) throw new ProductError('Aquest producte ja s’ha eliminat.');
  return products[id];
}

export function saveProduct(products, id, fields, original, allowDuplicate) {
  const product = original ? {...current(products, id)} : {bought:false};
  for (const [field, value] of Object.entries(fields)) {
    if (original && value === original[field]) continue;
    if (original && product[field] !== original[field] && product[field] !== value) {
      throw new ProductError('Aquest producte ha canviat en un altre dispositiu. Tanca el formulari i torna’l a obrir.');
    }
    product[field] = value;
  }
  if (!original || key(product.name) !== key(original.name)) checkPending(products, product, id, allowDuplicate);
  products[id] = product;
}

export function setBought(products, id, bought, allowDuplicate) {
  const product = current(products, id);
  if (product.bought === bought) return;
  checkPending(products, {...product, bought}, id, allowDuplicate);
  products[id] = {...product, bought};
  if (bought) products[id].boughtAt = serverTimestamp();
  else delete products[id].boughtAt;
}

export function restore(products, removed, allowDuplicate) {
  if (Object.hasOwn(products, removed.id)) throw new ProductError('Aquest producte ja s’ha recuperat.');
  checkPending(products, removed.product, removed.id, allowDuplicate);
  products[removed.id] = removed.product;
}

export function addLines(products, entries) {
  const pending = new Set(Object.values(products).filter(p => !p.bought).map(p => key(p.name)));
  let added = 0;
  for (const {id, name} of entries) {
    const normalized = key(name);
    if (pending.has(normalized)) continue;
    products[id] = {name, quantity:'', category:'Altres', bought:false};
    pending.add(normalized);
    added++;
  }
  return added;
}

export function copyPersonalPending(uid, ownerId, tab) {
  if (ownerId === uid) throw new ProductError('Tria primer la llista compartida.');
  return change(uid, ownerId, tab, (destination, source) => {
    const names = new Set(Object.values(destination).filter(p => !p.bought).map(p => key(p.name)));
    let count = 0;
    for (const [id, product] of Object.entries(source)) {
      const name = key(product.name);
      if (product.bought || Object.hasOwn(destination, id) || names.has(name)) continue;
      destination[id] = {...product};
      names.add(name);
      count++;
    }
    return count;
  }, {copyPersonal:true});
}
