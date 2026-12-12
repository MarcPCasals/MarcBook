import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readOffer, purchasePlan} from '../../Personal/compra/prices.js';

const rice = (store,price,size,unit='kg') => readOffer('Arròs', store, price, size, unit);
const lists = {menjar:{pending:{name:'Arros',quantity:'2 kg'}, bought:{name:'Llet',bought:true}}, llar:{soap:{name:'Sabó'}}};

test('Compara formats pel cost exacte, conserva empats i limita el pla als pendents', () => {
  const plan = purchasePlan(lists, [rice('Caprabo','3,20','2'), rice('Botiga','1.6','1'), rice('Mercat','0.99','0.5')]);
  assert.deepEqual(plan.map(p => p.product.name), ['Arros','Sabó']);
  assert.deepEqual(plan[0].best.map(o => o.store), ['Caprabo','Botiga']);
  assert.deepEqual(plan[0].choices.map(o => o.store), ['Botiga','Caprabo','Mercat']);
  assert.equal(plan[0].product.quantity, '2 kg');
  assert.deepEqual(plan[1].best, []);
  assert.equal(purchasePlan(lists, [rice('A','1.01','3'),rice('B','1.68','5')])[0].best[0].store, 'B');
  assert.deepEqual(purchasePlan(lists, [rice('A','1.01','3'),rice('B','1.68','5')])[0].choices.map(o => o.store), ['B','A']);
});
test('Identifica un sol preu i evita comparar pes, volum i peces entre si', () => {
  const first = rice('Caprabo','2','1');
  assert.equal(purchasePlan(lists, [first])[0].count, 1);
  const mixed = purchasePlan(lists, [first, rice('Botiga','1','1','u')])[0];
  assert.equal(mixed.mixed, true);
  assert.deepEqual(mixed.best, []);
});
test('Valida imports, precisió i contingut abans de desar', () => {
  assert.equal(rice('Caprabo','1,99','0,750').size,750);
  for (const args of [['0','1'],['-1','1'],['1,999','1'],['1','0'],['1','1.5','u'],['1','1','m'],['1','1e2']]) {
    assert.throws(() => rice('Botiga',...args));
  }
});
