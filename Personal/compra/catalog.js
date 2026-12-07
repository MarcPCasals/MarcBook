export const categories = {
  menjar: ['Fruita i verdura', 'Frescos', 'Rebost', 'Espècies', 'Congelats', 'Altres'],
  llar: ['Higiene personal', 'Productes de neteja', 'Estris', 'Paper i bosses', 'Altres'],
};

const staples = {
  'Fruita i verdura': ['Pomes', 'Plàtans', 'Peres', 'Taronges', 'Llimones', 'Maduixes', 'Alvocats', 'Tomàquets', 'Enciam', 'Espinacs', 'Patates', 'Cebes', 'Alls', 'Pastanagues', 'Carbassó', 'Pebrots', 'Bròquil', 'Cogombre', 'Xampinyons'],
  Frescos: ['Ous', 'Llet fresca', 'Iogurt natural', 'Formatge', 'Mantega', 'Nata', 'Pollastre', 'Gall dindi', 'Carn picada', 'Pernil dolç', 'Salmó', 'Lluç', 'Tofu'],
  Rebost: ['Pa', 'Arròs', 'Pasta', 'Cuscús', 'Farina', 'Sucre', 'Sal', 'Oli d’oliva', 'Vinagre', 'Llenties', 'Cigrons', 'Mongetes', 'Tonyina en conserva', 'Tomàquet triturat', 'Cereals', 'Flocs de civada', 'Llet de civada', 'Llet de soja', 'Llet sencera', 'Llet semidesnatada', 'Cafè', 'Te', 'Galetes', 'Fruits secs', 'Mel', 'Brou de verdures'],
  Espècies: ['Pebre'],
  Congelats: ['Pèsols congelats', 'Espinacs congelats', 'Peix congelat', 'Pizza congelada', 'Gelat'],
  'Higiene personal': ['Xampú', 'Condicionador', 'Gel de dutxa', 'Sabó de mans', 'Pasta de dents', 'Raspall de dents', 'Fil dental', 'Desodorant', 'Compreses', 'Tampons', 'Crema hidratant', 'Crema d’afaitar'],
  'Productes de neteja': ['Detergent per a la roba', 'Suavitzant', 'Rentaplats a mà', 'Pastilles per al rentaplats', 'Lleixiu', 'Fregaterres', 'Netejavidres', 'Desgreixant'],
  Estris: ['Esponges', 'Fregalls', 'Baietes', 'Guants de neteja', 'Escombra', 'Pal de fregar'],
  'Paper i bosses': ['Paper higiènic', 'Paper de cuina', 'Mocadors de paper', 'Tovallons', 'Bosses d’escombraries', 'Bosses de congelació', 'Paper de forn', 'Paper d’alumini'],
};

export function key(name) {
  return name.trim().normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('ca')
    .replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
}

export const initialCatalog = Object.fromEntries(Object.entries(categories).map(([tab, groups]) => [
  tab, new Map(groups.flatMap(category => (staples[category] ?? []).map(name => [
    key(name), {name, category, quantity:''},
  ]))),
]));

// Products from before the catalog existed are usable immediately, even before
// their first edit. A saved household preference always wins over an old row.
export function entriesFor(tab, products, memory) {
  const entries = new Map(initialCatalog[tab]);
  for (const product of Object.values(products ?? {})) entries.set(key(product.name), {...product, personal:true});
  for (const product of memory ?? []) {
    if (product.removed) entries.delete(key(product.name));
    else entries.set(key(product.name), {...product, personal:true});
  }
  return entries;
}

export function suggestions(entries, text) {
  const term = key(text);
  if (!term) return [];
  const words = value => value.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const search = words(term);
  if (!search.length) return [];
  return [...entries.values()].filter(product => {
    const tokens = words(key(product.name));
    return search.every(part => tokens.some(token => token.startsWith(part)));
  }).sort((a,b) => Number(Boolean(b.personal)) - Number(Boolean(a.personal))
    || Number(key(b.name).startsWith(term)) - Number(key(a.name).startsWith(term))
    || a.name.localeCompare(b.name, 'ca')).slice(0, 6);
}
