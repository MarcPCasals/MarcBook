(() => {
  const get = id => document.getElementById(id);
  let flight;
  let prediction = null;
  let observed = false;
  let question = 0;
  let restored = null;
  let nextGuess = null;
  let contextRead = false;
  let drawingsRead = false;
  let arrivalObserved = false;
  let preparedStep = null;
  window.keepEchoPrediction = () => { nextGuess = prediction; };

  const trials = {
    1: {
      title: 'Mesurer la longueur d’onde',
      scene: 'Pour préparer la visite, commençons par une situation que tu as déjà étudiée en classe. Imaginons que la lumière d’une galaxie voyage jusqu’à nous dans un Univers sans expansion.',
      method: 'Nous allons faire cet essai dans le simulateur. Tu compareras la lumière au départ de la galaxie et à son arrivée à l’observatoire.',
      proofTitle: 'Le voyage sans expansion',
      forecast: 'Dans cet Univers sans expansion, que prévois-tu pour la distance entre les crêtes à l’arrivée ?',
      predictions: [['larger', 'Les crêtes vont s’éloigner.'], ['smaller', 'Les crêtes vont se rapprocher.'], ['same', 'Les crêtes vont garder le même écart.']],
      expected: () => 'same',
      observe: 'En haut, suis la petite onde. En bas, regarde l’écart entre les crêtes.',
      reading: 'À l’arrivée, quel nombre lis-tu en nm ?',
      question: 'La petite onde a-t-elle changé de place ? Compare aussi l’écart entre les crêtes au départ et à l’arrivée. Quelle phrase décrit tes deux observations ?',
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
      scene: 'Lors de notre premier essai, la lumière est arrivée avec la même longueur d’onde qu’au départ. Pour nous rapprocher des conditions du voyage d’Écho, nous allons refaire l’essai dans un Univers en expansion.',
      method: 'Pendant le voyage, tu suivras ce qui se passe entre A et B. Nous pourrons alors voir si la distance entre les crêtes évolue de la même façon.',
      proofTitle: 'L’expansion et l’écart entre les crêtes',
      forecast: 'Dans cet Univers en expansion, que prévois-tu pour la distance entre les crêtes à l’arrivée ?',
      predictions: [['larger', 'Les crêtes vont s’éloigner.'], ['smaller', 'Les crêtes vont se rapprocher.'], ['same', 'Les crêtes vont garder le même écart.']],
      expected: () => 'larger',
      observe: 'Compte les cases entre A et B au départ. Compte-les à nouveau à l’arrivée.',
      reading: 'À l’arrivée, quel nombre lis-tu en nm ?',
      question: 'À l’observatoire, la caméra reçoit la lumière visible. Un autre capteur reçoit les infrarouges. Quel appareil faut-il utiliser pour ton signal ?',
      options: [
        ['emission', 'Un appareil qui détecte seulement la couleur de départ.'],
        ['visible', 'La caméra. La lumière est encore visible.'],
        ['infrared', 'Le capteur infrarouge. La mesure dépasse 700 nm.']
      ],
      answer: state => state.infrared ? 'infrared' : 'visible',
      hint: 'Regarde le repère blanc sur la bande de couleurs. Est-il dans la zone visible ou dans la zone infrarouge ?',
      tutorTarget: '#arrival-band',
      tutorLabel: 'Voir la bande de couleurs',
      next: 'Vérifier ma réponse'
    },
    3: {
      title: 'Chercher la distance d’Écho',
      scene: 'Dans notre deuxième essai, les crêtes se sont écartées. Pour préparer notre explication aux visiteurs, il nous reste à distinguer l’effet du voyage de celui de l’expansion.',
      method: 'Pour le vérifier, tu vas arrêter l’expansion en plein voyage. Nous comparerons la mesure à cet instant avec celle que le télescope recevra à l’arrivée.',
      proofTitle: 'Le voyage après l’arrêt de l’expansion',
      forecast: 'Entre le moment où tu arrêteras l’expansion et l’arrivée de la lumière, que prévois-tu pour l’écart entre les crêtes ?',
      predictions: [['initial', 'L’écart va retrouver sa valeur de départ.'], ['frozen', 'L’écart va garder la valeur mesurée à l’arrêt.'], ['larger', 'L’écart va continuer à grandir.']],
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
      <summary>Mon idée avant le voyage <span></span></summary>
      <p id="prediction-note">Tu pourras comparer ton idée au résultat de l’essai. Si tu hésites, tu peux choisir « Je ne sais pas encore ».</p>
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
      <ol class="instruction-points" id="mission-questions">
        <li class="cell-question" hidden>
          <div id="cell-comparison" role="img">
            <span>Au départ</span><span>A</span><span class="cell-strip"><i></i></span>
            <span>À l’arrivée</span><span>A</span><span class="cell-strip"><i></i></span>
          </div>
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
          <p>Nous savons maintenant ce qui écarte les crêtes. Mais pour placer Écho sur la carte, il faut encore vérifier si la distance de départ change la mesure que nous recevons.</p>
          <p id="relation-task"></p>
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
          <p id="mission-reading-reference"></p>
          <div id="mission-reading"><label id="mission-nm-label" for="mission-nm"></label>
            <input type="number" inputmode="numeric" id="mission-nm" step="any" required aria-describedby="mission-reading-help">
            <small id="mission-reading-help">Recopie seulement les chiffres de la mesure à l’arrivée, sans les lettres « nm ».</small>
          </div>
        </li>
        <li id="mission-last">
          <div id="arrival-band" hidden>
            <p id="arrival-wavelength"></p>
            <div class="band"><span id="arrival-pointer"></span></div>
            <div class="spectrum-labels"><span>400 nm</span><span>700 nm</span><span>1 000 nm</span></div>
            <div class="spectrum-regions"><span>Lumière visible</span><span>Infrarouge</span></div>
          </div>
          <div id="mission-vocabulary" hidden>
            <p>Pour Écho, nous connaissons la mesure de sa raie dans le spectre, mais sa distance nous manque. Nous avons aussi les mesures et les distances de trois autres galaxies.</p>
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
    <section id="mission-proof-card" hidden tabindex="-1">
      <p id="proof-success" class="answer-valid"><span aria-hidden="true">✓</span> Bravo, tu as réussi cette épreuve !</p>
      <h3 id="proof-name"></h3>
      <p id="proof-idea"></p>
      <p id="proof-result"></p>
      <p id="proof-next"></p>
      <button type="button" id="mission-continue">Continuer le jeu</button>
    </section>`;
  const items = Array.from(get('mission-questions').children);
  const strips = get('cell-comparison');
  const sequences = {1: [3, 4], 2: [0, 1, 3, 4], 3: [2, 4]};
  items.forEach((item, i) => { if (!item.id) item.id = 'mission-item-' + i; });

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

  function prepareTrial(keepPreparation = false) {
    if (!keepPreparation || preparedStep !== flight.step) contextRead = drawingsRead = false;
    preparedStep = flight.step;
    arrivalObserved = false;
    const trial = trials[flight.step];
    for (const badge of get('mission-questions').querySelectorAll('.answer-valid')) badge.remove();
    prediction = null;
    observed = false;
    question = 0;
    get('mission-prediction').open = window.echoFirstVisit(flight.step);
    get('mission-prediction').querySelector('summary').firstChild.nodeValue = flight.step === 3 ? 'Mon idée avant l’arrêt ' : 'Mon idée avant le voyage ';
    get('mission-prediction').querySelector('summary span').textContent = window.echoFirstVisit(flight.step) ? '· À toi de choisir' : '(si tu veux)';
    get('mission-scene').textContent = trial.scene;
    get('mission-method').textContent = trial.method;
    const fixedFirst = flight.step === 1 && !window.isEchoFreeMode();
    const settingAdvice = window.echoExploring()
      ? 'Essaie de changer un seul réglage à la fois. Clique sur « Lire », puis sur « Comparer mes voyages » pour retrouver tes résultats.'
      : flight.step === 2 && window.echoLevel() === 'challenge'
      ? 'Choisis la couleur et la distance du premier voyage. Pour le deuxième, garde cette couleur et change seulement la distance.'
      : flight.step === 2 ? 'Tu peux choisir la couleur et la distance. Pour comparer avec le modèle 1, garde le bleu et 4 milliards d’années-lumière.'
      : flight.step === 1 ? 'Pour ton premier voyage, tu peux garder la couleur et la distance proposées.'
      : 'Tu peux garder les mêmes réglages que pour le voyage précédent pour comparer les résultats.';
    get('color-help').textContent = fixedFirst
      ? 'Pour ce premier essai, les réglages sont fixes. Concentre-toi sur le voyage de la lumière. Tu pourras changer la couleur et la distance à partir du modèle 2.'
      : window.echoExploring() ? settingAdvice : settingAdvice + ' Si tu modifies un réglage, un nouvel essai commence.';
    get('prediction-note').hidden = flight.step !== 1 || !window.echoFirstVisit(flight.step);
    get('mission-question').textContent = trial.forecast;
    setOptions('mission-guesses', 'mission-guess', [...trial.predictions, ['unsure', 'Je ne sais pas encore.']]);
    get('mission-title').textContent = `Épreuve ${flight.step} · ${trial.title}`;
    get('mission-evidence').reset();
    if (flight.step === 2) {
      const initialCells = 2 * flight.initialDistance / referenceDistance;
      const finalCells = initialCells * expansionFactor ** (flight.initialDistance / referenceDistance);
      const before = describeSpaceCells(initialCells);
      // Same unit in both rows, including any fraction of the last cell.
      const [start, end] = strips.querySelectorAll('i');
      start.style.setProperty('--cells', initialCells);
      end.style.setProperty('--cells', finalCells);
      strips.setAttribute('aria-label', 'Entre A et B. Au départ, ' + before + '. À l’arrivée, ' + describeSpaceCells(finalCells) + '. Même échelle sur les deux bandes.');
      get('cell-count-question').textContent = 'Au départ, tu vois ' + before + ' entre A et B. Que vois-tu à l’arrivée ?';
      get('cell-before').textContent = before + '.';
      get('cell-after').textContent = describeSpaceCells(finalCells) + '.';
    }
    if (flight.step === 3) {
      const rows = window.echoSavedFlights();
      const pair = rows.find(row => rows.some(other => other.start === row.start && other.distance !== row.distance));
      const examples = pair ? rows.filter(row => row.start === pair.start).sort((a, b) => a.distance - b.distance)
        : [2, 4].map(distance => ({distance, start: 450, end: Math.round(450 * expansionFactor ** (distance / referenceDistance))}));
      get('relation-task').textContent = pair
        ? 'Voici tes essais du modèle 2 avec la même couleur de départ. Compare les distances de la première colonne avec les mesures de la dernière.'
        : 'J’ai préparé deux essais avec le modèle 2. La couleur de départ est la même. Compare les distances de la première colonne avec les mesures de la dernière.';
      get('relation-help').querySelector('summary').textContent = pair ? 'Mes mesures du modèle 2' : 'Deux essais du modèle 2';
      get('relation-values').replaceChildren(...examples.map(row => {
        const tr = document.createElement('tr');
        for (const value of [row.distance, row.start + ' nm', row.end + ' nm']) tr.insertCell().textContent = value;
        return tr;
      }));
      get('relation-help').open = true;
    }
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
    window.echoAnswers.clear(get('mission-feedback'));
    get('mission-recall').textContent = '';
  }

  function nextObservation(state) {
    if (state.stagePassed) return null;
    if (!state.arrived) {
      if (state.step === 3 && !state.frozen && (state.playing || state.waiting)) return {
        text: 'Clique sur « Arrêter l’expansion » et regarde ce qui se passe ensuite.', link: 'Aller au bouton « Arrêter l’expansion »', target: '#freeze'
      };
      return state.playing
        ? {text: trials[state.step].observe, link: 'Voir le voyage', target: '#space-figure'}
        : {text: state.step === 2 && state.canPredict ? 'Avant de lancer le voyage avec « Lire », compte les cases entre A et B pour les comparer à celles de l’arrivée.' : 'Appuie sur « Lire » pour faire avancer la lumière.', link: 'Aller au bouton « Lire »', target: '#toggle'};
    }
    if (window.isEchoFreeMode()) return null;
    if (!arrivalObserved) return {
      text: 'Le voyage est terminé. Prends le temps de regarder les deux dessins avant de répondre.',
      link: 'Observer les dessins à l’arrivée', target: '#mission-observation-check'
    };
    if (state.step === 2 && window.echoLevel() === 'challenge' && !window.echoHasComparison(state.initialNm)) return {
      text: 'Ta mesure est dans le tableau. Pour la comparer à une autre, garde la même couleur et change la distance avant de relancer le voyage.',
      link: 'Choisir une autre distance', target: '#initial-distance'
    };
    if (state.step === 2 && !state.pointsFound) {
      const spaceFound = get('point-space').getAttribute('aria-pressed') === 'true';
      return spaceFound
        ? {text: 'Touche la zone en pointillés entre les deux crêtes.', link: 'Voir la zone entre les crêtes', target: '#point-wave'}
        : {text: 'Clique sur une case entre A et B.', link: 'Voir la zone entre A et B', target: '#point-space'};
    }
    return null;
  }

  function recordPrediction(input) {
    prediction = input.value;
    get('mission-prediction').querySelector('summary span').textContent = '(choix gardé)';
    get('mission-recall').textContent = 'Mon idée de départ · ' + window.echoSpanish.original(input, 'aria-label');
  }
  get('mission-guesses').addEventListener('change', event => {
    if (!flight.atStart) return;
    const first = !prediction;
    recordPrediction(event.target);
    updateControls();
    resize();
    if (first && window.echoFirstVisit(flight.step)) get('settings').scrollIntoView({block: 'start'});
  });
  get('mission-prediction').addEventListener('toggle', () => {
    if (!flight || !flight.atStart || get('echo-lab').hidden) return;
    if (get('mission-prediction').open && !prediction) window.echoReveal(get('mission-prediction'), false);
    window.echoSaveNow();
  });
  window.echoInspectStart = () => {
    if (!flight.atStart || !prediction || observed || !window.echoFirstVisit(flight.step)) return;
    observed = true;
    updateControls();
    window.echoReveal(get('toggle'));
  };
  get('mark-reading').addEventListener('click', window.echoInspectStart);
  get('mission-context-ready').addEventListener('click', () => {
    contextRead = true;
    updateControls();
    window.echoReveal(get('mission-prediction'));
    window.echoSaveNow();
  });
  get('mission-observation-ready').addEventListener('click', () => {
    if (flight.atStart) drawingsRead = true;
    else if (flight.arrived) { arrivalObserved = true; draw(); }
    else return;
    updateControls();
    if (flight.atStart) window.echoReveal(get(flight.step === 2 && window.echoLevel() !== 'challenge' ? 'point-space' : 'mark-reading'));
    else window.echoReveal(get(flight.step === 2 ? 'space-figure' : flight.step === 3 ? 'stop-record' : 'mission-title'));
    window.echoSaveNow();
  });
  window.echoArrivalObserved = () => arrivalObserved;

  window.echoMissionSnapshot = () => ({
    guess: prediction,
    observed, question, contextRead, drawingsRead, arrivalObserved,
    expanded: get('mission-prediction').open,
    vocabularyOpen: get('mission-vocabulary').querySelector('details').open,
    reading: get('mission-nm').value,
    answers: Array.from(get('mission-evidence').querySelectorAll('input[type="radio"]:checked'), input => [input.name, input.value]),
    feedback: window.echoAnswers.hint(get('mission-feedback')),
    feedbackTarget: get('mission-feedback').dataset.tutorTarget,
    feedbackLabel: get('mission-feedback').dataset.tutorLabel
  });
  window.restoreEchoMission = saved => {
    restored = saved;
  };
  function applyMission(saved) {
    if (!saved) return;
    contextRead = saved.contextRead === true || Boolean(saved.guess || saved.observed);
    drawingsRead = saved.drawingsRead === true || saved.observed === true || !flight.atStart;
    arrivalObserved = saved.arrivalObserved === true;
    const guess = Array.from(get('mission-guesses').querySelectorAll('input')).find(input => input.value === saved.guess);
    if (guess) { guess.checked = true; recordPrediction(guess); }
    observed = saved.observed === true || !flight.atStart;
    question = Math.min(saved.question || 0, sequences[flight.step].length - 1);
    get('mission-prediction').open = saved.expanded === true;
    get('mission-vocabulary').querySelector('details').open = saved.vocabularyOpen === true;
    get('mission-nm').value = typeof saved.reading === 'string' ? saved.reading.slice(0, 20) : '';
    for (const input of get('mission-evidence').querySelectorAll('input[type="radio"]')) {
      input.checked = saved.answers?.some(pair => pair[0] === input.name && pair[1] === input.value) === true;
    }
    if (typeof saved.feedback === 'string') window.echoAnswers.wrong(get('mission-feedback'), saved.feedback.slice(0, 1600), null, false);
    get('mission-feedback').dataset.tutorTarget = ['#reading', '#space-figure', '#wave-figure', '#relation-help', '#stop-record', '#arrival-band'].includes(saved.feedbackTarget) ? saved.feedbackTarget : '';
    get('mission-feedback').dataset.tutorLabel = typeof saved.feedbackLabel === 'string' ? saved.feedbackLabel.slice(0, 100) : '';
  }

  function preparation(state, first, challenge) {
    const n = state.step;
    const exploring = window.echoExploring();
    // Only the first two models have a guided setup. The film runs independently.
    const prepare = first && state.atStart;
    const context = prepare && !contextRead;
    const needsIdea = prepare && !prediction;
    const drawing = prepare && !context && !needsIdea && !drawingsRead;
    const inspect = prepare && !context && !needsIdea && !drawing && !observed && !challenge;
    const show = !context && !needsIdea;
    const twoTrips = first && challenge && n === 2;
    const secondTrip = twoTrips && window.echoSavedFlights().some(row => row.start === state.initialNm && row.distance !== state.initialDistance);
    const changeDistance = twoTrips && state.arrived && arrivalObserved && !secondTrip;
    const comparing = twoTrips && window.echoSavedFlights().length > 0 && !window.echoHasComparison(state.initialNm);
    const reviewArrival = state.arrived && !arrivalObserved && !window.isEchoFreeMode() && !state.stagePassed && !exploring;
    get('explore-intro').hidden = get('explore-next').hidden = get('explore-finish').hidden = !exploring;
    get('explore-results').hidden = !exploring || get('flight-log').hidden;
    get('flight-settings-link').href = exploring ? '#initial-color' : '#initial-distance';
    get('flight-settings-link').textContent = exploring ? 'Changer la couleur ou la distance' : 'Changer la distance';
    get('mission-context').hidden = exploring;
    get('settings').classList.toggle('choose-distance', changeDistance);
    get('mission-context-ready').hidden = !context;
    get('prediction').hidden = context || exploring || (!state.atStart && !prediction);
    // Reveal the question and its answers together, after Piu's introduction.
    if (first && needsIdea && !context) get('mission-prediction').open = true;
    get('mission-observation-check').hidden = !drawing && !reviewArrival;
    get('mission-observation-ready').textContent = drawing ? 'J’ai regardé les deux dessins' : 'J’ai terminé mon observation';
    get('mission-observation-note').textContent = drawing ? 'Le voyage n’a pas commencé. Lis le texte au-dessus du premier dessin, puis celui au-dessus du second. Repère ce que tu vas comparer.'
      : 'Les dessins restent à l’arrêt. Regarde le résultat du voyage à ton rythme. Clique ici quand tu es prêt à utiliser tes observations.';
    get('mission-phase').hidden = !first;
    const fixedFirst = n === 1 && !window.isEchoFreeMode();
    for (const id of ['initial-color', 'initial-distance']) {
      get(id).hidden = fixedFirst;
      get(id).disabled = fixedFirst || (comparing && id === 'initial-color') || reviewArrival || (state.playing && !window.isEchoFreeMode());
      const fixed = get('fixed-' + id);
      fixed.hidden = !fixedFirst;
      fixed.textContent = window.echoSpanish.text(get(id).selectedOptions[0]);
    }
    get('mission-phase').textContent = context ? '1 sur 6 · Le contexte de notre essai'
      : needsIdea ? '2 sur 6 · Mon idée avant l’essai'
      : drawing || inspect ? '3 sur 6 · Observer les dessins avant le départ'
      : changeDistance ? '5 sur 6 · Choisir la distance du deuxième voyage'
      : twoTrips && !state.arrived ? (secondTrip ? '5 sur 6 · Observer le deuxième voyage' : '4 sur 6 · Observer le premier voyage')
      : !state.arrived ? '4 sur 6 · Observer le voyage'
      : !arrivalObserved ? '5 sur 6 · Prendre le temps de comparer'
      : '6 sur 6 · Utiliser mes observations';
    const experiment = get('experiment');
    const appearing = experiment.hidden && show;
    experiment.hidden = !show;
    get('settings').hidden = !show;
    get('stage-instructions').hidden = !show || exploring;
    get('scenario').hidden = !show || n !== 3;
    get('mission-prediction').querySelector('fieldset').disabled = !state.atStart;
    if (!state.atStart && get('mission-prediction').open) get('mission-prediction').open = false;
    get('mark-reading').disabled = !inspect || n === 2;
    if (inspect && n === 2) get('point-space').hidden = false;
    get('flight-controls').hidden = context || needsIdea || drawing || inspect;
    get('restart').hidden = exploring || (first && state.atStart);
    get('freeze').hidden = n !== 3 || (first && state.atStart);
    get('flight-hint').hidden = !first || !state.atStart || needsIdea || context || drawing;
    get('flight-hint').textContent = inspect
      ? n === 2 ? 'Avant le départ, compte les cases entre A et B, puis clique sur la bande que tu viens de mesurer.' : 'Clique sur le nombre en nm à côté de « Les deux crêtes ».'
      : 'Lance le voyage avec « Lire » pour vérifier ton idée à l’aide des deux dessins.';
    if (appearing) resize();
    if (!first || !state.atStart) return false;
    const easy = window.echoLevel() === 'guided';
    const key = state.runId + ':';
    if (context) {
      const welcome = 'Pour avancer, lis chacun de mes messages, puis clique sur « Pas encore lu ».\nLe contexte apparaîtra à droite. Lis-le pour savoir ce que nous allons tester, puis clique sur « J’ai lu le contexte de cet essai ».';
      const introductions = [
        '', window.echoReturningPupil() ? 'Tu connais déjà notre mission. ' + (challenge
          ? 'Dans ce niveau, tu organiseras deux voyages pour comparer les distances.'
          : easy ? 'Je t’aiderai à repérer les mesures à chaque étape.' : 'Tu vas choisir parmi plusieurs réponses pour expliquer tes observations.')
          + '\nMarque ce message comme lu pour retrouver le contexte du premier modèle. Lis-le, puis clique sur « J’ai lu le contexte de cet essai ».' : welcome,
        'Dans ce deuxième modèle, l’espace grandit. Tu vas comparer ce voyage avec le premier.\nLis le contexte à droite, puis clique sur « J’ai lu le contexte de cet essai » pour donner ton idée avant le voyage.'
      ];
      const content = ['mission-context', 'mission-phase', 'mission-context-ready'];
      window.echoTutor.guide(key + 'context', introductions[n],
        n === 1 ? 'Lire le contexte' : 'Préparer l’essai avec expansion', '#mission-scene',
        n === 1 ? 'Marque d’abord mon message comme lu. Lis ensuite le contexte qui apparaît sous le titre.' : 'Le contexte de ce nouvel essai est sous le titre, à droite. Lis-le avant de confirmer.',
        n === 1 ? 'hello' : 'working', n === 1 ? content : [], n === 1 ? [] : content, n === 1 ? '' : welcome);
    } else if (needsIdea) {
      const prompts = [
        '',
        'Nous allons suivre la lumière bleue sans expansion. Ta partie se sauvegarde automatiquement dans ce navigateur.',
        'Imagine le même voyage dans un Univers en expansion. Pense à ce que tu as observé la première fois.'
      ];
      const instruction = 'Après avoir cliqué sur « Pas encore lu », choisis ta réponse dans « Mon idée ».'
        + (easy && n === 1 ? ' Si tu hésites, choisis « Je ne sais pas encore ».' : '');
      window.echoTutor.guide(key + 'predict', prompts[n] + '\n' + instruction,
        'Voir les choix', '#mission-guesses', 'Donne ton avis. Tu peux choisir « Je ne sais pas encore ». Tu vérifieras après le voyage.', n === 1 ? 'hello' : 'thinking', ['prediction']);
    } else if (drawing) {
      const drawings = [
        '',
        'Lis « L’espace entre les galaxies » et repère la petite onde. Sur les deux dessins, les cases représentent l’espace.\nDans « Les deux crêtes », le rond (crête 1) est sur le 0 de la règle. Lis la position du losange (crête 2) en nm.',
        'Tu peux choisir « Couleur au départ » et « Distance au départ » ou garder les réglages proposés.\nCompare les cases entre A et B avec celles entre les deux crêtes.'
      ];
      const panels = n === 2 ? ['settings', 'stage-instructions', 'experiment'] : ['experiment', 'settings', 'stage-instructions'];
      window.echoTutor.guide(key + 'drawings', drawings[n] + '\nQuand tu as fini, clique sous les dessins sur « J’ai regardé les deux dessins ».',
        'Aller sous les dessins', '#mission-observation-ready', 'Les dessins sont visibles à droite. Descends du premier au second. Le bouton de confirmation est sous les dessins.', 'thinking', [], panels);
    } else if (inspect) {
      const note = n === 2
        ? 'Pour comparer le début et la fin du voyage, il nous faut une première mesure.\nCompte les cases entre A et B, puis clique sur la bande pour me montrer où tu as regardé.'
        : 'Pour voir si la lumière change en chemin, nous avons besoin de sa mesure au départ.\nClique sur le nombre en nm à côté de « Les deux crêtes ».';
      window.echoTutor.guide(key + 'inspect', note, n === 2 ? 'Repérer A et B' : 'Repérer la mesure',
        n === 2 ? '#point-space' : '#mark-reading', n === 2 ? 'Sous les galaxies, cherche les lettres A et B. Clique dans le rectangle en pointillés qui les relie.' : 'Sous les galaxies, tu verras « Les deux crêtes ». Clique sur le grand nombre violet à droite du titre.');
    } else {
      const observation = secondTrip
          ? 'Cette fois, la distance de départ est de ' + state.initialDistance + ' milliards d’années-lumière. La lumière part toujours à ' + state.initialNm + ' nm.\nClique sur « Lire ». Observe le losange sur la règle pour comparer ce voyage au précédent.'
        : n === 2
          ? 'Pendant ce voyage, suis les cases entre A et B. À l’arrivée, nous les comparerons aux cases entre les crêtes.\nTu peux utiliser « Pause », puis « Lire » pour reprendre. Quand tu es prêt à observer, clique sur « Lire ».'
          : 'Au départ, tu lis ' + state.nm + ' nm. Suis la petite onde en haut. En bas, le rond marque la crête 1 et le losange la crête 2. Observe leur écart.\nQuand tu es prêt, clique sur « Lire ». Pour t’arrêter, utilise « Pause ». Pour reprendre, clique sur « Lire ».';
      const launchHint = 'Cherche le bouton « Lire » au-dessus des galaxies. Pendant le voyage, ce même bouton devient « Pause ».';
      window.echoTutor.guide(key + 'launch', observation, 'Aller au bouton « Lire »', '#toggle', launchHint, 'pleased', [], ['flight-controls', 'flight-hint']);
    }
    return true;
  }

  function markAnswered(item, index, state) {
    if (item.querySelector('.answer-valid')) return;
    const result = document.createElement('p');
    result.className = 'answer-valid';
    result.textContent = '✓ Très bien ! ' + [
      'Entre A et B, tu as compté ' + window.echoSpanish.text(get('cell-after')),
      'Chaque case a gardé la même largeur.',
      'Avec la même couleur au départ, c’est la galaxie la plus éloignée qui donne la plus grande mesure à l’arrivée.',
      'La mesure à l’arrivée est bien de ' + state.nm + ' nm.'
    ][index];
    item.append(result);
  }

  function showQuestions(state, first, challenge) {
    const sequence = sequences[state.step];
    const one = first && !challenge;
    const current = sequence[question];
    for (const [i, item] of items.entries()) {
      const index = sequence.indexOf(i);
      item.hidden = index < 0 || (one && index > question);
      const answered = one && index >= 0 && index < question;
      item.classList.toggle('answered', answered);
      item.classList.toggle('mission-completed', answered || state.stagePassed);
      if (answered) markAnswered(item, i, state);
      else item.querySelector('.answer-valid')?.remove();
      item.querySelector('fieldset, input').disabled = item.hidden || state.stagePassed || (one && index < question);
    }
    get('arrival-band').hidden = state.step !== 2;
    if (state.step === 2) {
      // Keep the two strips with the active question, also when questions appear one by one.
      const owner = items[one && current === 1 ? 1 : 0];
      if (strips.parentElement !== owner) owner.prepend(strips);
      get('arrival-pointer').style.left = (state.nm - 400) / 6 + '%';
      get('arrival-wavelength').textContent = 'À l’arrivée · ' + state.nm + ' nm';
    }
    get('mission-check').hidden = state.stagePassed;
    get('mission-title').textContent = 'Épreuve ' + state.step + ' · ' + trials[state.step].title;
    if (one) get('mission-title').textContent += ' · ' + (question + 1) + ' sur ' + sequence.length;
    const reference = get('mission-reading-reference');
    reference.hidden = !trials[state.step].reading;
    reference.textContent = 'Au départ · ' + state.initialNm + ' nm     →     À l’arrivée · ' + state.nm + ' nm';
    if (!one) return false;
    const easy = window.echoLevel() === 'guided';
    const messages = [
      'Voici les deux bandes de ton voyage. Compte les cases entre A et B sur chaque ligne. Combien en vois-tu à l’arrivée ?',
      'Regarde la première case après A sur chaque bande. Compare sa largeur au départ et à l’arrivée.',
      'Après l’arrêt, la mesure reste à ' + state.nm + ' nm.\nReste sur cette page. Dans le tableau du modèle 2, compare la première colonne et la dernière.',
      (state.step === 1 ? 'Pour comparer les deux mesures, écris le nombre en nm que tu lis à l’arrivée.'
        : 'Nous avons comparé les cases. Pour choisir le bon appareil, relève maintenant la longueur d’onde à l’arrivée. Écris sa valeur en nm.') + (easy ? ' Mets seulement les chiffres dans la case.' : ''),
      ['','Compare ton idée avec ce que tu as vu. Tu vas choisir la phrase qui décrit à la fois le voyage de la lumière et ce qui se passe entre les crêtes.',
        'Nous devons choisir le bon appareil pour recevoir le signal. Regarde la bande de couleurs avant de faire ton choix.',
        'Il nous manque encore la distance d’Écho. Tu vas choisir comment utiliser les mesures des autres galaxies pour la trouver.'][state.step]
    ];
    const hints = [
      'Pars de A et compte les cases jusqu’à B. Si la dernière est incomplète, choisis la réponse qui le précise.',
      'Sur la bande, tu as compté les cases. Cette fois, imagine que tu en superposes une du départ et une de l’arrivée. Ont-elles la même largeur ?',
      'Compare la première et la dernière colonne. Où le nombre en nm est-il le plus grand ?',
      'Dans la ligne juste au-dessus de la case, lis la valeur après la flèche. Recopie les chiffres seuls.',
      trials[state.step].hint
    ];
    const text = messages[current] + '\n' + (current === 3 ? 'Appuie sur « Vérifier ma réponse ».' : 'Choisis ta réponse, puis vérifie-la.');
    window.echoTutor.guide(state.runId + ':question-' + question, text, 'Voir la question ' + (question + 1),
      question === 0 ? '#mission-title' : '#' + items[current].id, hints[current], 'working', [],
      [items[current].id, 'mission-check']);
    return true;
  }

  function showProof(state) {
    const n = state.step;
    const proof = window.echoProofs()[n - 1];
    const comparison = !prediction || prediction === 'unsure' ? 'Nous avons notre réponse !'
      : prediction === trials[n].expected(state) ? 'Tes mesures confirment ton idée !' : 'Tu avais prévu autre chose. Regarde ce qu’on a obtenu.';
    const result = [
      '',
      'Sans expansion, la lumière avance. L’écart reste à ' + proof.end + ' nm.',
      'L’espace grandit et les crêtes s’écartent. La mesure passe de ' + proof.start + ' à ' + proof.end + ' nm.',
      'Après l’arrêt, la lumière avance encore. L’écart reste à ' + proof.end + ' nm. Le voyage seul ne suffit donc pas à écarter les crêtes.'
    ][n];
    const {passed: transferPassed, open: transferOpen} = window.echoTransferState(n);
    const label = transferPassed ? ['', 'Passer à l’étape 2', 'Découvrir les essais libres', 'Ouvrir le défi d’Écho'][n]
      : n === 1 ? 'Tester un départ en jaune' : 'Vérifier avec un autre cas';
    get('proof-name').textContent = 'Preuve ' + n + ' sur 3 · ' + trials[n].proofTitle;
    get('proof-idea').textContent = window.echoSpanish.text(get('mission-recall')) || comparison;
    get('proof-result').textContent = result;
    get('proof-next').textContent = !transferPassed ? [
      '',
      'Avant de changer de modèle, refais le trajet en pensée. Cette fois, la lumière partira dans le jaune.',
      'Gardons ce modèle en expansion. Pour le prochain signal, il faudra prévoir quel appareil utiliser.',
      'Avant de retrouver Écho, imagine que nous arrêtons l’expansion à un autre moment du voyage.'
    ][n] : [
      '',
      'Gardons cette première mesure. Elle nous servira à vérifier ce qui change si nous refaisons le voyage avec expansion.',
      'Avant le dernier modèle, tu peux tester d’autres couleurs et d’autres distances sans refaire les questions.',
      'Nous avons nos trois preuves. Retrouvons maintenant le signal d’Écho pour voir quel modèle peut nous aider à le comprendre.'
    ][n];
    get('mission-continue').textContent = label;
    // Restoring an open case must not first announce its already completed proof.
    if (transferOpen && !transferPassed) return;
    const next = [
      '',
      'La mesure est restée à ' + proof.end + ' nm. Nous pouvons maintenant comparer ce résultat avec un voyage en expansion.',
      'Nous sommes passés de ' + proof.start + ' à ' + proof.end + ' nm. Tu peux maintenant faire tes propres essais.',
      'Après l’arrêt, la mesure reste à ' + proof.end + ' nm. Utilisons nos trois preuves pour situer Écho.'
    ][n];
    const check = transferPassed ? next : [
      '',
      'Tu as suivi la lumière sans expansion. Imagine maintenant le même trajet avec de la lumière jaune.',
      'Tu as choisi un appareil pour ton signal. Voyons si le même appareil convient pour un autre signal.',
      'Avant de placer Écho sur la carte, utilise ta dernière observation pour prévoir le résultat d’un autre arrêt.'
    ][n];
    window.echoTutor.guide(state.runId + ':proof', comparison + '\n' + check + '\nClique sur « ' + label + ' ».',
      'Voir ma preuve', '#mission-continue', 'Relis le résultat dans le cadre vert. Le bouton sous la conclusion te permet de poursuivre notre enquête.', 'proud');
  }

  window.updateMission = next => {
    const changed = !flight || flight.runId !== next.runId;
    flight = next;
    if (changed) {
      const keep = nextGuess;
      nextGuess = null;
      prepareTrial(Boolean(keep));
      if (restored) applyMission(restored);
      else if (keep) {
        const selected = Array.from(get('mission-guesses').querySelectorAll('input')).find(input => input.value === keep);
        if (selected) { selected.checked = true; recordPrediction(selected); }
      }
      restored = null;
    }
    const first = window.echoFirstVisit(next.step);
    const challenge = window.echoLevel() === 'challenge';
    const preparing = preparation(next, first, challenge);
    if (window.echoExploring()) {
      get('missions').hidden = get('arrival-questions').hidden = get('flight-next').hidden = true;
      get('experiment').classList.remove('mission-completed');
      get('settings').classList.remove('mission-completed');
      window.echoTutor.guide('explore', 'À toi de jouer ! Change la couleur ou la distance, puis clique sur « Lire ». Tu peux comparer tes voyages dans le tableau.\nQuand tu veux, clique sur « Passer à l’étape 3 ».',
        'Changer mes réglages', '#initial-color', 'Garde la même couleur et essaie deux distances. Clique sur « Comparer mes voyages » pour voir les mesures à l’arrivée.', 'pleased', [], ['settings', 'experiment']);
      return;
    }
    const gate = nextObservation(next);
    const passed = next.stagePassed;
    const muted = !window.isEchoFreeMode();
    for (const [id, complete] of [
      ['mission-context', contextRead],
      ['prediction', Boolean(prediction)],
      ['settings', gate?.target !== '#initial-distance' && !next.atStart],
      ['stage-instructions', drawingsRead],
      ['missions', passed],
      ['experiment', passed || (next.arrived && !gate)]
    ]) get(id).classList.toggle('mission-completed', muted && complete);
    const task = gate || {text: 'Le voyage est terminé. Réponds aux questions.', link: 'Aller aux questions', target: '#mission-title'};
    get('mission-observe').querySelector('span').textContent = task.text;
    get('flight-next').hidden = !next.arrived || passed || (!window.isEchoFreeMode() && !arrivalObserved);
    for (const link of [get('guide-action'), get('mission-explain-link')]) {
      link.textContent = task.link;
      link.href = task.target;
    }
    get('missions').hidden = Boolean(gate);
    get('mission-task').hidden = true;
    get('mission-proof-card').hidden = !passed;
    get('mission-evidence').hidden = Boolean(gate) || !next.arrived;
    get('arrival-questions').hidden = get('mission-evidence').hidden;
    if (preparing) return;
    const guidedQuestions = !gate && next.arrived && showQuestions(next, first, challenge);
    if (passed) showProof(next);
    else if (!guidedQuestions) window.echoTutor.flight(next, task);
  };

  get('mission-continue').addEventListener('click', () => window.continueEchoGame());
  get('mission-evidence').addEventListener('input', () => window.echoAnswers.clear(get('mission-feedback')));
  get('mission-evidence').addEventListener('submit', event => {
    event.preventDefault();
    if (!flight.arrived || flight.stagePassed || nextObservation(flight)) return;
    const trial = trials[flight.step];
    const feedback = get('mission-feedback');
    const form = event.currentTarget;
    function showHint(text, target, label, name) {
      feedback.dataset.tutorTarget = target || '';
      feedback.dataset.tutorLabel = label || '';
      const input = name === 'mission-nm' ? get(name) : form.querySelector('[name="' + name + '"]:checked');
      window.echoAnswers.wrong(feedback, text, input);
      input?.focus({preventScroll: true});
    }
    const answers = new FormData(event.currentTarget);
    if (answers.has('mission-cell-count') && answers.get('mission-cell-count') !== 'more') {
      showHint('Tu as peut-être gardé le nombre de départ. Compte les cases entre A et B sur le dessin de l’arrivée.', '#space-figure', 'Revoir les cases entre A et B', 'mission-cell-count');
      return;
    }
    if (answers.has('mission-cell-width') && answers.get('mission-cell-width') !== 'same') {
      showHint('Regarde une seule case. Compare sa largeur au départ et à l’arrivée.', '#space-figure', 'Revoir les cases entre A et B', 'mission-cell-width');
      return;
    }
    if (!get('mission-nm').disabled && get('mission-nm').valueAsNumber !== flight.nm) {
      showHint('Vérifie que tu as pris la mesure à l’arrivée. Elle apparaît à côté de « Les deux crêtes ». Recopie le nombre sans les lettres nm.', '#reading', 'Revoir la mesure en nm', 'mission-nm');
      return;
    }
    if (answers.has('relation') && answers.get('relation') !== 'far') {
      showHint('Compare les deux essais. Regarde la distance au départ et la mesure en nm à l’arrivée.', '#relation-help', 'Comparer les deux essais', 'relation');
      return;
    }
    if (answers.has('mission-proof') && answers.get('mission-proof') !== trial.answer(flight)) {
      showHint(trial.hint, trial.tutorTarget, trial.tutorLabel, 'mission-proof');
      return;
    }
    window.echoAnswers.clear(feedback);
    if (window.echoFirstVisit(flight.step) && window.echoLevel() !== 'challenge' && question + 1 < sequences[flight.step].length) {
      const answered = items[sequences[flight.step][question]];
      question++;
      updateControls();
      const result = answered.querySelector('.answer-valid');
      window.echoReveal(result);
      window.echoAnswers.celebrate(result);
      return;
    }
    window.passEchoStage(flight.step);
  });
})();
