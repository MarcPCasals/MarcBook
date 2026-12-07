// Model distances use the initial galaxy separation as the unit.
// Local light speed is the same in all experiments.
const lightSpeed = 3 / (20 * Math.log(4));
const steps = [
  {
    title: 'La lumière avance, sans expansion',
    instructions: [
      'Appuie sur « Lire ».',
      'En haut, suis la petite onde entre les galaxies.',
      'En bas, regarde si l’écart entre le rond et le losange change.'
    ]
  },
  {
    title: 'La lumière avance et l’espace s’agrandit',
    instructions: [
      'Au départ, compte les cases entre A et B.',
      'Appuie sur « Lire ».',
      'À l’arrivée, compte à nouveau les cases entre A et B.',
      'Regarde aussi ce qui change entre les deux crêtes.'
    ]
  },
  {
    title: 'Et si l’expansion s’arrêtait ?',
    instructions: [
      'Appuie sur « Lire ».',
      'Pendant le voyage, appuie sur « Arrêter l’expansion ».',
      'Compare la mesure à l’arrêt avec la mesure à l’arrivée.'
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
let expansionFactor = Number(get('expansion-factor').value);
let waveWidth;
let runId = 0;
let stopReviewed = false;

function expansionRate() {
  return lightSpeed * Math.log(expansionFactor);
}
function expandingTripDuration() {
  return (expansionFactor - 1) / expansionRate();
}
function predictionTime() {
  return expandingTripDuration() * .6;
}

function observationDuration() {
  return expansionFactor === 4 ? 30 : 18;
}

function observationModelTime(elapsed) {
  // Only the playback clock changes. All starting colors use the same clock,
  // so the light, the ruler and the wavelength stay in sync.
  const progress = Math.min(1, elapsed / observationDuration());
  // In the strong model, blue reaches infrared about 17 seconds into the 30-second film.
  const modelProgress = expansionFactor === 4
    ? .24 * progress + .76 * progress ** 5
    : progress;
  return modelProgress * expandingTripDuration();
}

function positionAt(elapsed) {
  // Integrate dχ/dt = c/a. After the stop, add the remaining distance at fixed a.
  const t = step === 2 ? observationModelTime(elapsed) : elapsed;
  const rate = expansionRate();
  const growingTime = step === 1 ? 0 : Math.min(t, freezeTime ?? t);
  const scale = 1 + rate * growingTime;
  const chi = lightSpeed * (Math.log1p(rate * growingTime) / rate
    + (t - growingTime) / scale);
  return {scale, chi};
}

function arrivalTime() {
  if (step === 1) return 1 / lightSpeed;
  if (step === 2) return observationDuration();
  if (freezeTime === null) return expandingTripDuration();
  const {scale, chi} = positionAt(freezeTime);
  return freezeTime + (1 - chi) * scale / lightSpeed;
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
function draw() {
  if (!waveWidth) return;
  const {scale, chi} = positionAt(time);
  const nm = Math.round(initialNm * scale);
  const color = waveColor(nm);
  const maxScale = step === 1 ? 1 : expansionFactor;
  window.drawSpace({scale, chi, nm, stroke: color.stroke, hue: color.name, maxScale});

  // The detail follows the first crest. Only the wavelength changes in this frame.
  const firstX = waveWidth * .28;
  const initialSpacing = waveWidth * .30 / Math.max(1.5, maxScale) * initialNm / 450;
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
  get('reading').firstChild.nodeValue = nm + ' ';
  // Each half of the spectrum has its own labelled linear scale.
  const spectrumPosition = nm <= 700 ? (nm - 400) / 6 : 50 + 50 * (nm - 700) / (2600 - 700);
  get('pointer').style.left = spectrumPosition + '%';
  if (get('hue').textContent !== color.name) get('hue').textContent = color.name;
  const arrived = time >= arrivalTime();
  window.drawMeasurements({step, initialNm, nm, scale, freezeNm: frozenWavelength(), arrived, initialSpacing, firstX, runId});
  if (step === 2 && arrived) positionTargets(firstX, spacing);
}

function frozenWavelength() {
  return freezeTime === null ? null : Math.round(initialNm * positionAt(freezeTime).scale);
}

function positionTargets(firstX, spacing) {
  const waveTarget = get('point-wave');
  waveTarget.style.left = firstX + 'px';
  waveTarget.style.width = spacing + 'px';
  const map = get('space-figure').getBoundingClientRect();
  const markerA = get('space-marker-a').querySelector('circle').getBoundingClientRect();
  const markerB = get('space-marker-b').querySelector('circle').getBoundingClientRect();
  const spaceTarget = get('point-space');
  spaceTarget.style.left = (markerA.left + markerA.width / 2 - map.left) + 'px';
  spaceTarget.style.top = (markerA.top - map.top - 4) + 'px';
  spaceTarget.style.width = (markerB.left - markerA.left) + 'px';
}

const targetPairs = [
  {figure: 'space-figure', target: 'point-space', hint: 'Touche l’espace entre A et B.',
   found: 'Oui. A et B sont plus éloignés.'},
  {figure: 'wave-figure', target: 'point-wave', hint: 'Regarde la flèche entre le rond et le losange.',
   found: 'Oui, l’écart entre les crêtes a augmenté.'}
];
for (const pair of targetPairs) {
  const target = get(pair.target);
  get(pair.figure).addEventListener('click', event => {
    if (target.hidden) return;
    if (event.target !== target) {
      get('point-feedback').textContent = pair.hint;
      return;
    }
    target.setAttribute('aria-pressed', 'true');
    const done = pointsFound();
    get('point-feedback').textContent = done
      ? 'Oui. Les deux écarts ont grandi du même facteur (× ' + expansionFactor.toLocaleString('fr') + ').'
      : pair.found + ' Regarde l’autre dessin.';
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
  return {start: initialNm, end: Math.round(initialNm * positionAt(time).scale)};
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
  get('toggle').disabled = finished || waiting;
  get('teacher-arrival').hidden = !window.isEchoTeacherMode();
  get('teacher-arrival').disabled = finished;
  get('toggle').setAttribute('aria-label', label);
  get('play-text').textContent = label;
  get('play-icon').textContent = playing ? 'Ⅱ' : '▶';
  get('freeze').disabled = freezeTime !== null;
  get('status').textContent = finished ? 'Lumière arrivée' : playing ? 'La lumière avance'
    : waiting ? 'À toi d’arrêter l’expansion.' : time === 0 ? 'Prêt à partir' : 'Voyage en pause';
  const nm = Math.round(initialNm * positionAt(time).scale);
  get('point-wave').hidden = get('point-space').hidden = !(step === 2 && finished);
  if (step === 1 && finished) {
    get('result').textContent = `À l’arrivée, l’écart entre les crêtes est de ${nm} nm.`;
  } else if (step === 2 && finished) {
    get('result').textContent = 'Dans chaque dessin, choisis l’écart qui a grandi. Au clavier, utilise Tab puis Entrée.';
  } else if (step === 3 && freezeTime !== null) {
    get('result').textContent = finished ? 'Lis les trois mesures.' : 'L’espace a cessé de grandir. Suis la lumière.';
  }
  get('wave').setAttribute('aria-label', 'Deux crêtes voisines. Longueur d’onde mesurée : ' + nm + ' nanomètres.');
  const canPredict = !playing && !finished && (step === 3 ? freezeTime === null : time === 0);
  window.updateMission({step, initialNm, nm, maxScale: expansionFactor, runId, playing, arrived: finished, frozen: freezeTime !== null,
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
  playing = true;
  previousFrame = null;
  updateControls();
  frameId = requestAnimationFrame(frame);
}
function selectStep(next) {
  stopClock();
  stopReviewed = false;
  step = next;
  runId++;
  // Start the thought experiment mid-flight, leaving a visible wavelength
  // increase already in place and ample travel after the prediction.
  time = step === 3 ? expandingTripDuration() * .4 : 0;
  freezeTime = null;
  get('result').textContent = '';
  get('point-feedback').textContent = '';
  for (const item of targetPairs) get(item.target).setAttribute('aria-pressed', 'false');
  get('crest-help').hidden = step !== 1;
  get('expansion-choice').hidden = step === 1;
  if (step === 3) {
    const now = Math.round(initialNm * positionAt(time).scale);
    get('scenario').textContent = `La lumière est déjà en route. Au départ : ${initialNm} nm. Ici : ${now} nm.`;
  }
  const guide = steps[step - 1];
  get('step-title').textContent = guide.title;
  get('prompt').replaceChildren(...guide.instructions.map(instruction => {
    const item = document.createElement('li');
    item.textContent = instruction;
    return item;
  }));
  get('step-count').textContent = 'Étape ' + step + ' sur 3';
  get('scenario').hidden = get('freeze').hidden = step !== 3;
  resize();
  updateControls();
}
function resize() {
  waveWidth = get('wave').getBoundingClientRect().width;
  draw();
}
window.captureEchoFlight = () => {
  const saved = {step, time, initialNm, freezeTime, stopReviewed};
  const pressed = targetPairs.map(item => get(item.target).getAttribute('aria-pressed'));
  const pointFeedback = get('point-feedback').textContent;
  const guideDetails = document.querySelector('.guide details');
  const guideExpanded = guideDetails.open;
  const restoreMission = window.captureEchoMission();
  const restoreReview = window.captureEchoReview();
  return () => {
    initialNm = saved.initialNm;
    get('initial-color').value = String(initialNm);
    selectStep(saved.step);
    time = saved.time;
    freezeTime = saved.freezeTime;
    stopReviewed = saved.stopReviewed;
    targetPairs.forEach((item, i) => get(item.target).setAttribute('aria-pressed', pressed[i]));
    get('point-feedback').textContent = pointFeedback;
    guideDetails.open = guideExpanded;
    draw();
    updateControls();
    restoreReview();
    restoreMission();
  };
};

get('teacher-arrival').addEventListener('click', () => {
  if (!window.isEchoTeacherMode() || get('echo-lab').hidden) return;
  stopClock();
  if (step === 3 && freezeTime === null) freezeTime = predictionTime();
  time = arrivalTime();
  draw();
  updateControls();
  get('mission-title').focus();
});
get('initial-color').addEventListener('change', event => {
  initialNm = Number(event.target.value);
  selectStep(step);
});
get('expansion-factor').addEventListener('change', event => {
  expansionFactor = Number(event.target.value);
  selectStep(step);
});
get('guide-action').addEventListener('click', () => {
  if (get('guide-action').hash === '#mission-prediction') {
    get('mission-prediction').open = true;
    get('mission-prediction').querySelector('summary').focus();
  }
});
get('restart').addEventListener('click', window.replayEchoStage);
get('toggle').addEventListener('click', () => {
  if (playing) pause();
  else play();
});
get('freeze').addEventListener('click', () => {
  freezeTime = time;
  draw();
  if (playing) updateControls();
  else play();
});
for (const event of ['echo-teacher-open', 'echo-reading-open']) {
  document.addEventListener(event, () => { if (playing) pause(); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
new ResizeObserver(resize).observe(get('wave'));
window.startEchoCampaign();
