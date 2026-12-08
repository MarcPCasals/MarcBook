(() => {
  const get = id => document.getElementById(id);
  let flight;
  let prediction = null;

  const trials = {
    1: {
      title: 'Tester l’appareil de mesure',
      scene: 'Pour ce premier essai, l’espace garde la même taille. Tu peux garder la lumière bleue.',
      forecast: 'À l’arrivée, la longueur d’onde sera…',
      predictions: [['smaller', 'plus petite'], ['same', 'la même'], ['larger', 'plus grande']],
      expected: () => 'same',
      observe: 'En haut, suis la petite onde. En bas, regarde l’écart entre les crêtes.',
      reading: 'Écris la mesure à l’arrivée (en nm).',
      question: 'Que vois-tu dans les deux dessins ?',
      options: [
        ['motionless', 'La lumière reste au départ. L’écart entre les crêtes reste le même.'],
        ['stationary-gap', 'La lumière avance. L’écart entre les crêtes reste le même.'],
        ['stretch', 'La lumière avance. L’écart entre les crêtes grandit.']
      ],
      answer: () => 'stationary-gap',
      hint: 'En haut, où arrive la petite onde ? En bas, compare les mesures du départ et de l’arrivée.',
      next: 'Vérifier ma réponse'
    },
    2: {
      title: 'Observer les cases et choisir le bon appareil',
      scene: 'L’espace grandit entre les galaxies. Tu peux refaire le même voyage avec une autre couleur de départ.',
      forecast: 'Quel appareil captera la lumière à l’arrivée ?',
      predictions: [['visible', 'La caméra pour la lumière visible'], ['infrared', 'Le capteur infrarouge']],
      expected: state => state.infrared ? 'infrared' : 'visible',
      observe: 'Compte les cases entre A et B au départ. Compte-les à nouveau à l’arrivée.',
      reading: 'Écris la mesure à l’arrivée (en nm).',
      question: 'Quel appareil peut capter ce signal ?',
      options: [
        ['emission', 'Un appareil qui capte seulement la couleur de départ.'],
        ['visible', 'La caméra. La lumière est encore visible.'],
        ['infrared', 'Le capteur infrarouge. La mesure dépasse 700 nm.']
      ],
      answer: state => state.infrared ? 'infrared' : 'visible',
      hint: 'Regarde le curseur sur la bande. Dans quelle zone se trouve-t-il ?',
      next: 'Vérifier ma réponse'
    },
    3: {
      title: 'Chercher la distance d’Écho',
      scene: 'Imagine que l’espace arrête de grandir pendant le voyage de la lumière.',
      forecast: 'Après l’arrêt, quelle sera la longueur d’onde à l’arrivée ?',
      predictions: [['initial', 'La valeur de départ'], ['frozen', 'La valeur au moment de l’arrêt'], ['larger', 'Une valeur plus grande qu’à l’arrêt']],
      expected: () => 'frozen',
      observe: 'Après l’arrêt de l’expansion, suis la petite onde entre les galaxies.',
      vocabulary: 'Une raie est un trait dans le spectre de la lumière. Ce trait indique une longueur d’onde.',
      question: 'Comment estimer la distance d’Écho ?',
      options: [
        ['clock', 'Mesurer le temps du voyage à l’écran.'],
        ['number', 'Utiliser la mesure en nm comme distance.'],
        ['calibration', 'Comparer la raie d’Écho à la même raie dans le catalogue.']
      ],
      answer: () => 'calibration',
      hint: 'Le catalogue donne la distance des autres galaxies. Comment les utiliser comme repères ?',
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
      <p id="mission-recall"></p>
      <ol class="instruction-points">
        <li class="cell-question" hidden>
          <fieldset disabled><legend>Au départ, il y avait 2 cases entre A et B. Combien en vois-tu à l’arrivée ?</legend>
            <div class="mission-choices">
              <label><input type="radio" required name="mission-cell-count" value="same"> 2 cases.</label>
              <label><input type="radio" required name="mission-cell-count" value="more"> 3 cases.</label>
            </div>
          </fieldset>
        </li>
        <li class="cell-question" hidden>
          <fieldset disabled><legend>Que devient la largeur d’une case ?</legend>
            <div class="mission-choices">
              <label><input type="radio" required name="mission-cell-width" value="same"> La case garde la même largeur.</label>
              <label><input type="radio" required name="mission-cell-width" value="wider"> La case devient plus large.</label>
            </div>
          </fieldset>
        </li>
        <li id="mission-reading-step">
          <div id="mission-reading"><label id="mission-nm-label" for="mission-nm"></label>
            <input type="number" inputmode="numeric" id="mission-nm" min="1" max="1000" step="1" required aria-describedby="mission-reading-help">
            <small id="mission-reading-help">Recopie le nombre affiché près de « Les deux crêtes ».</small>
          </div>
        </li>
        <li>
          <p id="mission-vocabulary" hidden></p>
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
      const label = document.createElement('label');
      label.append(input, document.createTextNode(caption));
      container.append(label);
    }
  }

  function prepareTrial() {
    const trial = trials[flight.step];
    prediction = null;
    get('mission-prediction').open = false;
    get('mission-prediction').querySelector('summary').firstChild.nodeValue = flight.step === 3 ? 'Mon idée avant l’arrêt ' : 'Mon idée avant le voyage ';
    get('mission-prediction').querySelector('summary span').textContent = '(si tu veux)';
    get('mission-scene').textContent = trial.scene;
    get('mission-question').textContent = trial.forecast;
    setOptions('mission-guesses', 'mission-guess', trial.predictions);
    get('mission-title').textContent = `Épreuve ${flight.step} · ${trial.title}`;
    get('mission-evidence').reset();
    for (const item of get('mission-evidence').querySelectorAll('.cell-question')) {
      item.hidden = flight.step !== 2;
      item.querySelector('fieldset').disabled = item.hidden;
    }
    get('mission-nm').disabled = !trial.reading;
    get('mission-reading-step').hidden = !trial.reading;
    get('mission-nm-label').textContent = trial.reading || '';
    get('mission-vocabulary').hidden = !trial.vocabulary;
    get('mission-vocabulary').textContent = trial.vocabulary || '';
    get('evidence-question').textContent = trial.question;
    setOptions('evidence-choices', 'mission-proof', trial.options);
    get('mission-check').textContent = trial.next;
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
    if (window.isEchoTeacherMode()) return null;
    if (state.step === 2 && !state.pointsFound) {
      const spaceFound = get('point-space').getAttribute('aria-pressed') === 'true';
      return spaceFound
        ? {text: 'Touche la zone en pointillés entre les deux crêtes.', link: 'Voir la zone entre les crêtes', target: '#point-wave'}
        : {text: 'Touche la zone en pointillés entre A et B.', link: 'Voir la zone entre A et B', target: '#point-space'};
    }
    if (state.step === 3 && !state.stopReviewed) return {
      text: 'Réponds aux questions sous les trois mesures.', link: 'Voir les mesures', target: '#stop-prompt'
    };
    return null;
  }

  function recordPrediction(input) {
    prediction = input.value;
    get('mission-prediction').querySelector('summary span').textContent = '(choix gardé)';
    get('mission-recall').textContent = 'Mon idée de départ · ' + input.closest('label').textContent;
  }
  get('mission-guesses').addEventListener('change', event => {
    if (flight.canPredict) recordPrediction(event.target);
  });

  window.captureEchoMission = () => {
    const guess = prediction;
    const expanded = get('mission-prediction').open;
    const reading = get('mission-nm').value;
    const answers = Array.from(get('mission-evidence').querySelectorAll('input[type="radio"]:checked'),
      input => [input.name, input.value]);
    const feedback = get('mission-feedback').textContent;
    return () => {
      if (guess) {
        const input = get('mission-guesses').querySelector(`input[value="${guess}"]`);
        input.checked = true;
        recordPrediction(input);
      }
      get('mission-prediction').open = expanded;
      get('mission-nm').value = reading;
      for (const [name, value] of answers) get('mission-evidence').elements.namedItem(name).value = value;
      get('mission-feedback').textContent = feedback;
    };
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
    get('mission-task').hidden = !gate && !passed;
    get('mission-task-link').hidden = !gate;
    get('mission-continue').hidden = !passed;
    get('mission-evidence').hidden = Boolean(gate) || passed;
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
    const answers = new FormData(event.currentTarget);
    if (flight.step === 2 && answers.get('mission-cell-count') !== 'more') {
      feedback.textContent = 'Repars du point A. Compte chaque case jusqu’au point B.';
      return;
    }
    if (flight.step === 2 && answers.get('mission-cell-width') !== 'same') {
      feedback.textContent = 'Chaque case sert à mesurer, comme sur une règle. Observe la place que prend une seule case.';
      return;
    }
    if (trial.reading && get('mission-nm').valueAsNumber !== flight.nm) {
      feedback.textContent = 'Regarde le nombre en nm près de « Les deux crêtes ». Écris seulement le nombre.';
      get('mission-nm').focus();
      return;
    }
    if (answers.get('mission-proof') !== trial.answer(flight)) {
      feedback.textContent = trial.hint;
      return;
    }
    const revised = prediction !== null && prediction !== trial.expected(flight);
    window.passEchoStage(flight.step, {revised});
  });
})();
