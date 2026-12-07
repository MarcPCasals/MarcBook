import test from 'node:test';
import assert from 'node:assert/strict';
import { projectChanges } from '../../Personal/compra/trip.js';

test('La compra sense cobertura conserva els canvis de l’altra sessió i respecta les eliminacions', () => {
  const eggs = {name:'Ous', quantity:'2 dotzenes', category:'Frescos', bought:false};
  const server = {eggs};
  const projected = projectChanges(server, [
    {type:'check', section:'menjar', id:'eggs', bought:true},
    {type:'check', section:'menjar', id:'deleted', bought:true},
    {type:'check', section:'llar', id:'eggs', bought:false},
  ], 'menjar');
  assert.deepEqual(projected, {eggs:{...eggs, bought:true}});
  assert.equal(server.eggs.bought, false);
});

test('Afegir, marcar i reobrir fora de línia conserva un sol producte i la quantitat', () => {
  const fields = {name:'Arròs', quantity:'1 kg', category:'Rebost'};
  const add = {type:'add', section:'menjar', entries:[{id:'rice',fields}]};
  const check = {type:'check', section:'menjar', id:'rice', bought:true};
  const changes = [add, check, {...check, bought:false}];
  const expected = {rice:{...fields, bought:false}};
  assert.deepEqual(projectChanges({}, changes, 'menjar'), expected);
  assert.deepEqual(projectChanges(expected, changes, 'menjar'), expected);
});

test('Els canvis locals al catàleg i als preus deixen intactes els pendents', () => {
  const rows = {eggs:{name:'Ous', bought:false}};
  assert.deepEqual(projectChanges(rows,[{type:'catalog', section:'menjar', fields:null},
    {type:'price', section:'menjar', fields:{product:'Ous', store:'Prova'}}],'menjar'),rows);
});

test('Canviar el nom fora de línia vincula pendents i comprats conservant les quantitats puntuals', () => {
  const rows={a:{name:'Arròs',category:'Rebost',quantity:'2 kg',bought:false}, b:{name:'Arròs',category:'Rebost',quantity:'3 kg',bought:true}};
  const action={type:'catalog',section:'menjar',original:{name:'Arròs',category:'Rebost',quantity:'1 kg'},
    fields:{name:'Arròs integral',category:'Rebost',quantity:'1 kg'}};
  const result=projectChanges(rows,[action],'menjar');
  assert.equal(result.a.name,'Arròs integral');
  assert.equal(result.b.name,'Arròs integral');
  assert.equal(result.a.quantity,'2 kg');
  assert.equal(result.b.quantity,'3 kg');
  assert.equal(result.b.bought,true);
  assert.equal(rows.a.name,'Arròs');
});
