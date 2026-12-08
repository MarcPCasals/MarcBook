import test from 'node:test';
import assert from 'node:assert/strict';
import {purchaseTotal,purchaseDates,reviewDue} from '../../Personal/compra/stock-review.js';
import {calendarDay,dueProducts,typicalDuration} from '../../Personal/compra/recommendations.js';

const date = day => Date.parse(day+'T12:00:00Z');
test('purchased amounts add compatible units and leave uncounted stock unknown',() => {
  assert.equal(purchaseTotal({stockQuantity:'2 ous',inStock:true},'6','','Ous'),'8 ous');
  assert.equal(purchaseTotal({stockQuantity:'1 kg',inStock:true},'500 g','','Farina'),'1,5 kg');
  assert.equal(purchaseTotal({inStock:true},'4','','Ous'),'');
  assert.equal(purchaseTotal({inStock:true},'4','2','Ous'),'6');
  assert.equal(purchaseTotal({},'4 ous','','Ous'),'4 ous');
  assert.throws(()=>purchaseTotal({stockQuantity:'2 kg'},'2 l','','Farina'));
  assert.throws(()=>purchaseTotal({},'0','','Ous'));
});
test('review after a calendar month, including leap years and snoozes',() => {
  const cycle={at:date('2024-01-31')};
  assert.equal(reviewDue(cycle,calendarDay(date('2024-02-29'))),false);
  assert.equal(reviewDue(cycle,calendarDay(date('2024-03-01'))),true);
  assert.equal(reviewDue({...cycle,outcome:'stop'},99999),false);
  assert.equal(reviewDue({...cycle,outcome:'still',reviewed:date('2024-03-01')},calendarDay(date('2024-03-08'))),true);
  assert.equal(purchaseDates({a:{name:'Cafè',bought:true,boughtAt:{toMillis:()=>123}}}).get('cafe'),123);
});
test('review durations inform the next purchase cycle and a declined repurchase stays quiet',() => {
  const at=date('2026-01-10'), day=calendarDay(at);
  const entry={name:'Ous',cycle:{at},durations:[{kind:'empty',days:37},{kind:'empty',days:41},{kind:'low',days:30}]};
  assert.deepEqual(typicalDuration(entry),{days:39,kind:'empty',count:2});
  const catalog=new Map([['ous',entry]]);
  assert.equal(dueProducts([],new Set(),catalog,day+38).length,0);
  assert.equal(dueProducts([],new Set(),catalog,day+39)[0].interval,39);
  assert.equal(dueProducts([],new Set(['ous']),catalog,day+39).length,0);
  entry.cycle.outcome='stop';
  assert.equal(dueProducts([{name:'Ous',dueDay:0,interval:7,lastAt:at}],new Set(),catalog,day+40).length,0);
});
