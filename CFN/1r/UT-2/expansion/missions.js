(() => {
  const section = document.getElementById('missions');
  const notebook = new Map();
  let flight;
  let record;
  let mission;

  function questions({ initialNm }) {
    return [
      {
        title: 'Comparer deux sondes',
        scene: `Dans un espace sans expansion, une sonde mesure une lumière de ${initialNm} nm. Une seconde sonde reçoit cette lumière plus loin.`,
        question: 'Quelle longueur d’onde mesurera la seconde sonde ?',
        choices: ['Moins de ' + initialNm + ' nm', initialNm + ' nm', 'Plus de ' + initialNm + ' nm'],
        correct: () => 1,
        hint: 'Compare l’écart entre les crêtes au départ et à l’arrivée.',
        explain: ({ nm }) => `La seconde sonde mesure aussi ${nm} nm. La lumière a parcouru une distance supplémentaire. Les crêtes ont gardé le même écart.`
      },
      {
        title: 'Préparer une observation',
        scene: `Une galaxie émet une lumière de ${initialNm} nm. Pendant le voyage, la distance entre les galaxies est multipliée par 1,5.`,
        question: 'Que pourra détecter un appareil sensible uniquement à la lumière visible ?',
        choices: ['Aucun signal de cette source, car il arrivera dans l’infrarouge.', 'Un signal de même couleur qu’au départ.', 'Un signal visible décalé vers le rouge.'],
        correct: ({ infrared }) => infrared ? 0 : 2,
        hint: 'Repère la mesure d’arrivée sur la bande du spectre.',
        explain: ({ nm, infrared }) => infrared
          ? `À ${nm} nm, le signal arrive dans l’infrarouge. L’œil humain ne le voit pas. Un détecteur infrarouge peut le capter.`
          : `À ${nm} nm, la lumière reste visible. Les crêtes sont plus éloignées qu’au départ et la couleur s’est décalée vers le rouge.`
      },
      {
        title: 'Guider un télescope lointain',
        scene: 'Imaginons que l’expansion s’arrête pendant le voyage. Un télescope reçoit la lumière bien après cet arrêt.',
        question: 'Sur quelle longueur d’onde faut-il régler le télescope pour recevoir le signal ?',
        choices: ['Celle du départ', 'Celle mesurée au moment de l’arrêt', 'Une longueur d’onde encore plus grande'],
        correct: () => 1,
        hint: 'Compare la mesure au moment de l’arrêt avec celle de l’arrivée.',
        explain: ({ nm }) => `Le télescope reçoit le signal à ${nm} nm. Depuis l’arrêt de l’expansion, les deux crêtes ont continué d’avancer en gardant le même écart.`
      }
    ];
  }

  section.innerHTML = `
    <div class="mission-heading">
      <h2>Carnet de missions</h2>
      <span class="mission-progress" id="mission-progress"></span>
    </div>
    <h3 id="mission-title"></h3>
    <p id="mission-scene"></p>
    <form id="mission-form">
      <fieldset>
        <legend id="mission-question"></legend>
        <div class="mission-choices" id="mission-choices"></div>
      </fieldset>
      <div class="mission-actions">
        <button type="submit" id="mission-check">Enregistrer ma prévision</button>
        <a class="mission-return" href="#toggle">Revenir à la simulation</a>
        <p id="mission-feedback" role="status"></p>
      </div>
    </form>`;

  const element = id => section.querySelector('#mission-' + id);
  const choices = element('choices');
  const form = element('form');
  const submit = element('check');
  const feedback = element('feedback');

  function updateProgress() {
    const count = notebook.get(flight.initialNm).filter(entry => entry.solved).length;
    const prefix = count === 1 ? '1 mission réussie' : count + ' missions réussies';
    element('progress').textContent = `${prefix} sur 3 · Départ à ${flight.initialNm} nm`;
  }

  function checkPrediction() {
    if (record.guess === null || record.solved || !flight.arrived) return;
    if (mission.correct(flight) === record.guess) {
      record.solved = true;
      record.explanation = mission.explain(flight);
      record.message = 'Mission réussie. ' + record.explanation;
    } else {
      record.message = `À l’arrivée, tu mesures ${flight.nm} nm. ${mission.hint} Tu peux modifier ta réponse.`;
    }
  }

  function displayFeedback() {
    const saved = record.solved && !flight.arrived ? 'Voyage précédent validé. ' + record.explanation : record.message;
    const message = saved || (record.guess === null ? '' :
      'Prévision enregistrée. ' + (flight.step === 3 && !flight.frozen
        ? 'Arrête l’expansion, puis observe la lumière jusqu’à l’arrivée.'
        : 'Observe la lumière jusqu’à l’arrivée.'));
    if (feedback.textContent !== message) feedback.textContent = message;
    feedback.classList.toggle('mission-success', record.solved);
    form.querySelector('fieldset').disabled = record.solved;
    submit.hidden = record.solved;
    submit.textContent = flight.arrived ? 'Vérifier ma réponse' : 'Enregistrer ma prévision';
    updateProgress();
  }

  function showMission() {
    mission = questions(flight)[flight.step - 1];
    element('title').textContent = `Mission ${flight.step} · ${mission.title}`;
    element('scene').textContent = mission.scene;
    element('question').textContent = mission.question;
    choices.replaceChildren();
    mission.choices.forEach((text, index) => {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'mission-choice';
      radio.value = index;
      radio.required = true;
      radio.checked = index === record.guess;
      label.append(radio, document.createTextNode(text));
      choices.append(label);
    });
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!flight || record.solved) return;
    const selected = choices.querySelector('input:checked');
    if (!selected) return;
    record.guess = Number(selected.value);
    record.message = '';
    checkPrediction();
    displayFeedback();
  });

  window.updateMission = next => {
    const changed = !flight || flight.step !== next.step || flight.initialNm !== next.initialNm;
    const restarted = !changed && flight.arrived && !next.arrived;
    flight = next;
    if (!notebook.has(flight.initialNm)) {
      notebook.set(flight.initialNm, Array.from({ length: 3 }, () => ({
        guess: null, solved: false, message: ''
      })));
    }
    record = notebook.get(flight.initialNm)[flight.step - 1];
    if ((restarted || (changed && !flight.arrived && record.message)) && !record.solved) {
      record.guess = null;
      record.message = '';
    }
    if (changed || restarted) showMission();
    if (record.solved && flight.arrived) {
      record.explanation = mission.explain(flight);
      record.message = 'Mission réussie. ' + record.explanation;
    }
    checkPrediction();
    displayFeedback();
  };
})();
