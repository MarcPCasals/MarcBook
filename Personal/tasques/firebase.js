import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import { keyFor } from './model.js';

const app = initializeApp({
  apiKey: 'AIzaSyCF0OL6GJ9i0lUzSM9rB4HrBr-FSvQhgDs',
  authDomain: 'checklist-7cdaf.firebaseapp.com',
  projectId: 'checklist-7cdaf',
  storageBucket: 'checklist-7cdaf.firebasestorage.app',
  messagingSenderId: '395954476073',
  appId: '1:395954476073:web:2c71bdeb2acd6540df7838',
  measurementId: 'G-CTMK7PSYF7',
}, 'marcbook-tasques');
const auth = getAuth(app);
const db = getFirestore(app);
export const observeAccount = listener => onAuthStateChanged(auth, listener);
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);

function records(uid, name = 'tasks') {
  if (!uid || uid !== auth.currentUser?.uid) throw new Error('El compte ha canviat.');
  return collection(db, 'marcbookTasks', uid, name);
}

export function watchTasks(uid, next, error) {
  return onSnapshot(records(uid), {includeMetadataChanges:true}, snapshot =>
    next(snapshot.docs.map(record => ({...record.data(), id:record.id})), snapshot.metadata), error);
}
export function addTask(uid, task) {
  return setDoc(doc(records(uid)), {...task, done:false, createdAt:serverTimestamp()});
}
export function editTask(uid, id, changes) {
  return updateDoc(doc(records(uid), id), changes);
}
export function removeTask(uid, id) {
  return deleteDoc(doc(records(uid), id));
}

async function digest(key) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function importTasks(uid, items, currentTasks) {
  const tasks = records(uid);
  const receipts = records(uid, 'imports');
  const existing = new Set(currentTasks.map(keyFor));
  const entries = await Promise.all(items.map(async item => {
    const key = keyFor(item);
    const id = await digest(key);
    return {item, key, receipt:doc(receipts, id), target:doc(tasks, id)};
  }));
  // The receipt survives edits and deletions. Concurrent imports retry atomically.
  return runTransaction(db, async tx => {
    const previous = await Promise.all(entries.map(entry => tx.get(entry.receipt)));
    let added = 0;
    entries.forEach(({item, key, receipt, target}, i) => {
      if (previous[i].exists()) return;
      tx.set(receipt, {importedAt:serverTimestamp()});
      if (existing.has(key)) return;
      tx.set(target, {...item, createdAt:serverTimestamp(), position:i});
      added++;
    });
    return added;
  });
}
