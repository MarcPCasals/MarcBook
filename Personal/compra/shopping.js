import { collection, doc, getDocFromServer, getDocsFromServer, query, where, onSnapshot, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import {purchaseTotal,purchaseDates,latestCycle,depletionHistory,reviewDue} from './stock-review.js?v=24';
import {recordVisit} from './availability.js?v=34';
import {purchasedBalance} from './recipes.js?v=24';
import {recordChange} from './activity.js?v=26';
import {catalogRef, hashId, list, ProductError} from './shopping-refs.js?v=26';
import {recipesUsing, renameIngredient} from './recipe-store.js?v=26';
export {watchRecipes, saveRecipe, deleteRecipe, cookRecipe, setInStock, cancelRecipe, applyRecipe} from './recipe-store.js?v=26';
import { auth, db } from './firebase.js?v=26';
import {storeName,storeMatchRank} from './stores.js?v=34';

import { calendarDay, isPostponed, purchasePatterns } from './recommendations.js?v=23';
import { entriesFor, initialCatalog, key } from './catalog.js?v=11';

export {ProductError};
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

export async function migratedTrip(user, previous) {
  if (auth.currentUser?.uid !== user) throw new ProductError('El compte ha canviat.');
  return (await getDocFromServer(doc(db,'marcbookShoppingRedirects',previous))).data();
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

async function priceRef(uid, owner, product, store) {
  return doc(offers(uid, owner), await hashId(JSON.stringify([key(product), key(store)])));
}

function writeVisit(tx, snap, product, observation) {
  const entry = snap.data();
  if (entry?.removed || entry?.renamedTo) throw new ProductError('La fitxa del catàleg ha canviat. Torna a obrir el producte.');
  const availability = recordVisit(entry?.availability,observation);
  if (entry?.availability === availability) return;
  const defaults = entry ? {} : {name:product.name,category:product.category,quantity:product.quantity};
  tx.set(snap.ref,{...defaults,availability},{merge:true});
}

export async function saveVisit(uid,owner,section,product,observation) {
  const ref = await catalogRef(list(uid,owner,section),product.name);
  return runTransaction(db,async tx => {
    writeVisit(tx,await tx.get(ref),product,observation);
    recordChange(tx,uid,owner,'catalog');
  });
}

export async function changeOffer(uid, owner, original, fields, replay = false, newSection = null, sighting) {
  if (fields) fields = {...fields,store:storeName(fields.store)};
  const {product, store} = original ?? fields;
  const canonical = storeName(store);
  const ref = await priceRef(uid, owner, product, canonical);
  const sources = await Promise.all((original?.sourceStores ?? [store]).map(s=>priceRef(uid,owner,product,s)));
  const refs = [...new Map([ref,...sources].map(r=>[r.path,r])).values()];
  const catalogRefs = await Promise.all(['menjar','llar'].map(tab => catalogRef(list(uid,owner,tab),product)));
  return runTransaction(db, async tx => {
    const [prices, catalog] = await Promise.all([
      Promise.all(refs.map(ref=>tx.get(ref))),Promise.all(catalogRefs.map(ref=>tx.get(ref)))
    ]);
    const price = prices.filter(p=>p.exists()).sort((a,b)=>b.data().updatedAt.toMillis()-a.data().updatedAt.toMillis()
      || storeMatchRank(b.data().store)-storeMatchRank(a.data().store))[0];
    const saved = price?.data();
    if (catalog.some(c => c.data()?.renamedTo)) throw new ProductError('Aquest producte ha canviat de nom. Tanca la fitxa i torna-la a obrir.');
    if (sighting && fields) writeVisit(tx,catalog[sighting.section === 'llar' ? 1 : 0],sighting.product,sighting.observation);
    if (replay && fields && saved && ['cents','size','unit'].every(k => fields[k] === saved[k])) {
      const obsolete = prices.filter(p=>p.exists() && p.ref.path !== ref.path);
      if (!obsolete.length) return;
      recordChange(tx,uid,owner,'price');
      for (const source of obsolete) tx.delete(source.ref);
      if (price.ref.path !== ref.path) tx.set(ref,{...fields,updatedAt:serverTimestamp()});
      return;
    }
    if (!original && saved) throw new ProductError('Aquest preu ja és a la base. Obre’l amb «Edita».');
    if (original && (!saved || (!replay && saved.updatedAt.toMillis() !== original.updatedAt) ||
      ['cents','size','unit'].some(k => original[k] !== saved[k]))) {
      throw new ProductError('El preu ha canviat. Tanca la fitxa i torna-la a obrir.');
    }
    recordChange(tx, uid, owner, 'price');
    if (fields && ['menjar','llar'].includes(newSection) && !catalog.some(s => s.exists() && !s.data().removed)) {
      const target = catalog[newSection === 'menjar' ? 0 : 1];
      const defaults = target.data() ?? initialCatalog[newSection].get(key(product)) ?? {name:product, quantity:'', category:'Altres'};
      tx.set(target.ref,{name:defaults.name, quantity:defaults.quantity, category:defaults.category, removed:false},{merge:true});
    }
    for (const source of prices) if (source.exists() && (!fields || source.ref.path !== ref.path)) tx.delete(source.ref);
    if (fields) tx.set(ref, {...fields, updatedAt:serverTimestamp()});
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
    recordChange(tx, uid, ownerId, 'catalog');
    tx.set(saved.ref, {...defaults, snoozedAt:serverTimestamp()}, {merge:true});
  });
}

export async function setFavorite(uid, ownerId, tab, {name, category, quantity}, favorite) {
  const ref = await catalogRef(list(uid, ownerId, tab), name);
  return runTransaction(db, async tx => {
    const saved = await tx.get(ref);
    const defaults = saved.exists() ? {} : {name, category, quantity};
    recordChange(tx, uid, ownerId, 'catalog');
    tx.set(ref, {...defaults, favorite, ...(favorite ? {removed:false} : {})}, {merge:true});
  });
}

function sameFields(a, b) {
  return a?.name === b.name && a.category === b.category && a.quantity === b.quantity;
}

// Product names identify the shared defaults used by autocomplete and restocking.
export async function editCatalog(uid, ownerId, tab, original, fields, replay = false, observedAt = Date.now()) {
  const ref = list(uid, ownerId, tab);
  const name = original?.name ?? fields.name;
  const source = await catalogRef(ref, name);
  const rename = fields && key(name) !== key(fields.name);
  const target = rename ? await catalogRef(ref, fields.name) : source;
  const nameChanged = original && fields && name !== fields.name;
  const activity = doc(db,'marcbookShopping',ownerId,'lists','home','activity','latest');
  let revision, priceMoves = [], recipeRefs = [];
  if (nameChanged) {
    revision = (await getDocFromServer(activity)).data()?.at?.valueOf();
    const [allPrices, using] = await Promise.all([
      getDocsFromServer(offers(uid,ownerId)), recipesUsing(uid,ownerId,tab,name),
    ]);
    recipeRefs = using;
    priceMoves = await Promise.all(allPrices.docs.filter(d => key(d.data().product) === key(name)).map(async d => ({
      source:d.ref, target:await priceRef(uid,ownerId,fields.name,storeName(d.data().store))
    })));
  }
  return runTransaction(db, async tx => {
    const [listDoc, stored, destination] = await Promise.all([tx.get(ref), tx.get(source), rename ? tx.get(target) : null]);
    const memory = [stored.data(), destination?.data()].filter(Boolean);
    const entries = entriesFor(tab, listDoc.data()?.products, memory);
    const current = entries.get(key(name));
    const targetEntry = fields && entries.get(key(fields.name));
    const stockChanged = fields && Object.hasOwn(fields, 'inStock');
    if (replay && (!fields ? !current : sameFields(targetEntry, fields) && (!rename || !current)
      && (!stockChanged || Boolean(targetEntry?.inStock) === fields.inStock))) return;
    if (stockChanged && original && current && Boolean(current.inStock) !== Boolean(original.inStock)
      && Boolean(current.inStock) !== fields.inStock) throw new ProductError('El rebost ha canviat. Torna a obrir la fitxa.');
    if ((!original || rename) && entries.has(key(fields.name))) throw new ProductError('Ja hi ha un producte amb aquest nom al catàleg.');
    if (original && !sameFields(current, original)) throw new ProductError('La fitxa ha canviat. Tanca-la i torna-la a obrir.');
    const movedPrices = [], linkedRecipes = [];
    if (nameChanged) {
      const state = await tx.get(activity);
      if (state.data()?.at?.valueOf() !== revision) throw new ProductError('Hi ha hagut un altre canvi. Torna a desar el nom.');
      linkedRecipes.push(...await Promise.all(recipeRefs.map(recipe => tx.get(recipe))));
      for (const move of priceMoves) {
        const [oldPrice,newPrice] = await Promise.all([tx.get(move.source), tx.get(move.target)]);
        if (move.source.path !== move.target.path && newPrice.exists()) throw new ProductError('El nom nou ja té preus anotats. Tria un altre nom.');
        if (oldPrice.exists()) movedPrices.push({...move, data:oldPrice.data()});
      }
    }
    recordChange(tx, uid, ownerId, 'catalog');
    for (const recipe of linkedRecipes) renameIngredient(tx, recipe, tab, name, fields.name);
    const priceWinners = new Map();
    for (const move of movedPrices) {
      if (move.source.path !== move.target.path) tx.delete(move.source);
      const previous = priceWinners.get(move.target.path);
      if (!previous || move.data.updatedAt.toMillis() > previous.data.updatedAt.toMillis()
        || move.data.updatedAt.toMillis() === previous.data.updatedAt.toMillis() && storeMatchRank(move.data.store) > storeMatchRank(previous.data.store)) priceWinners.set(move.target.path,move);
    }
    for (const move of priceWinners.values()) {
      tx.set(move.target,{...move.data,store:storeName(move.data.store),product:fields.name,updatedAt:serverTimestamp()});
    }
    if (rename || !fields) {
      tx.set(source, {name:original.name, category:original.category, quantity:original.quantity, removed:true, favorite:false, ...(rename ? {renamedTo:fields.name} : {})});
    }
    if (fields && original) {
      const products = {...listDoc.data()?.products};
      let changed = false;
      for (const [id, product] of Object.entries(products)) {
        if (key(product.name) !== key(name)) continue;
        products[id] = {...product, name:fields.name,
          category:fields.category !== original.category ? fields.category : product.category,
          quantity:fields.quantity !== original.quantity ? fields.quantity : product.quantity};
        changed = true;
      }
      if (changed) tx.set(ref,{products});
    }
    if (fields) {
      const favorite = rename && typeof current.favorite === 'boolean' ? {favorite:current.favorite} : {};
      const count = rename ? {stockQuantity:current.stockQuantity ?? '',availability:current.availability ?? [],cycle:current.cycle ?? {},durations:current.durations ?? []} : stockChanged && Boolean(current?.inStock) !== fields.inStock ? {stockQuantity:''} : {};
      const stock = rename && typeof current.inStock === 'boolean' ? {inStock:current.inStock} : {};
      const exhausted = stockChanged && !fields.inStock && current?.inStock;
      if (exhausted && current.cycle?.at > observedAt) throw new ProductError('Hi ha una compra posterior. Revisa el rebost abans de marcar que s’ha acabat.');
      const history = exhausted ? depletionHistory(current,observedAt) : {};
      const updated = {...count,...history,...stock,...fields,...favorite,removed:false,renamedTo:''};
      tx.set(target,updated,{mergeFields:Object.keys(updated)});
    }
  });
}

export async function answerStockReview(uid,owner,section,name,expectedAt,outcome) {
  if (!['stop','low','empty','still'].includes(outcome)) throw new ProductError('Tria una resposta.');
  const ref = list(uid,owner,section), entryRef = await catalogRef(ref,name);
  const other = list(uid,owner,section === 'menjar' ? 'llar' : 'menjar');
  return runTransaction(db,async tx => {
    const [entryDoc,listDoc,otherDoc] = await Promise.all([tx.get(entryRef),tx.get(ref),tx.get(other)]);
    const products = listDoc.data()?.products ?? {};
    const entry = entriesFor(section,products,[entryDoc.data()].filter(Boolean)).get(key(name));
    const cycle = latestCycle(entry,purchaseDates(products).get(key(name)));
    const now = Date.now(), today = calendarDay(now);
    if (!entry || cycle.at !== expectedAt || !reviewDue(cycle,today,entry)) throw new ProductError('La llar ja ha actualitzat aquest producte. Revisa la llista.');
    const patch = {name:entry.name,category:entry.category,quantity:entry.quantity,cycle:{...cycle,outcome,reviewed:now}};
    if (outcome !== 'still') {
      patch.inStock = outcome === 'low';
      patch.stockQuantity = '';
      const sample = {kind:outcome === 'low' ? 'low' : 'empty',days:today-calendarDay(cycle.at),start:cycle.at,at:now};
      patch.durations = [...(entry.durations || []),sample].slice(-24);
    }
    const exists = [...Object.values(products), ...Object.values(otherDoc.data()?.products ?? {})].some(p=>!p.bought && key(p.name) === key(name));
    if (['low','empty'].includes(outcome) && !exists) {
      const previous = Object.entries(products).find(([,p])=>p.bought && key(p.name) === key(name));
      const id = previous?.[0] ?? crypto.randomUUID();
      products[id] = {name:entry.name,category:entry.category,quantity:entry.quantity,bought:false,...(previous?.[1].purchaseToken ? {purchaseToken:previous[1].purchaseToken} : {})};
      tx.set(ref,{products});
      tx.set(doc(collection(ref,'additions')),{at:serverTimestamp(),items:[{name:entry.name,productId:id,source:previous?'reobert':'alta'}]});
    }
    tx.set(entryRef,patch,{mergeFields:Object.keys(patch)});
    recordChange(tx,uid,owner,'pantry');
  });
}

// All reads precede all writes. The same transaction commits the list, its
// defaults and the dated additions, including when Firestore retries a paste.
export async function change(uid, ownerId, tab, modify, options = {}, committed) {
  const ref = list(uid, ownerId, tab);
  const eventRef = doc(collection(ref, 'additions'));
  const saved = await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    const before = snapshot.data()?.products ?? {};
    if (options.purchase) {
      const row = before[options.purchase.id];
      if (row?.purchaseToken === options.purchase.token) {
        return {sections:{[tab]:before},value:{products:before,skipped:[]}};
      }
      if (!row || row.bought || key(row.name) !== key(options.purchase.name)) {
        return {sections:{[tab]:before},value:{products:before,skipped:[options.purchase.name]}};
      }
    }
    if (options.favoriteName) {
      const other = await tx.get(list(uid, ownerId, tab === 'menjar' ? 'llar' : 'menjar'));
      const name = key(options.favoriteName);
      if ([...Object.values(before), ...Object.values(other.data()?.products ?? {})].some(p => !p.bought && key(p.name) === name)) {
        return {
          sections:{[tab]:before,[tab === 'menjar' ? 'llar' : 'menjar']:other.data()?.products ?? {}},
          value:{products:before,skipped:[options.favoriteName]}
        };
      }
    }
    if (options.proposal) await checkRecommendation(tx, uid, ownerId, tab, before, options.proposal);
    const products = {...before};
    const result = modify(products);
    const oldByName = new Map(Object.values(before).map(p => [key(p.name), p]));
    const pendingNames = new Set(Object.values(before).filter(p => !p.bought).map(p => key(p.name)));
    const updates = [];
    const additions = [];
    for (const id of new Set([...Object.keys(before), ...Object.keys(products)])) {
      const old = before[id], item = products[id];
      if (old === item) continue;
      const nameKey = key((item ?? old).name);
      // Reactivation is a dated need, except for a freshly corrected check.
      const checkedAt = old?.boughtAt?.toMillis?.() ?? old?.purchaseAt;
      const correction = !options.proposal && !options.favoriteName && checkedAt != null && Date.now() - checkedAt < 60000;
      if (item && !item.bought && !options.undo && (!old || (old.bought && !correction))
          && !pendingNames.has(nameKey)) {
        additions.push({name:item.name, productId:id, source:old ? 'reobert' : 'alta'});
        pendingNames.add(nameKey);
      }
      updates.push({item, old, correction, nameKey, ref:await catalogRef(ref, (item ?? old).name)});
    }
    if (!updates.length) {
      if (options.sighting) {
        const {product, observation} = options.sighting;
        const row = products[options.sighting.id];
        if (row?.bought && key(row.name) === key(product.name)) {
          writeVisit(tx,await tx.get(await catalogRef(ref,product.name)),product,observation);
        }
      }
      return {sections:{[tab]:products},value:result};
    }
    const saved = await Promise.all(updates.map(entry => tx.get(entry.ref)));
    updates.forEach(({item, old, correction, nameKey, ref:entryRef}, index) => {
      const known = saved[index].data();
      if (options.sighting && item?.bought && key(options.sighting.product.name) === nameKey) {
        writeVisit(tx,saved[index],options.sighting.product,options.sighting.observation);
      }
      if (known?.removed) return;
      const defaults = known ?? oldByName.get(nameKey) ?? initialCatalog[tab].get(nameKey);
      if (item && (!old || options.proposal || options.favoriteName) && !options.undo && defaults) {
        if (options.autoCategory) item.category = defaults.category;
        if (options.autoQuantity) item.quantity = defaults.quantity;
      }
      // Buying, undoing and deleting preserve preferences. If a legacy row is
      // being removed this also keeps its only surviving copy of the defaults.
      const fieldsChanged = item && !options.undo && (!old || !sameFields(old, item));
      const source = fieldsChanged ? item : known ?? old ?? item;
      const entry = {name:source.name, category:source.category, quantity:source.quantity};
      if (fieldsChanged && (options.rememberQuantity === false || (old && old.quantity === item.quantity && key(old.name) === nameKey))) {
        entry.quantity = defaults?.quantity ?? '';
      }
      const purchased = item?.bought && old && !old.bought && !options.undo;
      if (purchased) {
        const purchase = options.purchase;
        if (purchase && key(item.name) !== key(purchase.name)) throw new ProductError('El producte ha canviat. Torna a obrir la compra.');
        const at = purchase?.at ?? Date.now();
        const amount = purchase ? purchase.amount : item.quantity;
        if (purchase?.before && known?.inStock !== true) throw new ProductError('Ha canviat el rebost. Revisa la quantitat.');
        let total;
        if (purchase) {
          try { total = purchaseTotal(known,amount,purchase.before,item.name); }
          catch (error) { throw new ProductError(error.message); }
        } else total = known?.stockQuantity ? purchasedBalance(known,amount,item.name) : '';
        const previous = latestCycle(known,purchaseDates(before).get(nameKey));
        entry.cycle = at >= (previous.at || 0) ? {at,token:purchase?.token ?? ''} : previous;
        entry.inStock = true;
        entry.stockQuantity = total;
        if (purchase) item.purchaseToken = purchase.token;
        item.purchaseAt = at;
        item.purchasedQuantity = amount;
        item.stockReceipt = {before:known?.stockQuantity ?? '',stocked:!!known?.inStock,after:total,previous};
      }
      if (old?.bought && item && !item.bought && old.stockReceipt) {
        const receipt = old.stockReceipt;
        const currentCycle = !old.purchaseAt || (known?.cycle?.at === old.purchaseAt && !known.cycle.outcome);
        if (correction && !options.undo && currentCycle && known?.stockQuantity === receipt.after && known.inStock) {
          entry.stockQuantity = receipt.before;
          entry.inStock = receipt.stocked;
          if (receipt.previous) entry.cycle = receipt.previous;
        }
        delete item.purchasedQuantity;
        delete item.purchaseAt;
        delete item.stockReceipt;
      }
      if (!sameFields(known, entry) || 'stockQuantity' in entry || (entry.inStock && !known?.inStock)) tx.set(entryRef, entry, {mergeFields:Object.keys(entry)});
    });
    recordChange(tx, uid, ownerId, 'list');
    tx.set(ref, {products});
    if (additions.length) tx.set(eventRef, {at:serverTimestamp(), items:additions});
    return {sections:{[tab]:products},value:result};
  });
  committed?.(saved.sections);
  return saved.value;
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
  if (original && key(product.name) !== key(original.name)) {
    delete product.recipeUses;
    delete product.recipeBaseline;
  } else if (original && product.recipeUses?.length && fields.quantity !== undefined && fields.quantity !== original.quantity) {
    product.recipeBaseline = product.quantity;
    product.recipeSource = 'manual';
  }
  products[id] = product;
}

export function setBought(products, id, bought, allowDuplicate) {
  const product = current(products, id);
  if (product.bought === bought) return;
  checkPending(products, {...product, bought}, id, allowDuplicate);
  products[id] = {...product, bought};
  if (bought) products[id].boughtAt = serverTimestamp();
  else {
    delete products[id].boughtAt;
    delete products[id].recipeUses;
    delete products[id].recipeBaseline;
  }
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
