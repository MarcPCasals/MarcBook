import {key} from './catalog.js';
import {storeName} from './stores.js?v=36';

const format = new Intl.NumberFormat('ca', {maximumFractionDigits:3});
const money = new Intl.NumberFormat('ca', {style:'currency', currency:'EUR'});
export const euros = cents => money.format(cents / 100);
export const measure = value => format.format(value);
export const packSize = offer => offer.size / (offer.unit === 'u' ? 1 : 1000);

export function readOffer(product, store, price, size, unit) {
  product = product.trim();
  store = storeName(store);
  const decimal = (input, places) => {
    const value = input.trim().replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(value) || (value.split('.')[1]?.length ?? 0) > places) return NaN;
    return Math.round(Number(value) * 10 ** places);
  };
  const cents = decimal(price, 2);
  const amount = decimal(size, unit === 'u' ? 0 : 3);
  if (!key(product) || product.length > 200 || !key(store) || store.length > 100) throw new Error('Escriu el producte i el supermercat.');
  if (!Number.isInteger(cents) || cents < 1 || cents > 9999999) throw new Error('Escriu un preu positiu amb un màxim de dos decimals.');
  if (!['u','kg','L'].includes(unit) || !Number.isInteger(amount) || amount < 1 || amount > 9999999) {
    throw new Error('Revisa el contingut del paquet. Fes servir unitats senceres o fins a tres decimals per als kg i litres.');
  }
  return {product, store, cents, size:amount, unit};
}

export function compareOffers(name, offers) {
  const choices = offers.filter(offer => key(offer.product) === key(name));
  const mixed = new Set(choices.map(offer => offer.unit)).size > 1;
  let best = [];
  if (choices.length && !mixed) {
    const cheapest = choices.reduce((a,b) => a.cents * b.size <= b.cents * a.size ? a : b);
    best = choices.filter(o => o.cents * cheapest.size === cheapest.cents * o.size);
  }
  choices.sort((a,b) => (mixed ? 0 : a.cents*b.size-b.cents*a.size) ||
    a.store.localeCompare(b.store,'ca',{sensitivity:'base',numeric:true}));
  return {choices, best, count:choices.length, mixed};
}

// Compare integer cents and pack sizes before rounding for display.
export function purchasePlan(lists, offers) {
  const result = [];
  for (const [section, products] of Object.entries(lists)) {
    for (const [id, product] of Object.entries(products)) {
      if (product.bought) continue;
      result.push({section, id, product, ...compareOffers(product.name, offers)});
    }
  }
  return result.sort((a,b) => a.product.name.localeCompare(b.product.name, 'ca'));
}

export const offerDate = new Intl.DateTimeFormat('ca', {day:'numeric', month:'short', year:'numeric', timeZone:'Europe/Andorra'});
const rate = new Intl.NumberFormat('ca', {minimumFractionDigits:2, maximumFractionDigits:4});
export function pack(offer) {
  return euros(offer.cents) + ' per ' + measure(packSize(offer)) + ' ' + offer.unit;
}
export function unitRate(offer) {
  return rate.format(offer.cents / 100 / packSize(offer)) + ' €/' + offer.unit;
}
