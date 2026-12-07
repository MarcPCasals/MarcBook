import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarDay, dueProducts, favoriteProducts, purchasePatterns } from '../../Personal/compra/recommendations.js';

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

test('Els cors compartits precedeixen les compres freqüents i un producte surt una sola vegada', () => {
  const catalog = new Map([
    ['pa',{name:'Pa', favorite:true}], ['ous',{name:'Ous'}], ['sal',{name:'Sal', favorite:true}],
    ['pasta',{name:'Pasta', favorite:false}], ['te',{name:'Te'}],
  ]);
  const patterns = ['Pa','Ous','Pasta','Te'].map((name,i) => ({
    name, dates:i === 3 ? [1,5,16] : [80,85,90], lastAt:ms(1),
  }));
  const selected = favoriteProducts(patterns, catalog, 100);
  assert.deepEqual(selected.map(x=>x.product.name), ['Pa','Sal','Ous']);
  assert.equal(selected[2].days, 3);
  assert.equal(favoriteProducts(patterns, catalog, 200).length, 2);
});

test('La freqüència compta dies diferents i només selecciona els sis habituals principals', () => {
  const names = ['A','B','C','D','E','F','G'];
  const catalog = new Map(names.map(name=>[name.toLowerCase(),{name}]));
  const events = names.flatMap((name,i)=>[1,1,3,5+i].map(day=>event(day,name)));
  const favorites = favoriteProducts(purchasePatterns(events), catalog, calendarDay(ms(12)));
  assert.deepEqual(favorites.map(x=>x.product.name), ['G','F','E','D','C','B']);
  assert.ok(favorites.every(x=>x.days === 3));
});
