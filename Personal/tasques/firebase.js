import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import { getFirestore, getDocsFromServer, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import { defaultLabels } from './categories.js';
import { keyFor } from './model.js';

import { config, appName } from './firebase-config.js';
const app = initializeApp(config, appName);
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
  let tasks, labels = {}, loaded = new Set();
  const emit = () => {
    if (tasks && loaded.size === 2) next(tasks.rows, tasks.metadata, labels);
  };
  const stops = ['personal', 'feina'].map(menu => onSnapshot(
    doc(records(uid, 'categories'), menu), {includeMetadataChanges:true}, snapshot => {
      if (snapshot.metadata.fromCache && !loaded.has(menu)) return;
      labels = {...labels, [menu]:snapshot.exists() ? snapshot.data().labels : defaultLabels(menu)};
      loaded.add(menu);
      emit();
    }, error));
  stops.push(onSnapshot(records(uid), {includeMetadataChanges:true}, snapshot => {
    tasks = {rows:snapshot.docs.map(record => ({...record.data(), id:record.id})), metadata:snapshot.metadata};
    emit();
  }, error));
  return () => stops.forEach(stop => stop());
}

export function changeCategory(uid, menu, id, label, creating = false) {
  const ref = doc(records(uid, 'categories'), menu);
  return runTransaction(db, async tx => {
    const saved = await tx.get(ref);
    const labels = {...(saved.exists() ? saved.data().labels : defaultLabels(menu))};
    if (label === null) delete labels[id];
    else {
      if (Object.entries(labels).some(([key, value]) => key !== id && value.localeCompare(label, 'ca', {sensitivity:'base'}) === 0))
        throw new Error('Ja hi ha una categoria amb aquest nom.');
      if (label.localeCompare('Per classificar', 'ca', {sensitivity:'base'}) === 0)
        throw new Error('Per classificar ja existeix.');
      if (!(id in labels) && Object.keys(labels).length >= 60) throw new Error('Pots tenir fins a 60 categories per menú.');
      if (!creating && !(id in labels)) throw new Error('La categoria ja s’ha eliminat.');
      labels[id] = label;
    }
    tx.set(ref, {labels});
  });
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

// Only the authenticated owner can discover this private delivery document.
export async function dailyDelivery(uid) {
  if (!uid || auth.currentUser?.uid !== uid) throw new Error('El compte ha canviat.');
  const result = await getDocsFromServer(collection(db, 'marcbookDailyPush'));
  if (result.size !== 1) throw new Error('El servei d’avisos encara no està preparat.');
  const record = result.docs[0];
  return {
    endpoint:record.data().endpoint,
    enable:endpoint => updateDoc(record.ref, {endpoint}),
    disable:endpoint => runTransaction(db, async tx => {
      const saved = await tx.get(record.ref);
      if (saved.data()?.endpoint === endpoint) tx.update(record.ref, {endpoint:''});
    }),
  };
}
