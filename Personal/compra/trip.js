// Each record belongs to one signed-in shopper and one household. Read/modify/write
// runs in a single IndexedDB transaction, including when two tabs are open.
let database;
function openDatabase() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('marcbook-compra-offline', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('trips');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => { database = undefined; throw error; });
  return database;
}

async function record(user, owner, mode, update) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('trips', mode);
    const store = tx.objectStore('trips');
    const key = [user, owner];
    const request = store.get(key);
    let result;
    request.onsuccess = () => {
      result = request.result ?? {sections:{}, pending:[]};
      if (update) {
        update(result);
        store.put(result, key);
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? new Error('No s’ha pogut desar al dispositiu.'));
  });
}

export const readTrip = (user, owner) => record(user, owner, 'readonly');
export function writeRecipeDraft(user, owner, id, draft) {
  return record(user,owner,'readwrite', trip => {
    trip.recipeDrafts ??= {};
    if (draft) trip.recipeDrafts[id] = draft;
    else delete trip.recipeDrafts[id];
  });
}
function snapshotRows(products) {
  // Store plain display data. Firestore timestamps and SDK objects stay in Firestore.
  return Object.fromEntries(Object.entries(products).map(([id, product]) => {
    const {name, category, quantity, bought} = product;
    const row = {name,category,quantity,bought};
    const purchaseAt = product.purchaseAt || product.boughtAt?.toMillis?.();
    if (purchaseAt) row.purchaseAt = purchaseAt;
    for (const field of ['purchasedQuantity','recipeUses','recipeBaseline','recipeSource','recipePreviousQuantity']) {
      if (product[field] !== undefined) row[field] = product[field];
    }
    return [id,row];
  }));
}
export function saveSnapshot(user, owner, section, products) {
  return record(user, owner, 'readwrite', trip => { trip.sections[section] = snapshotRows(products); });
}
export function saveCatalogSnapshot(user, owner, section, entries) {
  return record(user, owner, 'readwrite', trip => {
    trip.catalog ??= {};
    trip.catalog[section] = entries.map(({name, category, quantity, favorite, removed, renamedTo, inStock, stockQuantity, availability, cycle, durations}) => ({name, category, quantity, favorite, removed, renamedTo, inStock, stockQuantity, availability, cycle, durations}));
  });
}
export function saveRecipesSnapshot(user, owner, recipes) {
  return record(user, owner, 'readwrite', trip => { trip.recipes = recipes; });
}
export function saveOffersSnapshot(user, owner, offers) {
  return record(user, owner, 'readwrite', trip => { trip.offers = offers; });
}
export function saveCardsSnapshot(user, owner, cards) {
  return record(user,owner,'readwrite', trip => { trip.cards = cards; });
}
export function savePatternSnapshot(user, owner, section, patterns) {
  return record(user, owner, 'readwrite', trip => {
    trip.patterns ??= {};
    trip.patterns[section] = patterns;
  });
}
export function queueChange(user, owner, action) {
  return record(user, owner, 'readwrite', trip => { trip.pending.push(action); });
}
export function finishChange(user, owner, token, section, confirmed) {
  return record(user, owner, 'readwrite', trip => {
    if (!trip.pending.some(change => change.token === token)) return;
    trip.pending = trip.pending.filter(change => change.token !== token);
    if (confirmed) trip.sections[section] = snapshotRows(confirmed);
  });
}
export async function tripOwners(user) {
  const db = await openDatabase();
  const keys = await new Promise((resolve, reject) => {
    const range = IDBKeyRange.bound([user], [user, []]);
    const request = db.transaction('trips').objectStore('trips').getAllKeys(range);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return keys.map(([,owner]) => owner);
}
// Move queued intentions and remove the retired cache in one device transaction.
export async function transferPending(user, previous, owner, aliases = {}) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('trips','readwrite');
    const store = tx.objectStore('trips');
    const source = store.get([user,previous]);
    const destination = store.get([user,owner]);
    destination.onsuccess = () => {
      if (!source.result) return;
      const trip = destination.result ?? {sections:{},pending:[]};
      const tokens = new Set(trip.pending.map(a=>a.token));
      const older = source.result.pending.filter(a=>!tokens.has(a.token)).map(action => {
        const alias = aliases[action.section]?.[action.id];
        return action.type === 'check' && alias ? {...action,id:alias} : action;
      });
      trip.pending = [...older,...trip.pending];
      store.put(trip,[user,owner]);
      store.delete([user,previous]);
    };
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
export async function forgetTrip(user, owner) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('trips', 'readwrite');
    tx.objectStore('trips').delete([user, owner]);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}

export function projectChanges(products, actions, section) {
  const rows = {...products};
  for (const action of actions) {
    if (action.section !== section) continue;
    if (action.type === 'check') {
      const previous = rows[action.id];
      if (previous) {
        const row = {...previous, bought:action.bought};
        if (action.bought && action.options?.purchase) {
          row.purchasedQuantity = action.options.purchase.amount;
          row.purchaseAt = action.options.purchase.at;
        }
        if (!action.bought && previous.bought) {
          delete row.recipeUses;
          delete row.recipeBaseline;
        }
        rows[action.id] = row;
      }
    } else if (action.type === 'catalog' && action.original && action.fields) {
      for (const [id, row] of Object.entries(rows)) {
        if (row.name !== action.original.name) continue;
        rows[id] = {...row, name:action.fields.name,
          category:action.fields.category !== action.original.category ? action.fields.category : row.category,
          quantity:action.fields.quantity !== action.original.quantity ? action.fields.quantity : row.quantity};
      }
    } else if (action.type === 'add') {
      for (const {id, fields} of action.entries) rows[id] ??= {...fields, bought:false};
    }
  }
  return rows;
}
