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
test('Introduction and plan resume at the level selected before the first flight', () => {
  const game = {...base(), started: false, intro: 2, chosen: 'guided', planOpen: true};
  const saved = parseBackup(JSON.stringify(makeBackup(game))).game;
  assert.equal(saved.intro, 2);
  assert.equal(saved.chosen, 'guided');
  assert.equal(saved.planOpen, true);
  const old = normaliseGame(base());
  assert.equal(old.intro, 0);
  assert.equal(old.chosen, null);
});
test('Revisiting a proof keeps the active experiment, its observation and unanswered question', () => {
  const trip = {step: 2, initialDistance: 3, initialNm: 530, pressed: [true, true],
    mission: {guess: 'unsure', observed: true, question: 2, reading: '71', answers: [['mission-cell-count', 'more'], ['mission-cell-width', 'same']]}};
  const game = {...base(), evidence: [{start: 450, end: 450}], visits: [null, trip, {step: 3}], view: {page: 1}};
  const saved = parseBackup(JSON.stringify(makeBackup(game))).game;
  assert.equal(saved.view.page, 1);
  assert.equal(saved.visits[1].mission.guess, 'unsure');
  assert.equal(saved.visits[1].mission.observed, true);
  assert.equal(saved.visits[1].mission.question, 2);
  assert.equal(saved.visits[1].mission.reading, '71');
  assert.deepEqual(saved.visits[1].mission.answers, trip.mission.answers);
  assert.equal(saved.visits[2], null);
});
test('The comparison is saved separately from the signal answer', () => {
  const game = {...base(), evidence: [{start: 450, end: 450}, {start: 450, end: 675}, {start: 450, end: 580}],
    view: {page: 4, final: {stage: 0, compared: true, checked: []}}};
  const saved = parseBackup(JSON.stringify(makeBackup(game))).game;
  assert.equal(saved.view.final.compared, true);
  assert.deepEqual(saved.view.final.checked, []);
});
test('New application checks retain wrong answers and the pending screen across JSON backups', () => {
  const game = {...base(), evidence: [{start:450,end:450}], transferChecks:[false,false,false],
    transferAnswers:['yes','',''], transferOpen:1, notebookVerified:false, view:{page:1}};
  const saved = parseBackup(JSON.stringify(makeBackup(game))).game;
  assert.deepEqual(saved.transferChecks,[false,false,false]);
  assert.deepEqual(saved.transferAnswers,['yes','','']);
  assert.equal(saved.transferOpen,1);
  assert.equal(saved.notebookVerified,false);
  const passed = normaliseGame({...game,transferChecks:[true,true,true]});
  assert.deepEqual(passed.transferChecks,[true,false,false]);
});
test('A draft choice and a submitted answer remain distinct after reopening a new case', () => {
  const game = {...base(), evidence: [{start: 450, end: 450}], transferOpen: 1, transferAnswers: ['yes']};
  assert.equal(normaliseGame(game).transferSubmitted[0], false);
  for (const submitted of [false, true]) {
    const saved = parseBackup(JSON.stringify(makeBackup({...game, transferSubmitted: [submitted]}))).game;
    assert.equal(saved.transferAnswers[0], 'yes');
    assert.equal(saved.transferSubmitted[0], submitted);
    assert.equal(saved.transferChecks[0], false);
  }
});
test('Older games keep access to the stages and notebook work they had already reached', () => {
  const evidence = [{start:450,end:450},{start:450,end:675},{start:450,end:560}];
  assert.deepEqual(normaliseGame({...base(),evidence:evidence.slice(0,1),view:{page:1}}).transferChecks,[false,false,false]);
  assert.deepEqual(normaliseGame({...base(),evidence:evidence.slice(0,1),view:{page:2}}).transferChecks,[true,false,false]);
  assert.deepEqual(normaliseGame({...base(),evidence,view:{page:4}}).transferChecks,[true,true,true]);
  assert.deepEqual(normaliseGame({...base(),evidence,view:{page:1}}).transferChecks,[true,true,false]);
  assert.equal(normaliseGame({...base(),evidence,complete:true,notebook:{drawings:true,transfer:true}}).notebookVerified,true);
});
test('Free flights do not replace the recorded proof, and the film resumes without a quiz answer', () => {
  const trip = {start:450, end:675, distance:4};
  const game = {...base(), evidence:[{start:450, end:450, distance:4}, trip],
    transferChecks:[true,true,false], flights:[trip, {start:610,end:915,distance:4}],
    visits:[null, {step:2, initialNm:450, initialDistance:4, time:18}],
    view:{page:2, practising:true, flight:{step:2, initialNm:610, initialDistance:4, time:18}}};
  const free = parseBackup(JSON.stringify(makeBackup(game))).game;
  assert.equal(free.view.practising,true);
  assert.equal(free.view.flight.initialNm,610);
  assert.equal(free.visits[1].initialNm,450);
  assert.deepEqual(free.evidence[1],trip);
  assert.equal(free.flights.length,2);
  for (const [position, duration, expected] of [
    [0,undefined,0], [3,undefined,10], [7.5,undefined,17], [10,undefined,22],
    [12.5,undefined,32], [15,undefined,36], [200,undefined,0],
    [3,36,3], [17.5,36,17.5], [31.5,36,31.5], [36,36,36], [200,36,0]
  ]) {
    const view = {page:3,flight:{step:3,filmTime:position,filmDuration:duration}};
    const film = parseBackup(JSON.stringify(makeBackup({...free,view}))).game;
    assert.equal(film.view.flight.filmTime,expected);
    assert.equal(film.view.flight.filmDuration,36);
    assert.equal(film.transferSubmitted[2],false);
    assert.equal(film.transferAnswers[2],'');
  }
});
test('The pupil resumes at the context, drawing or arrival observation checkpoint they reached', () => {
  for (const flags of [
    {contextRead: false, drawingsRead: false, arrivalObserved: false},
    {contextRead: true, drawingsRead: false, arrivalObserved: false},
    {contextRead: true, drawingsRead: true, arrivalObserved: false},
    {contextRead: true, drawingsRead: true, arrivalObserved: true}
  ]) {
    const game = {...base(), view: {page: 1, flight: {step: 1, mission: flags}}};
    const mission = parseBackup(JSON.stringify(makeBackup(game))).game.view.flight.mission;
    for (const [key, value] of Object.entries(flags)) assert.equal(mission[key], value);
  }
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
test('Only new Piu messages awaiting an explicit acknowledgement count as unread after import', () => {
  const messages = [
    {sender: 'prof', text: 'Avant la mise à jour'},
    {sender: 'prof', text: 'À lire', unread: true},
    {sender: 'student', text: 'Et mon cahier ?', unread: true},
    {sender: 'prof', text: 'Déjà lu', unread: false},
    {sender: 'prof', text: 'Valeur incorrecte', unread: 'true'}
  ];
  const saved = parseBackup(JSON.stringify(makeBackup(base(), messages)));
  assert.deepEqual(saved.piu.map(message => message.unread), [false, true, false, false, false]);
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
