import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveIngredientRow, discoverRecipes, ingredientKey, removeRecipeUse, reviewRecipe, scaleQuantity} from '../../Personal/compra/recipes.js';

const eggs = {section:'menjar', name:'Ous', quantity:'4'};
const tortilla = {id:'t', name:'Truita', servings:2, round:1, ingredients:[eggs]};
const cake = {id:'p', name:'Pastís', servings:4, round:1, ingredients:[{...eggs, quantity:'2 ous'}]};
const absent = () => null;
function apply(recipe, row, servings = recipe.servings) {
  const ingredient = recipe.ingredients[0];
  return {...row, bought:false, name:ingredient.name, ...deriveIngredientRow(recipe, ingredient, servings, row)};
}

test('La revisió preserva els ous apuntats, suma dues receptes i no duplica una mateixa selecció', () => {
  const original = {name:'Ous', bought:false, quantity:'4'};
  const [first] = reviewRecipe(tortilla, 2, absent, () => original);
  assert.equal(first.status, 'pending');
  assert.equal(first.assigned, false);
  assert.equal(first.target, '4');
  const planned = apply(cake, apply(tortilla, original));
  assert.equal(planned.quantity, '6 ous');
  assert.deepEqual(planned.recipeUses.map(use => [use.name, use.quantity]), [['Truita','4'], ['Pastís','2 ous']]);
  assert.deepEqual(apply(tortilla, planned), planned);
  assert.equal(reviewRecipe(tortilla, 2, absent, () => planned)[0].assigned, true);
  assert.equal(apply(cake, planned, 8).quantity, '8 ous');
  assert.equal(planned.recipeBaseline, '4');
  assert.equal(apply(cake, {...planned, quantity:'12'}).quantity, '12');
});

test('El càlcul admet decimals i fraccions i combina únicament mesures compatibles', () => {
  assert.equal(scaleQuantity('1½ kg', 2), '3 kg');
  assert.equal(scaleQuantity('1/4 l', 2), '0,5 l');
  assert.equal(scaleQuantity('0,5 litres', 0.5), '0,25 l');
  assert.equal(scaleQuantity('1 pot', 3), '3 pots');
  assert.equal(scaleQuantity('2–3 pots', 2), '4–6 pots');
  assert.equal(scaleQuantity('al gust', 2), 'al gust');
  const food = (id, quantity) => ({...tortilla, id, ingredients:[{name:'Farina', quantity}]});
  const flour = apply(food('a', '0,5 kg'));
  assert.equal(apply(food('b','250 g'), flour).quantity, '750 g');
  assert.equal(apply(food('b','2 pots'), flour).quantity, '0,5 kg + 2 pots');
  assert.equal(apply(food('b','1–2 pots'), apply(food('a','1–2 pots'))).quantity, '2–4 pots');
  assert.equal(apply(food('b','2 pots'), {...flour, recipeBaseline:'1 paquet', quantity:'0,5 kg + 1 paquet'}).quantity, '0,5 kg + 2 pots + 1 paquet');
  assert.equal(apply(food('a',''), {name:'Farina', quantity:'500 g', bought:false}).quantity, '500 g');
});

test('Les racions, les compres anteriors i els plats acabats respecten el cicle actual', () => {
  const bought = {...apply(tortilla), bought:true};
  assert.equal(apply(cake, bought).quantity, '2 ous');
  assert.deepEqual(apply(cake, bought).recipeUses.map(use => use.name), ['Pastís']);
  const both = apply(cake, apply(tortilla, null, 4));
  assert.equal(both.quantity, '10 ous');
  assert.equal(removeRecipeUse(both, {...tortilla, round:2}), null);
  const simplified = {...both, ...removeRecipeUse(both, tortilla)};
  assert.equal(simplified.quantity, '2 ous');
  const untagged = removeRecipeUse(simplified, cake);
  assert.equal(untagged.quantity, '2 ous');
  assert.deepEqual(untagged.recipeUses, []);
});

test('Què podem cuinar avança primer el plat complet i després aquell on només falta un ingredient', () => {
  const lemon = {section:'menjar', name:'Llimona', quantity:'1'};
  const stock = ingredient => ingredientKey(ingredient) === 'menjar/ous' ? {inStock:true} : null;
  const oneMissing = {...cake, ingredients:[eggs, lemon]};
  const twoMissing = {...cake, id:'b', ingredients:[lemon, {name:'Oli'}]};
  const ranked = discoverRecipes([twoMissing, oneMissing, tortilla], stock);
  assert.deepEqual(ranked.map(item => item.recipe.id), ['t','p','b']);
  assert.deepEqual(ranked[1].missing, [lemon]);
  const reviewed = reviewRecipe(oneMissing, oneMissing.servings, stock, absent);
  assert.deepEqual(reviewed.map(item => item.status), ['stock','missing']);
  assert.equal(reviewRecipe(tortilla, 2, () => ({removed:true,inStock:true}), absent)[0].status, 'missing');
  assert.equal(ingredientKey({name:' Arròs '}), 'menjar/arros');
});
