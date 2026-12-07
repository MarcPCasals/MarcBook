(() => {
  const game = document.getElementById('distance-game');

  // All four fictitious galaxies obey the same monotonic calibration. Distances
  // in this catalogue are present-day distances, independently known for the
  // reference galaxies. Only bracketing, not a linear conversion, is justified.
  const signal = {emitted: 450, received: 675};
  const references = [
    {id: 'alize', name: 'Alizé', received: 540, distance: 3},
    {id: 'boreal', name: 'Boréal', received: 630, distance: 5},
    {id: 'celeste', name: 'Céleste', received: 750, distance: 8}
  ];
  const lower = references.filter(ref => ref.received < signal.received).at(-1);
  const upper = references.find(ref => ref.received > signal.received);

  game.innerHTML = `
    <h2 id="echo-title" tabindex="-1">Mission finale · Localiser Écho</h2>
    <p id="echo-final-brief">La dernière case de la carte du ciel est vide. Ton équipe te confie maintenant le relevé capté en début de nuit. Estime la distance d’Écho pour compléter la carte de l’observatoire.</p>
    <div class="echo-signal" aria-label="Relevé de la même raie spectrale">
      <div><strong>Raie à l’émission</strong><span>${signal.emitted} nm · bleu</span></div>
      <div><strong>Raie reçue d’Écho</strong><span>${signal.received} nm · rouge</span></div>
    </div>
    <p class="echo-note">Une raie est une marque précise dans le spectre. L’équipe a identifié la même raie dans les quatre galaxies.</p>

    <form id="echo-shift">
      <fieldset>
        <legend>Quelle explication du signal d’Écho s’accorde avec tes essais ?</legend>
        <div class="echo-options">
          <label><input id="echo-shift-same" type="radio" name="echo-shift" value="same" required> La raie arrive avec sa longueur d’onde de départ.</label>
          <label><input id="echo-shift-longer" type="radio" name="echo-shift" value="longer"> La longueur d’onde a augmenté pendant l’expansion de l’espace.</label>
          <label><input id="echo-shift-travel" type="radio" name="echo-shift" value="travel"> La durée du voyage suffit à étirer la lumière, même sans expansion.</label>
        </div>
      </fieldset>
      <button id="echo-check-shift">Vérifier le signal</button>
    </form>

    <div id="echo-catalogue" hidden>
      <h3 id="echo-catalogue-title" tabindex="-1">Les galaxies de référence</h3>
      <p>L’observatoire connaît déjà leur distance actuelle grâce à d’autres mesures. Dans le modèle du jeu, plus une galaxie est lointaine, plus cette raie arrive décalée vers le rouge. Ce modèle tient compte de l’expansion. Il laisse de côté les mouvements individuels des galaxies.</p>
      <table>
        <caption>Catalogue fictif de l’observatoire · raie émise à ${signal.emitted} nm</caption>
        <thead><tr><th scope="col">Galaxie</th><th scope="col">Raie reçue</th><th scope="col">Distance actuelle <small>(milliards d’années-lumière)</small></th></tr></thead>
        <tbody>${references.map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
      </table>
      <p class="echo-note">Une année-lumière est la distance parcourue par la lumière en un an. Ici, chaque unité du tableau représente un milliard de ces distances.</p>
    </div>
    <form id="echo-refs" hidden>
      <fieldset><legend>Choisis les deux galaxies dont les raies reçues encadrent au plus près celle d’Écho (${signal.received} nm).</legend>
        <div class="echo-options">${references.map(ref => `<label><input id="echo-ref-${ref.id}" type="checkbox" value="${ref.id}"> ${ref.name}</label>`).join('')}</div>
      </fieldset>
      <button id="echo-check-refs">Vérifier les repères</button>
    </form>

    <form id="echo-estimate" hidden>
      <h3 id="echo-estimate-title" tabindex="-1">Complète la carte du ciel</h3>
      <p>${lower.name} et ${upper.name} encadrent le signal d’Écho. Utilise leurs distances pour estimer celle d’Écho.</p>
      <fieldset><legend>Entre quelles distances se trouve Écho, en milliards d’années-lumière ?</legend>
        <div class="echo-bounds">
          <label>Distance la plus proche <input id="echo-min" type="number" min="0" step="any" required inputmode="decimal"></label>
          <label>Distance la plus lointaine <input id="echo-max" type="number" min="0" step="any" required inputmode="decimal"></label>
        </div>
      </fieldset>
      <button id="echo-send">Valider mon estimation</button>
    </form>
    <p id="echo-feedback" role="status"></p>
    <div id="echo-report" hidden>
      <h3 id="echo-report-title" tabindex="-1">Mission accomplie · Écho a sa place sur la carte !</h3>
      <p>Dans le modèle de l’observatoire, Écho se trouve aujourd’hui <strong>entre ${lower.distance} et ${upper.distance} milliards d’années-lumière</strong>.</p>
      <figure class="echo-map" aria-label="Carte des distances actuelles du catalogue fictif">
        <figcaption>Carte des distances · milliards d’années-lumière</figcaption>
        <div class="echo-axis">
          <span class="echo-range" style="left:${100 * lower.distance / upper.distance}%">Écho</span>
          <span class="echo-tick echo-origin" style="left:0%">0<small>Observatoire</small></span>
          ${references.map(ref => `<span class="echo-tick" style="left:${100 * ref.distance / upper.distance}%">${ref.distance}<small>${ref.name}</small></span>`).join('')}
        </div>
      </figure>
      <p>Sa raie reçue à ${signal.received} nm se situe entre celle de ${lower.name} (${lower.received} nm) et celle de ${upper.name} (${upper.received} nm). Ces deux références donnent les limites de ton estimation.</p>
    </div>`;

  const get = id => game.querySelector('#echo-' + id);
  const feedback = get('feedback');
  const panels = [get('shift'), get('refs'), get('estimate'), get('report')];
  const headings = [get('title'), get('catalogue-title'), get('estimate-title'), get('report-title')];
  let stage = 0;

  function showStage(next) {
    stage = next;
    for (const [index, panel] of panels.entries()) panel.hidden = index !== stage;
    get('catalogue').hidden = stage === 0;
    get('final-brief').hidden = stage === 3;
    feedback.textContent = '';
  }
  function advance() {
    showStage(stage + 1);
    headings[stage].focus();
  }
  get('shift').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 0 || game.hidden) return;
    if (!get('shift-longer').checked) {
      feedback.textContent = get('shift-travel').checked
        ? 'Repense au troisième essai. Après l’arrêt de l’expansion, le signal poursuivait son voyage. Que montraient les mesures à l’arrêt et à l’arrivée ?'
        : 'Compare les deux mesures. À 675 nm, la raie est-elle encore à sa longueur d’onde de départ ?';
      return;
    }
    advance();
  });
  get('refs').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 1 || game.hidden) return;
    const chosen = [...get('refs').querySelectorAll('input:checked')].map(input => input.value);
    if (chosen.length !== 2) {
      feedback.textContent = 'Choisis deux galaxies, une de chaque côté de la mesure d’Écho.';
      return;
    }
    if (!chosen.includes(lower.id) || !chosen.includes(upper.id)) {
      feedback.textContent = 'Cherche la mesure la plus proche au-dessous de 675 nm, puis la plus proche au-dessus.';
      return;
    }
    advance();
  });
  get('estimate').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 2 || game.hidden) return;
    if (get('min').valueAsNumber !== lower.distance || get('max').valueAsNumber !== upper.distance) {
      feedback.textContent = 'Relis la colonne « Distance actuelle » pour Boréal et Céleste. Place la plus petite valeur en premier.';
      return;
    }
    advance();
    game.dispatchEvent(new CustomEvent('echo-complete', {bubbles: true}));
  });

  window.openDistanceGame = ({completed = false} = {}) => {
    if (completed) showStage(3);
    game.hidden = false;
    headings[stage].focus();
  };
  window.resetDistanceGame = () => {
    for (const form of game.querySelectorAll('form')) form.reset();
    showStage(0);
    game.hidden = true;
  };
  window.resetDistanceGame();
})();
