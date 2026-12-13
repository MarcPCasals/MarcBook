import {productPicker} from './product-picker.js?v=14';
import {key} from './catalog.js';
import {storeName,storeKey,storeLogo,storeSymbol} from './stores.js?v=36';
import {recipeOrigin} from './recipes.js?v=24';
import {packSize, unitRate, offerDate, purchasePlan, compareOffers, readOffer} from './prices.js?v=36';

const $ = selector => document.querySelector(selector);
const sort = (a,b) => a.localeCompare(b, 'ca', {sensitivity:'base'});

function matchesProduct(name, query) {
  const text = key(name), parts = key(query).split(/\s+/).filter(Boolean);
  return parts.every((part,index) => {
    // A space completes a word; the word still being typed can match partially.
    if (index === parts.length - 1 && !/\s$/u.test(query)) return text.includes(part);
    const escaped = part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    return new RegExp('(^|[^\\p{L}\\p{N}])' + escaped + '(?=$|[^\\p{L}\\p{N}])','u').test(text);
  });
}

function node(tag, text, style) {
  const result = document.createElement(tag);
  if (text != null) result.textContent = text;
  if (style) result.className = style;
  return result;
}

function group(title) {
  const section = node('section', null, 'price-group');
  section.append(node('h3', title));
  return section;
}

function line(name, detail) {
  const row = node('div', null, 'price-line');
  const copy = node('div');
  copy.append(node('strong', name), node('small', detail));
  row.append(copy);
  return row;
}
function action(label, handler) {
  const button = node('button', label);
  button.type = 'button';
  button.onclick = handler;
  return button;
}

function storeEmblem(store) {
  const emblem = node('span',null,'store-emblem');
  emblem.setAttribute('aria-hidden','true');
  const src = storeLogo(store);
  if (src) {
    const [width,height,x,y,viewWidth,viewHeight] = storeSymbol(store);
    const mark = node('span',null,'store-mark');
    mark.style.aspectRatio = viewWidth + '/' + viewHeight;
    const image = node('img'); image.src = src; image.alt = store;
    Object.assign(image.style,{width:width/viewWidth*100+'%',height:height/viewHeight*100+'%',left:-x/viewWidth*100+'%',top:-y/viewHeight*100+'%'});
    mark.append(image); emblem.append(mark);
  } else emblem.textContent = store.slice(0,2).toLocaleUpperCase('ca');
  return emblem;
}

export function priceViews({state, names, save, check, findProduct, addProduct}) {
  let editing, marketProduct, selected = '', priceStore = '', missingOpen = false, reviewOpen = false;
  const stores = offers => new Map(offers.map(o => [key(o.store), o.store]).sort((a,b) => sort(a[0],b[0])));

  function open(original, product = '', market = false, store = '') {
    const {offers, writable, marketWritable, locked} = state();
    if (locked || (!(market ? marketWritable : writable) && !original)) return;
    marketProduct = market ? product : null;
    editing = original;
    $('#price-title').textContent = original ? 'Edita el preu' : 'Anota un preu';
    $('#price-product').value = original?.product ?? product;
    $('#price-section').value = 'menjar';
    updateCatalogField();
    $('#price-store').value = original?.store ?? (market ? $('#market-store').value.trim() : store);
    $('#price-product').readOnly = Boolean(original || market);
    $('#price-store').readOnly = Boolean(original || market);
    $('#pack-price').value = original ? (original.cents / 100).toFixed(2).replace('.', ',') : '';
    $('#pack-size').value = original ? String(packSize(original)).replace('.', ',') : '1';
    $('#pack-unit').value = original?.unit ?? 'u';
    $('#delete-price').hidden = !original;
    pickers.forEach(p=>p.close());
    $('#store-names').replaceChildren(...[...stores(offers).values()].map(n => new Option(n,n)));
    $('#price-form .form-status').textContent = '';
    if (product && !original) $('#price-product').onchange();
    if (market) selectMarketOffer();
    showExistingOffer();
    pickers.forEach(p=>p.refresh());
    $('#price-editor').showModal();
    editorAccess();
    $(original || (market && $('#price-store').value) ? '#pack-price' : product ? '#price-store' : '#price-product').focus();
  }

  function editorAccess() {
    if (!$('#price-editor').open) return;
    const data = state();
    const writable = marketProduct ? data.marketWritable : data.writable;
    for (const control of document.querySelectorAll('#pack-price,#pack-size,#pack-unit,#delete-price,#price-form .primary')) {
      control.dataset.unavailable = String(!writable);
      control.disabled = !writable;
    }
    const status = $('#price-form .form-status');
    if (!writable && !data.locked) status.textContent = data.notice || 'Espera que acabin de sincronitzar-se els canvis per editar el preu.';
    else if (status.dataset.readonly === 'true') status.textContent = '';
    status.dataset.readonly = String(!writable && !data.locked);
  }

  function selectMarketOffer() {
    if (!marketProduct) return;
    const shop = storeKey($('#price-store').value);
    const known = state().offers.find(o => key(o.product) === key(marketProduct) && storeKey(o.store) === shop);
    if (known) {
      $('#pack-price').value = (known.cents / 100).toFixed(2).replace('.', ',');
      $('#pack-size').value = String(packSize(known)).replace('.', ',');
      $('#pack-unit').value = known.unit;
    } else if (editing) {
      $('#pack-price').value = '';
    }
    editing = known;
    $('#price-title').textContent = known ? 'Actualitza el preu' : 'Anota un preu';
    $('#delete-price').hidden = true;
  }
  function existingOffer() {
    if (editing || marketProduct) return;
    const product = key($('#price-product').value), store = storeKey($('#price-store').value);
    return state().offers.find(o => key(o.product) === product && storeKey(o.store) === store);
  }
  function showExistingOffer() { $('#existing-offer').hidden = !existingOffer(); }
  $('#existing-offer').onclick = () => { const existing = existingOffer(); if (existing) open(existing); };
  $('#price-store').onchange = () => {
    $('#price-store').value = storeName($('#price-store').value);
    selectMarketOffer(); showExistingOffer();
  };
  $('#price-store').addEventListener('input', showExistingOffer);
  $('#price-product').addEventListener('input', showExistingOffer);
  function updateCatalogField() {
    const name = $('#price-product').value.trim();
    $('#price-section-field').hidden = !name || Boolean(marketProduct || findProduct(name));
  }
  $('#price-product').addEventListener('input',updateCatalogField);

  $('#price-product').onchange = () => {
    showExistingOffer();
    updateCatalogField();
    if (editing) return;
    const known = state().offers.find(o => key(o.product) === key($('#price-product').value));
    if (known) {
      $('#pack-unit').value = known.unit;
      $('#pack-size').value = String(packSize(known)).replace('.', ',');
    }
  };
  const productNames = () => [...new Map([...state().offers.map(o=>o.product),...names()].map(name=>[key(name),name])).values()];
  const pickers = [
    productPicker($('#plan-search'),productNames,()=>render()),
    productPicker($('#price-product'),productNames,()=>$('#price-product').onchange())
  ];
  $('#new-price').onclick = () => {
    const selected = productNames().find(name=>key(name)===key($('#price-search').value));
    open(null,selected ?? '',false,priceStore);
  };
  $('#price-form').onsubmit = event => {
    event.preventDefault();
    const data = state();
    if (!(marketProduct ? data.marketWritable : data.writable)) { editorAccess(); return; }
    let offer;
    try {
      offer = readOffer(...['price-product','price-store','pack-price','pack-size','pack-unit'].map(id => $('#' + id).value));
    } catch (error) {
      $('#price-form .form-status').textContent = error.message;
      return;
    }
    if (existingOffer()) {
      $('#price-form .form-status').textContent = 'Aquest producte ja té preu en aquest supermercat. Obre el preu desat per actualitzar-lo.';
      showExistingOffer(); $('#existing-offer').focus(); return;
    }
    save(editing, offer, Boolean(marketProduct), $('#price-section-field').hidden ? null : $('#price-section').value);
  };
  $('#delete-price').onclick = () => {
    if (editing && window.confirm('Vols eliminar el preu de ' + editing.product + ' a ' + editing.store + '?')) save(editing, null);
  };

  function offerGrid(product,choices,best,locked) {
    const grid = node('div',null,'offer-grid');
    for (const offer of choices) {
      const reason = best.includes(offer) ? best.length > 1 ? 'Empat al millor preu' : 'Millor preu' : '';
      const label = [offer.store,unitRate(offer),reason,offerDate.format(offer.updatedAt)].filter(Boolean).join(' · ');
      const button = action('',()=>open(offer));
      button.className = 'offer-tile';
      button.classList.toggle('best-price',best.includes(offer));
      button.setAttribute('aria-label','Preu de ' + product + ' a ' + label + '. Obre per editar.');
      button.title = label;
      button.disabled = locked;
      button.append(storeEmblem(offer.store),node('span',unitRate(offer),'offer-price'));
      grid.append(button);
    }
    return grid;
  }

  function database(offers, writable, notice, locked) {
    $('#new-price').disabled = !writable;
    $('#prices-status').textContent = notice;
    const query = $('#price-search').value, term = key(query);
    priceStorePicker(offers);
    const groups = new Map();
    const products = new Map((term ? productNames() : offers.map(offer=>offer.product)).map(name=>[key(name),name]));
    for (const name of [...products.values()].sort(sort)) {
      if (!matchesProduct(name,query)) continue;
      const {choices,best,mixed} = compareOffers(name,offers);
      const visible = choices.filter(offer=>!priceStore || storeKey(offer.store) === storeKey(priceStore));
      if (!visible.length && !term) continue;
      const section = group(name);
      const add = action(visible.length ? '+ Supermercat' : '+ Anota un preu',()=>open(null,name,false,priceStore));
      add.setAttribute('aria-label','Anota un altre supermercat per a ' + name);
      add.disabled = !writable;
      section.querySelector('h3').append(add);
      section.append(offerGrid(name,visible,best,locked));
      if (!visible.length) section.append(node('p',priceStore ? 'Encara no té preu a ' + priceStore + '.' : 'Encara no té cap preu.','price-note'));
      else if (mixed) section.append(node('p','Hi ha mesures diferents. Revisa el format per poder comparar els preus.','price-note'));
      groups.set(key(name),section);
    }
    $('#price-rows').replaceChildren(...groups.values());
    if (!groups.size && !notice) {
      const name = productNames().find(name=>key(name)===term);
      const message = node('div',null,'empty-message');
      message.append(node('p',name ? 'Encara no heu anotat cap preu de ' + name + '.' : term ? 'Cap preu coincideix amb la cerca.' : 'Encara no heu anotat cap preu.'));
      if (name && writable) message.append(action('+ Anota un preu',()=>open(null,name)));
      $('#price-rows').append(message);
    }
  }

  function priceStorePicker(offers) {
    const picker = $('#price-store-logos');
    const focused = picker.contains(document.activeElement) && document.activeElement.dataset.store;
    const shops = stores([...offers,...[...state().observations.values()].flat()]);
    if (priceStore) shops.set(storeKey(priceStore),priceStore);
    $('#price-shop-filter').setAttribute('aria-pressed',String(!priceStore));
    const buttons = [...shops.values()].map(name => {
      const id = storeKey(name);
      const button = action('',()=>{ priceStore = storeKey(priceStore) === id ? '' : name; render(); });
      button.className = 'price-store-choice'; button.dataset.store = id;
      button.title = name;
      button.setAttribute('aria-label',name);
      button.setAttribute('aria-pressed',String(storeKey(priceStore) === id));
      button.append(storeEmblem(name));
      return button;
    });
    picker.replaceChildren(...buttons);
    if (focused) buttons.find(button=>button.dataset.store === focused)?.focus({preventScroll:true});
  }

  function compareProduct(product, data) {
    const {offers, lists, writable, locked} = data;
    const results = $('#plan-results');
    const {choices} = compareOffers(product.name,offers);
    const observed = data.observations.get(key(product.name)) || [];
    const {best,mixed} = compareOffers(product.name,choices.filter(o=>!observed.some(s => key(s.store) === key(o.store) && s.misses >= 2)));
    const card = group(product.name);
    card.id = 'product-comparison';
    const pending = Object.values(lists).flatMap(rows=>Object.values(rows)).find(p=>!p.bought && key(p.name)===key(product.name));
    const toolbar = node('div',null,'comparison-actions');
    const needsCatalog = !findProduct(product.name);
    const add = action(pending ? '✓ Ja és a la llista' : needsCatalog ? 'Completa la fitxa del catàleg' : '+ Afegeix a la llista',
      ()=>needsCatalog ? open(choices[0]) : addProduct(product.name));
    add.disabled = Boolean(pending) || locked || (needsCatalog && !writable);
    if (!pending) add.classList.add('primary');
    toolbar.append(add);
    if (product.quantity) toolbar.append(node('small','Quantitat habitual · ' + product.quantity));
    card.append(toolbar);
    if (recipeOrigin(pending)) card.append(node('p',recipeOrigin(pending),'price-note'));
    for (const shop of observed) card.append(line(shop.store,shop.label + ' · ' + offerDate.format(shop.at)));
    if (mixed) card.append(node('p','Hi ha mesures incompatibles. Revisa els preus per poder comparar-los.','price-note'));
    if (!choices.length) card.append(node('p','Encara no heu anotat cap preu d’aquest producte.','price-note'));
    card.append(offerGrid(product.name,choices,best,locked));
    if (writable) {
      const tools = node('div',null,'comparison-actions');
      tools.append(action('+ Anota un preu',()=>open(null,product.name)));
      card.append(tools);
    }
    results.append(card);
  }

  function storePicker(shops,rows,ready) {
    const picker = $('#store-picker');
    const focused = picker.contains(document.activeElement) && document.activeElement.dataset.store;
    const buttons = [...shops].map(([id,name]) => {
      const count = rows.filter(item=>item.best.some(o=>storeKey(o.store) === id)).length;
      const button = action('',()=>{ selected = selected === id ? '' : id; render(); });
      button.className = 'store-choice'; button.dataset.store = id;
      button.setAttribute('aria-pressed',String(selected === id));
      button.setAttribute('aria-label',name + ' · ' + (ready ? count === 1 ? '1 producte a comprar aquí' : count + ' productes a comprar aquí' : 'Carregant la compra'));
      button.disabled = !ready;
      button.append(storeEmblem(name),node('span',name,'store-choice-name'),node('small',ready ? count + ' a comprar' : '…'));
      return button;
    });
    picker.replaceChildren(...buttons);
    if (focused) buttons.find(button=>button.dataset.store === focused)?.focus({preventScroll:true});
  }

  function openMissing(product) {
    open(null,product);
    if (selected && $('#price-editor').open) {
      const data = state();
      $('#price-store').value = stores([...data.offers,...[...data.observations.values()].flat()]).get(selected) ?? '';
      showExistingOffer();
      if ($('#price-store').value) $('#pack-price').focus();
    }
  }

  function plan(data) {
    const {offers,lists,ready,writable,locked,notice} = data;
    const shops = stores([...offers,...[...data.observations.values()].flat()]);
    if (!shops.has(selected)) selected = '';
    const term = key($('#plan-search').value);
    const priced = term && offers.find(o=>key(o.product) === term);
    const match = term && (findProduct($('#plan-search').value) || (priced && {product:{name:priced.product}}));
    $('#store-picker').hidden = $('#store-picker-label').hidden = Boolean(match);
    $('#plan-status').textContent = notice || (match ? 'Comparem els preus per kg, litre o unitat.' : 'Els números són productes que encara heu de comprar i que aquí tenen el millor preu conegut.');
    const results = $('#plan-results'); results.replaceChildren();
    const loaded = ready && Boolean(lists.menjar && lists.llar);
    const available = offers.filter(o=>!data.observations.get(key(o.product))?.some(s=>storeKey(s.store) === storeKey(o.store) && s.misses >= 2));
    const rows = loaded ? purchasePlan(lists,available).filter(item=>term.split(/\s+/).every(part=>key(item.product.name).includes(part))) : [];
    const pricedNames = new Set(offers.map(offer=>key(offer.product)));
    const noPrices = rows.filter(item=>!pricedNames.has(key(item.product.name)));
    const quick = $('#missing-prices');
    quick.hidden = !loaded || Boolean(match) || !noPrices.length;
    quick.disabled = !writable || locked;
    quick.textContent = '+ Anota preus que falten (' + noPrices.length + ')';
    quick.title = 'Productes de la llista de compra sense cap preu desat';
    quick.onclick = () => {
      if (noPrices.length === 1) { openMissing(noPrices[0].product.name); return; }
      missingOpen = true; render();
      const section = $('#plan-results .unpriced-products');
      section?.querySelector('summary').focus({preventScroll:true});
      section?.scrollIntoView({block:'start',behavior:'smooth'});
    };
    storePicker(shops,rows,loaded);
    if (!loaded) return;
    if (match) { compareProduct(match.product,data); return; }
    if (selected) {
      const name = shops.get(selected);
      const card = group('A comprar a ' + name);
      for (const item of rows) {
        const offer = item.best.find(o=>storeKey(o.store) === selected);
        if (!offer) continue;
        const {product,best,count} = item;
        const observed = data.observations.get(key(product.name)) || [];
        const stock = observed.find(s=>storeKey(s.store) === selected);
        const reason = count === 1 ? 'Únic preu anotat' : best.length > 1 ? 'Empat al millor preu' : 'Millor preu';
        const row = line(product.name,[product.quantity && 'A la llista: ' + product.quantity,unitRate(offer),reason,stock?.label,recipeOrigin(product)].filter(Boolean).join(' · '));
        const label = node('label',null,'check'),box = node('input');
        box.type = 'checkbox'; box.disabled = locked;
        box.setAttribute('aria-label','Marca com a comprat ' + product.name);
        box.onchange = () => check(item);
        label.append(box); row.prepend(label); card.append(row);
      }
      if (card.childElementCount === 1) card.append(node('p',rows.length ? 'Cap pendent té el millor preu conegut aquí.' : term ? 'Cap pendent coincideix amb la cerca.' : 'La llista no té cap producte pendent.','empty-message'));
      const tools = node('div',null,'comparison-actions');
      tools.append(action('Tots els preus de ' + name,()=>{ priceStore = name; $('#price-search').value = ''; location.hash = 'preus'; }));
      card.append(tools); results.append(card);
    } else if (rows.length && shops.size) results.append(node('p','Toca un logotip per veure què hi convé comprar.','price-note'));
    else if (rows.length) results.append(node('p','Anota algun preu per poder comparar els supermercats.','empty-message'));
    else results.append(node('p',term ? 'Cap producte pendent coincideix amb la cerca.' : 'La llista no té cap producte pendent.','empty-message'));
    const review = rows.filter(item=>!item.best.length && pricedNames.has(key(item.product.name)));
    for (const section of [{items:noPrices,title:'Sense preu',review:false},{items:review,title:'Revisa les comparacions',review:true}]) {
      if (!section.items.length) continue;
      const missing = node('details',null,'price-group ' + (section.review ? 'price-review-products' : 'unpriced-products'));
      missing.open = section.review ? reviewOpen : missingOpen;
      missing.ontoggle = () => { if (missing.isConnected) { if (section.review) reviewOpen = missing.open; else missingOpen = missing.open; } };
      missing.append(node('summary',section.title + ' · ' + section.items.length));
      for (const item of section.items) {
        const {product,mixed} = item;
        const observed = data.observations.get(key(product.name)) || [];
        const row = line(product.name,mixed ? 'Hi ha mesures incompatibles. Revisa els preus i fes servir la mateixa mesura.' : observed.some(s=>s.misses >= 2) ? 'Sense preu en una botiga amb disponibilitat confirmada.' : 'Encara no té cap preu.');
        for (const shop of observed) row.firstChild.append(node('small',shop.store + ' · ' + shop.label));
        if (recipeOrigin(product)) row.firstChild.append(node('small',recipeOrigin(product)));
        if (writable) row.append(action(section.review ? 'Revisa' : 'Anota',()=>{
          if (section.review) { priceStore = ''; $('#price-search').value = product.name; location.hash = 'preus'; }
          else openMissing(product.name);
        }));
        missing.append(row);
      }
      results.append(missing);
    }
  }

  function render() {
    editorAccess();
    const page = location.hash.slice(1);
    pickers.forEach(p=>p.refresh());
    if (!['on-comprar','preus'].includes(page)) { pickers.forEach(p=>p.close()); return; }
    const data = state();
    if (page === 'preus') database(data.offers,data.writable,data.notice,data.locked);
    else plan(data);
  }
  $('#price-search').oninput = render;
  $('#price-shop-filter').onclick = () => { priceStore = ''; render(); $('#price-search').focus(); };
  $('#plan-search').oninput = render;
  return {render, openOffer:offer => open(offer), openMarket:product => open(null, product, true), reset() {
    marketProduct = null;
    selected = '';
    priceStore = '';
    missingOpen = false;
    reviewOpen = false;
    editing = null;
    $('#price-search').value = $('#plan-search').value = '';
    pickers.forEach(p=>p.close());
    $('#plan-results').replaceChildren();
    $('#price-rows').replaceChildren();
    $('#price-store-logos').replaceChildren();
    $('#price-shop-filter').setAttribute('aria-pressed','true');
    $('#missing-prices').hidden = true;
    $('#missing-prices').onclick = null;
    for (const id of ['store-picker','store-names']) $('#' + id).replaceChildren();
  }};
}
