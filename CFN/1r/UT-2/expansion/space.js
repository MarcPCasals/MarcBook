// A fixed-length unit and the observer define the frame. All four comoving
// positions keep the same identity: only the proper length of each gap grows.
(() => {
  const host = document.getElementById('space-view');
  if (!host) return;

  host.innerHTML = `
    <svg class="space-map" width="100%" height="108" role="img" aria-labelledby="space-description">
      <title id="space-description"></title>
      <defs>
        <radialGradient id="space-glow">
          <stop stop-color="#fff8dc"/><stop offset=".25" stop-color="#ffce97"/>
          <stop offset=".59" stop-color="#a991cd" stop-opacity=".75"/><stop offset="1" stop-color="#a991cd" stop-opacity="0"/>
        </radialGradient>
        <g id="space-galaxy"><ellipse rx="35" ry="13" fill="url(#space-glow)"/>
          <g id="space-arms" fill="none" stroke="#ffe5c1" stroke-width="1.2"></g>
          <ellipse rx="4.8" ry="2" fill="#fff7d9"/>
        </g>
      </defs>
      <path id="space-flight-line" fill="none" stroke="#ada6c2" stroke-opacity=".55"/>
      <g id="space-emitter"><use href="#space-galaxy" transform="rotate(-20)"/><text y="-26">Émettrice</text></g>
      <g id="space-observer"><use href="#space-galaxy" transform="rotate(19)"/><text y="-26">Observatrice</text></g>
      <g id="space-marker-a" class="space-marker"><circle r="3"/><text y="24">A</text></g>
      <g id="space-marker-b" class="space-marker"><circle r="3"/><text y="24">B</text></g>
      <path id="space-original-gaps" fill="none"/>
      <path id="space-current-gaps" fill="none"/>
      <g id="space-light">
        <path d="M-9 -6 L9 0 L-9 6 L-5 0 Z" stroke-linejoin="round"/>
      </g>
    </svg>
    <div class="space-caption">
      <span class="space-key"><span class="space-dash" aria-hidden="true"></span>Au départ</span>
      <span class="space-key"><span class="space-solid" aria-hidden="true"></span>Chaque intervalle <strong id="space-factor">× 1,00</strong></span>
      <span class="space-key space-signal-key"><span aria-hidden="true">➤</span><span id="space-signal-name">Lumière</span></span>
    </div>`;

  const part = id => host.querySelector('#space-' + id);
  const map = host.querySelector('.space-map');
  const emitter = part('emitter');
  const observer = part('observer');
  const firstMarker = part('marker-a');
  const secondMarker = part('marker-b');
  const light = part('light');
  const flightLine = part('flight-line');
  const startGaps = part('original-gaps');
  const nowGaps = part('current-gaps');
  const factor = part('factor');
  const signal = part('signal-name');
  const description = part('description');
  for (let arm = 0; arm < 3; arm++) {
    const points = [];
    for (let sample = 0; sample <= 65; sample++) {
      const r = sample / 65;
      const angle = 5.8 * r + arm * 2 * Math.PI / 3;
      points.push([31 * r * Math.cos(angle), 10 * r * Math.sin(angle)].join(','));
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    path.setAttribute('points', points.join(' '));
    part('arms').append(path);
  }

  function threeGaps(start, end, y) {
    const paths = [];
    const interval = (end - start) / 3;
    for (let i = 0; i < 3; i++) {
      const left = start + i * interval + 2;
      const right = start + (i + 1) * interval - 2;
      paths.push('M' + left + ' ' + (y - 5) + 'v5 H' + right + 'v-5');
    }
    return paths.join(' ');
  }

  function move(element, x, y) {
    element.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
  }
  const format = new Intl.NumberFormat('fr', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  let state = {scale: 1, chi: 0, nm: 450};
  let width = map.getBoundingClientRect().width;
  let lastFactor = '';
  let previousIR;
  function render() {
    if (!width) return;
    const {scale, chi, nm} = state;
    const observerX = width - (width < 435 ? 45 : 64);
    const initialDistance = (observerX - (width < 435 ? 36 : 54)) / 1.5;
    const distance = initialDistance * scale;
    const sourceX = observerX - distance;
    move(emitter, sourceX, 46);
    move(observer, observerX, 46);
    move(firstMarker, sourceX + distance / 3, 46);
    move(secondMarker, sourceX + 2 * distance / 3, 46);
    flightLine.setAttribute('d', 'M' + sourceX + ' 46H' + observerX);
    // The dashed reference is always drawn at its original physical size.
    startGaps.setAttribute('d', threeGaps(observerX - initialDistance, observerX, 101));
    nowGaps.setAttribute('d', threeGaps(sourceX, observerX, 84));
    move(light, sourceX + distance * Math.max(0, Math.min(1, chi)), 46);
    const currentFactor = format.format(scale);
    const ir = nm > 700;
    if (previousIR !== ir) {
      host.classList.toggle('space-ir', ir);
      signal.textContent = ir ? 'Signal infrarouge (symbole)' : 'Lumière';
    }
    if (lastFactor !== currentFactor || previousIR !== ir) {
      factor.textContent = '× ' + currentFactor;
      description.textContent = 'Vue depuis la galaxie observatrice. A et B repèrent deux positions dans l’espace. Chaque intervalle mesure ' +
        currentFactor + ' fois sa longueur de départ. Le symbole indique la position du signal' + (ir ? ' infrarouge, invisible à l’œil humain.' : ' lumineux.');
      lastFactor = currentFactor;
      previousIR = ir;
    }
  }
  window.drawSpace = data => {
    state = data;
    render();
  };
  new ResizeObserver(entries => {
    width = entries[0].contentRect.width;
    render();
  }).observe(map);
  render();
})();
