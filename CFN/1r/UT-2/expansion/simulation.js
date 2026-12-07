// Distances are normalized to the initial galaxy separation. The light speed
// makes the expanding trip last 30 classroom seconds when a grows to 1.5.
const expansionRate = 0.5 / 30;
const lightSpeed = expansionRate / Math.log(1.5);
const predictionTime = 18;
const steps = [
  ['La lumière avance, sans expansion', 'Suis les deux crêtes. La distance entre elles change-t-elle ?'],
  ['La lumière avance et l’espace s’agrandit', 'Suis les mêmes crêtes. Que devient la distance qui les sépare ?'],
  ['Et si l’expansion s’arrêtait ?', 'La longueur d’onde va-t-elle encore augmenter ? Fais une prévision, puis observe.']
];
const get = id => document.getElementById(id);
const stepButtons = [...document.querySelectorAll('[data-step]')];
let step = 1;
let time = 0;
let freezeTime = null;
let playing = false;
let previousFrame = null;
let frameId;
let skyWidth;
let waveWidth;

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
  if (freezeTime === null) return 30;
  const {scale, chi} = positionAt(freezeTime);
  return freezeTime + (1 - chi) * scale / lightSpeed;
}

function svgElement(name, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

// A fixed ink-and-starlight spiral is reused for both galaxies at every scale.
for (let arm = 0; arm < 3; arm++) {
  const points = [];
  for (let i = 0; i <= 80; i++) {
    const r = i / 80;
    const angle = 5.8 * r + arm * 2 * Math.PI / 3;
    points.push([36 * r * Math.cos(angle), 12 * r * Math.sin(angle)].join(','));
  }
  get('arms').append(svgElement('polyline', {
    points: points.join(' '), fill: 'none', stroke: '#ffe5c1', 'stroke-width': 1.3, opacity: .8
  }));
}
for (let i = 1; i <= 80; i++) {
  get('stars').append(svgElement('circle', {
    cx: ((i * 37.31) % 100) + '%', cy: (i * i * 13.11) % 114,
    r: i % 5 === 0 ? 1.3 : .8, opacity: .20 + (i % 4) / 10
  }));
}

const colors = [
  [450, [53,76,222], 'bleu'], [490, [8,128,148], 'bleu-vert'],
  [535, [49,126,48], 'vert'], [577, [163,127,9], 'jaune'],
  [604, [199,98,19], 'orange'], [650, [192,50,51], 'rouge'],
  [700, [158,38,58], 'rouge']
];
function waveColor(nm) {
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
  const nm = Math.round(450 * scale);
  const color = waveColor(nm);
  // Allow room for the widest galaxy label even at the maximum scale.
  const initialSeparation = (skyWidth - Math.min(176, skyWidth * .48)) / 1.5;
  const separation = initialSeparation * scale;
  const sourceX = (skyWidth - separation) / 2;
  move('source', sourceX, 55);
  move('observer', sourceX + separation, 55);
  get('route').setAttribute('x1', sourceX);
  get('route').setAttribute('x2', sourceX + separation);
  move('packet', sourceX + Math.min(1, chi) * separation, 55);

  // Moving detail window: it follows the packet, leaving some drift visible.
  // The magnification is constant. Both phase markers always belong to the
  // same packet and their physical separation is proportional to a.
  const firstX = waveWidth * (.2 + .18 * chi);
  const spacing = waveWidth * .20 * scale;
  const secondX = firstX + spacing;
  const points = [];
  for (let i = 0; i <= 160; i++) {
    const phase = -.75 + 2.5 * i / 160;
    points.push((firstX + phase * spacing).toFixed(2) + ' ' +
      (80 - 40 * Math.cos(phase * 2 * Math.PI)).toFixed(2));
  }
  get('curve').setAttribute('d', 'M' + points.join(' L'));
  get('curve').setAttribute('stroke', color.stroke);
  move('first', firstX);
  move('second', secondX);
  get('measure').setAttribute('d',
    'M' + firstX + ' 50 V131 M' + secondX + ' 50 V131 M' + firstX + ' 130 H' + secondX +
    ' m-6 -4 6 4 -6 4 M' + firstX + ' 130 m6 -4 -6 4 6 4');
  get('wave-label').setAttribute('x', (firstX + secondX) / 2);
  get('reading').firstChild.nodeValue = nm + ' ';
  get('pointer').style.left = (nm - 400) / 3 + '%';
  get('hue').textContent = color.name;
}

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
  if (finished || freezeTime !== null) {
    get('result').textContent = step === 1 ? 'À l’arrivée, les crêtes sont toujours séparées de 450 nm.'
      : step === 2 ? 'La distance entre les galaxies a été multipliée par 1,5. La longueur d’onde est passée de 450 à 675 nm.'
      : 'Expansion arrêtée. La lumière ' + (finished ? 'a poursuivi' : 'poursuit') + ' son voyage avec une longueur d’onde de ' + Math.round(450 * positionAt(time).scale) + ' nm.';
  }
  get('wave').setAttribute('aria-label', 'Deux crêtes voisines. Longueur d’onde mesurée : ' + Math.round(450 * positionAt(time).scale) + ' nanomètres.');
}

function pause() {
  playing = false;
  previousFrame = null;
  cancelAnimationFrame(frameId);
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
  pause();
  step = next;
  // Start the thought experiment mid-flight, leaving a visible wavelength
  // increase already in place and ample travel after the prediction.
  time = step === 3 ? 12 : 0;
  freezeTime = null;
  get('result').textContent = '';
  get('step-title').textContent = steps[step - 1][0];
  get('prompt').textContent = steps[step - 1][1];
  get('step-count').textContent = 'Étape ' + step + ' sur 3';
  get('scenario').hidden = get('freeze').hidden = step !== 3;
  for (const button of stepButtons) {
    if (Number(button.dataset.step) === step) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
  draw();
  updateControls();
}
function resize() {
  skyWidth = get('universe').getBoundingClientRect().width;
  waveWidth = get('wave').getBoundingClientRect().width;
  draw();
}
stepButtons.forEach(button => button.addEventListener('click', () => selectStep(Number(button.dataset.step))));
get('restart').addEventListener('click', () => selectStep(step));
get('toggle').addEventListener('click', () => playing ? pause() : play());
get('freeze').addEventListener('click', () => {
  freezeTime = time;
  if (playing) updateControls();
  else play();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
resize();
new ResizeObserver(resize).observe(get('wave'));
selectStep(1);
