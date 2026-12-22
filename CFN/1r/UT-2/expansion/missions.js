(() => {
  const get = id => document.getElementById(id);
  let flight;
  let prediction = null;
  let observed = false;
  let question = 0;
  let restored = null;
  let nextGuess = null;
  window.keepEchoPrediction = () => { nextGuess = prediction; };

  const trials = {
    1: {
      title: 'Mesurer la longueur d’onde',
      scene: 'Dans ce premier modèle, la distance entre les galaxies reste la même. Tu pourras comparer cet essai avec le suivant.',
      inquiry: 'Le voyage seul peut-il changer la distance entre deux crêtes ?',
      forecast: 'Pendant le voyage, que va faire l’écart entre les crêtes ?',
      predictions: [['larger', 'Il va grandir.'], ['smaller', 'Il va diminuer.'], ['same', 'Il va rester le même.']],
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
      forecast: 'Cette fois, que va faire l’écart entre les crêtes ?',
      predictions: [['larger', 'Il va grandir.'], ['smaller', 'Il va diminuer.'], ['same', 'Il va rester le même.']],
      expected: () => 'larger',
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
      tutorTarget: '#arrival-band',
      tutorLabel: 'Voir la bande de couleurs',
      next: 'Vérifier ma réponse'
    },
    3: {
      title: 'Chercher la distance d’Écho',
      scene: 'Dans ce troisième modèle, tu peux arrêter l’expansion pendant le voyage.',
      inquiry: 'Que fait la lumière après l’arrêt de l’expansion ?',
      forecast: 'Après l’arrêt de l’expansion, que va faire l’écart entre les crêtes ?',
      predictions: [['initial', 'Il va revenir à sa valeur de départ.'], ['frozen', 'Il va rester comme à l’arrêt.'], ['larger', 'Il va encore grandir.']],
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
      <ol class="instruction-points" id="mission-questions">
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
        <li id="mission-last">
          <div id="arrival-band" hidden>
            <p id="arrival-wavelength"></p>
            <div class="band"><span id="arrival-pointer"></span></div>
            <div class="spectrum-labels"><span>400 nm</span><span>700 nm</span><span>1 000 nm</span></div>
            <div class="spectrum-regions"><span>Lumière visible</span><span>Infrarouge</span></div>
          </div>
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
    <section id="mission-proof-card" hidden tabindex="-1">
      <h3 id="proof-name"></h3>
      <p id="proof-idea"></p>
      <p id="proof-result"></p>
      <button type="button" id="mission-continue">Continuer le jeu</button>
    </section>`;
  const items = Array.from(get('mission-questions').children);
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

  function prepareTrial() {
    const trial = trials[flight.step];
    prediction = null;
    observed = false;
    question = 0;
    get('mission-prediction').open = window.echoFirstVisit(flight.step) && window.echoLevel() === 'challenge';
    get('mission-prediction').querySelector('summary').firstChild.nodeValue = flight.step === 3 ? 'Mon idée avant l’arrêt ' : 'Mon idée avant le voyage ';
    get('mission-prediction').querySelector('summary span').textContent = window.echoFirstVisit(flight.step) ? '· Choisis une idée' : '(si tu veux)';
    get('mission-scene').textContent = trial.scene;
    get('mission-inquiry').textContent = trial.inquiry;
    get('mission-question').textContent = trial.forecast;
    setOptions('mission-guesses', 'mission-guess', [...trial.predictions, ['unsure', 'Je ne sais pas encore.']]);
    get('mission-title').textContent = `Épreuve ${flight.step} · ${trial.title}`;
    get('mission-evidence').reset();
    if (flight.step === 2) {
      const initialCells = 2 * flight.initialDistance / referenceDistance;
      const finalCells = initialCells * expansionFactor ** (flight.initialDistance / referenceDistance);
      const before = describeSpaceCells(initialCells);
      get('cell-count-question').textContent = 'Au départ, tu vois ' + before + ' entre A et B. Que vois-tu à l’arrivée ?';
      get('cell-before').textContent = before + '.';
      get('cell-after').textContent = describeSpaceCells(finalCells) + '.';
    }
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

  window.echoMissionSnapshot = () => ({
    guess: prediction,
    observed, question,
    expanded: get('mission-prediction').open,
    vocabularyOpen: get('mission-vocabulary').querySelector('details').open,
    reading: get('mission-nm').value,
    answers: Array.from(get('mission-evidence').querySelectorAll('input[type="radio"]:checked'), input => [input.name, input.value]),
    feedback: get('mission-feedback').textContent,
    feedbackTarget: get('mission-feedback').dataset.tutorTarget,
    feedbackLabel: get('mission-feedback').dataset.tutorLabel
  });
  window.restoreEchoMission = saved => {
    restored = saved;
  };
  function applyMission(saved) {
    if (!saved) return;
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
    get('mission-feedback').textContent = typeof saved.feedback === 'string' ? saved.feedback.slice(0, 1600) : '';
    get('mission-feedback').dataset.tutorTarget = ['#reading', '#space-figure', '#wave-figure', '#relation-help', '#stop-record', '#arrival-band'].includes(saved.feedbackTarget) ? saved.feedbackTarget : '';
    get('mission-feedback').dataset.tutorLabel = typeof saved.feedbackLabel === 'string' ? saved.feedbackLabel.slice(0, 100) : '';
  }

  function preparation(state, first, challenge) {
    const n = state.step;
    const needsIdea = first && state.atStart && !prediction;
    const inspect = first && state.atStart && !needsIdea && !observed && !challenge;
    const show = !needsIdea;
    const experiment = get('experiment');
    const appearing = experiment.hidden && show;
    experiment.hidden = get('settings').hidden = get('stage-instructions').hidden = !show;
    get('scenario').hidden = !show || n !== 3;
    get('prediction').hidden = !state.atStart && !prediction;
    get('mission-prediction').querySelector('fieldset').disabled = !state.atStart;
    if (!state.atStart && get('mission-prediction').open) get('mission-prediction').open = false;
    get('mark-reading').disabled = !inspect || n === 2;
    if (inspect && n === 2) get('point-space').hidden = false;
    get('flight-controls').hidden = needsIdea || inspect;
    get('restart').hidden = first && state.atStart;
    get('freeze').hidden = n !== 3 || (first && state.atStart);
    get('flight-hint').hidden = !first || !state.atStart || needsIdea;
    get('flight-hint').textContent = inspect
      ? n === 2 ? 'Compte les cases. Clique entre A et B.' : 'Clique sur le nombre en nm à côté de « Les deux crêtes ».'
      : n === 3 ? 'Appuie sur « Lire ». Tu pourras arrêter l’expansion.' : 'Appuie sur « Lire » et observe les deux dessins.';
    if (appearing) resize();
    if (!first || !state.atStart) return false;
    const easy = window.echoLevel() === 'guided';
    const key = state.runId + ':';
    if (needsIdea) {
      const prompts = [
        '',
        'Salut, c’est Piu ! Ta partie se garde toute seule dans ce navigateur.\nSans expansion, le voyage suffit-il à changer la lumière ?',
        'Sans expansion, l’écart est resté le même. Cette fois, l’espace grandit. Et les crêtes ?',
        'Les crêtes se sont écartées. Est-ce le voyage ou l’expansion ? On va arrêter l’expansion pour le vérifier.'
      ];
      const instruction = challenge ? 'Choisis ta prédiction.' : easy ? 'Ouvre « Mon idée ». Tu peux dire « Je ne sais pas encore ».' : 'Ouvre « Mon idée ». Choisis une réponse.';
      window.echoTutor.guide(key + 'predict', prompts[n] + '\n' + instruction,
        'Voir les choix', '#mission-guesses', 'Donne ton avis. Tu peux choisir « Je ne sais pas encore ». Tu vérifieras après le voyage.', n === 1 ? 'hello' : 'thinking');
    } else if (inspect) {
      const note = n === 2
        ? 'Compte les cases entre A et B.' + (easy ? ' Lis « Entre A et B » sous le dessin.' : '') + '\nClique sur la bande entre A et B.'
        : (n === 3 ? 'La lumière est déjà en route.' : easy ? 'Le rond et le losange marquent deux crêtes.' : 'Tu peux garder les réglages de départ.') +
          '\nClique sur le nombre en nm à côté de « Les deux crêtes ».';
      window.echoTutor.guide(key + 'inspect', note, n === 2 ? 'Repérer A et B' : 'Repérer la mesure',
        n === 2 ? '#point-space' : '#mark-reading', n === 2 ? 'Clique dans le rectangle en pointillés entre les deux repères.' : 'Regarde sous les galaxies. Clique sur le grand nombre violet.');
    } else {
      const observation = n === 3 ? 'Appuie sur « Lire ».\nArrête ensuite l’expansion. Observe la lumière et les crêtes.'
        : n === 2 ? (challenge ? 'Compare deux voyages. Garde la même couleur et change la distance pour le second.\nAppuie sur « Lire ».' :
          'Appuie sur « Lire ».\nÀ l’arrivée, compte encore les cases entre A et B.')
        : 'Au départ, tu lis ' + state.nm + ' nm.\nAppuie sur « Lire ». Regarde si le nombre change.';
      window.echoTutor.guide(key + 'launch', observation, 'Aller au bouton « Lire »', '#toggle', observation, 'pleased');
    }
    return true;
  }

  function showQuestions(state, first, challenge) {
    const sequence = sequences[state.step];
    const one = first && !challenge;
    const current = sequence[question];
    for (const [i, item] of items.entries()) {
      const index = sequence.indexOf(i);
      item.hidden = index < 0 || (one && index > question);
      item.classList.toggle('answered', one && index >= 0 && index < question);
      item.querySelector('fieldset, input').disabled = item.hidden || state.stagePassed || (one && index < question);
    }
    get('arrival-band').hidden = state.step !== 2;
    if (state.step === 2) {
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
      'Combien de cases vois-tu maintenant entre A et B ?',
      'Regarde une seule case. Sa largeur a-t-elle changé ?',
      'Après l’arrêt, la lumière avance. L’écart reste à ' + state.nm + ' nm.\nCompare les lignes du tableau. Même couleur au départ. Que change la distance ?',
      'Écris le nombre en nm à l’arrivée. ' + (easy ? 'Écris seulement les chiffres.' : 'Compare avec le départ.'),
      ['','Compare ton idée et les deux dessins. Que font la lumière et les crêtes ?',
        'Regarde la bande de couleurs. Quel appareil peut voir cette lumière ?',
        'Les nm mesurent l’écart entre les crêtes. Comment trouver la distance d’Écho en années-lumière ?'][state.step]
    ];
    const hints = [
      'Compte les cases de A à B. Il peut rester une partie de case.',
      'La bande est plus longue. Compare la largeur d’une seule case.',
      'Compare la première et la dernière colonne. Où le nombre en nm est-il le plus grand ?',
      'Lis le nombre à côté de « Les deux crêtes ». Écris les chiffres seuls.',
      trials[state.step].hint
    ];
    const text = messages[current] + '\n' + (current === 3 ? 'Appuie sur « Vérifier ma réponse ».' : 'Choisis une réponse et vérifie.');
    window.echoTutor.guide(state.runId + ':question-' + question, text, 'Voir la question ' + (question + 1),
      question === 0 ? '#mission-title' : '#' + items[current].id, hints[current]);
    return true;
  }

  function showProof(state) {
    const n = state.step;
    const proof = window.echoProofs()[n - 1];
    const comparison = !prediction || prediction === 'unsure' ? 'Voici ce que tu as découvert.'
      : prediction === trials[n].expected(state) ? 'Ton idée était juste.' : 'Tu avais une autre idée. Compare avec ta mesure.';
    const result = [
      '',
      'Sans expansion, la lumière avance. L’écart reste à ' + proof.end + ' nm.',
      'L’espace grandit et les crêtes s’écartent. La mesure passe de ' + proof.start + ' à ' + proof.end + ' nm.',
      'Après l’arrêt, la lumière avance encore. L’écart reste à ' + proof.end + ' nm. Le voyage seul ne suffit pas.'
    ][n];
    const label = n === 3 ? 'Ouvrir le défi d’Écho' : 'Passer à l’étape ' + (n + 1);
    get('proof-name').textContent = 'Preuve ' + n + ' sur 3 · ' + trials[n].inquiry;
    get('proof-idea').textContent = get('mission-recall').textContent || comparison;
    get('proof-result').textContent = result;
    get('mission-continue').textContent = label;
    window.echoTutor.guide(state.runId + ':proof', comparison + '\n' + result + '\nClique sur « ' + label + ' ».',
      'Voir ma preuve', '#mission-continue', 'Ta preuve est dans le dossier. Utilise le bouton sous la conclusion.', 'proud');
  }

  window.updateMission = next => {
    const changed = !flight || flight.runId !== next.runId;
    flight = next;
    if (changed) {
      const keep = nextGuess;
      nextGuess = null;
      prepareTrial();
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
    const gate = nextObservation(next);
    const passed = next.stagePassed;
    const task = gate || {text: 'Le voyage est terminé. Réponds aux questions.', link: 'Aller aux questions', target: '#mission-title'};
    get('mission-observe').querySelector('span').textContent = task.text;
    get('flight-next').hidden = !next.arrived || passed;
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
    if (answers.has('mission-cell-count') && answers.get('mission-cell-count') !== 'more') {
      showHint('Repars du point A. Compte chaque case jusqu’au point B.', '#space-figure', 'Revoir les cases entre A et B');
      return;
    }
    if (answers.has('mission-cell-width') && answers.get('mission-cell-width') !== 'same') {
      showHint('Regarde une seule case. Compare sa largeur au départ et à l’arrivée.', '#space-figure', 'Revoir les cases entre A et B');
      return;
    }
    if (!get('mission-nm').disabled && get('mission-nm').valueAsNumber !== flight.nm) {
      showHint('Regarde le nombre en nm près de « Les deux crêtes ». Écris seulement le nombre.', '#reading', 'Revoir la mesure en nm');
      get('mission-nm').focus();
      return;
    }
    if (answers.has('relation') && answers.get('relation') !== 'far') {
      showHint('Compare les deux essais. Regarde la distance au départ et la mesure en nm à l’arrivée.', '#relation-help', 'Comparer les deux essais');
      return;
    }
    if (answers.has('mission-proof') && answers.get('mission-proof') !== trial.answer(flight)) {
      showHint(trial.hint, trial.tutorTarget, trial.tutorLabel);
      return;
    }
    feedback.textContent = '';
    if (window.echoFirstVisit(flight.step) && window.echoLevel() !== 'challenge' && question + 1 < sequences[flight.step].length) {
      question++;
      updateControls();
      window.echoReveal(items[sequences[flight.step][question]]);
      return;
    }
    window.passEchoStage(flight.step);
  });
})();
