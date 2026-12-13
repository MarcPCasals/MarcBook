import {key} from './catalog.js';

const parish = /(?:\s*[-–—,/]\s*|\s+(?:(?:de|a)\s+|d['’]\s*)?)(?:andorra(?: la vella)?|encamp|escaldes(?:[- ]engordany)?|engordany|la massana|ordino|canillo|sant juli[àa](?: de l[òo]ria)?|santa coloma|(?:el )?pas de la casa)\s*$/iu;
export function storeName(value) {
  const name = value.trim().replace(/\s+/g,' ');
  const id = key(name).replace(/[._-]+/g,' ').replace(/\s+/g,' ');
  if (/^super\s*u(?:$|\s)/.test(id)) return 'Super U';
  if (/^u\s*express(?:$|\s)/.test(id)) return 'Super U';
  if (/^(?:carrefour\s+)?andorra\s*2000(?:$|\s)/.test(id)) return 'Andorra 2000';
  if (/^river(?:$|\s)/.test(id)) return 'River';
  return name.replace(parish,'').replace(/[\s-–—,/]+$/g,'') || name;
}
export const storeKey = value => key(storeName(value));
export function storeMatchRank(value) {
  const canonical = storeName(value);
  if (value === canonical) return 2;
  return Number(key(value).replace(/[^\p{L}\p{N}]/gu,'').startsWith(storeKey(value).replace(/[^\p{L}\p{N}]/gu,'')));
}

// Older devices and offline snapshots can still contain branch-specific rows.
// Keep their source names so editing or deleting also removes obsolete copies.
export function unifyOffers(offers) {
  const groups = new Map();
  for (const offer of offers) {
    const store = storeName(offer.store), id = JSON.stringify([key(offer.product),key(store)]);
    if (!groups.has(id)) groups.set(id,{store,winner:offer,sources:new Set()});
    const group = groups.get(id), previous = group.winner;
    for (const source of offer.sourceStores ?? [offer.store]) group.sources.add(source);
    const newer = (offer.updatedAt ?? 0) - (previous.updatedAt ?? 0);
    if (newer > 0 || (newer === 0 && storeMatchRank(offer.store) > storeMatchRank(previous.store))) group.winner = offer;
  }
  return [...groups.values()].map(({store,winner,sources}) => {
    const sourceStores = [...sources];
    const needsSources = sourceStores.length > 1 || sourceStores[0] !== store;
    if (winner.store === store && (!needsSources || winner.sourceStores?.length === sourceStores.length && sourceStores.every(s=>winner.sourceStores.includes(s)))) return winner;
    return {...winner,store,...(needsSources ? {sourceStores} : {})};
  });
}

// Transparent brand assets from alimentacio.andorra2000.ad, river.ad,
// superu.ad and trouverlogo.fr/logo/u-express/ (Wikimedia source).
// Caprabo artwork: commons.wikimedia.org/wiki/File:Caprabo_logo.svg.
const logos = new Map([
  ['caprabo','caprabo.svg'],
  ['andorra 2000','andorra-2000.png'],
  ['carrefour andorra 2000','andorra-2000.png'],
  ['carrefour','andorra-2000.png'],
  ['river','river.png'],
  ['river centre comercial','river.png'],
  ['super u','super-u.png'],
  ['super u andorra','super-u.png'],
  ['superu','super-u.png'],
  ['u express','u-express.png'],
  ['u express encamp','u-express.png'],
  ['uexpress encamp','u-express.png']
]);

function logoFile(name) {
  const id = storeKey(name).replace(/[._-]+/g,' ').replace(/\s+/g,' ');
  if (/^(?:caprabo|fresh caprabo)(?:$|\s)/.test(id)) return 'caprabo.svg';
  if (/^(?:(?:centre|centro) comercial|c c) river(?:$|\s)/.test(id)) return 'river.png';
  return logos.get(storeKey(name));
}

export function storeLogo(name) {
  const file = logoFile(name);
  return file ? new URL('./logos/' + file,import.meta.url).href : undefined;
}

// Original image size followed by the symbol's viewport (x, y, width, height).
// Keep the original transparent artwork; show its compact mark in small buttons.
const symbols = {
  'caprabo.svg':[250,38,157,3,93,31],
  'andorra-2000.png':[800,265,565,22,210,144],
  'super-u.png':[358,106,274,0,84,84],
  'u-express.png':[1024,309,0,0,325,309],
  'river.png':[500,500,0,0,500,500]
};
export const storeSymbol = name => symbols[logoFile(name)];
