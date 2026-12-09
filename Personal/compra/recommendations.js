import { key } from './catalog.js';

const dayMs = 86400000;
const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Andorra', year:'numeric', month:'2-digit', day:'2-digit',
});

export function calendarDay(ms) {
  return Date.parse(dateFormat.format(ms) + 'T00:00:00Z') / dayMs;
}

export function purchasePatterns(events) {
  const byName = new Map();
  for (const {at, items} of events) {
    if (!Number.isFinite(at) || !Array.isArray(items)) continue;
    const day = calendarDay(at);
    for (const item of items) {
      if (typeof item?.name !== 'string' || !item.name.trim()) continue;
      const id = key(item.name);
      const record = byName.get(id) ?? {days:new Set(), name:item.name, lastAt:at};
      record.days.add(day);
      if (at > record.lastAt) { record.name = item.name; record.lastAt = at; }
      byName.set(id, record);
    }
  }
  const patterns = [];
  for (const {name, days, lastAt} of byName.values()) {
    if (days.size < 3) continue;
    const dates = [...days].sort((a,b) => a-b);
    const recent = dates.slice(-6);
    const gaps = recent.slice(1).map((day,i) => day - recent[i]).sort((a,b) => a-b);
    const middle = Math.floor(gaps.length / 2);
    const interval = Math.round((gaps[middle] + gaps[Math.floor((gaps.length-1)/2)]) / 2);
    patterns.push({name, interval, lastAt, dueDay:recent.at(-1) + interval, dates:dates.slice(-90)});
  }
  return patterns;
}

export function isPostponed(snoozedAt, lastAt, today) {
  return Number.isFinite(snoozedAt) && snoozedAt >= lastAt && today < calendarDay(snoozedAt) + 7;
}

export function dueProducts(patterns, pendingNames, catalog, today) {
  const candidates = new Map(patterns.map(p => [key(p.name),p]));
  for (const [id,entry] of catalog) {
    const cycle = entry.cycle;
    if (!cycle?.at) continue;
    if (cycle.outcome) { candidates.delete(id); continue; }
    const duration = typicalDuration(entry);
    const pattern = candidates.get(id);
    const interval = duration?.days ?? pattern?.interval;
    if (!interval) continue;
    candidates.set(id,{name:entry.name, interval,lastAt:cycle.at,dueDay:calendarDay(cycle.at)+interval,duration});
  }
  return [...candidates.values()].filter(({name, lastAt, dueDay}) => {
    const id = key(name);
    const snoozedAt = catalog.get(id)?.snoozedAt?.toMillis();
    return dueDay <= today && !pendingNames.has(id) && !isPostponed(snoozedAt, lastAt, today);
  }).sort((a,b) => a.dueDay - b.dueDay || a.name.localeCompare(b.name,'ca'));
}

// Rank distinct shopping days, so a bulk paste or two shoppers adding the
// same item on one day cannot inflate its frequency.
export function favoriteProducts(patterns, catalog, today) {
  const pinned = [...catalog.values()].filter(p => p.favorite === true)
    .sort((a,b) => a.name.localeCompare(b.name, 'ca'))
    .map(product => ({product, pinned:true}));
  const frequent = [];
  for (const pattern of patterns) {
    const product = catalog.get(key(pattern.name));
    if (!product || typeof product.favorite === 'boolean') continue;
    const days = pattern.dates.filter(d => d > today - 90 && d <= today).length;
    if (days >= 3) frequent.push({product, days, lastAt:pattern.lastAt});
  }
  frequent.sort((a,b) => b.days - a.days || b.lastAt - a.lastAt || a.product.name.localeCompare(b.product.name, 'ca'));
  return [...pinned, ...frequent.slice(0,6)];
}

export function typicalDuration(entry, kinds = ['empty','low']) {
  const history = entry?.durations || [];
  for (const kind of kinds) {
    const values = history.filter(s => s?.kind === kind && Number.isSafeInteger(s.days) && s.days >= 0).map(s=>s.days).sort((a,b)=>a-b);
    if (values.length) {
      const mid = Math.floor(values.length/2);
      return {days:Math.round((values[mid]+values[Math.floor((values.length-1)/2)])/2),kind,count:values.length};
    }
  }
}
