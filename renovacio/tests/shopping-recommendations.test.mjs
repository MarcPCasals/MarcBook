import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarDay, dueProducts, purchasePatterns } from '../../Personal/compra/recommendations.js';

const ms = day => Date.UTC(2026, 2, day, 12);
const event = (day, name='Arròs') => ({at:ms(day), items:[{name}]});
const due = (patterns, day, pending = [], catalog = new Map()) =>
  dueProducts(patterns, new Set(pending), catalog, calendarDay(ms(day)));

test('Tres dies diferents formen una pauta, amb noms normalitzats i sense duplicar un mateix dia', () => {
  assert.deepEqual(purchasePatterns([event(1),event(1,'arros'),event(15)]), []);
  const pattern = purchasePatterns([event(29),event(1),event(15,'arros'),event(15)]);
  assert.equal(pattern[0].interval, 14);
  assert.equal(due(pattern,42).length,0);
  assert.equal(due(pattern,43).length,1);
  assert.equal(due(pattern,44,['arros']).length,0);
});

test('Un interval excepcional no domina la mediana dels cinc intervals més recents', () => {
  const samples = [1,3,17,31,45,90,104];
  assert.equal(purchasePatterns(samples.map(day=>event(day)))[0].interval,14);
});

test('Ajornar una setmana travessa el canvi d’hora i una reposició nova inicia el seu propi cicle', () => {
  const memory = new Map([['arros',{snoozedAt:{toMillis:()=>ms(28)}}]]);
  const pattern = purchasePatterns([event(1),event(8),event(15)]);
  assert.equal(due(pattern,34,[],memory).length,0);
  assert.equal(due(pattern,35,[],memory).length,1);
  const newCycle = purchasePatterns([event(26),event(27),event(29)]);
  assert.equal(due(newCycle,31,[],memory).length,1);
});
