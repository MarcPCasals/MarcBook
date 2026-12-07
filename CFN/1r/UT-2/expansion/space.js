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
      <g id="space-cells" aria-hidden="true"></g>
      <path id="space-flight-line" fill="none" stroke="#ada6c2" stroke-opacity=".55"/>
      <g id="space-emitter"><use href="#space-galaxy" transform="rotate(-20)"/><text y="-26">Départ</text></g>
      <g id="space-observer"><use href="#space-galaxy" transform="rotate(19)"/><text y="-26">Arrivée</text></g>
      <g id="space-marker-a" class="space-marker"><circle r="3"/><text y="24">A</text></g>
      <g id="space-marker-b" class="space-marker"><circle r="3"/><text y="24">B</text></g>
      <path id="space-original-gaps" fill="none"/>
      <path id="space-current-gaps" fill="none"/>
      <g id="space-light">
        <g id="space-packet-shape">
          <use href="#space-packet" class="space-packet-outline"/>
          <path id="space-packet"/>
        </g>
      </g>
    </svg>
    <div class="space-caption">
      <span class="space-key"><span class="space-dash" aria-hidden="true"></span>Au départ</span>
      <span class="space-key"><span class="space-solid" aria-hidden="true"></span>Chaque écart <strong id="space-factor">× 1,00</strong></span>
      <span class="space-key space-signal-key">
        <svg width="34" height="18" viewBox="-20 -10 40 20" aria-hidden="true">
          <use href="#space-packet" class="space-packet-outline"/><use href="#space-packet"/>
        </svg>
        <span id="space-signal-name">Onde lumineuse</span>
      </span>
    </div>`;

  const part = id => host.querySelector('#space-' + id);
  const map = host.querySelector('.space-map');
  const emitter = part('emitter');
  const observer = part('observer');
  const firstMarker = part('marker-a');
  const secondMarker = part('marker-b');
  const light = part('light');
  const packetShape = part('packet-shape');
  const flightLine = part('flight-line');
  const startGaps = part('original-gaps');
  const nowGaps = part('current-gaps');
  const factor = part('factor');
  const signal = part('signal-name');
  const description = part('description');
  const cells = part('cells');
  const gapCount = 3;
  const cellsPerGap = 4;
  // Build the same twelve cells once. Their shared horizontal scale follows the galaxy separation.
  for (let gap = 0; gap < gapCount; gap++) {
    const group = document.createElementNS(map.namespaceURI, 'g');
    group.setAttribute('transform', 'translate(' + gap * cellsPerGap + ' 0)');
    for (let i = 0; i < cellsPerGap; i++) {
      const cell = document.createElementNS(map.namespaceURI, 'rect');
      cell.setAttribute('x', i);
      cell.setAttribute('width', 1);
      cell.setAttribute('height', 15);
      group.append(cell);
    }
    cells.append(group);
  }

  // A compact drawing of three cycles travels along the straight sightline.
  const packetPoints = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
    const x = 36 * (t - .5);
    const y = 8 * Math.sin(6 * Math.PI * t) * Math.sin(Math.PI * t);
    packetPoints.push(x.toFixed(2) + ' ' + y.toFixed(2));
  }
  part('packet').setAttribute('d', 'M' + packetPoints.join(' L'));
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
    const interval = (end - start) / gapCount;
    for (let i = 0; i < gapCount; i++) {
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
  let previousNm;
  function render() {
    if (!width) return;
    const {scale, chi, nm} = state;
    const observerX = width - (width < 435 ? 45 : 64);
    const initialDistance = (observerX - (width < 435 ? 36 : 54)) / 1.5;
    const distance = initialDistance * scale;
    const sourceX = observerX - distance;
    const gapWidth = distance / gapCount;
    cells.setAttribute('transform', 'translate(' + sourceX + ' 31) scale(' + gapWidth / cellsPerGap + ' 1)');
    move(emitter, sourceX, 46);
    move(observer, observerX, 46);
    move(firstMarker, sourceX + gapWidth, 46);
    move(secondMarker, sourceX + 2 * gapWidth, 46);
    flightLine.setAttribute('d', 'M' + sourceX + ' 46H' + observerX);
    // The dashed reference is always drawn at its original physical size.
    startGaps.setAttribute('d', threeGaps(observerX - initialDistance, observerX, 101));
    nowGaps.setAttribute('d', threeGaps(sourceX, observerX, 84));
    move(light, sourceX + distance * Math.max(0, Math.min(1, chi)), 46);
    const currentFactor = format.format(scale);
    const ir = nm > 700;
    if (nm !== previousNm) {
      packetShape.setAttribute('transform', 'scale(' + (nm / 450) + ' 1)');
      host.style.setProperty('--packet-color', ir ? '#554d60' : (state.stroke || '#354cde'));
      previousNm = nm;
    }
    if (previousIR !== ir) {
      host.classList.toggle('space-ir', ir);
      signal.textContent = ir ? 'Infrarouge · invisible à l’œil' : 'Onde lumineuse';
    }
    if (lastFactor !== currentFactor || previousIR !== ir) {
      factor.textContent = '× ' + currentFactor;
      description.textContent = 'Vue depuis la galaxie de droite. Il y a quatre cases dans chacun des trois écarts. Chaque écart mesure ' +
        currentFactor + ' fois sa longueur de départ. La petite onde se déplace en ligne droite vers la galaxie d’arrivée.' +
        (ir ? ' Les pointillés représentent l’infrarouge, invisible à l’œil.' : '');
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
