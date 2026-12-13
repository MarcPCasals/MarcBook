import {storeName,storeKey} from './stores.js?v=34';

function isObservation(item) {
  return typeof item?.store === 'string' && typeof item.visit === 'string' && typeof item.found === 'boolean'
    && Number.isSafeInteger(item.at) && item.at > 0 && item.at <= 8640000000000000;
}

// Keep one observation per shop and visit. A delayed offline replay cannot
// replace a newer observation from the same visit.
export function recordVisit(history = [], observation) {
  observation = {...observation,store:storeName(observation.store)};
  const shop = storeKey(observation.store);
  const sameVisit = item => isObservation(item) && item.visit === observation.visit && storeKey(item.store) === shop;
  if (history.some(item => sameVisit(item) && item.at >= observation.at)) return history;
  return [...history.filter(item => isObservation(item) && !sameVisit(item)),observation].sort((a,b) => b.at - a.at).slice(0,150);
}

export function availabilityByStore(history = []) {
  const shops = new Map();
  for (const item of history) {
    if (!isObservation(item)) continue;
    const id = storeKey(item.store);
    if (!shops.has(id)) shops.set(id,[]);
    shops.get(id).push(item);
  }
  return [...shops.values()].map(visits => {
    visits.sort((a,b) => b.at - a.at);
    const latest = visits[0];
    const lastFound = visits.findIndex(v => v.found);
    const misses = lastFound < 0 ? visits.length : lastFound;
    const label = latest.found ? 'L’heu trobat' : misses === 1 ? 'No trobat a l’última visita' : 'No trobat en les últimes ' + misses + ' visites';
    return {store:storeName(latest.store),misses,label,at:latest.at};
  });
}
