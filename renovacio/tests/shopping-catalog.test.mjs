import test from 'node:test';
import assert from 'node:assert/strict';
import { entriesFor, initialCatalog, key, suggestions } from '../../Personal/compra/catalog.js';

test('El catàleg cerca per inici de paraula, sense accents i amb els dos apòstrofs', () => {
  const food = entriesFor('menjar');
  assert.ok(suggestions(food, 'civ').some(p => p.name === 'Llet de civada'));
  assert.equal(suggestions(food, 'arros')[0].name, 'Arròs');
  assert.equal(key("Oli d'oliva"), key(' Oli   d’oliva '));
  assert.equal(entriesFor('llar').get(key('xampu')).category, 'Higiene personal');
  assert.deepEqual(suggestions(food, ' '), []);
});

test('Els productes de casa tenen prioritat i la memòria preval sobre les files antigues', () => {
  const old = {name:'Llet de civada', category:'Altres', quantity:'1 l'};
  const saved = {...old, category:'Rebost', quantity:'2 brics'};
  const food = entriesFor('menjar', {a:old}, [saved]);
  assert.deepEqual(suggestions(food, 'civ')[0], {...saved, personal:true});
  assert.equal(initialCatalog.menjar.get('llet de civada').quantity, '');
  assert.equal(entriesFor('menjar', {a:old}).get('llet de civada').quantity, '1 l');
  assert.ok(!entriesFor('llar').has('llet de civada'));
});

test('Eliminar una fitxa amaga també els productes inicials i antics sense retirar-los de la compra', () => {
  const product = {name:'Ous', category:'Frescos', quantity:'12', bought:false};
  const lists = {eggs:product};
  const removed = [{...product, removed:true}];
  assert.equal(entriesFor('menjar', lists, removed).has('ous'), false);
  assert.deepEqual(suggestions(entriesFor('menjar', lists, removed), 'ous'), []);
  assert.equal(lists.eggs.bought, false);
  assert.equal(entriesFor('menjar', lists, [{...product, removed:false}]).get('ous').quantity, '12');
});

test('El pebre es troba al passadís d’espècies i la sal continua a Rebost', () => {
  const food = entriesFor('menjar');
  assert.equal(food.get('pebre').category, 'Espècies');
  assert.equal(food.get('sal').category, 'Rebost');
  const shared = entriesFor('menjar', {}, [{name:'Farigola', category:'Espècies', quantity:'1 pot', favorite:true}]);
  assert.equal(suggestions(shared,'farig')[0].category, 'Espècies');
  assert.equal(shared.get('farigola').favorite, true);
});
