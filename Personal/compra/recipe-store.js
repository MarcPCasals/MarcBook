import {collection, doc, getDocsFromServer, onSnapshot, query, runTransaction, serverTimestamp, where} from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';
import {db} from './firebase.js?v=26';
import {depletionHistory} from './stock-review.js?v=24';
import {recordChange} from './activity.js?v=26';
import {initialCatalog, key} from './catalog.js?v=11';
import {positiveStock, validStockQuantity, stockBalance, scaleQuantity, deriveIngredientRow, ingredientKey, removeRecipeUse, revisedContribution, cancellationChanges, cancellationSummary} from './recipes.js?v=24';
import {catalogRef, list, ProductError} from './shopping-refs.js?v=26';

const sections = ['menjar', 'llar'];
const recipes = (uid, owner) => collection(list(uid, owner, 'home'), 'recipes');

export function watchRecipes(uid, owner, next, error) {
  return onSnapshot(recipes(uid, owner), {includeMetadataChanges:true}, snap => {
    if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) next(snap.docs.map(d => ({...d.data(), id:d.id})));
  }, error);
}

export async function recipesUsing(uid, owner, section, name) {
  const snap = await getDocsFromServer(query(recipes(uid, owner),
    where('ingredientKeys', 'array-contains', ingredientKey({section, name}))));
  return snap.docs.map(d => d.ref);
}

export function renameIngredient(tx, snap, section, name, newName) {
  if (!snap.exists()) return;
  const source = ingredientKey({section, name});
  const ingredients = snap.data().ingredients.map(i => ingredientKey(i) === source ? {...i, name:newName} : i);
  const ingredientKeys = ingredients.map(ingredientKey);
  if (new Set(ingredientKeys).size !== ingredients.length) {
    throw new ProductError('La recepta «' + snap.data().name + '» ja conté un ingredient amb el nom nou.');
  }
  tx.update(snap.ref, {ingredients, ingredientKeys, version:crypto.randomUUID()});
}

function cleanRecipe(fields) {
  const name = fields.name.trim();
  const servings = Number(fields.servings);
  if (!name || name.length > 200) throw new ProductError('Escriu un nom de recepta de fins a 200 caràcters.');
  if (!Number.isInteger(servings) || servings < 1 || servings > 100) throw new ProductError('Indica entre 1 i 100 racions.');
  if (!Array.isArray(fields.ingredients) || !fields.ingredients.length || fields.ingredients.length > 100) {
    throw new ProductError('Indica entre 1 i 100 ingredients.');
  }
  const ingredients = fields.ingredients.map(i => {
    const section = i.section ?? 'menjar', name = i.name.trim(), quantity = (i.quantity ?? '').trim();
    if (!sections.includes(section) || !name || name.length > 200 || quantity.length > 80) {
      throw new ProductError('Revisa el nom i la quantitat de cada ingredient.');
    }
    return {section, name, quantity};
  });
  const ingredientKeys = ingredients.map(ingredientKey);
  if (new Set(ingredientKeys).size !== ingredients.length) throw new ProductError('Hi ha un ingredient repetit. Agrupa’n les quantitats.');
  return {name, servings, ingredients, ingredientKeys};
}

async function currentRecipe(tx, ref, original) {
  const stored = (await tx.get(ref)).data();
  if (!stored || stored.version !== original.version || stored.round !== original.round) {
    throw new ProductError('Aquesta recepta ha canviat. Torna-la a obrir per veure l’última versió.');
  }
  return {...stored, id:ref.id};
}

async function readLists(tx, uid, owner) {
  const docs = await Promise.all(sections.map(section => tx.get(list(uid, owner, section))));
  return Object.fromEntries(sections.map((section, n) => [section, {
    ref:docs[n].ref, rows:docs[n].data()?.products ?? {}, changed:false, additions:[],
  }]));
}

function writeLists(tx, lists) {
  for (const {changed, ref, rows, additions} of Object.values(lists)) {
    if (!changed) continue;
    tx.set(ref, {products:rows});
    if (additions.length) tx.set(doc(collection(ref, 'additions')), {at:serverTimestamp(), items:additions});
  }
}

function detachUses(tx, lists, recipe) {
  for (const area of Object.values(lists)) {
    for (const [id, row] of Object.entries(area.rows)) {
      if (!row.recipeUses?.some(use => use.recipeId === recipe.id && use.round === recipe.round)) continue;
      area.rows[id] = {...row, ...removeRecipeUse(row, recipe)};
      area.changed = true;
    }
  }
  writeLists(tx, lists);
}

function removeContribution(area, id, effect, patch) {
  if (effect === 'remove') delete area.rows[id];
  else {
    const row = {...area.rows[id], ...patch};
    if (!patch.recipeUses.length) {
      delete row.recipeUses;
      delete row.recipeBaseline;
      delete row.recipeSource;
      delete row.recipePreviousQuantity;
    }
    area.rows[id] = row;
  }
  area.changed = true;
}

function updatePlannedIngredients(tx, lists, current, edited, stock) {
  const ingredients = new Map(edited.ingredients.map((i,n) => [ingredientKey(i),{ingredient:i,entry:stock[n].data()}]));
  const products = Object.fromEntries(Object.entries(lists).map(([section,area]) => [section,area.rows]));
  for (const {section,id,effect,patch} of cancellationChanges(current,products)) {
    const area = lists[section], row = area.rows[id];
    const match = ingredients.get(ingredientKey({section,name:row.name}));
    if (!match) { removeContribution(area,id,effect,patch); continue; }
    const {ingredient,entry} = match;
    const balance = current.plannedServings && !row.bought &&
      stockBalance(entry,scaleQuantity(ingredient.quantity,current.plannedServings/edited.servings),ingredient.name);
    const prior = row.recipeUses?.find(use => use.recipeId === current.id && use.round === current.round);
    if (prior?.partialStock && balance && !balance.missing) { removeContribution(area,id,effect,patch); continue; }
    const fields = revisedContribution(row,current,edited,ingredient,balance?.missing || undefined);
    if (fields && balance?.missing && !row.bought) fields.recipeUses.find(use => use.recipeId === current.id && use.round === current.round).partialStock = true;
    if (!fields) continue;
    area.rows[id] = {...row,...fields};
    area.changed = true;
  }
  writeLists(tx,lists);
}

async function readIngredients(tx, uid, owner, ingredients) {
  return Promise.all(ingredients.map(async i => tx.get(await catalogRef(list(uid, owner, i.section), i.name))));
}

function checkName(entry) {
  if (entry?.renamedTo) throw new ProductError('Un ingredient ha canviat de nom. Actualitza la recepta amb el nom del catàleg.');
}

function defaultsFor(i, entry, rows = {}) {
  const known = entry ?? Object.values(rows).find(row => key(row.name) === key(i.name))
    ?? initialCatalog[i.section].get(key(i.name));
  return {name:known?.name ?? i.name, category:known?.category ?? 'Altres', quantity:known?.quantity ?? ''};
}

export async function saveRecipe(uid, owner, original, fields) {
  const data = cleanRecipe(fields);
  const group = recipes(uid,owner);
  const ref = original ? doc(group, original.id) : doc(group);
  const version = crypto.randomUUID();
  await runTransaction(db, async tx => {
    const current = original ? await currentRecipe(tx, ref, original) : null;
    const [stock, lists] = await Promise.all([readIngredients(tx, uid, owner, data.ingredients), readLists(tx, uid, owner)]);
    const ingredients = data.ingredients.map((i,n) => {
      const saved = stock[n].data();
      checkName(saved);
      const known = defaultsFor(i, saved, lists[i.section].rows);
      if (!saved || saved.removed) tx.set(stock[n].ref, {...known, removed:false}, {merge:true});
      return {...i, name:known.name};
    });
    if (current) updatePlannedIngredients(tx, lists, current, {...data,ingredients},stock);
    tx.set(ref, {...data, ingredients, version, round:current?.round ?? 1, plannedServings:current?.plannedServings ?? 0});
    recordChange(tx, uid, owner, 'recipe');
  });
  return ref.id;
}

export async function deleteRecipe(uid, owner, original) {
  const ref = doc(recipes(uid,owner), original.id);
  return runTransaction(db, async tx => {
    const recipe = await currentRecipe(tx, ref, original);
    detachUses(tx, await readLists(tx, uid, owner), recipe);
    tx.delete(ref);
    recordChange(tx, uid, owner, 'recipe');
  });
}

export async function setInStock(uid, owner, section, entry, inStock, stockQuantity) {
  const ref = await catalogRef(list(uid, owner, section), entry.name);
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    const known = snap.data();
    checkName(known);
    if (known?.removed) throw new ProductError('Aquest producte s’ha eliminat del catàleg.');
    if (stockQuantity !== undefined) {
      if (stockQuantity.length > 80 || !validStockQuantity(stockQuantity,entry.name)) throw new ProductError('Indica una quantitat com ara 6, 500 g o 1,5 l.');
      if ((known?.stockQuantity ?? '') !== (entry.stockQuantity ?? '') || Boolean(known?.inStock) !== Boolean(entry.inStock)) throw new ProductError('El rebost ha canviat. Torna a obrir la quantitat.');
      if (stockQuantity) inStock = positiveStock(stockQuantity,entry.name);
    }
    if (Boolean(known?.inStock) === inStock && (stockQuantity === undefined || stockQuantity === (known?.stockQuantity ?? ''))) return;
    const defaults = known ? {} : {name:entry.name, category:entry.category ?? 'Altres', quantity:entry.quantity ?? ''};
    tx.set(ref, {...defaults,...(!inStock ? depletionHistory(known,Date.now()) : {}), inStock, stockQuantity:stockQuantity ?? ''}, {merge:true});
    recordChange(tx, uid, owner, 'pantry');
  });
}

function addRefill(lists, ingredient, entry) {
  const name = key(ingredient.name);
  if (Object.values(lists).some(area => Object.values(area.rows).some(p => !p.bought && key(p.name) === name))) return false;
  const area = lists[ingredient.section];
  const previous = Object.entries(area.rows).find(([,p]) => key(p.name) === name);
  const fields = defaultsFor(ingredient,entry,area.rows);
  const id = previous?.[0] ?? crypto.randomUUID();
  area.rows[id] = {...fields,bought:false};
  area.changed = true;
  area.additions.push({name:fields.name,productId:id,source:previous ? 'reobert' : 'alta'});
  return true;
}

export async function applyRecipe(uid, owner, original, servings, choices, refills = []) {
  if (!Number.isInteger(servings) || servings < 1 || servings > 100) throw new ProductError('Indica entre 1 i 100 racions.');
  const refill = new Set(refills);
  const wanted = new Map(choices.map(i => [ingredientKey(i), i]));
  const ref = doc(recipes(uid, owner), original.id);
  return runTransaction(db, async tx => {
    const recipe = await currentRecipe(tx, ref, original);
    if (original.plannedServings !== recipe.plannedServings && servings !== recipe.plannedServings) {
      throw new ProductError('Les racions previstes han canviat. Torna a obrir la recepta.');
    }
    const lists = await readLists(tx, uid, owner);
    const resized = i => recipe.plannedServings && recipe.plannedServings !== servings &&
      Object.values(lists[i.section].rows).some(row => !row.bought && key(row.name) === key(i.name) &&
        row.recipeUses?.some(use => use.recipeId === recipe.id && use.round === recipe.round));
    const ingredients = recipe.ingredients.filter(i => wanted.has(ingredientKey(i)) || refill.has(ingredientKey(i)) || resized(i));
    const stock = await readIngredients(tx, uid, owner, ingredients);
    let changed = 0;
    const skipped = [];
    ingredients.forEach((i,n) => {
      const entry = stock[n].data();
      checkName(entry);
      const quantity = scaleQuantity(i.quantity,servings / recipe.servings);
      const balance = stockBalance(entry,quantity,i.name);
      if (refill.has(ingredientKey(i)) && balance?.low && !balance.missing) {
        if (addRefill(lists,i,entry)) changed++;
      }
      if (!wanted.has(ingredientKey(i)) && !resized(i)) return;
      if (entry?.inStock && !entry.removed && !balance?.missing && !resized(i) && !wanted.get(ingredientKey(i))?.includeStocked) {
        skipped.push(i.name);
        return;
      }
      const area = lists[i.section];
      const matching = Object.entries(area.rows).filter(([,row]) => key(row.name) === key(i.name));
      const [id, row] = matching.find(([,row]) => !row.bought) ?? matching[0] ?? [crypto.randomUUID(), null];
      const known = defaultsFor(i, entry, area.rows);
      const patch = deriveIngredientRow(recipe, i, servings, row, balance?.missing || quantity);
      const belongsToRecipe = use => use.recipeId === recipe.id && use.round === recipe.round;
      const assigned = row?.recipeUses?.find(belongsToRecipe);
      if (assigned?.partialStock && resized(i) && balance && !balance.missing) {
        const [removal] = cancellationChanges(recipe,{[i.section]:{[id]:row}});
        removeContribution(area,id,removal.effect,removal.patch);
        changed++;
        return;
      }
      if (balance?.missing) patch.recipeUses.find(belongsToRecipe).partialStock = true;
      if (!row?.bought && assigned?.name === recipe.name && row.quantity === patch.quantity
        && row.recipeBaseline === patch.recipeBaseline && assigned.quantity === patch.recipeUses.find(belongsToRecipe).quantity) return;
      const updated = {...(row ?? known), ...patch, bought:false};
      if (!row || row.bought || !row.recipeUses?.length) {
        updated.recipeSource = !row ? 'new' : row.bought ? 'bought' : 'manual';
        if (row?.bought) updated.recipePreviousQuantity = row.quantity;
      }
      delete updated.boughtAt;
      area.rows[id] = updated;
      area.changed = true;
      changed++;
      if (!row || row.bought) area.additions.push({name:updated.name, productId:id, source:row ? 'reobert' : 'alta'});
      if (!entry || entry.removed) tx.set(stock[n].ref, {...known, removed:false}, {merge:true});
    });
    writeLists(tx, lists);
    if (recipe.plannedServings !== servings) tx.update(ref, {plannedServings:servings});
    if (changed || recipe.plannedServings !== servings) recordChange(tx, uid, owner, changed ? 'list' : 'recipe');
    return {changed, skipped};
  });
}

export function cookRecipe(uid, owner, original, exhausted, servings = original.plannedServings || original.servings, refills = [], preview) {
  const ref = doc(recipes(uid, owner), original.id);
  const usedUp = new Set(exhausted.map(ingredientKey)), refill = new Set(refills);
  if (!Number.isInteger(servings) || servings < 1 || servings > 100) throw new ProductError('Revisa les racions.');
  return runTransaction(db, async tx => {
    const recipe = await currentRecipe(tx, ref, original);
    if (recipe.plannedServings !== original.plannedServings) throw new ProductError('Les racions han canviat. Torna a obrir el plat.');
    const [stock, lists] = await Promise.all([readIngredients(tx, uid, owner, recipe.ingredients), readLists(tx, uid, owner)]);
    recipe.ingredients.forEach((i,n) => {
      const snap = stock[n], entry = snap.data(), id = ingredientKey(i);
      checkName(entry);
      if (preview && preview[id] !== JSON.stringify([!!entry?.inStock,entry?.stockQuantity || ''])) {
        throw new ProductError('El rebost ha canviat. Torna a obrir la confirmació per revisar què queda.');
      }
      const balance = stockBalance(entry,scaleQuantity(i.quantity,servings/recipe.servings),i.name);
      const exhausted = balance ? balance.empty : usedUp.has(id);
      const history = exhausted ? depletionHistory(entry,Date.now()) : {};
      if (balance) tx.update(snap.ref,{...history,stockQuantity:balance.after,inStock:!balance.empty});
      else if (entry?.inStock && exhausted) tx.update(snap.ref,{...history,inStock:false,stockQuantity:''});
      if (refill.has(id) && (balance?.low || usedUp.has(id))) addRefill(lists,i,entry);
    });
    detachUses(tx, lists, recipe);
    tx.update(ref, {round:recipe.round + 1, version:crypto.randomUUID(), plannedServings:0});
    recordChange(tx, uid, owner, 'recipe');
  });
}

export function cancelRecipe(uid, owner, original, preview) {
  const ref = doc(recipes(uid, owner), original.id);
  return runTransaction(db, async tx => {
    const recipe = await currentRecipe(tx, ref, original);
    const lists = await readLists(tx, uid, owner);
    const products = Object.fromEntries(Object.entries(lists).map(([section, area]) => [section,area.rows]));
    const changes = cancellationChanges(recipe, products);
    if (recipe.plannedServings !== original.plannedServings || cancellationSummary(changes) !== preview) {
      throw new ProductError('La compra ha canviat. Tanca la revisió i comprova les quantitats noves.');
    }
    for (const {section,id,effect,patch} of changes) {
      removeContribution(lists[section],id,effect,patch);
    }
    writeLists(tx, lists);
    tx.update(ref, {plannedServings:0, round:recipe.round + 1, version:crypto.randomUUID()});
    recordChange(tx, uid, owner, 'recipe');
  });
}
