import {doc} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import {auth, db} from './firebase.js?v=26';
import {key} from './catalog.js?v=11';

export class ProductError extends Error {}

export function list(uid, ownerId, tab) {
  if (!uid || auth.currentUser?.uid !== uid) throw new ProductError('El compte ha canviat.');
  return doc(db, 'marcbookShopping', ownerId, 'lists', tab);
}

export async function hashId(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const id = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  return id;
}

export async function catalogRef(listRef, name) {
  return doc(listRef, 'catalog', 'p-' + await hashId(key(name)));
}
