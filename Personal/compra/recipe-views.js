import {key} from './catalog.js';
import {productPicker} from './product-picker.js?v=14';
import {scaleQuantity, stockBalance, discoverRecipes, ingredientKey, reviewRecipe, cancellationChanges, cancellationSummary} from './recipes.js?v=24';

const $ = id => document.getElementById(id);
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function button(text, fn, className) {
  const el = element('button', text, className);
  el.type = 'button';
  el.onclick = fn;
  return el;
}
function dialog(id, title, template) {
  const el = element('dialog', '', 'recipe-dialog');
  el.id = id;
  el.setAttribute('aria-labelledby', title);
  el.innerHTML = template;
  document.body.append(el);
  return el;
}
const formatServings = n => n === 1 ? '1 ració' : n + ' racions';

export function recipeViews({state, onResult, openProduct, saveRecipe, deleteRecipe, setStock, planRecipe, finishRecipe, cancelPlan, storeDraft}) {
  const recipesScreen = $('recipes-screen');
  const pantryScreen = $('pantry-screen');
  recipesScreen.innerHTML = `
    <div class="kitchen-heading"><h2 id="recipes-title">Receptes</h2>
      <button type="button" id="new-recipe" class="primary">+ Nova recepta</button></div>
    <div id="local-drafts" hidden></div>
    <section aria-labelledby="planned-title" class="planned-panel"><h3 id="planned-title">Plats previstos</h3><div id="planned-dishes"></div></section>
    <h3 class="kitchen-subheading">Què podem cuinar avui?</h3>
    <div class="pantry-filters" role="group" aria-label="Propostes de receptes">
      <button type="button" id="recipes-stock" aria-pressed="true">Amb el rebost</button>
      <button type="button" id="recipes-all" aria-pressed="false">Totes les receptes</button>
    </div>
    <label class="kitchen-filter">Cerca una recepta<input type="search" id="recipe-search" placeholder="Nom del plat o d’un ingredient"></label>
    <p class="kitchen-notice" id="recipe-notice" role="status"></p>
    <p class="kitchen-result" id="recipe-result" role="status"></p>
    <button type="button" id="review-saved" hidden>Revisa els ingredients de la compra</button>
    <div id="recipe-cards"></div>`;
  pantryScreen.innerHTML = `
    <div class="kitchen-heading"><h2 id="pantry-title">Rebost de casa</h2></div>
    <div role="group" class="pantry-filters" aria-label="Ingredients del rebost">
      <button type="button" id="pantry-stocked" aria-pressed="true">A casa</button>
      <button type="button" id="pantry-all" aria-pressed="false">Tot el catàleg</button></div>
    <label class="kitchen-filter">Cerca un ingredient<input type="search" id="pantry-search" placeholder="Nom de l’aliment"></label>
    <p class="kitchen-notice" id="pantry-notice" role="status"></p>
    <p class="kitchen-result" id="pantry-result" role="status"></p>
    <div id="pantry-rows"></div>`;

  const editor = dialog('recipe-editor','recipe-editor-title', `
    <form id="recipe-form"><div class="recipe-fields">
      <h2 id="recipe-editor-title">Nova recepta</h2>
      <label>Nom de la recepta<input id="recipe-title-input" maxlength="200" required></label>
      <label>Racions de la recepta<input type="number" inputmode="numeric" min="1" max="100" step="1" id="recipe-servings" required></label>
      <h3>Ingredients</h3><div id="draft-ingredients"></div>
      <div class="ingredient-composer">
        <label for="ingredient-name">Ingredient</label><input id="ingredient-name" autocomplete="off" maxlength="200" placeholder="Escriu o tria del catàleg">
        <label>Quantitat <small>(opcional)</small><input id="ingredient-quantity" maxlength="80" placeholder="P. ex. 250 g"></label>
        <button type="button" id="keep-ingredient">+ Afegeix l’ingredient</button>
        <button type="button" id="cancel-ingredient" hidden>Cancel·la el canvi</button>
      </div>
      <p id="editor-notice" role="status"></p><p id="editor-message" class="form-status" role="status"></p>
      <button type="button" id="recipe-copy" hidden>Desa com a recepta nova</button>
      <div class="actions"><button type="button" id="delete-recipe" class="danger" hidden>Elimina la recepta</button>
        <button type="button" id="keep-local">Desa un esborrany</button></div></div>
      <div class="actions recipe-footer"><button type="button" class="kitchen-close">Tanca</button>
        <button type="button" id="save-draft" class="primary" hidden>Desa l’esborrany</button><button class="primary" id="save-recipe">Desa la recepta</button></div>
    </form>`);
  const review = dialog('recipe-review','review-title', `
    <h2 id="review-title"></h2><label>Racions que voleu fer<input type="number" min="1" max="100" step="1" id="review-servings" inputmode="numeric" required></label>
    <div id="review-ingredients"></div><p id="review-connection" class="kitchen-notice" role="status"></p>
    <p class="form-status" role="status" id="review-message"></p>
    <div class="actions kitchen-review-actions"><button type="button" id="plan-recipe" class="primary">Afegeix el que falta</button>
      <button type="button" id="open-finish">L’hem feta</button><button type="button" id="edit-recipe">Edita la recepta</button>
      <button type="button" class="kitchen-close">Tanca</button></div>`);
  const finish = dialog('recipe-finish','finish-title', `
    <h2 id="finish-title">L’hem feta</h2><p id="finish-copy"></p>
    <p>Reviseu què quedarà al rebost i marqueu què voleu reposar.</p><div id="finished-ingredients"></div>
    <p class="form-status" role="status" id="finish-message"></p>
    <div class="actions"><button type="button" id="back-to-recipe">Enrere</button>
      <button type="button" class="primary" id="finish-recipe">Confirma que l’hem feta</button></div>`);

  const cancellation = dialog('cancel-plan','cancel-plan-title', `
    <h2 id="cancel-plan-title">Canvia els plans</h2><p id="cancel-dish"></p><ul id="cancel-changes"></ul>
    <p class="form-status" id="cancel-message" role="status"></p>
    <div class="actions"><button type="button" class="kitchen-close">Enrere</button>
    <button type="button" class="primary" id="confirm-cancel">Treu el plat dels previstos</button></div>`);
  let editing = null, draft = [], draftIndex = -1, viewing = null, preview = '';
  let recipeStockOnly = true, onlyStocked = true, saving = false, session = 0, draftId, dirty = false, savedRecipeId;
  const selections = new Map(), refillSelections = new Set();
  let finishServings, finishPreview = {};
  let food = [], currentCatalog = new Map(), pending = new Map(), writable = false;
  const picker = productPicker($('ingredient-name'), () => food.map(p => p.name), () => {});
  const findCatalog = ingredient => currentCatalog.get(ingredientKey(ingredient));
  const findPending = ingredient => pending.get(ingredientKey(ingredient));
  function status(id, message, error = false) {
    const el = $(id);
    el.classList.toggle('kitchen-error', error);
    el.textContent = message;
    if (id === 'recipe-result') onResult?.(message);
  }
  function close() {
    picker.close();
    for (const d of [finish,review,editor,cancellation]) if (d.open) d.close();
    viewing = null;
    editing = null;
    selections.clear(); refillSelections.clear();
  }
  for (const d of [editor,review,finish,cancellation]) {
    const mayClose = () => d !== editor || !dirty || window.confirm('Vols tancar sense desar els canvis de la recepta?');
    for (const control of d.querySelectorAll('.kitchen-close')) control.onclick = () => { if (!saving && mayClose()) close(); };
    d.addEventListener('cancel', e => { if (saving || !mayClose()) e.preventDefault(); });
  }
  editor.addEventListener('input', () => { dirty = true; });
  async function write(work, messageId, after) {
    if (saving) return;
    const snapshot = state();
    if (!snapshot.writable) {
      status(messageId, snapshot.notice || 'Espera que acabi la sincronització.', true);
      return;
    }
    saving = true;
    const token = session;
    status(messageId, 'Desant…');
    render();
    try {
      const result = await work();
      if (session === token) after(result);
    } catch (error) {
      if (session === token) status(messageId, error.message || 'No s’ha pogut desar el canvi.', true);
    } finally {
      if (session === token) {
        saving = false;
        render();
      }
    }
  }
  function stockButton(entry, messageId) {
    const stocked = Boolean(entry.inStock);
    const label = stocked ? 'S’ha acabat' : 'En tenim a casa';
    const b = button(label, () => write(() => setStock(entry.section ?? 'menjar',entry,!stocked), messageId,
      () => status(messageId, entry.name + (stocked ? ' ja no és al rebost.' : ' ja és al rebost.'))), 'stock-button');
    b.setAttribute('aria-label', label + ' · ' + entry.name);
    b.dataset.kitchenFocus = 'stock-' + ingredientKey(entry);
    b.disabled = saving || !writable;
    return b;
  }
  function renderPantry(snapshot) {
    const term = key($('pantry-search').value);
    const products = [...food].sort((a,b) => a.name.localeCompare(b.name,'ca'));
    $('pantry-stocked').textContent = 'A casa · ' + products.filter(p => p.inStock).length;
    $('pantry-stocked').setAttribute('aria-pressed', String(onlyStocked));
    $('pantry-all').setAttribute('aria-pressed', String(!onlyStocked));
    const rows = $('pantry-rows');
    rows.replaceChildren();
    if (!snapshot.ready) return;
    const matches = products.filter(p => key(p.name).includes(term));
    const stocked = matches.filter(p => p.inStock);
    const suggestCatalog = onlyStocked && term && !stocked.length && matches.length;
    const shown = onlyStocked && !suggestCatalog ? stocked : matches;
    if (suggestCatalog) rows.append(element('p','Al catàleg · marca què teniu a casa.'));
    if (!shown.length) {
      const empty = element('div', '', 'empty-message');
      empty.append(element('p', term ? 'Cap ingredient coincideix amb la cerca.' : 'Encara no heu marcat cap ingredient a casa.'));
      if (onlyStocked) empty.append(button('Tria ingredients del catàleg', () => setPantryFilter(false)));
      rows.append(empty);
      return;
    }
    const groups = new Map();
    for (const p of shown) {
      if (!groups.has(p.category)) {
        const group = element('section', '', 'catalog-group'); group.dataset.category = p.category;
        group.append(element('h3',p.category));
        rows.append(group);
        groups.set(p.category,group);
      }
      const row = element('div','','pantry-row');
      const name = button(p.name,() => openProduct(p),'recipe-open');
      name.setAttribute('aria-label','Obre la fitxa de ' + p.name);
      row.append(name);
      if (p.stockQuantity) row.append(element('small',p.stockQuantity));
      row.append(stockButton(p,'pantry-result'));
      groups.get(p.category).append(row);
    }
  }
  function setPantryFilter(stocked) { onlyStocked = stocked; render(); }
  $('pantry-stocked').onclick = () => setPantryFilter(true);
  $('pantry-all').onclick = () => setPantryFilter(false);
  $('pantry-search').oninput = () => render();
  $('recipe-search').oninput = () => render();
  $('recipes-stock').onclick = () => { recipeStockOnly = true; render(); };
  $('recipes-all').onclick = () => { recipeStockOnly = false; render(); };

  function renderCards(snapshot) {
    const drafts = $('local-drafts');
    const entries = Object.entries(snapshot.drafts);
    drafts.hidden = !entries.length;
    drafts.replaceChildren();
    if (entries.length) drafts.append(element('h3','Esborranys en aquest dispositiu'));
    for (const [id, saved] of entries) {
      const row = element('div','','planned-actions');
      row.append(button(saved.fields.name || 'Recepta sense nom', () => openEditor(saved.original,saved,id)));
      const discard = button('Descarta',async () => {
        if (!window.confirm('Vols descartar aquest esborrany local?')) return;
        try { await storeDraft(id,null); render(); } catch { status('recipe-result','No s’ha pogut eliminar l’esborrany.',true); }
      });
      row.append(discard); drafts.append(row);
    }
    function editButton(recipe) {
      const edit = button('Edita', () => openEditor(recipe),'recipe-edit');
      edit.setAttribute('aria-label','Edita la recepta · ' + recipe.name);
      edit.disabled = saving; return edit;
    }
    const planned = $('planned-dishes');
    planned.replaceChildren();
    const legacy = new Set(Object.values(snapshot.products).flatMap(rows => Object.values(rows)).flatMap(row =>
      (row.recipeUses ?? []).map(use => use.recipeId + '/' + use.round)));
    for (const recipe of snapshot.recipes) {
      if (!recipe.plannedServings && !legacy.has(recipe.id + '/' + recipe.round)) continue;
      const row = element('article','','planned-dish');
      const title = button(recipe.name, () => openReview(recipe), 'recipe-open');
      title.setAttribute('aria-label','Revisa el plat previst · ' + recipe.name);
      const actions = element('div','','planned-actions');
      const cooked = button('L’hem feta', () => { close(); viewing = recipe; openFinish(); });
      const cancel = button('Canvia els plans', () => openCancellation(recipe));
      cooked.disabled = cancel.disabled = saving || !snapshot.writable;
      actions.append(editButton(recipe),cooked,cancel);
      row.append(title,element('small',recipe.plannedServings ? formatServings(recipe.plannedServings) : 'Racions per confirmar'),actions);
      planned.append(row);
    }
    if (snapshot.ready && !planned.childElementCount) planned.append(element('p','Trieu una recepta per preveure què cuinareu.'));
    const cards = $('recipe-cards'); cards.replaceChildren();
    $('recipes-stock').setAttribute('aria-pressed',String(recipeStockOnly));
    $('recipes-all').setAttribute('aria-pressed',String(!recipeStockOnly));
    $('recipes-stock').textContent = 'Amb el rebost · 0';
    $('recipes-all').textContent = 'Totes les receptes · ' + snapshot.recipes.length;
    if (!snapshot.ready) return;
    if (!snapshot.recipes.length) {
      cards.append(element('p','Deseu la primera recepta amb els ingredients i les racions. Aquí veureu quins plats podeu cuinar amb el que teniu a casa.', 'empty-message'));
      return;
    }

    const query = key($('recipe-search').value);
    const matches = snapshot.recipes.filter(r => [r.name,...r.ingredients.map(i => i.name)].some(name => key(name).includes(query)));
    const groups = new Map();
    const suggestions = discoverRecipes(matches,findCatalog);
    const withStock = suggestions.filter(item => item.available.length);
    $('recipes-stock').textContent = 'Amb el rebost · ' + withStock.length;
    $('recipes-all').textContent = 'Totes les receptes · ' + matches.length;
    for (const {recipe,missing,available,servings,rows} of recipeStockOnly ? withStock : suggestions) {
      const title = !missing.length ? 'Ho teniu tot' : missing.length === 1 ? 'Només falta un ingredient' : 'Falten més ingredients';
      if (!groups.has(title)) {
        const group = element('section','','kitchen-group');
        group.dataset.availability = !missing.length ? 'ready' : missing.length === 1 ? 'almost' : 'missing';
        group.append(element('h4',title));
        groups.set(title,group); cards.append(group);
      }
      const row = element('article','','recipe-card');
      const open = button(recipe.name, () => openReview(recipe), 'recipe-open');
      open.dataset.kitchenFocus = 'open-' + recipe.id;
      const detail = [formatServings(servings),recipe.plannedServings && 'Plat previst'].filter(Boolean).join(' · ');
      row.append(open,element('small',detail),editButton(recipe));
      if (available.length) row.append(element('small','Aprofiteu · ' + available.map(i=>i.name).join(', '),'recipe-available'));
      if (missing.length) {
        const needed = rows.filter(r=>r.status !== 'stock').map(r=>[r.ingredient.name,r.balance?.missing].filter(Boolean).join(' · '));
        row.append(element('small','Falta · ' + needed.join(', '),'recipe-missing'));
      } else {
        row.append(element('small','Ingredients marcats a casa. Reviseu les quantitats abans de cuinar.'));
        const prepare = button('Prepara aquest àpat',()=>openReview(recipe),'recipe-quick');
        prepare.setAttribute('aria-label','Prepara aquest àpat · ' + recipe.name);
        prepare.dataset.kitchenFocus = 'prepare-' + recipe.id;
        row.append(prepare);
      }
      if (missing.length === 1) {
        const ingredient = missing[0];
        const pending = findPending(ingredient);
        const quick = button(pending ? 'Revisa la quantitat' : '+ Apunta ' + ingredient.name, () => {
          if (pending) { openReview(recipe); return; }
          write(() => planRecipe(recipe,recipe.plannedServings || recipe.servings,[ingredient]), 'recipe-result', result => showPlanResult(recipe,result));
        }, 'recipe-quick');
        quick.dataset.kitchenFocus = 'quick-' + recipe.id;
        quick.disabled = !pending && (saving || !snapshot.writable);
        row.append(quick);
      }
      groups.get(title).append(row);
    }
    if (!groups.size) {
      cards.append(element('p',!matches.length ? 'Cap recepta coincideix amb la cerca.' :
        'Encara no hi ha ingredients marcats a casa per a aquestes receptes.','empty-message'));
      if (recipeStockOnly && matches.length) {
        cards.append(button('Veure totes les receptes',()=>{recipeStockOnly=false;render();}));
        cards.append(button('Marca què teniu a casa',()=>{location.hash='rebost';}));
      }
    }
  }
  function resetComposer() {
    draftIndex = -1; $('ingredient-name').value = ''; $('ingredient-quantity').value = '';
    $('keep-ingredient').textContent = '+ Afegeix l’ingredient';
    $('cancel-ingredient').hidden = true;
    picker.close();
  }
  function renderDraft() {
    const rows = $('draft-ingredients'); rows.replaceChildren();
    draft.forEach((ingredient,i) => {
      const row = element('div','','draft-row');
      const quantity = document.createElement('input');
      quantity.value = ingredient.quantity; quantity.maxLength = 80; quantity.placeholder = 'Quantitat';
      quantity.setAttribute('aria-label','Quantitat de ' + ingredient.name);
      quantity.oninput = () => {
        ingredient.quantity = quantity.value.trim();
        if (draftIndex === i) $('ingredient-quantity').value = quantity.value;
      };
      row.append(element('span', ingredient.name),quantity);
      const edit = button('Edita', () => {
        draftIndex = i; $('ingredient-name').value = ingredient.name; $('ingredient-quantity').value = ingredient.quantity;
        $('keep-ingredient').textContent = 'Actualitza l’ingredient'; $('cancel-ingredient').hidden = false;
        $('ingredient-quantity').focus();
      });
      edit.setAttribute('aria-label','Edita ' + ingredient.name);
      const remove = button('Treu', () => { dirty = true; draft.splice(i,1); if (i === draftIndex) resetComposer(); else if (i < draftIndex) draftIndex--; renderDraft(); });
      remove.setAttribute('aria-label','Treu ' + ingredient.name);
      row.append(edit,remove); rows.append(row);
    });
  }
  function keepIngredient() {
    const name = $('ingredient-name').value.trim();
    if (!name) { status('editor-message','Escriu el nom de l’ingredient.',true); $('ingredient-name').focus(); return false; }
    const known = food.find(p => key(p.name) === key(name));
    const original = draft[draftIndex];
    const item = {section:original && key(original.name) === key(name) ? original.section : 'menjar', name:known?.name ?? name, quantity:$('ingredient-quantity').value.trim()};
    if (draft.some((p,i) => i !== draftIndex && ingredientKey(p) === ingredientKey(item))) {
      status('editor-message','Aquest ingredient ja és a la recepta. Pots editar-ne la quantitat.',true); return false;
    }
    if (draftIndex < 0) draft.push(item); else draft[draftIndex] = item;
    dirty = true; status('editor-message',''); resetComposer(); renderDraft();
    return true;
  }
  $('keep-ingredient').onclick = () => {
    if (!keepIngredient()) return;
    $('ingredient-name').focus();
    picker.close();
  };
  $('cancel-ingredient').onclick = resetComposer;
  $('ingredient-quantity').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('keep-ingredient').click(); } };
  $('ingredient-name').onkeydown = e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); picker.close(); $('ingredient-quantity').focus(); } };
  function openEditor(recipe, saved, id) {
    close(); editing = recipe; dirty = false; draftId = id ?? crypto.randomUUID();
    const fields = saved?.fields ?? recipe;
    draft = fields?.ingredients.map(i => ({...i})) ?? [];
    $('recipe-editor-title').textContent = recipe ? 'Edita la recepta' : 'Nova recepta';
    $('recipe-title-input').value = fields?.name ?? '';
    $('recipe-servings').value = fields?.servings ?? 2;
    $('delete-recipe').hidden = !recipe;
    status('editor-message',''); resetComposer(); renderDraft();
    editor.showModal(); render(); $('recipe-title-input').focus();
  }
  $('new-recipe').onclick = () => openEditor(null);
  $('edit-recipe').onclick = () => openEditor(viewing);
  function submitRecipe(local = false, copy = false) {
    if (saving) return;
    if (($('ingredient-name').value.trim() || $('ingredient-quantity').value.trim() || draftIndex >= 0) && !keepIngredient()) return;
    if (!local && !draft.length) { status('editor-message','Afegeix almenys un ingredient.',true); $('ingredient-name').focus(); return; }
    const name = $('recipe-title-input').value.trim();
    if (!local && !name) { status('editor-message','Escriu el nom de la recepta.',true); return; }
    const fields = {name, servings:Number($('recipe-servings').value), ingredients:draft.map(i => ({...i}))};
    if (local) { keepDraft(fields); return; }
    const slot = draftId, wasLocal = Boolean(state().drafts[slot]), planned = !copy && editing?.plannedServings;
    write(() => saveRecipe(copy ? null : editing,fields), 'editor-message', id => {
      recipeStockOnly = false; $('recipe-search').value = '';
      close(); status('recipe-result','Recepta desada · ' + name);
      savedRecipeId = id; $('review-saved').hidden = !planned;
      if (wasLocal) storeDraft(slot,null).then(render).catch(() => status('recipe-result','Recepta compartida desada. L’esborrany segueix en aquest dispositiu.'));
    });
  }
  async function keepDraft(fields) {
    const token = session;
    saving = true; render();
    try {
      await storeDraft(draftId,{original:editing ?? null, fields});
      if (token === session) { close(); status('recipe-result','Esborrany desat en aquest dispositiu. Obriu-lo amb connexió per compartir-lo.'); }
    } catch { if (token === session) status('editor-message','No s’ha pogut desar l’esborrany en aquest dispositiu.',true); }
    finally { if (token === session) { saving = false; render(); } }
  }
  $('recipe-form').onsubmit = e => { e.preventDefault(); submitRecipe(); };
  $('keep-local').onclick = $('save-draft').onclick = () => submitRecipe(true);
  $('recipe-copy').onclick = () => { if ($('recipe-form').reportValidity()) submitRecipe(false,true); };
  $('review-saved').onclick = () => {
    const latest = state().recipes.find(r => r.id === savedRecipeId);
    if (latest) openReview(latest);
    else status('recipe-result','La recepta encara no està disponible. Comprova la connexió.');
  };
  $('delete-recipe').onclick = () => {
    if (editing && window.confirm('Voleu eliminar «' + editing.name + '» de les receptes compartides?')) {
      write(() => deleteRecipe(editing), 'editor-message', () => { close(); status('recipe-result','Recepta eliminada.'); });
    }
  };
  function openReview(recipe) {
    close(); viewing = recipe; lastReview = '';
    $('review-servings').value = recipe.plannedServings || recipe.servings;
    status('review-message',''); review.showModal(); render();
  }
  function reviewRows() {
    if (!viewing) return [];
    return reviewRecipe(viewing, Number($('review-servings').value) || viewing.servings, findCatalog, findPending);
  }
  function selected(row) {
    if (resizingUse(row)) return true;
    if (row.assigned) return false;
    const choice = selections.get(ingredientKey(row.ingredient));
    return choice?.status === row.status ? choice.checked : row.status === 'missing';
  }
  function resizingUse(row) {
    return viewing.plannedServings && Number($('review-servings').value) !== viewing.plannedServings &&
      row.pending?.recipeUses?.some(use => use.recipeId === viewing.id && use.round === viewing.round);
  }
  function check(label, checked, onChange, disabled) {
    const wrap = element('label','','kitchen-check');
    const input = document.createElement('input'); input.type = 'checkbox'; input.checked = checked;
    input.disabled = disabled;
    input.onchange = () => onChange(input.checked);
    wrap.append(input,element('span',label)); return wrap;
  }
  function syncPlanButton(rows, snapshot) {
    const count = rows.filter(selected).length + rows.filter(row => refillSelections.has(ingredientKey(row.ingredient)) && row.balance?.low && !row.balance.missing && !row.pending && !selected(row)).length;
    $('plan-recipe').textContent = count ? 'Preveu el plat i actualitza la llista (' + count + ')' :
      viewing.plannedServings ? 'Desa les racions previstes' : 'Afegeix a plats previstos';
    $('plan-recipe').disabled = (!count && viewing.plannedServings === Number($('review-servings').value)) ||
      !snapshot.writable || saving || !$('review-servings').validity.valid;
  }
  function renderReview(snapshot) {
    const rows = reviewRows();
    $('review-title').textContent = viewing.name;
    const list = $('review-ingredients'); list.replaceChildren();
    for (const [value,title] of [['missing','Us falta'],['pending','Ja és a la llista'],['stock','En teniu a casa']]) {
      const group = rows.filter(r => r.status === value);
      if (!group.length) continue;
      const section = element('section','','kitchen-group');
      section.dataset.availability = value === 'stock' ? 'ready' : value === 'pending' ? 'almost' : 'missing';
      section.append(element('h3',title));
      for (const row of group) {
        const {ingredient} = row;
        const line = element('div','','review-row');
        const label = [ingredient.name,row.quantity].filter(Boolean).join(' · ');
        const pick = check(label, selected(row), checked => {
          selections.set(ingredientKey(ingredient),{status:row.status,checked});
          syncPlanButton(rows,snapshot);
        }, row.assigned || resizingUse(row) || !snapshot.writable || saving);
        pick.querySelector('input').setAttribute('aria-label','Apunta ' + ingredient.name);
        pick.querySelector('input').dataset.kitchenFocus = 'buy-' + ingredientKey(ingredient);
        const offerRefill = row.balance?.low && !row.balance.missing && !row.pending;
        line.append(offerRefill ? element('strong',label) : pick);
        if (row.pending) {
          const recorded = 'A la llista' + (row.pending.quantity ? ' · ' + row.pending.quantity : '');
          line.append(element('small', row.assigned ? recorded + ' · Ja comptat per a aquest plat' :
            recorded + (row.target ? ' → Total proposat · ' + row.target : '')));
        } else if (row.inStock && !row.balance) line.append(element('small','Marca’l si també en voleu comprar.'));
        if (row.balance) {
          line.append(element('small','Després de cuinar · ' + row.balance.after + (row.balance.missing ? ' · Us falten ' + row.balance.missing : '')));
          if (offerRefill) {
            const id = ingredientKey(ingredient);
            const refill = check('Apunta ' + ingredient.name + ' per reposar',refillSelections.has(id), checked => {
              if (checked) refillSelections.add(id); else refillSelections.delete(id);
              syncPlanButton(rows,snapshot);
            },!snapshot.writable || saving);
            line.append(refill);
          }
        }
        const entry = findCatalog(ingredient) ?? {...ingredient,category:'Altres',quantity:''};
        line.append(stockButton(entry,'review-message'));
        section.append(line);
      }
      list.append(section);
    }
    $('open-finish').disabled = saving || !snapshot.writable;
    $('edit-recipe').disabled = saving;
    $('review-servings').disabled = saving;
    syncPlanButton(rows,snapshot);
  }
  $('review-servings').oninput = () => render();
  function showPlanResult(recipe, {changed,skipped} = {}) {
    const message = 'Plat previst · ' + recipe.name + (changed ? '. Llista actualitzada.' : '.');
    status('recipe-result', [message, skipped?.length ? 'Ja en teniu a casa · ' + skipped.join(', ') + '.' : ''].filter(Boolean).join(' '));
  }
  $('plan-recipe').onclick = () => {
    const rows = reviewRows();
    const refills = rows.filter(r => !selected(r) && !r.pending && r.balance?.low && !r.balance.missing &&
      refillSelections.has(ingredientKey(r.ingredient))).map(r => ingredientKey(r.ingredient));
    const choices = rows.filter(selected).map(r => r.inStock && !r.balance?.missing ? {...r.ingredient,includeStocked:true} : r.ingredient);
    const recipe = viewing, servings = Number($('review-servings').value);
    write(() => planRecipe(recipe,servings,choices,refills), 'review-message', result => {
      close(); showPlanResult(recipe,result);
    });
  };
  function openCancellation(recipe) {
    close();
    viewing = recipe;
    const changes = cancellationChanges(recipe, state().products);
    preview = cancellationSummary(changes);
    $('cancel-dish').textContent = 'Si traieu «' + recipe.name + '», la compra quedarà així.';
    const lines = changes.map(c => {
      const detail = c.bought ? 'Ja comprat' : c.effect === 'remove' ? 'S’elimina dels pendents' :
        c.effect === 'restore' ? 'Torna a Comprats' : c.before === c.after ? 'Continua pendent' : 'Quantitat actualitzada';
      const amount = !c.bought && c.effect === 'keep' && c.before !== c.after ?
        (c.before || 'sense quantitat') + ' → ' + (c.after || 'sense quantitat') : c.before;
      return element('li',[c.name,amount,detail].filter(Boolean).join(' · '));
    });
    $('cancel-changes').replaceChildren(...(lines.length ? lines : [element('li','La llista de la compra queda igual.')]));
    status('cancel-message',''); cancellation.showModal(); render();
  }
  $('confirm-cancel').onclick = () => {
    const recipe = viewing;
    write(() => cancelPlan(recipe,preview),'cancel-message',() => {
      close(); status('recipe-result','Heu tret «' + recipe.name + '» dels plats previstos.');
    });
  };
  function openFinish() {
    if (!viewing) return;
    finishServings = review.open ? Number($('review-servings').value) : viewing.plannedServings || viewing.servings;
    if (!Number.isInteger(finishServings) || finishServings < 1 || finishServings > 100) {
      $('review-servings').reportValidity(); return;
    }
    review.close();
    $('finish-copy').textContent = viewing.name + ' · ' + formatServings(finishServings);
    const rows = $('finished-ingredients'); rows.replaceChildren();
    finishPreview = {};
    for (const ingredient of viewing.ingredients) {
      const entry = findCatalog(ingredient), id = ingredientKey(ingredient);
      finishPreview[id] = JSON.stringify([!!entry?.inStock,entry?.stockQuantity || '']);
      const balance = stockBalance(entry,scaleQuantity(ingredient.quantity,finishServings/viewing.servings),ingredient.name);
      const group = element('div','','finish-ingredient');
      const refill = check('Apunta ' + ingredient.name + ' a la compra',false,()=>{},false);
      refill.querySelector('input').value = id;
      refill.querySelector('input').name = 'refill';
      if (balance) {
        group.append(element('p',ingredient.name + ' · ' + entry.stockQuantity + ' → ' + balance.after));
        refill.hidden = !balance.low;
      } else {
        const row = check(ingredient.name + ' · S’ha acabat',false,checked => {
          refill.hidden = !checked;
          if (!checked) refill.querySelector('input').checked = false;
        },false);
        row.querySelector('input').name = 'exhausted';
        row.querySelector('input').value = id;
        group.append(row); refill.hidden = true;
      }
      if (findPending(ingredient)) group.append(element('small','Ja és a la llista.'));
      else group.append(refill);
      rows.append(group);
    }
    status('finish-message',''); finish.showModal(); render();
  }
  $('open-finish').onclick = openFinish;
  $('back-to-recipe').onclick = () => { openReview(viewing); $('review-servings').value = finishServings; render(); };
  $('finish-recipe').onclick = () => {
    const checked = name => [...$('finished-ingredients').querySelectorAll('input[name="'+name+'"]:checked')].map(i => i.value);
    const keys = new Set(checked('exhausted'));
    const recipe = viewing;
    write(() => finishRecipe(recipe,recipe.ingredients.filter(i => keys.has(ingredientKey(i))),finishServings,checked('refill'),finishPreview), 'finish-message', () => {
      close(); status('recipe-result','Heu fet ' + recipe.name + '. El rebost està al dia.');
    });
  };
  // Keep inputs and keyboard focus stable when a listener refreshes another screen.
  let lastCards = '', lastPantry = '', lastReview = '';
  function render() {
    if (recipesScreen.hidden && pantryScreen.hidden && !review.open && !editor.open && !finish.open && !cancellation.open) return;
    const focused = document.activeElement;
    const focusScope = focused?.closest('.recipe-dialog,#recipes-screen,#pantry-screen');
    const focusKey = focused?.dataset.kitchenFocus;
    const snapshot = state();
    writable = snapshot.writable;
    food = snapshot.catalog.filter(p => (p.section ?? 'menjar') === 'menjar');
    currentCatalog = new Map(snapshot.catalog.map(p => [ingredientKey(p),p]));
    pending = new Map();
    for (const [section,rows] of Object.entries(snapshot.products)) {
      for (const p of Object.values(rows ?? {})) {
        if (!p.bought) pending.set(ingredientKey({section,name:p.name}),p);
      }
    }
    $('recipe-notice').textContent = $('pantry-notice').textContent = snapshot.notice ?? '';
    $('new-recipe').disabled = !snapshot.writable || saving;
    if (editor.open) {
      const fresh = editing && snapshot.recipes.find(r => r.id === editing.id);
      const stale = Boolean(editing && snapshot.ready && fresh?.version !== editing.version);
      for (const el of editor.querySelectorAll('input,button')) el.disabled = saving;
      $('save-recipe').disabled = $('delete-recipe').disabled = saving || !snapshot.writable || stale;
      $('save-recipe').hidden = $('keep-local').hidden = !snapshot.writable || stale;
      $('save-draft').hidden = snapshot.writable && !stale;
      $('recipe-copy').hidden = !stale;
      $('recipe-copy').disabled = saving || !snapshot.writable;
      $('editor-notice').textContent = stale ? 'La recepta compartida ha canviat. Pots conservar els teus canvis com a esborrany o desar-los com a recepta nova.' :
        !snapshot.writable ? 'Pots editar i desar un esborrany en aquest dispositiu. Per compartir-lo cal connexió.' :
        editing?.plannedServings ? 'Quan desis, s’actualitzaran els ingredients vinculats de la compra. Pots revisar els nous després.' : '';
    }
    if (finish.open) {
      for (const el of finish.querySelectorAll('input,button')) el.disabled = saving;
      $('finish-recipe').disabled = saving || !snapshot.writable;
      if (!snapshot.writable && snapshot.notice && !saving) status('finish-message',snapshot.notice);
    }
    const flags = [snapshot.ready,snapshot.writable,saving];
    $('confirm-cancel').disabled = saving || !snapshot.writable;
    const stock = snapshot.catalog.map(p => [ingredientKey(p),!!p.inStock,p.stockQuantity]);
    if (!pantryScreen.hidden) {
      const signature = JSON.stringify([flags,onlyStocked,$('pantry-search').value,stock,snapshot.catalog.map(p => [p.name,p.category])]);
      if (signature !== lastPantry) { lastPantry = signature; renderPantry(snapshot); }
    }
    if (!recipesScreen.hidden) {
      const signature = JSON.stringify([flags,recipeStockOnly,$('recipe-search').value,snapshot.recipes,stock,snapshot.products,snapshot.drafts]);
      if (signature !== lastCards) { lastCards = signature; renderCards(snapshot); }
    }
    if (review.open && viewing) {
      const fresh = snapshot.recipes.find(r => r.id === viewing.id);
      if (snapshot.ready && !fresh && !saving) {
        close(); status('recipe-result','S’ha eliminat aquesta recepta.',true); return;
      }
      if (fresh && (fresh.version !== viewing.version || fresh.plannedServings !== viewing.plannedServings) && !saving) {
        viewing = fresh; selections.clear(); $('review-servings').value = fresh.plannedServings || fresh.servings;
        status('review-message','La recepta ha canviat. Revisa els ingredients.');
      }
      const signature = JSON.stringify([flags,viewing,$('review-servings').value,stock,snapshot.products]);
      if (signature !== lastReview) { lastReview = signature; renderReview(snapshot); }
      $('review-connection').textContent = snapshot.writable ? '' : snapshot.notice || '';
    } else lastReview = '';
    for (const d of [finish,editor,review,cancellation]) {
      for (const el of d.querySelectorAll('.kitchen-close')) el.disabled = saving;
    }
    if (focusKey && !focused.isConnected && focusScope) {
      [...focusScope.querySelectorAll('[data-kitchen-focus]')].find(el => el.dataset.kitchenFocus === focusKey && !el.disabled)?.focus({preventScroll:true});
    }
  }
  function reset() {
    session++; saving = false; close(); draft = []; resetComposer(); recipeStockOnly = onlyStocked = true;
    $('local-drafts').replaceChildren(); $('local-drafts').hidden = $('review-saved').hidden = true; savedRecipeId = undefined;
    food = []; currentCatalog.clear(); pending.clear(); writable = false;
    $('pantry-search').value = $('recipe-search').value = '';
    for (const id of ['recipe-result','pantry-result','recipe-notice','pantry-notice','review-message','editor-message','finish-message']) status(id,'');
    for (const id of ['planned-dishes','cancel-dish','cancel-changes','recipe-cards','pantry-rows','review-ingredients','finished-ingredients','draft-ingredients']) $(id).replaceChildren();
    $('recipe-title-input').value = ''; $('review-title').textContent = $('finish-copy').textContent = '';
    lastCards = lastPantry = lastReview = '';
  }
  return {render,reset,close,openReview};
}
