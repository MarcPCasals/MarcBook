(() => {
  const find = id => document.getElementById(id);
  const completed = new Map();
  const observed = new Set();
  let flight;
  let mission;
  let guess = null;
  let attemptSolved = false;
  let inverseNeedsRevision = false;

  // Each prediction has an observation that can test it at the end of the trip.
  function missionFor({step, initialNm}) {
    if (step === 1) return {
      title: 'Comparer deux sondes',
      scene: `Dans un espace sans expansion, une sonde mesure ${initialNm} nm. Une seconde sonde reçoit le signal plus loin.`,
      question: 'Quelle longueur d’onde mesurera la seconde sonde ?',
      guesses: [`Moins de ${initialNm} nm`, `${initialNm} nm`, `Plus de ${initialNm} nm`],
      correctGuess: () => 1,
      observe: 'Suis le rond et le losange pendant leur voyage.',
      evidenceQuestion: 'Quelle observation explique la mesure de la seconde sonde ?',
      evidence: ({nm}) => [
        `Les deux crêtes ont avancé. Leur écart est passé de ${initialNm} nm à ${nm} nm : il est resté le même.`,
        'Les deux crêtes sont restées près de la première sonde.',
        'Les crêtes se sont écartées pendant leur voyage.'
      ],
      correctEvidence: () => 0,
      hint: 'Compare la position des crêtes, puis leur écart au départ et à l’arrivée.',
      explain: ({nm}) => `La seconde sonde reçoit le signal à ${nm} nm. Sans expansion, la lumière avance en gardant sa longueur d’onde.`
    };
    if (step === 2) return {
      title: 'Préparer une observation',
      scene: `Une galaxie émet une lumière de ${initialNm} nm. Pendant le voyage, la distance entre les galaxies est multipliée par 1,5.`,
      question: 'Que détectera un appareil sensible uniquement à la lumière visible ?',
      guesses: ['Aucun signal de cette source.', 'Un signal de même couleur qu’au départ.', 'Un signal visible décalé vers le rouge.'],
      correctGuess: ({infrared}) => infrared ? 0 : 2,
      observe: 'Repère la mesure d’arrivée sur le spectre.',
      evidenceQuestion: 'Que montre la mesure d’arrivée sur le spectre ?',
      evidence: ({nm}) => [
        `À ${nm} nm, le signal garde sa couleur de départ.`,
        `À ${nm} nm, le signal se trouve dans l’infrarouge.`,
        `À ${nm} nm, le signal est décalé vers le rouge et reste visible.`
      ],
      correctEvidence: ({infrared}) => infrared ? 1 : 2,
      hint: 'Regarde de quel côté de la limite entre lumière visible et infrarouge se trouve le curseur.',
      explain: ({nm, infrared}) => infrared
        ? `Le signal arrive à ${nm} nm. Seul un appareil sensible à l’infrarouge pourra le détecter ici.`
        : `Le signal arrive à ${nm} nm. L’appareil sensible à la lumière visible pourra le détecter.`
    };
    return {
      title: 'Guider un télescope lointain',
      scene: 'Un télescope reçoit la lumière bien après l’arrêt de l’expansion.',
      question: 'Sur quelle longueur d’onde faut-il régler le télescope ?',
      guesses: ['Celle du départ', 'Celle mesurée au moment de l’arrêt', 'Une longueur d’onde encore plus grande'],
      correctGuess: () => 1,
      observe: 'Compare la longueur d’onde à l’arrêt de l’expansion et à l’arrivée.',
      evidenceQuestion: 'Quelle observation te permet de régler le télescope ?',
      evidence: ({nm}) => [
        `À l’arrivée, la lumière a retrouvé sa valeur de départ de ${initialNm} nm.`,
        `Le signal a continué d’avancer. On mesure ${nm} nm à l’arrêt de l’expansion et à l’arrivée.`,
        'La longueur d’onde a continué d’augmenter après l’arrêt de l’expansion.'
      ],
      correctEvidence: () => 1,
      hint: 'Relis les mesures au moment de l’arrêt et à l’arrivée.',
      explain: ({nm}) => `Le télescope doit être réglé sur ${nm} nm. Une fois l’expansion arrêtée, les crêtes avancent en gardant le même écart.`
    };
  }

  find('prediction').innerHTML = `
    <details id="mission-prediction">
      <summary>Je prévois <span>· facultatif</span></summary>
      <p id="mission-scene"></p>
      <fieldset><legend id="mission-question"></legend>
        <div class="mission-choices" id="mission-guesses"></div>
      </fieldset>
    </details>
    <p id="mission-observe"><strong>J’observe</strong> <span></span> <a href="#mission-title" id="mission-explain-link" hidden>J’explique ↓</a></p>`;
  find('missions').innerHTML = `
    <div class="mission-heading">
      <h2>Carnet de missions</h2><span id="mission-progress"></span>
    </div>
    <h3 id="mission-title" tabindex="-1"></h3>
    <p id="mission-not-yet">Termine le voyage pour expliquer ton observation. <a href="#toggle">Revenir à la simulation</a></p>
    <form id="mission-evidence" hidden>
      <p id="mission-recall"></p>
      <fieldset><legend id="evidence-question"></legend>
        <div class="mission-choices" id="evidence-choices"></div>
      </fieldset>
      <button type="submit" id="mission-check">Vérifier mon explication</button>
    </form>
    <p id="mission-feedback" role="status"></p>
    <a id="mission-final-link" href="#inverse" hidden>Relever le défi final ↓</a>
    <details id="inverse">
      <summary>Défi final · Le message du télescope</summary>
      <p>Un télescope reçoit une lumière rouge de <strong>675 nm</strong>. Pendant tout le voyage, l’espace s’est agrandi. Les distances ont été multipliées par 1,5.</p>
      <form id="inverse-form">
        <label>La galaxie a-t-elle forcément émis du rouge ?
          <select id="inverse-conclusion" required><option value="">Choisir</option><option value="oui">Oui</option><option value="non">Non</option></select>
        </label>
        <p>Trouve un voyage qui justifie ta réponse. <a href="#initial-color">Tester un voyage</a></p>
        <fieldset>
          <legend>Les mesures de mon voyage</legend>
          <div class="inverse-fields">
            <label>Voyage <select id="inverse-step" required>
              <option value="">Choisir</option><option value="1">Sans expansion</option><option value="2">Avec expansion</option><option value="3">Avec arrêt de l’expansion</option>
            </select></label>
            <label>À l’émission (nm) <input id="inverse-start" type="number" inputmode="numeric" min="1" step="1" required></label>
            <label>À l’arrivée (nm) <input id="inverse-end" type="number" inputmode="numeric" min="1" step="1" required></label>
          </div>
        </fieldset>
        <button type="submit">Vérifier ma preuve</button>
      </form>
      <p id="inverse-feedback" role="status"></p>
    </details>`;

  function addChoices(container, name, choices) {
    container.replaceChildren();
    choices.forEach((text, index) => {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = name;
      radio.value = index;
      radio.required = name === 'mission-evidence';
      label.append(radio, document.createTextNode(text));
      container.append(label);
    });
  }

  function updateProgress() {
    const count = completed.get(flight.initialNm)?.size || 0;
    find('mission-progress').textContent = `${count} mission${count === 1 ? ' réussie' : 's réussies'} sur 3 · Départ à ${flight.initialNm} nm`;
  }

  function resetAttempt() {
    mission = missionFor(flight);
    guess = null;
    attemptSolved = false;
    find('mission-prediction').open = false;
    find('mission-title').textContent = `J’explique · Mission ${flight.step} · ${mission.title}`;
    find('mission-scene').textContent = mission.scene;
    find('mission-question').textContent = mission.question;
    addChoices(find('mission-guesses'), 'mission-guess', mission.guesses);
    find('mission-feedback').textContent = '';
    find('mission-feedback').classList.remove('mission-success');
    find('mission-evidence').querySelector('fieldset').disabled = false;
    find('mission-check').hidden = false;
  }

  find('mission-guesses').addEventListener('change', event => {
    if (!flight.canPredict) return;
    guess = Number(event.target.value);
    find('mission-prediction').querySelector('summary span').textContent = '· prévision enregistrée';
  });

  function journeyKey(step, start, end) {
    return [step, start, end].join('/');
  }

  window.updateMission = next => {
    const newRun = !flight || next.step !== flight.step || next.initialNm !== flight.initialNm
      || next.runId !== flight.runId || (flight.arrived && !next.arrived);
    const newlyArrived = next.arrived && (newRun || !flight.arrived);
    flight = next;
    if (newRun) resetAttempt();
    const pre = find('mission-prediction');
    pre.hidden = !next.canPredict;
    if (pre.hidden) pre.open = false;
    pre.querySelector('summary span').textContent = guess === null ? '· facultatif' : '· prévision enregistrée';
    find('mission-observe').querySelector('span').textContent = mission.observe;
    find('mission-explain-link').hidden = !next.arrived;
    find('mission-final-link').hidden = !(next.step === 3 && next.arrived);
    find('mission-not-yet').hidden = next.arrived;
    find('mission-evidence').hidden = !next.arrived;
    if (newlyArrived) {
      observed.add(journeyKey(next.step, next.initialNm, next.nm));
      find('mission-recall').textContent = guess === null ? '' : 'Ma prévision : ' + mission.guesses[guess];
      find('evidence-question').textContent = mission.evidenceQuestion;
      addChoices(find('evidence-choices'), 'mission-evidence', mission.evidence(next));
    }
    updateProgress();
  };

  find('mission-evidence').addEventListener('submit', event => {
    event.preventDefault();
    if (!flight.arrived || attemptSolved) return;
    const selected = find('evidence-choices').querySelector('input:checked');
    if (!selected) return;
    const feedback = find('mission-feedback');
    if (Number(selected.value) !== mission.correctEvidence(flight)) {
      feedback.textContent = mission.hint + ' Tu peux revoir ton explication.';
      return;
    }
    attemptSolved = true;
    if (!completed.has(flight.initialNm)) completed.set(flight.initialNm, new Set());
    completed.get(flight.initialNm).add(flight.step);
    const revised = guess !== null && guess !== mission.correctGuess(flight);
    feedback.textContent = (revised ? 'Mission réussie. Ton observation t’a permis de réviser ta prévision. ' : 'Mission réussie. ') + mission.explain(flight);
    feedback.classList.add('mission-success');
    find('mission-evidence').querySelector('fieldset').disabled = true;
    find('mission-check').hidden = true;
    updateProgress();
  });

  find('mission-final-link').addEventListener('click', () => { find('inverse').open = true; });
  const inverseForm = find('inverse-form');
  inverseForm.addEventListener('submit', event => {
    event.preventDefault();
    const step = Number(find('inverse-step').value);
    const start = find('inverse-start').valueAsNumber;
    const end = find('inverse-end').valueAsNumber;
    const answer = find('inverse-conclusion').value;
    const feedback = find('inverse-feedback');
    if (!observed.has(journeyKey(step, start, end))) {
      feedback.textContent = 'Vérifie les deux mesures dans le simulateur. Le voyage indiqué doit être joué jusqu’à l’arrivée.';
    } else if (end !== 675) {
      feedback.textContent = `Ton voyage arrive à ${end} nm. Cherche celui qui arrive à 675 nm.`;
    } else if (step !== 2 || start !== 450 || answer !== 'non') {
      feedback.textContent = 'Compare la couleur émise et la couleur reçue. Revois ta conclusion à partir de ces mesures.';
      inverseNeedsRevision = true;
    } else {
      feedback.textContent = (inverseNeedsRevision ? 'Défi réussi. Tu as révisé ta réponse avec les mesures. ' : 'Défi réussi. ') +
        'La galaxie a émis du bleu à 450 nm. Avec l’expansion, le télescope a reçu du rouge à 675 nm.';
      feedback.classList.add('mission-success');
      for (const control of inverseForm.elements) control.disabled = true;
    }
  });
})();
