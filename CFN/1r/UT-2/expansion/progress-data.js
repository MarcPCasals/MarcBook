// Plain JSON only: no imported HTML, scripts or teacher-mode permissions.
(() => {
  const format = 'marcbook-operation-echo';
  const levels = ['guided', 'normal', 'challenge'];
  const colours = [420, 450, 530, 580, 610, 650];
  // Seconds on the film's timeline, independent of the simulated journey.
  const filmTiming = Object.freeze({start: 6, freeze: 14, cue: 22, resume: 28, duration: 36});
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = (value, limit = 1600) => typeof value === 'string' ? value.slice(0, limit) : '';
  const pairs = (value, width = 2) => Array.isArray(value) ? value.slice(0, 30).filter(row => Array.isArray(row) && row.length === width && row.every(item => typeof item === 'string')).map(row => row.map(item => text(item, 128))) : [];
  const number = (value, min, max, fallback = 0) => Number.isFinite(value) && value >= min && value <= max ? value : fallback;
  const integer = (value, min, max, fallback = 0) => Number.isInteger(value) ? number(value, min, max, fallback) : fallback;
  const proof = row => object(row) && colours.includes(row.start) && Number.isFinite(row.end) && row.end >= row.start && row.end <= 10000;
  function mission(value = {}) {
    if (!object(value)) value = {};
    return {guess: text(value.guess, 128), reading: text(value.reading, 20), expanded: value.expanded === true,
      observed: value.observed === true, question: integer(value.question, 0, 3),
      contextRead: value.contextRead === true, drawingsRead: value.drawingsRead === true,
      arrivalObserved: value.arrivalObserved === true,
      vocabularyOpen: value.vocabularyOpen === true, answers: pairs(value.answers), feedback: text(value.feedback),
      feedbackTarget: text(value.feedbackTarget, 80), feedbackLabel: text(value.feedbackLabel, 100)};
  }
  function filmPosition(value) {
    const {start, freeze, cue, resume, duration} = filmTiming;
    if (value.filmDuration === duration) return number(value.filmTime, 0, duration);
    // Saves from the 15-second film used shots of 6, 4 and 5 seconds.
    // Keep the same position of the wave when resuming an old journey.
    const t = number(value.filmTime, 0, 15);
    if (!t) return 0;
    if (t < 6) return start + t / 6 * (freeze - start);
    if (t <= 10) return freeze + (t - 6) / 4 * (cue - freeze);
    return resume + (t - 10) / 5 * (duration - resume);
  }
  function flight(value) {
    if (!object(value) || ![1, 2, 3].includes(value.step)) return null;
    return {step: value.step, initialNm: colours.includes(value.initialNm) ? value.initialNm : 450,
      filmTime: value.step === 3 ? filmPosition(value) : 0, filmDuration: filmTiming.duration,
      initialDistance: [2, 3, 4].includes(value.initialDistance) ? value.initialDistance : 4,
      time: number(value.time, 0, 60), freezeTime: value.freezeTime === null ? null : number(value.freezeTime, 0, 60, null),
      stopReviewed: value.stopReviewed === true, pressed: [value.pressed?.[0] === true, value.pressed?.[1] === true],
      guideExpanded: value.guideExpanded === true, wordsExpanded: value.wordsExpanded === true, extensionOpen: value.extensionOpen === true,
      mission: mission(value.mission), review: {index: integer(value.review?.index, 0, 2), feedback: text(value.review?.feedback),
        target: text(value.review?.target, 80), label: text(value.review?.label, 100)}};
  }
  function normaliseGame(saved) {
    if (!object(saved) || typeof saved.started !== 'boolean' || !levels.includes(saved.level) || !Array.isArray(saved.evidence) || saved.evidence.length > 3 || !saved.evidence.every(proof)) throw new Error('Partie invalide');
    const evidence = saved.evidence.map(row => ({start: row.start, end: row.end, distance: [2, 3, 4].includes(row.distance) ? row.distance : 4}));
    const game = {version: 2, started: saved.started, level: saved.level,
      intro: integer(saved.intro, 0, 2), chosen: levels.includes(saved.chosen) ? saved.chosen : null,
      planOpen: saved.planOpen === true,
      visits: [1, 2, 3].map(n => {
        const trip = flight(saved.visits?.[n - 1]);
        return trip?.step === n && n <= evidence.length + 1 ? trip : null;
      }),
      earned: levels.filter(id => Array.isArray(saved.earned) && saved.earned.includes(id)), evidence,
      transferChecks: [1, 2, 3].map(n => n <= evidence.length && (Array.isArray(saved.transferChecks)
        ? saved.transferChecks[n - 1] === true
        : saved.complete === true || n < evidence.length || (saved.transferOpen !== n && n < (saved.view?.page ?? evidence.length + 1)))),
      transferAnswers: [0, 1, 2].map(i => ['yes', 'no'].includes(saved.transferAnswers?.[i]) ? saved.transferAnswers[i] : ''),
      // A choice is a draft until the pupil submits it, even after a reload.
      transferSubmitted: [0, 1, 2].map(i => saved.transferSubmitted?.[i] === true),
      transferOpen: integer(saved.transferOpen, 0, Math.min(evidence.length, 3)),
      notebookVerified: saved.notebookVerified === true || saved.notebook?.transfer === true,
      complete: saved.complete === true && evidence.length === 3,
      oralModel: evidence.length === 3 && [1, 3].includes(saved.oralModel) ? saved.oralModel : null,
      notebook: {drawings: saved.notebook?.drawings === true, transfer: saved.notebook?.transfer === true},
      flights: Array.isArray(saved.flights) ? saved.flights.filter(row => proof(row) && [2, 3, 4].includes(row.distance)).slice(0, 18).map(row => ({distance: row.distance, start: row.start, end: row.end})) : [],
      settings: {color: colours.includes(saved.settings?.color) ? saved.settings.color : 450, distance: [2, 3, 4].includes(saved.settings?.distance) ? saved.settings.distance : 4}};
    if (object(saved.view)) {
      const page = game.started ? Math.max(1, Math.min(evidence.length + 1, integer(saved.view.page, 1, 4, evidence.length + 1))) : 0;
      const trip = flight(saved.view.flight);
      game.view = {page, practising: saved.view.practising === true,
        flight: trip?.step === page ? trip : null,
        final: object(saved.view.final) ? {stage: integer(saved.view.final.stage, 0, 3), compared: saved.view.final.compared === true,
          min: text(saved.view.final.min, 20), max: text(saved.view.final.max, 20), checked: pairs(saved.view.final.checked, 3)} : null};
    }
    return game;
  }
  function normaliseMessages(piu) {
    if (!Array.isArray(piu)) return [];
    return piu.slice(-80).filter(item => object(item) && ['prof', 'student'].includes(item.sender) && typeof item.text === 'string')
      .map(item => ({
        sender: item.sender, text: text(item.text, 2500), mood: text(item.mood, 30), at: text(item.at, 40),
        // Old histories predate acknowledgements. Don't turn them into a backlog.
        unread: item.sender === 'prof' && item.unread === true
      }));
  }
  function makeBackup(game, piu = [], reading = {}) {
    return {format, version: 2, savedAt: new Date().toISOString(), game: normaliseGame(game),
      piu: normaliseMessages(piu),
      reading: {large: reading.large === true, references: Array.isArray(reading.references) ? reading.references.slice(0, 30).filter(row => Array.isArray(row) && row.length === 2 && row.every(item => typeof item === 'string')).map(([key, place]) => [text(key, 30), text(place)]) : []}};
  }
  function parseBackup(json) {
    if (typeof json !== 'string' || json.length > 524288) throw new Error('Fichier trop grand');
    const saved = JSON.parse(json);
    if (!object(saved) || saved.format !== format || saved.version !== 2) throw new Error('Ce fichier ne contient pas une partie d’Écho');
    return makeBackup(saved.game, saved.piu, saved.reading);
  }
  const api = {normaliseGame, normaliseMessages, makeBackup, parseBackup, filmTiming};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.echoProgressData = api;
})();
