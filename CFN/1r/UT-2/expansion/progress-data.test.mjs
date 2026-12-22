import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {normaliseGame, makeBackup, parseBackup} = createRequire(import.meta.url)('./progress-data.js');
const base = () => ({started: true, level: 'normal', evidence: [], earned: [], flights: [], complete: false, notebook: {drawings: false, transfer: false}});
test('Old tab-only progress migrates without losing proofs or completed levels', () => {
  const old = {...base(), evidence: [{start: 450, end: 450}], earned: ['guided']};
  const saved = normaliseGame(old);
  assert.equal(saved.version, 2);
  assert.deepEqual(saved.evidence, [{start: 450, end: 450, distance: 4}]);
  assert.deepEqual(saved.earned, ['guided']);
});
test('A JSON round trip keeps an unfinished measurement, prediction and selected answer', () => {
  const game = {...base(), view: {page: 1, flight: {step: 1, time: 4.625, initialNm: 530, initialDistance: 2, freezeTime: null,
    mission: {reading: '530', guess: 'same', answers: [['mission-proof', 'stationary-gap']]}}}};
  const saved = parseBackup(JSON.stringify(makeBackup(game, [{sender: 'prof', text: 'Continue.'}], {large: true})));
  assert.equal(saved.game.view.flight.time, 4.625);
  assert.equal(saved.game.view.flight.mission.reading, '530');
  assert.deepEqual(saved.game.view.flight.mission.answers, [['mission-proof', 'stationary-gap']]);
  assert.equal(saved.piu[0].text, 'Continue.');
  assert.equal(saved.reading.large, true);
});
test('The final challenge and the two notebook confirmations survive export and import', () => {
  const game = {...base(), evidence: [{start: 450, end: 450}, {start: 450, end: 675}, {start: 450, end: 545}], complete: true,
    notebook: {drawings: true, transfer: true}, view: {page: 4, final: {stage: 3, min: '5', max: '8', checked: [['echo-shift-longer', 'echo-shift', 'longer']]}}};
  const saved = parseBackup(JSON.stringify(makeBackup(game))).game;
  assert.equal(saved.complete, true);
  assert.deepEqual(saved.notebook, game.notebook);
  assert.equal(saved.view.final.min, '5');
  assert.equal(saved.view.final.max, '8');
});
test('The oral example is kept with the three proofs, including the actual departure distance', () => {
  const game = {...base(), complete: true, evidence: [
    {start: 450, end: 450}, {start: 530, end: 649, distance: 2}, {start: 450, end: 585}
  ]};
  for (const oralModel of [1, 3]) {
    const saved = parseBackup(JSON.stringify(makeBackup({...game, oralModel}))).game;
    assert.equal(saved.oralModel, oralModel);
    assert.equal(saved.evidence[1].distance, 2);
  }
  assert.equal(normaliseGame(game).oralModel, null);
  assert.equal(normaliseGame({...game, oralModel: 2}).oralModel, null);
  assert.equal(normaliseGame({...base(), oralModel: 1}).oralModel, null);
});
test('The additional model definition does not displace the last glossary reference', () => {
  const references = Array.from({length: 15}, (_, index) => ['term-' + index, 'guide:phrase:' + index]);
  references[1] = ['modele', 'echo-brief:trois modèles:6'];
  const saved = parseBackup(JSON.stringify(makeBackup(base(), [], {references})));
  assert.deepEqual(saved.reading.references, references);
});
test('Bad files are rejected before they can replace progress', () => {
  for (const json of ['bad JSON', '{}', '{"format":"other","version":2}', JSON.stringify({format:'marcbook-operation-echo',version:9})]) assert.throws(() => parseBackup(json));
  assert.throws(() => normaliseGame({...base(), evidence: [{start: 450, end: NaN}]}));
  assert.throws(() => parseBackup(' '.repeat(524289)));
});
test('Unsupported screens, nonfinite times and teacher permissions cannot enter a saved game', () => {
  const game = normaliseGame({...base(), complete: true, teacher: true,
    view: {page: 4.5, flight: {step: 1, time: Infinity, freezeTime: -1, mission: null}}});
  assert.equal(game.view.page, 1);
  assert.equal(game.view.flight.time, 0);
  assert.equal(game.complete, false);
  assert.equal(Object.hasOwn(game, 'teacher'), false);
});
