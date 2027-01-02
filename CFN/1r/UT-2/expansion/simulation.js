// One model distance unit represents four billion light-years at emission.
// Local light speed is the same in all experiments.
const lightSpeed = 1 / 9.25;
const expansionFactor = 1.5;
const expansionRate = lightSpeed * Math.log(expansionFactor);
const expandingTripDuration = (expansionFactor - 1) / expansionRate;
const observationDuration = 18;
const referenceDistance = 4;
function tripDuration() {
  return Math.expm1(Math.log(expansionFactor) * initialDistance / referenceDistance) / expansionRate;
}
function predictionTime() { return tripDuration() * .6; }
// The third experiment starts mid-flight, before the planned stop.
function initialTime() { return step === 3 ? tripDuration() * .4 : 0; }
const steps = [
  {
    title: 'Un Univers sans expansion',
    instructions: [
      'Pour garder une mesure de départ, repère le nombre en nm à côté de « Les deux crêtes ». Si le nombre est encadré, clique dessus.',
      'Appuie sur « Lire » pour suivre la petite onde jusqu’à l’observatoire.',
      'À l’arrivée, compare la mesure reçue à celle du départ. Utilise « Aller aux questions » pour ajouter tes observations au dossier.'
    ]
  },
  {
    title: 'Un Univers en expansion',
    instructions: [
      'Pour suivre l’espace entre les galaxies, compte les cases entre A et B. Si la bande est encadrée, clique dessus.',
      'Lance le voyage avec « Lire ». Quand la lumière arrive, compte les cases une deuxième fois.',
      'Pour montrer les deux distances que tu as comparées, clique sur la bande entre A et B, puis entre les deux crêtes.',
      'Utilise « Aller aux questions » pour nous indiquer ce qui a changé et choisir un appareil pour recevoir le signal.'
    ]
  },
  {
    title: 'Et si l’expansion s’arrêtait ?',
    instructions: [
      'Nous reprenons un voyage en cours. Si la mesure en nm est encadrée, clique dessus, puis lance la suite avec « Lire ».',
      'Pour tester ton idée, clique sur « Arrêter l’expansion » pendant que la lumière voyage.',
      'À l’arrivée, utilise les trois mesures pour répondre aux deux questions sous le tableau.',
      'Nous reviendrons ensuite aux voyages du deuxième modèle pour préparer le défi d’Écho.'
    ]
  }
];
const get = id => document.getElementById(id);
let step = 1;
let time = 0;
let freezeTime = null;
let playing = false;
let previousFrame = null;
let frameId;
let initialNm = Number(get('initial-color').value);
let initialDistance = Number(get('initial-distance').value);
let waveWidth;
let rulerWidth;
let runId = 0;
let stopReviewed = false;

function positionAt(elapsed) {
  // Stage 2 uses one playback speed for all distances and emission colours.
  const t = step === 2 ? elapsed / observationDuration * expandingTripDuration : elapsed;
  const growingTime = step === 1 ? 0 : Math.min(t, freezeTime ?? t);
  const scale = 1 + expansionRate * growingTime;
  // Integrate dχ/dt = c/a. After the stop, add the remaining distance at fixed a.
  const chi = lightSpeed * (Math.log1p(expansionRate * growingTime) / expansionRate
    + (t - growingTime) / scale);
  return {scale, chi};
}

function arrivalTime() {
  if (step === 1) return initialDistance / referenceDistance / lightSpeed;
  if (step === 2) return observationDuration * tripDuration() / expandingTripDuration;
  if (freezeTime === null) return tripDuration();
  const {scale, chi} = positionAt(freezeTime);
  return freezeTime + (initialDistance / referenceDistance - chi) * scale / lightSpeed;
}

const colors = [
  [420, [108,54,171], 'violet'], [450, [53,76,222], 'bleu'], [490, [8,128,148], 'bleu-vert'],
  [530, [49,126,48], 'vert'], [580, [163,127,9], 'jaune'],
  [610, [199,98,19], 'orange'], [650, [192,50,51], 'rouge'],
  [700, [158,38,58], 'rouge']
];
function waveColor(nm) {
  if (nm > 700) return {stroke: '#514c59', name: 'infrarouge · invisible à l’œil humain'};
  const index = colors.findIndex(point => point[0] >= nm);
  const [hi, end, hiName] = colors[index];
  const [lo, start, loName] = colors[Math.max(0, index - 1)];
  const f = hi === lo ? 0 : (nm - lo) / (hi - lo);
  return {stroke: 'rgb(' + start.map((v, i) => Math.round(v + (end[i] - v) * f)).join(',') + ')',
    name: f < .5 ? loName : hiName};
}
function move(id, x, y = 0) {
  get(id).setAttribute('transform', 'translate(' + x + ' ' + y + ')');
}
function drawWaveRuler(firstX, initialSpacing, spacing, nm) {
  // The wave and ruler share a fixed nm-to-pixel scale throughout each flight.
  const pixelsPerNm = waveWidth * .20 / 450;
  if (rulerWidth !== waveWidth) {
    rulerWidth = waveWidth;
    const major = [100, 200, 250, 500, 1000].find(value => value * pixelsPerNm >= 32) || 1000;
    const minor = major <= 200 ? 25 : major / 5;
    const ticks = get('wave-ruler-ticks');
    const nodes = [];
    const limit = (waveWidth - 16 - firstX) / pixelsPerNm;
    get('wave-ruler-line').setAttribute('d', `M${firstX} 190H${waveWidth - 12}`);
    for (let i = 0; i * minor <= limit; i++) {
      const value = i * minor;
      const x = firstX + value * pixelsPerNm;
      const labelled = value % major === 0;
      const tick = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      tick.setAttribute('d', `M${x} 190v-${labelled ? 10 : 5}`);
      nodes.push(tick);
      if (labelled) {
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        label.setAttribute('x', x);
        label.setAttribute('y', 212);
        label.textContent = value;
        nodes.push(label);
      }
    }
    ticks.replaceChildren(...nodes);
    get('wave-ruler-zero').setAttribute('d', `M${firstX} 135V190`);
  }
  // One box has a fixed width (225 nm here); growing space reveals more boxes.
  const cells = get('wave-space-cells');
  const cellWidth = waveWidth * .10;
  const count = Math.ceil(Math.round(spacing / cellWidth * 1e8) / 1e8);
  while (cells.childElementCount > count) cells.lastElementChild.remove();
  while (cells.childElementCount < count) {
    const cell = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    cell.setAttribute('height', 14);
    cells.append(cell);
  }
  Array.from(cells.children).forEach((cell, i) => {
    cell.setAttribute('x', i * cellWidth);
    cell.setAttribute('width', cellWidth);
  });
  move('wave-space-cells', firstX, 164);
  get('wave-cell-window').setAttribute('width', spacing);
  get('wave-ruler-start').setAttribute('d', `M${firstX + initialSpacing} 162V195`);
  move('wave-ruler-now', firstX + spacing);
  get('wave-ruler-now').querySelector('.ruler-projection').setAttribute('d', 'M0 135V190');
  const label = get('wave-ruler-now').querySelector('text');
  if (label.textContent !== nm + ' nm') label.textContent = nm + ' nm';
}
function draw() {
  if (!waveWidth) return;
  const {scale, chi} = positionAt(time);
  const nm = Math.round(initialNm * scale);
  const color = waveColor(nm);
  const maxScale = expansionFactor;
  window.drawSpace({scale, chi: chi * referenceDistance / initialDistance, distanceRatio: initialDistance / referenceDistance, nm, stroke: color.stroke, hue: color.name, maxScale});

  // The detail follows the first crest. Only the wavelength changes in this frame.
  const firstX = waveWidth * .28;
  const initialSpacing = waveWidth * .20 * initialNm / 450;
  const spacing = initialSpacing * scale;
  get('wave').classList.toggle('close-crests', spacing < 76);
  const secondX = firstX + spacing;
  const points = [];
  for (let i = 0; i <= 192; i++) {
    const x = waveWidth * i / 192;
    const phase = (x - firstX) / spacing;
    const y = 80 - 40 * Math.cos(2 * Math.PI * phase);
    points.push(x.toFixed(2) + ' ' + y.toFixed(2));
  }
  get('curve').setAttribute('d', 'M' + points.join(' L'));
  get('curve').setAttribute('stroke', color.stroke);
  get('curve').classList.toggle('infrared', nm > 700);
  move('first', firstX);
  move('second', secondX);
  get('measure').setAttribute('d',
    'M' + firstX + ' 50 V131 M' + secondX + ' 50 V131 M' + firstX + ' 130 H' + secondX +
    ' m-6 -4 6 4 -6 4 M' + firstX + ' 130 m6 -4 -6 4 6 4');
  get('wave-label').setAttribute('x', (firstX + secondX) / 2);
  drawWaveRuler(firstX, initialSpacing, spacing, nm);
  get('reading').firstChild.nodeValue = nm + ' ';
  get('pointer').style.left = (nm - 400) / 6 + '%';
  if (window.echoSpanish.text(get('hue')) !== color.name) get('hue').textContent = color.name;
  const arrived = time >= arrivalTime();
  window.drawMeasurements({step, initialNm, nm, scale, freezeNm: frozenWavelength(), arrived, initialSpacing, firstX, runId});
  if (step === 2) positionTargets(firstX, spacing);
}

function frozenWavelength() {
  return freezeTime === null ? null : Math.round(initialNm * positionAt(freezeTime).scale);
}

function positionTargets(firstX, spacing) {
  const waveTarget = get('point-wave');
  waveTarget.style.left = firstX + 'px';
  waveTarget.style.width = spacing + 'px';
  const map = get('space-figure').getBoundingClientRect();
  const markerA = get('space-marker-a').getBoundingClientRect();
  const markerB = get('space-marker-b').getBoundingClientRect();
  const cells = get('space-cells').getBoundingClientRect();
  const bracket = get('space-current-gaps').getBoundingClientRect();
  const spaceTarget = get('point-space');
  // Include the cells pupils count and the bracket below the two markers.
  spaceTarget.style.left = (markerA.left - map.left - 2) + 'px';
  spaceTarget.style.width = (markerB.right - markerA.left + 4) + 'px';
  spaceTarget.style.top = (cells.top - map.top - 2) + 'px';
  spaceTarget.style.height = (bracket.bottom - cells.top + 5) + 'px';
}

const targetPairs = [
  {figure: 'space-figure', target: 'point-space', hint: 'Clique sur une case entre A et B.',
   found: 'Tu as retrouvé la bande entre A et B. Les deux repères sont maintenant plus éloignés.'},
  {figure: 'wave-figure', target: 'point-wave', hint: 'Regarde la flèche entre le rond et le losange.',
   found: 'Tu as repéré l’écart entre les crêtes. Il a augmenté pendant le voyage.'}
];
for (const pair of targetPairs) {
  const target = get(pair.target);
  get(pair.figure).addEventListener('click', event => {
    if (target.hidden) return;
    if (event.target !== target) {
      get('point-feedback').textContent = pair.hint;
      return;
    }
    if (time < arrivalTime()) {
      if (pair.target === 'point-space') window.echoInspectStart();
      return;
    }
    target.setAttribute('aria-pressed', 'true');
    const done = pointsFound();
    get('point-feedback').textContent = done
      ? 'Tu as trouvé les deux zones. Chaque distance vaut maintenant ' + positionAt(time).scale.toLocaleString('fr', {maximumFractionDigits: 2}) + ' fois sa valeur de départ.'
      : pair.found + ' Retrouve maintenant la zone en pointillés sur l’autre dessin.';
    updateControls();
  });
}

function pointsFound() {
  return targetPairs.every(item => get(item.target).getAttribute('aria-pressed') === 'true');
}

function evidenceForCurrentFlight(n) {
  if (step !== n || time < arrivalTime()) return null;
  if (n === 2 && !pointsFound()) return null;
  if (n === 3 && (!stopReviewed || freezeTime === null)) return null;
  return {distance: initialDistance, start: initialNm, end: Math.round(initialNm * positionAt(time).scale)};
}

document.addEventListener('echo-stop-reviewed', event => {
  if (step === 3 && event.detail === runId && time >= arrivalTime()) {
    stopReviewed = true;
    updateControls();
  }
});

function updateControls() {
  const finished = time >= arrivalTime();
  const waiting = step === 3 && freezeTime === null && time >= predictionTime();
  const label = playing ? 'Pause' : 'Lire';
  get('toggle').disabled = (finished && !window.echoExploring()) || waiting;
  get('teacher-arrival').hidden = !window.isEchoFreeMode();
  get('teacher-arrival').disabled = finished;
  get('toggle').setAttribute('aria-label', label);
  get('play-text').textContent = label;
  get('play-icon').textContent = playing ? 'Ⅱ' : '▶';
  get('freeze').disabled = freezeTime !== null;
  get('status').textContent = finished ? 'Lumière arrivée' : playing ? 'La lumière avance'
    : waiting ? 'À toi d’arrêter l’expansion.' : time === 0 ? 'Prêt à partir' : 'Voyage en pause';
  const nm = Math.round(initialNm * positionAt(time).scale);
  if (step === 2 && finished) {
    get('space-extension').dataset.arrivalCells = 2 * initialDistance / referenceDistance * positionAt(time).scale;
    window.recordEchoFlight(initialDistance, initialNm, nm);
  }
  const needsComparison = step === 2 && finished && !window.isEchoFreeMode() && !window.echoExploring()
    && window.echoLevel() === 'challenge' && !window.echoHasComparison(initialNm);
  const canInspectArrival = window.isEchoFreeMode() || window.echoArrivalObserved?.();
  get('point-space').hidden = step !== 2 || !finished || needsComparison || !canInspectArrival || window.echoExploring();
  get('point-wave').hidden = get('point-space').hidden || (window.echoFirstVisit(step) &&
    window.echoLevel() !== 'challenge' && get('point-space').getAttribute('aria-pressed') !== 'true');
  get('space-extension').hidden = !(step === 2 && finished) || window.echoExploring();
  if (step === 1 && finished) {
    get('result').textContent = `À l’arrivée, l’écart entre les crêtes est de ${nm} nm.`;
  } else if (step === 2 && finished && !window.echoExploring()) {
    get('result').textContent = needsComparison ? 'Mesure gardée. Garde cette couleur et change la distance de départ.'
      : pointsFound() ? 'Les deux zones sont trouvées. Passe aux questions.' : 'Touche la zone en pointillés dans chaque dessin. Au clavier, utilise Tab puis Entrée.';
  } else if (step === 3 && freezeTime !== null) {
    get('result').textContent = finished ? 'Lis les trois mesures.' : 'L’expansion est arrêtée. Suis la lumière.';
  }
  get('wave').setAttribute('aria-label', 'Règle en nanomètres : la crête 1 est sur 0, la crête 2 sur ' + nm + '. La marque de départ reste à ' + initialNm + ' nanomètres. Les cases entre les crêtes gardent la même largeur.');
  const canPredict = !playing && !finished && (step === 3 ? freezeTime === null : time === 0);
  window.updateMission({step, initialDistance, initialNm, nm, runId, playing, waiting, arrived: finished, frozen: freezeTime !== null, atStart: time === initialTime() && !playing && freezeTime === null,
    freezeNm: frozenWavelength(), infrared: nm > 700,
    canPredict, stagePassed: window.echoStagePassed(step), pointsFound: pointsFound(), stopReviewed});
}

function stopClock() {
  playing = false;
  previousFrame = null;
  cancelAnimationFrame(frameId);
}
function pause() {
  stopClock();
  updateControls();
  window.echoSaveNow?.();
}
function flightLimit() {
  return step === 3 && freezeTime === null ? predictionTime() : arrivalTime();
}
function frame(stamp) {
  if (!playing) return;
  const limit = flightLimit();
  if (previousFrame !== null) time = Math.min(limit, time + (stamp - previousFrame) / 1000);
  previousFrame = stamp;
  draw();
  if (time >= limit) pause();
  else frameId = requestAnimationFrame(frame);
}
function play() {
  if (playing) return;
  const starting = time === initialTime();
  playing = true;
  previousFrame = null;
  updateControls();
  // A direct click on Lire should frame both drawings, just like Piu's shortcut.
  if (starting && get('wave').getBoundingClientRect().bottom > innerHeight) {
    get('toggle').closest('.flight-tools').scrollIntoView({block: 'start'});
  }
  frameId = requestAnimationFrame(frame);
}
function selectStep(next, restoring = false) {
  stopClock();
  stopReviewed = false;
  step = next;
  if (step === 1 && !restoring && !window.isEchoFreeMode()) {
    initialNm = 450;
    initialDistance = 4;
    get('initial-color').value = '450';
    get('initial-distance').value = '4';
  }
  runId++;
  time = initialTime();
  freezeTime = null;
  get('result').textContent = '';
  get('point-feedback').textContent = '';
  for (const item of targetPairs) get(item.target).setAttribute('aria-pressed', 'false');
  get('crest-help').hidden = step !== 1;
  get('space-extension').open = false;
  if (step === 3) {
    const now = Math.round(initialNm * positionAt(time).scale);
    get('scenario').textContent = `Nous rejoignons la lumière en plein voyage. Elle est partie à ${initialNm} nm. Au début de cette observation, la mesure est déjà de ${now} nm.`;
  }
  const guide = steps[step - 1];
  window.showEchoStageWords(step);
  get('step-title').textContent = guide.title;
  const level = window.echoLevel();
  const tips = [
    'Tu peux te concentrer sur le rond et le losange. Si tu as besoin de temps pour comparer leur position, appuie sur « Pause ».',
    'Lis « Entre A et B » sous les galaxies. Compare le nombre de cases avant et après le voyage. Une partie de case compte aussi.',
    'Quand la lumière arrive, compare la mesure à l’arrêt avec celle à l’arrivée.'
  ];
  get('guided-tip').hidden = level !== 'guided';
  get('guided-tip').querySelector('p').textContent = tips[step - 1];
  const challenge = [
    ['Pour préparer notre comparaison, relève la longueur d’onde avant de cliquer sur « Lire ».', 'Utilise la mesure reçue pour expliquer ce que le voyage a changé.'],
    ['Organise deux voyages de même couleur avec des distances de départ différentes. Tu pourras ainsi tester l’effet de la distance.', 'Après le second voyage, clique entre A et B puis entre les crêtes. Réponds aux questions à partir de ce dernier voyage.'],
    ['Pour tester ton idée, clique sur « Lire » puis sur « Arrêter l’expansion » pendant le voyage.', 'Compare les mesures avant et après ton intervention. Réponds aux questions en utilisant tes résultats.']
  ];
  const instructions = level === 'challenge' ? challenge[step - 1] : guide.instructions;
  get('prompt').replaceChildren(...instructions.map(instruction => {
    const item = document.createElement('li');
    item.textContent = instruction;
    return item;
  }));
  get('step-count').textContent = 'Étape ' + step + ' sur 3';
  get('scenario').hidden = get('freeze').hidden = step !== 3;
  if (!restoring) {
    resize();
    updateControls();
  }
}
function resize() {
  const wave = get('wave');
  const rect = wave.getBoundingClientRect();
  // Scale both axes together so the entire ruler fits under the wave on short screens.
  if (window.echoFilm.active() && rect.height) {
    waveWidth = rect.width * 247 / rect.height;
    wave.setAttribute('viewBox', '0 0 ' + waveWidth + ' 247');
  } else {
    waveWidth = rect.width;
    wave.removeAttribute('viewBox');
  }
  draw();
}
window.echoFlightSnapshot = () => ({
  step, time, initialNm, initialDistance, freezeTime, stopReviewed,
  ...(window.echoFilm.active() ? {filmTime: window.echoFilm.elapsed(), filmDuration: window.echoProgressData.filmTiming.duration} : {}),
  pressed: targetPairs.map(item => get(item.target).getAttribute('aria-pressed') === 'true'),
  guideExpanded: get('drawing-help').open,
  wordsExpanded: get('stage-words').open,
  extensionOpen: get('space-extension').open,
  mission: window.echoFilm.active() ? null : window.echoMissionSnapshot(), review: window.echoReviewSnapshot()
});
window.restoreEchoFlight = saved => {
  if (!saved || ![1, 2, 3].includes(saved.step)) return;
  initialNm = [420, 450, 530, 580, 610, 650].includes(saved.initialNm) ? saved.initialNm : 450;
  initialDistance = [2, 3, 4].includes(saved.initialDistance) ? saved.initialDistance : 4;
  get('initial-color').value = String(initialNm);
  get('initial-distance').value = String(initialDistance);
  selectStep(saved.step, true);
  freezeTime = Number.isFinite(saved.freezeTime) ? Math.max(0, Math.min(saved.freezeTime, tripDuration())) : null;
  time = Number.isFinite(saved.time) ? Math.max(0, Math.min(saved.time, flightLimit())) : time;
  stopReviewed = saved.stopReviewed === true && time >= arrivalTime();
  targetPairs.forEach((item, i) => get(item.target).setAttribute('aria-pressed', saved.pressed?.[i] === true ? 'true' : 'false'));
  get('drawing-help').open = saved.guideExpanded === true;
  get('stage-words').open = saved.wordsExpanded === true;
  window.restoreEchoMission(saved.mission);
  resize();
  updateControls();
  resize();
  get('space-extension').open = saved.extensionOpen === true;
  window.restoreEchoReview(saved.review);
};
window.captureEchoFlight = () => {
  const saved = window.echoFlightSnapshot();
  return () => window.restoreEchoFlight(saved);
};

get('teacher-arrival').addEventListener('click', () => {
  if (!window.isEchoFreeMode() || get('echo-lab').hidden) return;
  stopClock();
  if (step === 3 && freezeTime === null) freezeTime = predictionTime();
  time = arrivalTime();
  draw();
  updateControls();
  get('mission-title').focus();
});
get('initial-color').addEventListener('change', event => {
  if (window.echoFirstVisit(step)) window.keepEchoPrediction();
  initialNm = Number(event.target.value);
  if (window.echoStagePassed(step)) window.replayEchoStage();
  else selectStep(step);
});
get('initial-distance').addEventListener('change', event => {
  if (window.echoFirstVisit(step)) window.keepEchoPrediction();
  initialDistance = Number(event.target.value);
  if (window.echoStagePassed(step)) window.replayEchoStage();
  else selectStep(step);
});
get('restart').addEventListener('click', window.replayEchoStage);
get('toggle').addEventListener('click', () => {
  if (playing) pause();
  else {
    if (window.echoExploring() && time >= arrivalTime()) selectStep(2);
    play();
  }
});
get('freeze').addEventListener('click', () => {
  const guided = !window.isEchoFreeMode();
  if (guided) stopClock();
  freezeTime = time;
  draw();
  if (guided || playing) updateControls();
  else play();
  window.echoSaveNow();
});
document.addEventListener('echo-piu-reading', () => { if (playing) pause(); });
for (const event of ['echo-teacher-open', 'echo-reading-open']) {
  document.addEventListener(event, () => { if (playing) pause(); });
}
// Keep the flight and its current instructions in place while a definition is open.
document.addEventListener('echo-word-open', () => {
  cancelAnimationFrame(frameId);
  previousFrame = null;
});
document.addEventListener('echo-word-close', () => {
  if (playing && !document.hidden) frameId = requestAnimationFrame(frame);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
new ResizeObserver(resize).observe(get('wave'));
window.startEchoCampaign();
