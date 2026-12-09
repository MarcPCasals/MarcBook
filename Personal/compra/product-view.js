import {availabilityByStore} from './availability.js?v=21';
import {typicalDuration} from './recommendations.js?v=23';
import {key} from './catalog.js';
import {ingredientKey} from './recipes.js?v=21';
import {compareOffers, pack, unitRate, offerDate} from './prices.js?v=20';

const labels = {menjar:'Menjar', llar:'Neteja i llar'};
const sort = (a,b) => a.localeCompare(b,'ca',{sensitivity:'base',numeric:true});

// Names join prices across shops. The list and the pantry also carry a section.
export function productIndex(data) {
  const entries = new Map(), pending = new Map(), planned = new Set();
  function put(section, name, catalog) {
    const id = ingredientKey({section,name});
    if (!entries.has(id)) entries.set(id,{id,section,name,catalog});
    return entries.get(id);
  }
  for (const entry of data.catalog) put(entry.section,entry.name,entry);
  for (const [section, rows] of Object.entries(data.products)) {
    for (const [id, product] of Object.entries(rows)) {
      put(section, product.name);
      for (const use of product.recipeUses ?? []) planned.add(use.recipeId + '/' + use.round);
      if (product.bought) continue;
      const name = key(product.name);
      if (!pending.has(name)) pending.set(name,[]);
      pending.get(name).push({section,id,product});
    }
  }
  for (const recipe of data.recipes ?? []) {
    for (const ingredient of recipe.ingredients) put(ingredient.section ?? 'menjar',ingredient.name);
  }
  const names = new Set([...entries.values()].map(entry => key(entry.name)));
  for (const offer of data.offers ?? []) if (!names.has(key(offer.product))) put('',offer.product);
  return {entries,pending,planned};
}

function node(tag,text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function button(text,action) {
  const el = node('button',text);
  el.type = 'button'; el.onclick = action;
  return el;
}

export function productViews({state, add, stock, updateQuantity, openRecipe, saveStockQuantity}) {
  const get = id => document.getElementById(id);
  const dialog = get('product-browser'), search = get('lookup-query'), details = get('lookup-recipes');
  let editingStock, selection, fromSearch, editing, rendered = {}, returnId;
  function message(value = '') { get('lookup-message').textContent = value; }
  function changed(part, value) {
    const signature = JSON.stringify(value);
    if (rendered[part] === signature) return false;
    rendered[part] = signature;
    return true;
  }
  function stockText(entry, data) {
    if (!entry.section) return 'Sense fitxa al catàleg';
    if (!data.stockReady[entry.section]) return 'Estat del rebost pendent de confirmar';
    if (entry.catalog?.stockQuantity) return 'A casa · ' + entry.catalog.stockQuantity;
    if (entry.catalog?.inStock && entry.catalog?.cycle?.outcome === 'low') return 'En queda poc a casa';
    return entry.catalog?.inStock ? 'En tenim a casa' : 'Sense marcar a casa';
  }
  function closeEdit() {
    editing = editingStock = null;
    get('lookup-edit').hidden = get('stock-form').hidden = true;
  }
  function open(entry, viaSearch = false) {
    selection = {name:entry.name,section:entry.section};
    fromSearch = viaSearch;
    returnId = entry.id;
    closeEdit(); message(); rendered = {}; details.open = false;
    get('lookup-recipe-message').textContent = '';
    get('lookup-section').value = 'menjar';
    if (!dialog.open) dialog.showModal();
    render(); dialog.scrollTop = 0; get('lookup-title').focus();
  }
  function showSearch(restore = false) {
    selection = null; closeEdit(); rendered = {}; message();
    if (!restore) search.value = '';
    if (!dialog.open) dialog.showModal();
    render();
    const previous = restore && [...get('lookup-results').children].find(el=>el.dataset.productId === returnId);
    (previous || search).focus();
  }
  function results(data,index) {
    const words = key(search.value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const matches = words.length ? [...index.entries.values()].filter(({name}) =>
      words.every(word=>key(name).includes(word))).sort((a,b)=>sort(a.name,b.name) || sort(a.section,b.section)) : [];
    const rows = matches.map(entry => {
      const shopping = index.pending.get(key(entry.name)) ?? [];
      let qty = '';
      if (shopping.length === 1) qty = shopping[0].product.quantity;
      const shoppingText = !data.listReady ? 'Carregant la llista' : shopping.length ? ['A la llista',qty].filter(Boolean).join(' · ') : 'Fora de la llista';
      return {entry, detail:[labels[entry.section],stockText(entry,data),shoppingText].filter(Boolean).join(' · ')};
    });
    get('lookup-count').textContent = words.length ? matches.length ? matches.length + (matches.length === 1 ? ' producte' : ' productes') :
      data.listReady ? 'Cap producte coincideix amb la cerca.' : 'Carregant els productes…' : 'Escriu el nom o unes quantes lletres.';
    if (!changed('results',rows.map(({entry,detail})=>[entry.id,entry.name,detail]))) return;
    const focusId = document.activeElement?.dataset.productId;
    get('lookup-results').replaceChildren(...rows.map(({entry,detail})=>{
      const el = button('',()=>open(entry,true)); el.dataset.productId = entry.id;
      el.append(node('strong',entry.name),node('small',detail)); return el;
    }));
    if (focusId) [...get('lookup-results').children].find(el=>el.dataset.productId === focusId)?.focus({preventScroll:true});
  }
  function showOffers(data,entry) {
    const {choices} = compareOffers(entry.name,data.offers ?? []);
    const observed = availabilityByStore(entry.catalog?.availability);
    const {best,mixed} = compareOffers(entry.name,choices.filter(o=>!observed.some(s=>key(s.store) === key(o.store) && s.misses >= 2)));
    if (!changed('offers',[choices,observed,data.offersNotice])) return;
    const rows = [];
    if (data.offersNotice) rows.push(node('p',data.offersNotice));
    else if (!choices.length) rows.push(node('p','Encara no heu anotat cap preu.'));
    if (mixed) rows.push(node('p','Les mesures són diferents. No es pot comparar el preu per unitat.'));
    choices.sort((a,b)=>(mixed ? 0 : a.cents*b.size - b.cents*a.size) || sort(a.store,b.store));
    for (const offer of choices) {
      const line = node('p','');
      const badge = choices.length === 1 ? 'Únic preu anotat' : best.includes(offer) ? best.length === 1 ? 'Millor preu' : 'Empat al millor preu' : '';
      if (best.includes(offer) && choices.length > 1) line.className = 'best-price';
      line.append(node('strong',offer.store),node('small',[pack(offer),unitRate(offer),offerDate.format(offer.updatedAt),badge].filter(Boolean).join(' · ')));
      rows.push(line);
    }
    for (const shop of observed) rows.push(node('p',shop.store + ' · ' + shop.label + ' · ' + offerDate.format(shop.at)));
    get('lookup-offers').replaceChildren(...rows);
  }
  function showRecipes(entry,data,index) {
    const matches = (data.recipes ?? []).flatMap(recipe=>{
      const ingredient = recipe.ingredients.find(i=>ingredientKey(i) === entry.id);
      if (!ingredient) return [];
      const planned = recipe.plannedServings || index.planned.has(recipe.id+'/'+recipe.round);
      const label = [recipe.name,ingredient.quantity,planned ? 'Plat previst' : ''].filter(Boolean).join(' · ');
      return [{id:recipe.id,label}];
    }).sort((a,b) => sort(a.label,b.label));
    if (!changed('recipes',[matches,data.recipesNotice,data.locked])) return;
    get('lookup-recipe-count').textContent = data.recipesNotice ? '…' : matches.length;
    const list = get('lookup-recipe-list');
    if (!matches.length) {
      list.replaceChildren(node('p',data.recipesNotice || 'Cap recepta conté aquest producte.'));
      return;
    }
    // Keep the opener mounted so closing the recipe returns focus to its button.
    const existing = new Map([...list.children].map(el => [el.dataset.recipeId,el]));
    const buttons = matches.map(({id,label}) => {
      const link = existing.get(id) ?? button('',() => {
        get('lookup-recipe-message').textContent = '';
        openRecipe(id);
      });
      link.dataset.recipeId = id;
      link.textContent = label;
      link.disabled = data.locked;
      return link;
    });
    if (buttons.length !== list.children.length || buttons.some((el,i) => el !== list.children[i])) {
      list.replaceChildren(...buttons);
    }
  }
  function card(data,index) {
    let entry = index.entries.get(ingredientKey(selection));
    if (!entry && selection.section) {
      const renamed = data.alias(selection.section,selection.name);
      if (renamed) entry = index.entries.get(ingredientKey({...selection,name:renamed}));
    }
    if (!entry && !selection.section) entry = [...index.entries.values()].find(e=>key(e.name) === key(selection.name));
    if (!entry) { showSearch(true); return; }
    selection = {section:entry.section,name:entry.name};
    get('lookup-title').textContent = entry.name;
    get('lookup-category').textContent = [labels[entry.section],entry.catalog?.category].filter(Boolean).join(' · ');
    get('lookup-stock').textContent = stockText(entry,data);
    const duration = typicalDuration(entry.catalog);
    get('lookup-duration').hidden = !duration;
    get('lookup-duration').textContent = duration ?
      (duration.kind === 'low' ? 'Fins que heu indicat que en queda poc' : 'Fins que heu confirmat que s’ha acabat') +
      ' · ' + duration.days + ' dies (' + duration.count + (duration.count === 1 ? ' observació)' : ' observacions)') : '';
    const toggle = get('lookup-toggle');
    toggle.textContent = entry.catalog?.inStock ? 'S’ha acabat' : 'En tenim a casa';
    toggle.hidden = !entry.section || !entry.catalog;
    toggle.disabled = data.locked || !data.stockReady[entry.section];
    toggle.onclick = () => stock(entry.section,entry.catalog);
    const amount = get('stock-edit');
    amount.hidden = !entry.catalog;
    amount.disabled = data.locked || !data.online[entry.section] || !data.stockReady[entry.section];
    amount.onclick = () => {
      editingStock = entry.catalog;
      get('stock-amount').value = editingStock.stockQuantity || '';
      get('stock-form').hidden = false;
      get('stock-amount').focus();
    };
    get('stock-form').querySelector('button.primary').disabled = amount.disabled;
    const rows = index.pending.get(key(entry.name)) ?? [];
    const listText = rows.length ? rows.map(({product})=>['A la llista',product.quantity].filter(Boolean).join(' · ')).join(' / ') : 'No està pendent.';
    get('lookup-pending').textContent = data.listReady ? listText : 'Carregant la llista…';
    get('lookup-section-label').hidden = Boolean(entry.section || rows.length);
    const actions = get('lookup-actions');
    if (changed('actions',[entry.id,entry.catalog,rows.map(r=>[r.id,r.section,r.product]),data.listReady,data.locked,data.online])) {
      actions.replaceChildren();
      if (!rows.length) {
        const append = button('+ Afegeix a la llista',()=>add(entry.catalog ?? {name:entry.name,quantity:'',category:'Altres'},entry.section || get('lookup-section').value));
        append.className = 'primary'; append.disabled = data.locked || !data.listReady;
        actions.append(append);
      }
      for (const row of rows) {
        const edit = button(rows.length === 1 ? 'Canvia la quantitat' : 'Canvia la quantitat · ' + (row.product.quantity || labels[row.section]),()=>{
          editing = row;
          get('lookup-quantity').value = row.product.quantity;
          get('lookup-edit').hidden = false;
          get('lookup-quantity').focus();
        });
        edit.disabled = data.locked || !data.online[row.section];
        actions.append(edit);
        if (!data.online[row.section]) actions.append(node('small','Cal connexió per canviar la quantitat.'));
      }
    }
    if (editing && !rows.some(row => row.id === editing.id && row.section === editing.section)) closeEdit();
    for (const el of get('lookup-edit').elements) el.disabled = data.locked || Boolean(editing && !data.online[editing.section]);
    showOffers(data,entry); showRecipes(entry,data,index);
  }
  function render() {
    if (!dialog.open) return;
    const data = state(), index = productIndex(data);
    get('lookup-search').hidden = Boolean(selection);
    get('lookup-card').hidden = !selection;
    get('lookup-back').hidden = !fromSearch;
    if (!selection) { get('lookup-title').textContent = 'Cerca producte'; results(data,index); }
    else card(data,index);
  }
  get('stock-cancel').onclick = () => { closeEdit(); get('stock-edit').focus(); };
  get('stock-form').onsubmit = e => {
    e.preventDefault();
    if (editingStock) saveStockQuantity(selection.section,editingStock,get('stock-amount').value.trim(),() => {
      closeEdit(); message('Quantitat del rebost desada.'); get('stock-edit').focus();
    });
  };
  search.oninput = render;
  get('find-product').onclick = () => showSearch();
  get('lookup-close').onclick = () => dialog.close();
  get('lookup-back').onclick = () => showSearch(true);
  get('lookup-cancel-edit').onclick = () => { closeEdit(); get('lookup-actions').querySelector('button')?.focus(); };
  get('lookup-edit').onsubmit = event => {
    event.preventDefault();
    if (editing) updateQuantity(editing,get('lookup-quantity').value.trim(),()=>{closeEdit(); message('Quantitat desada.');});
  };
  function reset() {
    dialog.close(); selection = null; fromSearch = false; rendered = {}; closeEdit();
    search.value = get('stock-amount').value = get('lookup-quantity').value = '';
    for (const id of ['lookup-results','lookup-title','lookup-stock','lookup-category','lookup-duration','lookup-pending','lookup-actions','lookup-offers','lookup-recipe-list','lookup-recipe-message','lookup-message','lookup-count','lookup-recipe-count']) get(id).replaceChildren();
  }
  return {render,open,reset,message};
}
