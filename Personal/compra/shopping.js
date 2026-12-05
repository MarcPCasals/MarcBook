import { getFirestore, collection, doc, query, where, onSnapshot, runTransaction } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import { getApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import { appName } from '../tasques/firebase-config.js';
import '../tasques/firebase.js';

const app = getApp(appName);
const auth = getAuth(app);
const db = getFirestore(app);

export const categories = {
  menjar: ['Fruita i verdura', 'Frescos', 'Rebost', 'Congelats', 'Altres'],
  llar: ['Productes de neteja', 'Estris', 'Paper i bosses', 'Altres'],
};

export class ProductError extends Error {}
export class Duplicate extends ProductError {}
const key = name => name.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('ca').replace(/\s+/g, ' ');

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

// Read the current tab inside the transaction so simultaneous changes from
// another device (including a competing duplicate) survive a retry.
export function change(uid, ownerId, tab, modify) {
  const ref = list(uid, ownerId, tab);
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    const products = snapshot.data()?.products ?? {};
    const result = modify(products);
    tx.set(ref, {products});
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
  product.bought = bought;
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
