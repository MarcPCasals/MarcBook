// Distances are normalized to the initial galaxy separation. The light speed
// makes the expanding trip last 20 classroom seconds when a grows to 1.5.
const journeyDuration = 20;
const expansionRate = 0.5 / journeyDuration;
const lightSpeed = expansionRate / Math.log(1.5);
const predictionTime = journeyDuration * .6;
const steps = [
  ['La lumière avance, sans expansion', 'Suis les deux crêtes. La distance entre elles change-t-elle ?'],
  ['La lumière avance et l’espace s’agrandit', 'Suis les mêmes crêtes. Que devient la distance qui les sépare ?'],
  ['Et si l’expansion s’arrêtait ?', 'La longueur d’onde va-t-elle encore augmenter ? Fais une prévision, puis observe.']
];
const get = id => document.getElementById(id);
let step = 1;
let time = 0;
let freezeTime = null;
let playing = false;
let previousFrame = null;
let frameId;
let initialNm = Number(get('initial-color').value);
let waveWidth;
let runId = 0;
let stopReviewed = false;

function positionAt(t) {
  // Integrate dχ/dt = c/a. After the stop, add the remaining distance at fixed a.
  const growingTime = step === 1 ? 0 : Math.min(t, freezeTime ?? t);
  const scale = 1 + expansionRate * growingTime;
  const chi = lightSpeed * (Math.log1p(expansionRate * growingTime) / expansionRate
    + (t - growingTime) / scale);
  return {scale, chi};
}

function arrivalTime() {
  if (step === 1) return 1 / lightSpeed;
  if (freezeTime === null) return journeyDuration;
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
  const {scale, chi} = positionAt(time);
  const nm = Math.round(initialNm * scale);
  const color = waveColor(nm);
  window.drawSpace({scale, chi, nm});

  // Moving detail window: it follows the packet, leaving some drift visible.
  // The magnification is constant. Both phase markers always belong to the
  // same packet and their physical separation is proportional to a.
  const firstX = waveWidth * (.2 + .18 * chi);
  const spacing = waveWidth * .143 * initialNm * scale / 450;
  const secondX = firstX + spacing;
  const points = [];
  for (let i = 0; i <= 160; i++) {
    const phase = -.75 + 2.5 * i / 160;
    points.push((firstX + phase * spacing).toFixed(2) + ' ' +
      (80 - 40 * Math.cos(phase * 2 * Math.PI)).toFixed(2));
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
  get('pointer').style.left = (nm - 400) / 6 + '%';
  if (get('hue').textContent !== color.name) get('hue').textContent = color.name;
  const arrived = time >= arrivalTime();
  window.drawMeasurements({step, initialNm, nm, scale, freezeNm: frozenWavelength(), arrived, waveWidth, firstX, runId});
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
  {figure: 'space-figure', target: 'point-space', hint: 'Les trois intervalles ont grandi. Montre celui entre A et B.',
   found: 'Oui, l’intervalle A–B s’est allongé.'},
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
      ? 'Tu as repéré les deux écarts. Tous deux ont été multipliés par 1,5.'
      : pair.found + ' Montre maintenant le changement sur l’autre dessin.';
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
  const waiting = step === 3 && freezeTime === null && time >= predictionTime;
  const label = playing ? 'Pause' : 'Lire';
  get('toggle').disabled = finished || waiting;
  get('toggle').setAttribute('aria-label', label);
  get('play-text').textContent = label;
  get('play-icon').textContent = playing ? 'Ⅱ' : '▶';
  get('freeze').disabled = freezeTime !== null;
  get('status').textContent = finished ? 'Lumière arrivée' : playing ? 'Voyage en cours'
    : waiting ? 'En pause pour la prévision' : time === 0 ? 'Prêt au départ' : 'Voyage en pause';
  const nm = Math.round(initialNm * positionAt(time).scale);
  get('point-wave').hidden = get('point-space').hidden = !(step === 2 && finished);
  if (step === 1 && finished) {
    get('result').textContent = `À l’arrivée, les crêtes sont toujours séparées de ${nm} nm.`;
  } else if (step === 2 && finished) {
    get('prompt').textContent = 'Montre sur les deux dessins ce qui s’est agrandi.';
    get('result').textContent = 'Tu peux toucher les dessins ou utiliser la touche de tabulation.';
  } else if (step === 3 && freezeTime !== null) {
    get('result').textContent = finished ? 'Compare les trois mesures du voyage.' : 'Expansion arrêtée. Suis le signal jusqu’à la galaxie observatrice.';
  }
  get('wave').setAttribute('aria-label', 'Deux crêtes voisines. Longueur d’onde mesurée : ' + nm + ' nanomètres.');
  const canPredict = !playing && !finished && (step === 3 ? freezeTime === null : time === 0);
  const guideAction = get('guide-action');
  guideAction.hidden = !finished && !canPredict;
  guideAction.textContent = finished ? 'Expliquer mon observation ↓' : 'Faire ma prévision ↓';
  guideAction.href = finished ? '#mission-title' : '#mission-prediction';
  window.updateMission({step, initialNm, nm, runId, playing, arrived: finished, frozen: freezeTime !== null,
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
function frame(stamp) {
  if (!playing) return;
  const limit = step === 3 && freezeTime === null ? predictionTime : arrivalTime();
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
  time = step === 3 ? journeyDuration * .4 : 0;
  freezeTime = null;
  get('result').textContent = '';
  get('point-feedback').textContent = '';
  for (const item of targetPairs) get(item.target).setAttribute('aria-pressed', 'false');
  get('crest-help').hidden = step !== 1;
  if (step === 3) {
    const now = Math.round(initialNm * positionAt(time).scale);
    get('scenario').textContent = `Le signal est parti à ${initialNm} nm. Nous reprenons son voyage à ${now} nm. Imaginons que l’expansion s’arrête en chemin.`;
  }
  get('step-title').textContent = steps[step - 1][0];
  get('prompt').textContent = steps[step - 1][1];
  get('step-count').textContent = 'Étape ' + step + ' sur 3';
  get('scenario').hidden = get('freeze').hidden = step !== 3;
  resize();
  updateControls();
}
function resize() {
  waveWidth = get('wave').getBoundingClientRect().width;
  draw();
}
get('initial-color').addEventListener('change', event => {
  initialNm = Number(event.target.value);
  selectStep(step);
});
get('guide-action').addEventListener('click', () => {
  if (get('guide-action').hash === '#mission-prediction') {
    get('mission-prediction').open = true;
    get('mission-prediction').querySelector('summary').focus();
  }
});
get('restart').addEventListener('click', () => selectStep(step));
get('toggle').addEventListener('click', () => playing ? pause() : play());
get('freeze').addEventListener('click', () => {
  freezeTime = time;
  draw();
  if (playing) updateControls();
  else play();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
new ResizeObserver(resize).observe(get('wave'));
window.startEchoCampaign();
