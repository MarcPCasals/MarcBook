import {test} from 'node:test';
import assert from 'node:assert/strict';
import {storeName,storeKey,storeLogo,unifyOffers} from '../../Personal/compra/stores.js';
import {readOffer,compareOffers} from '../../Personal/compra/prices.js';
import {availabilityByStore,recordVisit} from '../../Personal/compra/availability.js';

test('Agrupa parròquies i variants del nom, mantenint marques diferents', () => {
  for (const name of ['Super U Encamp','Super U Escaldes','Super-U Andorra','SuperU Sant Julià']) assert.equal(storeName(name),'Super U');
  assert.equal(storeName('U Express Encamp'),'Super U');
  assert.equal(storeKey('Super U Encamp'),storeKey('U Express Encamp'));
  assert.notEqual(storeKey('Super U Encamp'),storeKey('River'));
  for (const name of ['Caprabo Encamp','Caprabo - Escaldes-Engordany',"Caprabo d’Encamp"]) assert.equal(storeName(name),'Caprabo');
  assert.equal(storeName('Andorra 2000'),'Andorra 2000');
  assert.equal(storeName('La botiga de casa'),'La botiga de casa');
  assert.equal(storeLogo('Super U Escaldes'),storeLogo('Super U Encamp'));
  assert.equal(readOffer('Ous','Super U Encamp','2','1','u').store,'Super U');
});

test('Conserva el preu més recent per producte i marca, amb fonts editables', () => {
  const old={product:'Ous',store:'Super U Encamp',cents:100,size:1,unit:'u',updatedAt:10};
  const recent={...old,store:'Super U Escaldes',cents:180,updatedAt:20};
  const other={...old,store:'River',cents:150};
  const offers=unifyOffers([old,recent,other,{...old,product:'Llet'}]);
  assert.equal(offers.length,3);
  const eggs=offers.find(o=>o.store==='Super U' && o.product==='Ous');
  assert.equal(eggs.cents,180);
  assert.deepEqual(eggs.sourceStores,['Super U Encamp','Super U Escaldes']);
  assert.equal(unifyOffers(offers)[0],eggs);
  assert.deepEqual(compareOffers('Ous',offers).choices.map(o=>o.store),['River','Super U']);
  const canonical={...recent,store:'Super U',cents:200};
  assert.equal(unifyOffers([canonical,recent])[0].cents,200);
  assert.equal(unifyOffers([recent,canonical])[0].cents,200);
  const express={...recent,store:'U Express Encamp',cents:160};
  assert.equal(unifyOffers([express,recent])[0].cents,180);
  assert.equal(unifyOffers([recent,express])[0].cents,180);
});

test('Une les visites antigues per marca i reconeix una nova trobada', () => {
  const history=[{store:'Super U Encamp',visit:'a',found:false,at:10},{store:'Super U Escaldes',visit:'b',found:false,at:20}];
  assert.equal(availabilityByStore(history).length,1);
  assert.equal(availabilityByStore(history)[0].misses,2);
  const next=recordVisit(history,{store:'Super U Ordino',visit:'c',found:true,at:30});
  assert.equal(next[0].store,'Super U');
  assert.equal(availabilityByStore(next)[0].misses,0);
});
