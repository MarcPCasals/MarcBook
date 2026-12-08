import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stockBalance, purchasedBalance, reviewRecipe, discoverRecipes} from '../../Personal/compra/recipes.js';
import {recordVisit, availabilityByStore} from '../../Personal/compra/availability.js';

test('preview counted ingredients, scaled shortfalls, and legacy uncounted stock', () => {
  const stock = {stockQuantity:'6 ous',inStock:true};
  assert.deepEqual(stockBalance(stock,'4','Ous'),{after:'2 ous',empty:false,low:true,missing:''});
  assert.equal(stockBalance(stock,'6','Ous').empty,true);
  assert.equal(stockBalance(stock,'1','Ous').low,false);
  assert.equal(stockBalance({stockQuantity:'1 kg',inStock:true},'750 g','Farina').after,'0,25 kg');
  assert.equal(stockBalance(stock,'al gust','Ous'),null);
  assert.equal(stockBalance(stock,'250 ml','Ous'),null);
  assert.equal(stockBalance({inStock:true},'4','Ous'),null);
  const recipe={servings:2,ingredients:[{name:'Ous',quantity:'8 ous'}]};
  const [row]=reviewRecipe(recipe,2,()=>stock,()=>null);
  assert.equal(row.status,'missing');
  assert.equal(row.target,'2 ous');
  assert.equal(discoverRecipes([recipe],()=>stock)[0].missing.length,1);
  assert.equal(purchasedBalance(stock,'4','Ous'),'10 ous');
});

test('a miss counts once per visit and a later find supersedes it even after offline replay', () => {
  const visit=(id,found,at,store='Caprabo')=>({visit:id,found,at,store});
  let history=recordVisit([],visit('a',false,10));
  history=recordVisit(history,visit('a',false,11));
  history=recordVisit(history,visit('b',false,20));
  history=recordVisit(history,visit('c',true,21,'Mercat'));
  assert.equal(availabilityByStore(history).find(s=>s.store==='Caprabo').misses,2);
  history=recordVisit(history,visit('b',true,22));
  assert.equal(recordVisit(history,visit('b',false,20)),history);
  assert.equal(availabilityByStore(history).find(s=>s.store==='Caprabo').misses,0);
});
