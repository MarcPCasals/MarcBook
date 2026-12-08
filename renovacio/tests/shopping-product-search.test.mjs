import {test} from 'node:test';
import assert from 'node:assert/strict';
import {productIndex} from '../../Personal/compra/product-view.js';

test('joins catalog, purchases, prices and recipes without losing household-only products', () => {
  const milk = {section:'menjar',name:'Llet',category:'Rebost',quantity:'2 L',inStock:true};
  const {entries,pending,planned} = productIndex({
    catalog:[milk],
    products:{
      menjar:{a:{name:'LLET',quantity:'1 L',bought:false,recipeUses:[{recipeId:'crema',round:3}]},
        b:{name:'Cafè',bought:true}},
      llar:{c:{name:'Sabó',bought:false}}
    },
    recipes:[{ingredients:[{name:'Llet'},{name:'Canyella',section:'menjar'}]}],
    offers:[{product:'llet'},{product:'Comí'},{product:'comi'}]
  });
  assert.deepEqual([...entries.keys()], ['menjar/llet','menjar/cafe','llar/sabo','menjar/canyella','/comi']);
  assert.equal(entries.get('menjar/llet').catalog,milk);
  assert.equal(pending.get('llet')[0].product.quantity,'1 L');
  assert.equal(pending.get('sabo')[0].section,'llar');
  assert.equal(pending.has('cafe'),false);
  assert.ok(planned.has('crema/3'));
});
