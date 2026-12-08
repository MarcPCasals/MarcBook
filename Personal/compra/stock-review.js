import {key} from './catalog.js';
import {calendarDay} from './recommendations.js?v=22';
import {validStockQuantity,positiveStock,purchasedBalance} from './recipes.js?v=21';

export function purchaseTotal(entry, amount, before, name) {
  if (!amount) {
    if (entry?.stockQuantity) throw new Error('Indica la quantitat comprada per sumar-la al recompte.');
    return '';
  }
  if (!validStockQuantity(amount,name) || !positiveStock(amount,name)) throw new Error('Indica una quantitat positiva, com ara 6 ous o 500 g.');
  const stock = entry?.stockQuantity || (entry?.inStock ? before : '');
  if (!stock) return entry?.inStock ? '' : amount;
  if (!validStockQuantity(stock,name)) throw new Error('Revisa la quantitat que hi havia a casa.');
  if (!positiveStock(stock,name)) return amount;
  const sum = purchasedBalance({stockQuantity:stock},amount,name);
  if (!sum) throw new Error('Fes servir una unitat compatible amb la del rebost (' + stock + ').');
  return sum;
}

export function purchaseDates(rows) {
  const dates = new Map();
  for (const p of Object.values(rows ?? {})) {
    if (!p.bought) continue;
    const at = p.purchaseAt || p.boughtAt?.toMillis?.() || 0;
    const name = key(p.name);
    if (at > (dates.get(name) || 0)) dates.set(name,at);
  }
  return dates;
}

export function latestCycle(entry,legacyAt = 0) {
  return (entry?.cycle?.at || 0) >= legacyAt ? entry?.cycle ?? {at:0} : {at:legacyAt};
}

// Clamp to the end of the next calendar month (31 January → 28/29 February).
export function reviewDue(cycle, today) {
  if (!cycle?.at) return false;
  if (cycle.outcome) return cycle.outcome === 'still' && today >= calendarDay(cycle.reviewed) + 7;
  const date = new Date(calendarDay(cycle.at)*86400000);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth()+2,0);
  date.setUTCDate(Math.min(day,date.getUTCDate()));
  return today > date.getTime()/86400000;
}
