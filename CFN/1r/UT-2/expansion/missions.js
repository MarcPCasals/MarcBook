(() => {
  const get = id => document.getElementById(id);
  let flight;
  let prediction = null;

  const trials = {
    1: {
      title: 'Mesurer la longueur d’onde',
      scene: 'Dans ce premier modèle, la distance entre les galaxies reste la même. Tu pourras comparer cet essai avec le suivant.',
      inquiry: 'Le voyage seul peut-il changer la distance entre deux crêtes ?',
      forecast: 'À l’arrivée, la longueur d’onde sera…',
      predictions: [['smaller', 'plus petite'], ['same', 'la même'], ['larger', 'plus grande']],
      expected: () => 'same',
      observe: 'En haut, suis la petite onde. En bas, regarde l’écart entre les crêtes.',
      reading: 'À l’arrivée, quel nombre lis-tu en nm ?',
      question: 'Que vois-tu dans les deux dessins ?',
      options: [
        ['motionless', 'La lumière reste au départ. L’écart entre les crêtes reste le même.'],
        ['stationary-gap', 'La lumière avance. L’écart entre les crêtes reste le même.'],
        ['stretch', 'La lumière avance. L’écart entre les crêtes grandit.']
      ],
      answer: () => 'stationary-gap',
      hint: 'En haut, regarde où est la petite onde. En bas, compare le nombre au départ et le nombre à l’arrivée.',
      tutorTarget: '#space-figure',
      tutorLabel: 'Comparer les deux dessins',
      next: 'Vérifier ma réponse'
    },
    2: {
      title: 'Observer les cases et choisir le bon appareil',
      scene: 'Dans ce deuxième modèle, l’espace grandit entre les galaxies.',
      inquiry: 'Compare avec le premier voyage. Que se passe-t-il entre les deux crêtes ?',
      forecast: 'À ton avis, quel appareil peut détecter la lumière à l’arrivée ?',
      predictions: [['visible', 'La caméra pour la lumière visible'], ['infrared', 'Le capteur infrarouge']],
      expected: state => state.infrared ? 'infrared' : 'visible',
      observe: 'Compte les cases entre A et B au départ. Compte-les à nouveau à l’arrivée.',
      reading: 'À l’arrivée, quel nombre lis-tu en nm ?',
      question: 'Quel appareil peut détecter la lumière à l’arrivée ?',
      options: [
        ['emission', 'Un appareil qui détecte seulement la couleur de départ.'],
        ['visible', 'La caméra. La lumière est encore visible.'],
        ['infrared', 'Le capteur infrarouge. La mesure dépasse 700 nm.']
      ],
      answer: state => state.infrared ? 'infrared' : 'visible',
      hint: 'Regarde le repère blanc sur la bande de couleurs. Est-il dans la zone visible ou dans la zone infrarouge ?',
      tutorTarget: '#light-spectrum',
      tutorLabel: 'Voir la bande de couleurs',
      next: 'Vérifier ma réponse'
    },
    3: {
      title: 'Chercher la distance d’Écho',
      scene: 'Dans ce troisième modèle, tu peux arrêter l’expansion pendant le voyage.',
      inquiry: 'Que fait la lumière après l’arrêt de l’expansion ?',
      forecast: 'À ton avis, quelle valeur en nm vas-tu lire à l’arrivée ?',
      predictions: [['initial', 'La valeur de départ'], ['frozen', 'La valeur au moment de l’arrêt'], ['larger', 'Une valeur plus grande qu’à l’arrêt']],
      expected: () => 'frozen',
      observe: 'Après l’arrêt de l’expansion, suis la petite onde entre les galaxies.',
      question: 'Comment estimer la distance d’Écho ?',
      options: [
        ['clock', 'Mesurer le temps du voyage à l’écran.'],
        ['number', 'Prendre le nombre en nm comme distance de la galaxie.'],
        ['calibration', 'Comparer la raie d’Écho avec la même raie des autres galaxies.']
      ],
      answer: () => 'calibration',
      hint: 'Une mesure en nm donne la longueur d’onde. Pour trouver la distance, compare avec des galaxies dont on connaît déjà la distance.',
      next: 'Vérifier ma réponse'
    }
  };

  get('prediction').innerHTML = `
    <details id="mission-prediction">
      <summary>Mon idée avant le voyage <span>(si tu veux)</span></summary>
      <fieldset><legend id="mission-question"></legend>
        <div class="mission-choices" id="mission-guesses"></div>
      </fieldset>
    </details>
    <p id="mission-observe"><strong>À toi</strong> <span></span></p>`;
  get('missions').innerHTML = `
    <h2 id="mission-title" tabindex="-1"></h2>
    <p id="mission-task"><span></span> <a id="mission-task-link" href="#toggle"></a></p>
    <form id="mission-evidence" hidden>
      <p id="mission-reading-reference"></p>
      <p id="mission-recall"></p>
      <ol class="instruction-points">
        <li class="cell-question" hidden>
          <fieldset disabled><legend id="cell-count-question"></legend>
            <div class="mission-choices">
              <label><input type="radio" required name="mission-cell-count" value="same"> <span id="cell-before"></span></label>
              <label><input type="radio" required name="mission-cell-count" value="more"> <span id="cell-after"></span></label>
            </div>
          </fieldset>
        </li>
        <li class="cell-question" hidden>
          <fieldset disabled><legend>Pendant le voyage, la largeur d’une case change-t-elle ?</legend>
            <div class="mission-choices">
              <label><input type="radio" required name="mission-cell-width" value="same"> La case garde la même largeur.</label>
              <label><input type="radio" required name="mission-cell-width" value="wider"> La case devient plus large.</label>
            </div>
          </fieldset>
        </li>
        <li id="distance-relation" hidden>
          <p>Dans le modèle 2, l’Univers est en expansion. Compare deux galaxies qui envoient la même lumière.</p>
          <details id="relation-help">
            <summary>Comparer deux mesures</summary>
            <table>
              <thead><tr><th scope="col">Distance au départ <small>(milliards d’années-lumière)</small></th><th scope="col">Lumière au départ</th><th scope="col">Lumière à l’arrivée</th></tr></thead>
              <tbody id="relation-values"></tbody>
            </table>
          </details>
          <fieldset disabled><legend>Quelle galaxie donne la plus grande longueur d’onde à l’arrivée ?</legend>
          <div class="mission-choices">
            <label><input type="radio" required name="relation" value="near"> La galaxie la plus proche au départ.</label>
            <label><input type="radio" required name="relation" value="far"> La galaxie la plus loin au départ.</label>
          </div></fieldset>
        </li>
        <li id="mission-reading-step">
          <div id="mission-reading"><label id="mission-nm-label" for="mission-nm"></label>
            <input type="number" inputmode="numeric" id="mission-nm" min="1" max="1000" step="1" required aria-describedby="mission-reading-help">
            <small id="mission-reading-help">Recopie le nombre à côté du titre « Les deux crêtes ».</small>
          </div>
        </li>
        <li>
          <div id="mission-vocabulary" hidden>
            <p>Une raie est un trait dans le spectre de la lumière. Sa position indique une longueur d’onde en nm.</p>
            <p>Tu connais la distance des autres galaxies. Celle d’Écho manque.</p>
            <details class="word-help" data-words="spectre raie"><summary>Spectre, raie · <span lang="ca">Ajuda en català</span></summary></details>
          </div>
          <fieldset><legend id="evidence-question"></legend>
            <div class="mission-choices" id="evidence-choices"></div>
          </fieldset>
        </li>
      </ol>
      <button type="submit" id="mission-check"></button>
    </form>
    <p id="mission-feedback" role="status"></p>
    <button type="button" id="mission-continue" hidden>Continuer le jeu</button>`;

  function setOptions(id, name, options) {
    const container = get(id);
    container.replaceChildren();
    for (const [value, caption] of options) {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.value = value;
      input.required = name === 'mission-proof';
      const choice = document.createElement('div');
      choice.className = 'word-choice';
      const label = document.createElement('label');
      const text = document.createElement('span');
      text.textContent = caption;
      input.setAttribute('aria-label', caption);
      label.append(input);
      choice.append(label, text);
      container.append(choice);
    }
  }

  function prepareTrial() {
    const trial = trials[flight.step];
    prediction = null;
    get('mission-prediction').open = false;
    get('mission-prediction').querySelector('summary').firstChild.nodeValue = flight.step === 3 ? 'Mon idée avant l’arrêt ' : 'Mon idée avant le voyage ';
    get('mission-prediction').querySelector('summary span').textContent = '(si tu veux)';
    get('mission-scene').textContent = trial.scene;
    get('mission-inquiry').textContent = trial.inquiry;
    get('mission-question').textContent = trial.forecast;
    setOptions('mission-guesses', 'mission-guess', trial.predictions);
    get('mission-title').textContent = `Épreuve ${flight.step} · ${trial.title}`;
    get('mission-evidence').reset();
    for (const item of get('mission-evidence').querySelectorAll('.cell-question')) {
      item.hidden = flight.step !== 2;
      item.querySelector('fieldset').disabled = item.hidden;
    }
    if (flight.step === 2) {
      const initialCells = 2 * flight.initialDistance / referenceDistance;
      const finalCells = initialCells * expansionFactor ** (flight.initialDistance / referenceDistance);
      const before = describeSpaceCells(initialCells);
      get('cell-count-question').textContent = 'Au départ, tu vois ' + before + ' entre A et B. Que vois-tu à l’arrivée ?';
      get('cell-before').textContent = before + '.';
      get('cell-after').textContent = describeSpaceCells(finalCells) + '.';
    }
    get('distance-relation').hidden = flight.step !== 3;
    get('distance-relation').querySelector('fieldset').disabled = flight.step !== 3;
    if (flight.step === 3) {
      const rows = window.echoSavedFlights();
      const pair = rows.find(row => rows.some(other => other.start === row.start && other.distance !== row.distance));
      const examples = pair ? rows.filter(row => row.start === pair.start).sort((a, b) => a.distance - b.distance)
        : [2, 4].map(distance => ({distance, start: 450, end: Math.round(450 * expansionFactor ** (distance / referenceDistance))}));
      get('relation-help').querySelector('summary').textContent = pair ? 'Mes mesures du modèle 2' : 'Deux essais du modèle 2';
      get('relation-values').replaceChildren(...examples.map(row => {
        const tr = document.createElement('tr');
        for (const value of [row.distance, row.start + ' nm', row.end + ' nm']) tr.insertCell().textContent = value;
        return tr;
      }));
      get('relation-help').open = true;
    }
    get('mission-nm').disabled = !trial.reading;
    get('mission-reading-step').hidden = !trial.reading;
    get('mission-nm-label').textContent = trial.reading || '';
    get('mission-vocabulary').hidden = flight.step !== 3;
    get('mission-vocabulary').querySelector('details').open = false;
    get('evidence-question').textContent = trial.question;
    const options = window.echoLevel() === 'guided'
      ? trial.options.filter(([value]) => !['motionless', 'emission', 'clock'].includes(value))
      : trial.options;
    setOptions('evidence-choices', 'mission-proof', options);
    get('mission-check').textContent = trial.next;
    get('mission-feedback').dataset.tutorTarget = '';
    get('mission-feedback').dataset.tutorLabel = '';
    get('mission-feedback').textContent = '';
    get('mission-recall').textContent = '';
  }

  function nextObservation(state) {
    if (state.stagePassed) return null;
    if (!state.arrived) {
      if (state.step === 3 && !state.frozen && (state.playing || state.waiting)) return {
        text: 'Appuie sur « Arrêter l’expansion ». Puis suis la lumière.', link: 'Aller au bouton « Arrêter l’expansion »', target: '#freeze'
      };
      return state.playing
        ? {text: trials[state.step].observe, link: 'Voir le voyage', target: '#space-figure'}
        : {text: state.step === 2 && state.canPredict ? 'Compte les cases entre A et B. Puis appuie sur « Lire ».' : 'Appuie sur « Lire » pour faire avancer la lumière.', link: 'Aller au bouton « Lire »', target: '#toggle'};
    }
    if (window.isEchoFreeMode()) return null;
    if (state.step === 2 && window.echoLevel() === 'challenge' && !window.echoHasComparison(state.initialNm)) return {
      text: 'Mesure gardée. Garde cette couleur. Choisis une autre distance, puis appuie sur « Lire ».',
      link: 'Choisir une autre distance', target: '#initial-distance'
    };
    if (state.step === 2 && !state.pointsFound) {
      const spaceFound = get('point-space').getAttribute('aria-pressed') === 'true';
      return spaceFound
        ? {text: 'Touche la zone en pointillés entre les deux crêtes.', link: 'Voir la zone entre les crêtes', target: '#point-wave'}
        : {text: 'Clique sur une case entre A et B.', link: 'Voir la zone entre A et B', target: '#point-space'};
    }
    if (state.step === 3 && !state.stopReviewed) return {
      text: 'Réponds aux questions sous les trois mesures.', link: 'Voir les mesures', target: '#stop-prompt'
    };
    return null;
  }

  function recordPrediction(input) {
    prediction = input.value;
    get('mission-prediction').querySelector('summary span').textContent = '(choix gardé)';
    get('mission-recall').textContent = 'Mon idée de départ · ' + input.getAttribute('aria-label');
  }
  get('mission-guesses').addEventListener('change', event => {
    if (flight.canPredict) recordPrediction(event.target);
  });

  window.echoMissionSnapshot = () => ({
    guess: prediction,
    expanded: get('mission-prediction').open,
    vocabularyOpen: get('mission-vocabulary').querySelector('details').open,
    reading: get('mission-nm').value,
    answers: Array.from(get('mission-evidence').querySelectorAll('input[type="radio"]:checked'), input => [input.name, input.value]),
    feedback: get('mission-feedback').textContent,
    feedbackTarget: get('mission-feedback').dataset.tutorTarget,
    feedbackLabel: get('mission-feedback').dataset.tutorLabel
  });
  window.restoreEchoMission = saved => {
    if (!saved) return;
    const guess = Array.from(get('mission-guesses').querySelectorAll('input')).find(input => input.value === saved.guess);
    if (guess) { guess.checked = true; recordPrediction(guess); }
    get('mission-prediction').open = saved.expanded === true;
    get('mission-vocabulary').querySelector('details').open = saved.vocabularyOpen === true;
    get('mission-nm').value = typeof saved.reading === 'string' ? saved.reading.slice(0, 20) : '';
    for (const input of get('mission-evidence').querySelectorAll('input[type="radio"]')) {
      input.checked = saved.answers?.some(pair => pair[0] === input.name && pair[1] === input.value) === true;
    }
    get('mission-feedback').textContent = typeof saved.feedback === 'string' ? saved.feedback.slice(0, 1600) : '';
    get('mission-feedback').dataset.tutorTarget = ['#reading', '#space-figure', '#wave-figure', '#relation-help', '#stop-record'].includes(saved.feedbackTarget) ? saved.feedbackTarget : '';
    get('mission-feedback').dataset.tutorLabel = typeof saved.feedbackLabel === 'string' ? saved.feedbackLabel.slice(0, 100) : '';
  };
  window.captureEchoMission = () => {
    const saved = window.echoMissionSnapshot();
    return () => window.restoreEchoMission(saved);
  };

  window.updateMission = next => {
    const changed = !flight || flight.runId !== next.runId || flight.step !== next.step || flight.initialNm !== next.initialNm;
    flight = next;
    if (changed) prepareTrial();
    const gate = nextObservation(next);
    const passed = next.stagePassed;
    const pre = get('mission-prediction');
    pre.hidden = !next.canPredict;
    if (pre.hidden) pre.open = false;
    const action = get('guide-action');
    const below = get('mission-explain-link');
    const task = gate || (passed
      ? {text: 'Tu as réussi cette étape.', link: 'Continuer le jeu', target: '#mission-continue'}
      : {text: 'Le voyage est terminé. Réponds aux questions.', link: 'Aller aux questions', target: '#mission-title'});
    get('mission-observe').querySelector('span').textContent = task.text;
    get('flight-next').hidden = !next.arrived;
    for (const link of [action, below]) {
      link.textContent = task.link;
      link.href = task.target;
    }
    get('missions').hidden = Boolean(gate) && !passed;
    get('mission-task').hidden = !gate && !passed;
    get('mission-task-link').hidden = !gate;
    get('mission-continue').hidden = !passed;
    get('mission-evidence').hidden = Boolean(gate) || passed;
    get('arrival-questions').hidden = get('mission-evidence').hidden;
    window.echoTutor.flight(next, task);
    const reference = get('mission-reading-reference');
    reference.hidden = !trials[next.step].reading;
    reference.textContent = 'Mesure affichée à l’arrivée · ' + next.nm + ' nm';
    if (gate) {
      get('mission-task').querySelector('span').textContent = gate.text;
      get('mission-task-link').textContent = gate.link;
      get('mission-task-link').href = gate.target;
    } else if (passed) {
      get('mission-task').querySelector('span').textContent = 'Tu as réussi cette étape.';
    }
  };

  get('mission-continue').addEventListener('click', () => window.continueEchoGame());
  get('mission-evidence').addEventListener('submit', event => {
    event.preventDefault();
    if (!flight.arrived || flight.stagePassed || nextObservation(flight)) return;
    const trial = trials[flight.step];
    const feedback = get('mission-feedback');
    function showHint(text, target, label) {
      feedback.dataset.tutorTarget = target || '';
      feedback.dataset.tutorLabel = label || '';
      feedback.textContent = text;
    }
    const answers = new FormData(event.currentTarget);
    if (flight.step === 2 && answers.get('mission-cell-count') !== 'more') {
      showHint('Repars du point A. Compte chaque case jusqu’au point B.', '#space-figure', 'Revoir les cases entre A et B');
      return;
    }
    if (flight.step === 2 && answers.get('mission-cell-width') !== 'same') {
      showHint('Regarde une seule case. Compare sa largeur au départ et à l’arrivée.', '#space-figure', 'Revoir les cases entre A et B');
      return;
    }
    if (trial.reading && get('mission-nm').valueAsNumber !== flight.nm) {
      showHint('Regarde le nombre en nm près de « Les deux crêtes ». Écris seulement le nombre.', '#reading', 'Revoir la mesure en nm');
      get('mission-nm').focus();
      return;
    }
    if (flight.step === 3 && answers.get('relation') !== 'far') {
      showHint('Compare les deux essais. Regarde la distance au départ et la mesure en nm à l’arrivée.', '#relation-help', 'Comparer les deux essais');
      return;
    }
    if (answers.get('mission-proof') !== trial.answer(flight)) {
      showHint(trial.hint, trial.tutorTarget, trial.tutorLabel);
      return;
    }
    const revised = prediction !== null && prediction !== trial.expected(flight);
    window.passEchoStage(flight.step, {revised});
  });
})();
