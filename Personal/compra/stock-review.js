import {key} from './catalog.js';
import {calendarDay,typicalDuration} from './recommendations.js?v=23';
import {validStockQuantity,positiveStock,purchasedBalance} from './recipes.js?v=24';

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

// Marking stock as exhausted can teach a short cycle before the first monthly review.
export function depletionHistory(entry, at) {
  const start = entry?.cycle?.at;
  if (!start || start > at || !entry.inStock) return {};
  const history = entry.durations ?? [];
  if (history.some(s => s?.start === start && s.kind === 'empty')) return {};
  const days = calendarDay(at) - calendarDay(start);
  return {durations:[...history,{kind:'empty',days,start,at}].slice(-24)};
}

export function stockReviewDay(cycle, entry) {
  if (!cycle?.at) return;
  if (entry?.inStock === false && entry.durations?.some(s => s?.kind === 'empty' && s.start === cycle.at)) return;
  if (cycle.outcome) return cycle.outcome === 'still' ? calendarDay(cycle.reviewed) + 7 : undefined;
  const purchased = calendarDay(cycle.at);
  // Preserve the monthly check, clamping to month end, e.g. 31 January → 28/29 February.
  const date = new Date(purchased*86400000);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth()+2,0);
  date.setUTCDate(Math.min(day,date.getUTCDate()));
  const monthly = date.getTime()/86400000 + 1;
  let due = monthly;
  for (const kind of ['low','empty']) {
    const duration = typicalDuration(entry,[kind]);
    if (duration) due = Math.min(due,purchased+Math.max(1,duration.days));
  }
  return due;
}

export function reviewDue(cycle,today,entry) {
  return today >= stockReviewDay(cycle,entry);
}
