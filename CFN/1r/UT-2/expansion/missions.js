(() => {
  const get = id => document.getElementById(id);
  let flight;
  let prediction = null;

  const trials = {
    1: {
      title: 'Contrôler le spectromètre',
      scene: 'Le spectromètre mesure la longueur d’onde de la lumière. Avant d’estimer la distance d’Écho, vérifie cet instrument avec un signal connu.',
      forecast: 'Sans expansion, quelle mesure attends-tu à l’arrivée ?',
      predictions: [['smaller', 'Une valeur plus petite'], ['same', 'La même valeur'], ['larger', 'Une valeur plus grande']],
      expected: () => 'same',
      observe: 'Suis les deux crêtes jusqu’à la réception du signal.',
      reading: 'Mesure du signal reçu (nm)',
      question: 'Quelle observation explique ta mesure ?',
      options: [
        ['motionless', 'Les crêtes sont restées près de la source.'],
        ['stationary-gap', 'Les crêtes ont avancé en gardant le même écart.'],
        ['stretch', 'Le trajet a suffi à écarter les deux crêtes.']
      ],
      answer: () => 'stationary-gap',
      hint: 'Suis le rond et le losange. Compare leur écart au départ et à l’arrivée.',
      next: 'Valider le contrôle et passer à l’étape 2',
      report: state => `Signal de référence vérifié à ${state.nm} nm. Les crêtes ont avancé en gardant le même écart.`
    },
    2: {
      title: 'Choisir le détecteur',
      scene: 'L’équipe prépare deux récepteurs pour Écho. Un signal d’essai voyage dans un espace en expansion.',
      forecast: 'Quel appareil détectera le signal à l’arrivée ?',
      predictions: [['visible', 'La caméra visible'], ['infrared', 'Le capteur infrarouge']],
      expected: state => state.infrared ? 'infrared' : 'visible',
      observe: 'À l’arrivée, repère dans les deux dessins ce qui s’est agrandi.',
      reading: 'Longueur d’onde reçue après expansion (nm)',
      question: 'Quel réglage convient à cette mesure ?',
      options: [
        ['emission', 'Garder le récepteur réglé uniquement sur la longueur d’onde de départ.'],
        ['visible', 'Activer la caméra visible. Le signal a changé de couleur et reste visible.'],
        ['infrared', 'Activer le capteur infrarouge. Le signal a dépassé la limite du rouge.']
      ],
      answer: state => state.infrared ? 'infrared' : 'visible',
      hint: 'Repère la mesure d’arrivée sur le spectre. De quel côté de la limite de 700 nm se trouve-t-elle ?',
      next: 'Valider le détecteur et passer à l’étape 3',
      report: state => `Détecteur réglé pour le signal reçu à ${state.nm} nm dans ${state.infrared ? 'l’infrarouge' : 'le visible'}. La source avait émis à ${state.initialNm} nm.`
    },
    3: {
      title: 'Préparer l’estimation de distance',
      scene: 'Le laboratoire veut savoir si le simple passage du temps suffit à décaler le signal d’Écho.',
      forecast: 'Si l’expansion s’arrête, quelle mesure attends-tu à l’arrivée ?',
      predictions: [['initial', 'La valeur de départ'], ['frozen', 'La valeur au moment de l’arrêt'], ['larger', 'Une valeur encore plus grande']],
      expected: () => 'frozen',
      observe: 'Arrête l’expansion, puis compare les mesures à l’arrêt et à l’arrivée.',
      vocabulary: 'Une raie est une marque à une longueur d’onde précise dans un spectre.',
      question: 'Après ce test, comment estimer la distance d’Écho ?',
      options: [
        ['clock', 'Chronométrer le trajet de la lumière sur l’écran.'],
        ['number', 'Lire la distance directement sur la mesure en nanomètres.'],
        ['calibration', 'Comparer le décalage de la même raie à celui de galaxies de distance connue.']
      ],
      answer: () => 'calibration',
      hint: 'Les nanomètres mesurent l’écart entre les crêtes. Pour relier le décalage à une distance, cherche des points de comparaison.',
      next: 'Valider la méthode et ouvrir le dossier Écho',
      report: state => `Méthode validée. De l’arrêt à l’arrivée, le signal a gardé une longueur d’onde de ${state.nm} nm.`
    }
  };

  get('prediction').innerHTML = `
    <details id="mission-prediction">
      <summary>Je prévois <span>· facultatif</span></summary>
      <fieldset><legend id="mission-question"></legend>
        <div class="mission-choices" id="mission-guesses"></div>
      </fieldset>
    </details>
    <p id="mission-observe"><strong>J’observe</strong> <span></span> <a href="#mission-title" id="mission-explain-link" hidden>Passer à l’épreuve ↓</a></p>`;
  get('missions').innerHTML = `
    <h2 id="mission-title" tabindex="-1"></h2>
    <p id="mission-task"><span></span> <a id="mission-task-link" href="#toggle"></a></p>
    <form id="mission-evidence" hidden>
      <p id="mission-recall"></p>
      <div id="mission-reading"><label id="mission-nm-label" for="mission-nm"></label>
        <input type="number" inputmode="numeric" id="mission-nm" min="1" max="1500" step="1" required>
      </div>
      <p id="mission-vocabulary" hidden></p>
      <fieldset><legend id="evidence-question"></legend>
        <div class="mission-choices" id="evidence-choices"></div>
      </fieldset>
      <button type="submit" id="mission-check"></button>
    </form>
    <p id="mission-feedback" role="status"></p>
    <button type="button" id="mission-continue" hidden>Reprendre l’enquête</button>`;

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
    get('mission-prediction').querySelector('summary span').textContent = '· facultatif';
    get('mission-scene').textContent = trial.scene;
    get('mission-question').textContent = trial.forecast;
    setOptions('mission-guesses', 'mission-guess', trial.predictions);
    get('mission-title').textContent = `Épreuve ${flight.step} · ${trial.title}`;
    get('mission-nm').value = '';
    get('mission-nm').disabled = !trial.reading;
    get('mission-reading').hidden = !trial.reading;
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
      if (state.step === 3 && !state.frozen) return {
        text: 'Teste la méthode en arrêtant seulement l’expansion.', link: 'Arrêter l’expansion dans le simulateur', target: '#freeze'
      };
      return {text: state.playing ? 'Suis le signal jusqu’à sa réception pour ouvrir l’épreuve.' : 'Lance le voyage. L’épreuve s’ouvre à la réception du signal.', link: 'Suivre le voyage', target: '#toggle'};
    }
    if (state.step === 2 && !state.pointsFound) return {
      text: 'Identifie les deux écarts qui ont grandi. Choisis-les sur les dessins.', link: 'Examiner les deux dessins', target: '#space-figure'
    };
    if (state.step === 3 && !state.stopReviewed) return {
      text: 'Compare les trois mesures du voyage. Réponds aux deux questions du relevé.', link: 'Examiner le relevé', target: '#stop-prompt'
    };
    return null;
  }

  get('mission-guesses').addEventListener('change', event => {
    if (!flight.canPredict) return;
    prediction = event.target.value;
    get('mission-prediction').querySelector('summary span').textContent = '· enregistrée';
    get('mission-recall').textContent = 'Ma prévision : ' + event.target.closest('label').textContent;
  });

  window.updateMission = next => {
    const changed = !flight || flight.runId !== next.runId || flight.step !== next.step || flight.initialNm !== next.initialNm;
    flight = next;
    if (changed) prepareTrial();
    const gate = nextObservation(next);
    const passed = next.stagePassed;
    const pre = get('mission-prediction');
    pre.hidden = !next.canPredict;
    if (pre.hidden) pre.open = false;
    get('mission-observe').querySelector('span').textContent = trials[next.step].observe;
    get('mission-explain-link').hidden = !next.arrived;
    get('mission-task').hidden = !gate && !passed;
    get('mission-task-link').hidden = !gate;
    get('mission-continue').hidden = !passed;
    get('mission-evidence').hidden = Boolean(gate) || passed;
    if (gate) {
      get('mission-task').querySelector('span').textContent = gate.text;
      get('mission-task-link').textContent = gate.link;
      get('mission-task-link').href = gate.target;
    } else if (passed) {
      get('mission-task').querySelector('span').textContent = 'Cette épreuve est validée. Tu peux refaire le voyage ou reprendre l’enquête.';
    }
  };

  get('mission-continue').addEventListener('click', () => window.continueEchoGame());
  get('mission-evidence').addEventListener('submit', event => {
    event.preventDefault();
    if (!flight.arrived || flight.stagePassed || nextObservation(flight)) return;
    const trial = trials[flight.step];
    const feedback = get('mission-feedback');
    if (trial.reading && get('mission-nm').valueAsNumber !== flight.nm) {
      feedback.textContent = 'Relis la mesure à l’arrivée, puis corrige la valeur en nanomètres.';
      get('mission-nm').focus();
      return;
    }
    if (new FormData(event.currentTarget).get('mission-proof') !== trial.answer(flight)) {
      feedback.textContent = trial.hint;
      return;
    }
    const revised = prediction !== null && prediction !== trial.expected(flight);
    const message = trial.report(flight);
    window.passEchoStage(flight.step, {revised, message});
  });
})();
