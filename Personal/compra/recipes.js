import {key} from './catalog.js';

export function ingredientKey(ingredient) {
  return (ingredient.section ?? 'menjar') + '/' + key(ingredient.name);
}

export function recipeOrigin(product) {
  if (!product?.recipeUses?.length) return '';
  return 'Per a ' + product.recipeUses.map(use => use.name + (use.quantity ? ' (' + use.quantity + ')' : '')).join(' · ');
}

const measurements = new Map();
function register(units, kind, factor, label) {
  for (const unit of units.split('|')) measurements.set(unit, {kind, factor, label});
}
register('kg|quilo|quilos|quilogram|quilograms|kilo|kilos', 'mass', 1000, 'kg');
register('g|gr|gram|grams', 'mass', 1, 'g');
register('mg|mil·ligram|mil·ligrams', 'mass', 0.001, 'mg');
register('l|litre|litres|litro|litros', 'volume', 1000, 'l');
register('dl|decilitre|decilitres', 'volume', 100, 'dl');
register('cl|centilitre|centilitres', 'volume', 10, 'cl');
register('ml|mil·lilitre|mil·lilitres', 'volume', 1, 'ml');
register('|u|ut|uts|unitat|unitats|peca|peces', 'count', 1, '');
const packages = new Map([
  ['ou','ous'], ['pot','pots'], ['llauna','llaunes'], ['bric','brics'],
  ['ampolla','ampolles'], ['cullerada','cullerades'], ['culleradeta','culleradetes'],
  ['paquet','paquets'], ['bossa','bosses'], ['gra','grans'], ['got','gots'],
  ['tassa','tasses'], ['llesca','llesques'],
]);
const vulgarFractions = {'¼':'1/4', '½':'1/2', '¾':'3/4', '⅓':'1/3', '⅔':'2/3', '⅛':'1/8'};

function parseQuantity(text, productName) {
  const normalized = text.replace(/[¼½¾⅓⅔⅛]/gu, fraction => ' ' + vulgarFractions[fraction]).trim();
  // Accept a number, a fraction, or a mixed number followed by a unit.
  // Other free text stays intact, including ranges such as «2–3 pots».
  const match = normalized.match(/^(?:(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)|(\d+(?:[.,]\d+)?))\s*([\p{L}][\p{L} .·’'-]*)?$/u);
  if (!match) return null;
  const value = match[4] ? Number(match[4].replace(',', '.')) : Number(match[1] ?? 0) + Number(match[2]) / Number(match[3]);
  if (!Number.isFinite(value) || value < 0) return null;
  const label = (match[5] ?? '').trim();
  const unit = key(label).replace(/\.$/, '');
  const metric = measurements.get(unit);
  if (metric) return {...metric, value:value * metric.factor};
  const product = key(productName ?? '');
  for (const [one, many] of packages) {
    if (unit === one || unit === many) {
      const kind = product === one || product === many ? 'count' : many;
      return {kind, factor:1, value, label, one, many};
    }
  }
  return {kind:unit === product ? 'count' : unit, factor:1, value, label};
}

function formatAmount(amount) {
  return Number(amount.toPrecision(8)).toLocaleString('ca', {useGrouping:false, maximumSignificantDigits:8});
}
function display(group) {
  const amount = group.value / group.factor;
  const label = group.one ? (amount === 1 ? group.one : group.many) : group.label;
  return [formatAmount(amount), label].filter(Boolean).join(' ');
}
// Home stock is independent of the usual shopping quantity. Compare only like units.
export function validStockQuantity(text, name) {
  if (!text.trim()) return true;
  const amount = parseQuantity(text,name);
  return !!amount && Number.isFinite(amount.value) && amount.value <= 1e9;
}
export function stockBalance(entry, needed, name) {
  const have = parseQuantity(entry?.stockQuantity || '',name);
  const use = parseQuantity(needed || '',name);
  if (entry?.removed || !have || !use || have.kind !== use.kind || use.value <= 0 || (have.value > 0 && !entry.inStock)) return null;
  const remaining = Math.max(0, Number((have.value - use.value).toPrecision(8)));
  return {
    after:display({...have,value:remaining}),
    empty:remaining === 0,
    low:remaining <= (['mass','volume'].includes(have.kind) ? use.value : 2),
    missing:use.value > have.value ? display({...use,value:use.value-have.value}) : ''
  };
}
export function purchasedBalance(entry, quantity, name) {
  const have = parseQuantity(entry?.stockQuantity || '',name);
  const added = parseQuantity(quantity || '',name);
  return have && added && have.kind === added.kind ? display({...have,value:have.value+added.value}) : '';
}
export function positiveStock(text,name) { return (parseQuantity(text,name)?.value ?? 0) > 0; }
export function scaleQuantity(quantity = '', factor = 1) {
  const text = quantity.trim();
  if (!text || factor === 1 || !Number.isFinite(factor) || factor <= 0) return text;
  const parsed = parseQuantity(text);
  if (parsed) return display({...parsed, value:parsed.value * factor});
  const range = text.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*(.*)$/u);
  if (range) {
    const limits = range.slice(1,3).map(n => formatAmount(Number(n.replace(',', '.')) * factor));
    return [limits.join('–'), range[3]].filter(Boolean).join(' ');
  }
  return text;
}

// A manual shopping quantity is a minimum. Recipe needs add together. Text and
// incompatible measures remain visible individually (a jar has no known weight).
function shoppingQuantity(baseline, uses, productName) {
  const groups = new Map();
  function include(text, minimum) {
    if (!text) return;
    const parsed = parseQuantity(text, productName);
    if (!parsed) {
      const id = 'text:' + key(text);
      const group = groups.get(id);
      if (!group) groups.set(id, {text, count:1});
      else if (!minimum && !['al gust','a gust','opcional'].includes(key(text))) {
        group.count++;
        const scaled = scaleQuantity(text, group.count);
        group.text = scaled === text ? group.count + ' × (' + text + ')' : scaled;
      }
      return;
    }
    const group = groups.get(parsed.kind);
    if (!group) {
      groups.set(parsed.kind, {...parsed, text});
      return;
    }
    if (minimum) {
      if (parsed.value > group.value) groups.set(parsed.kind, {...parsed, text});
      return;
    }
    const value = group.value + parsed.value;
    // Use the finer of the supplied metric units for a mixed measure.
    const format = parsed.factor < group.factor || !group.label ? parsed : group;
    groups.set(parsed.kind, {...format, value, text:display({...format, value})});
  }
  for (const use of uses) include(use.quantity, false);
  include(baseline, true);
  return Array.from(groups.values(), group => group.text).join(' + ');
}

function manualQuantity(row) {
  if (!row || row.bought) return '';
  const uses = row.recipeUses ?? [];
  // A manual edit to the row since planning becomes the new minimum.
  if (!uses.length || shoppingQuantity(row.recipeBaseline ?? '', uses, row.name) !== row.quantity) return row.quantity;
  return row.recipeBaseline ?? '';
}

export function deriveIngredientRow(recipe, ingredient, servings, row, quantity = scaleQuantity(ingredient.quantity, servings / recipe.servings)) {
  const uses = row?.bought ? [] : row?.recipeUses ?? [];
  const round = recipe.round ?? 0;
  const use = {recipeId:recipe.id, round, name:recipe.name, quantity};
  const existing = uses.find(entry => entry.recipeId === recipe.id && entry.round === round);
  const recipeUses = existing ? uses.map(entry => entry === existing ? use : entry) : [...uses, use];
  const recipeBaseline = manualQuantity(row);
  return {quantity:shoppingQuantity(recipeBaseline, recipeUses, ingredient.name), recipeUses, recipeBaseline};
}

export function removeRecipeUse(row, recipe) {
  const uses = row.recipeUses ?? [];
  const remaining = uses.filter(use => use.recipeId !== recipe.id || use.round !== (recipe.round ?? 0));
  if (remaining.length === uses.length) return null;
  const baseline = manualQuantity(row);
  const quantity = row.bought || !remaining.length ? row.quantity : shoppingQuantity(baseline, remaining, row.name);
  return {quantity, recipeUses:remaining, recipeBaseline:remaining.length ? baseline : quantity};
}

// Keep purchases historical. A legacy plan without a serving count can carry
// the new title, but its ingredient quantities cannot be reliably rescaled.
export function revisedContribution(row, current, edited, ingredient, quantity) {
  if (!row.bought && current.plannedServings) {
    return deriveIngredientRow({...current,...edited}, ingredient,current.plannedServings,row,quantity);
  }
  if (current.name === edited.name) return null;
  return {recipeUses:row.recipeUses.map(use => use.recipeId === current.id && use.round === current.round ?
    {...use,name:edited.name} : use)};
}

// A recipe-only row can leave the list. Older rows have no origin marker, so
// keep them when their last recipe is removed, just like a manual addition.
export function cancellationChanges(recipe, products) {
  const changes = [];
  for (const [section, rows] of Object.entries(products)) {
    for (const [id, row] of Object.entries(rows)) {
      const patch = removeRecipeUse(row, recipe);
      if (!patch) continue;
      let effect = 'keep';
      if (!row.bought && !patch.recipeUses.length) {
        const baseline = manualQuantity(row);
        if (!baseline && row.recipeSource === 'new') effect = 'remove';
        else if (!baseline && row.recipeSource === 'bought') {
          effect = 'restore';
          patch.bought = true;
          patch.quantity = row.recipePreviousQuantity ?? '';
        } else patch.quantity = baseline;
      }
      changes.push({id,section,name:row.name,before:row.quantity,after:patch.quantity,bought:row.bought,effect,patch});
    }
  }
  return changes.sort((a,b) => a.section.localeCompare(b.section) || a.id.localeCompare(b.id));
}

export function cancellationSummary(changes) {
  return JSON.stringify(changes.map(({id,section,before,after,name,bought,effect}) => [section,id,name,bought,before,after,effect]));
}

export function reviewRecipe(recipe, servings, findProduct, findPending) {
  return recipe.ingredients.map(ingredient => {
    const product = findProduct(ingredient);
    const inStock = Boolean(product?.inStock && !product.removed);
    const pending = findPending(ingredient) ?? null;
    const quantity = scaleQuantity(ingredient.quantity, servings / recipe.servings);
    const balance = stockBalance(product,quantity,ingredient.name);
    const shopping = balance?.missing || quantity;
    const target = deriveIngredientRow(recipe, ingredient, servings, pending, shopping).quantity;
    const assigned = Boolean(pending?.recipeUses?.some(use => use.recipeId === recipe.id
      && use.round === (recipe.round ?? 0) && use.quantity === shopping));
    return {ingredient, balance, status:inStock && !balance?.missing ? 'stock' : pending ? 'pending' : 'missing', inStock, pending, quantity, target, assigned};
  });
}

export function discoverRecipes(recipes, findProduct) {
  return recipes.map(recipe => {
    const servings = recipe.plannedServings || recipe.servings;
    const rows = reviewRecipe(recipe,servings,findProduct,() => null);
    const available = rows.filter(row => row.inStock).map(row => row.ingredient);
    const missing = rows.filter(row => row.status !== 'stock').map(row => row.ingredient);
    return {recipe,servings,available,missing,rows};
  }).sort((a,b) => a.missing.length - b.missing.length ||
    b.available.length / b.recipe.ingredients.length - a.available.length / a.recipe.ingredients.length ||
    a.recipe.name.localeCompare(b.recipe.name,'ca'));
}
