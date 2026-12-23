(() => {
  const panel = document.createElement('section');
  panel.id = 'mission-transfer';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'transfer-title');
  panel.innerHTML = `
    <h3 id="transfer-title" tabindex="-1"></h3>
    <p id="transfer-context"></p>
    <p id="transfer-signal"></p>
    <form id="transfer-form">
      <fieldset><legend id="transfer-question"></legend>
        <div class="transfer-options">
          <label><input type="radio" name="transfer-answer" value="yes" required> Oui</label>
          <label><input type="radio" name="transfer-answer" value="no" required> Non</label>
        </div>
      </fieldset>
      <p id="transfer-help" hidden></p>
      <button type="submit" id="transfer-check-button">Vérifier mon idée</button>
    </form>
    <p id="transfer-feedback" role="status" aria-atomic="true"></p>`;
  document.getElementById('missions').append(panel);
  const get = id => panel.querySelector('#transfer-' + id);
  const cases = {
    1: {
      title: 'Et si on recommençait en jaune ?',
      context: 'Nous refaisons le même voyage dans un Univers sans expansion. Nous gardons la même distance et nous changeons seulement la couleur de départ.',
      signal: 'Nouveau départ · Jaune · 580 nm',
      question: 'Pendant ce voyage sans expansion, la lumière va-t-elle changer de couleur ?',
      answer: 'no',
      help: 'Repense à ce qui arrive à la distance entre deux crêtes quand l’espace ne grandit pas.',
      explanation: 'Dans un Univers sans expansion, l’espace entre les galaxies ne grandit pas. La distance entre deux crêtes reste la même pendant le voyage. En partant à 580 nm, la lumière arrive donc à 580 nm et reste jaune. Voyager ne suffit pas à changer sa couleur.',
      success: 'Tu as appliqué le modèle à une autre couleur. Sans expansion, la lumière jaune reste jaune et sa longueur d’onde reste à 580 nm.'
    },
    2: {
      title: 'Un autre signal pour notre capteur',
      context: 'Nous gardons le modèle avec expansion et une distance de 4 milliards d’années-lumière au départ. Cette fois, la lumière part dans l’orange.',
      signal: 'Nouveau départ · Orange · 610 nm',
      question: 'Avec cette expansion, la lumière peut-elle arriver dans l’infrarouge, invisible pour nos yeux ?',
      answer: 'yes',
      help: 'Dans notre jeu, nos yeux ne voient plus la lumière quand sa longueur d’onde dépasse 700 nm.',
      explanation: 'Dans ce modèle, l’espace grandit pendant le voyage et la distance entre les crêtes augmente aussi. Avec ces réglages, la mesure passe de 610 nm à 915 nm. Elle dépasse 700 nm, donc la lumière arrive dans l’infrarouge. Nos yeux ne la voient plus, mais le capteur infrarouge peut la détecter.',
      success: 'Tu as prévu le bon appareil pour un autre signal. L’expansion fait passer ce signal orange à 915 nm, dans l’infrarouge.'
    },
    3: {
      title: 'Un arrêt à une autre mesure',
      context: 'Imaginons un autre voyage. Nous arrêtons l’expansion quand la longueur d’onde vaut 620 nm. La lumière doit encore rejoindre l’observatoire.',
      signal: 'À l’arrêt de l’expansion · 620 nm',
      question: 'Après cet arrêt, la lumière va-t-elle continuer à s’étirer pendant son voyage ?',
      answer: 'no',
      help: 'Sépare ce qui avance encore de ce qui a cessé de grandir.',
      explanation: 'Après l’arrêt de l’expansion, l’espace ne grandit plus. La lumière continue d’avancer, mais la distance entre les crêtes reste à la valeur mesurée à l’arrêt. Elle arrive donc à 620 nm. Elle ne s’étire plus et ne retrouve pas sa longueur d’onde de départ.',
      success: 'Tu as appliqué le résultat à un autre arrêt. La lumière voyage encore, mais sa longueur d’onde reste à 620 nm. Nous pouvons utiliser nos trois modèles pour le défi d’Écho.'
    }
  };
  let active = 0;
  let attempt = 0;
  const review = document.createElement('details');
  review.id = 'transfer-review';
  review.hidden = true;
  review.innerHTML = '<summary>Revoir les nouveaux cas et leurs réponses</summary><div class="transfer-options">' +
    [1, 2, 3].map(n => '<button type="button" data-review-transfer="' + n + '">Cas du modèle ' + n + '</button>').join('') + '</div>';
  document.getElementById('stage-instructions').append(review);
  window.refreshEchoTransferReview = free => { review.hidden = !free; };
  review.addEventListener('click', event => {
    const n = Number(event.target.closest('button')?.dataset.reviewTransfer);
    if (!n || !window.isEchoFreeMode()) return;
    document.dispatchEvent(new Event('echo-reading-open'));
    window.showEchoTransfer(n);
  });
  function explain(trial, selected, restored = false) {
    window.echoAnswers.wrong(get('feedback'), trial.explanation, selected, !restored);
    window.echoTutor.guide('transfer-' + active + '-explain-' + attempt++, 'Reprenons le modèle ensemble.\n' + trial.explanation + '\nRelis cette explication, puis réponds de nouveau au même cas.',
      'Relire ce cas', '#transfer-title', trial.explanation, 'thinking');
  }
  window.hideEchoTransfer = () => {
    panel.hidden = true;
    document.getElementById('mission-continue').hidden = false;
    document.getElementById('mission-proof-card').classList.remove('transfer-open');
    active = 0;
  };
  window.showEchoTransfer = n => {
    if (!cases[n]) return;
    active = n;
    panel.dataset.stage = n;
    const trial = cases[n];
    const free = window.isEchoFreeMode();
    const saved = window.echoTransferState(n);
    panel.hidden = false;
    document.getElementById('missions').hidden = false;
    document.getElementById('mission-continue').hidden = true;
    document.getElementById('mission-proof-card').classList.add('transfer-open');
    get('title').textContent = trial.title;
    get('context').textContent = trial.context;
    get('signal').textContent = trial.signal;
    get('question').textContent = trial.question;
    get('help').hidden = window.echoLevel() !== 'guided';
    get('help').textContent = trial.help;
    get('form').reset();
    get('form').querySelector('fieldset').disabled = free;
    get('check-button').hidden = free;
    const selected = [...panel.querySelectorAll('input')].find(input => input.value === (free ? trial.answer : saved.answer));
    if (selected) selected.checked = true;
    window.echoAnswers.clear(get('feedback'));
    get('feedback').classList.toggle('verified', free);
    if (free) get('feedback').textContent = 'Réponse attendue · ' + (trial.answer === 'yes' ? 'Oui. ' : 'Non. ') + trial.explanation;
    else if (saved.answer && saved.answer !== trial.answer) explain(trial, selected, true);
    else window.echoTutor.guide('transfer-' + n, 'Nous avons gardé le résultat de ton essai. Pour savoir si nous pouvons l’utiliser dans une autre situation, je te propose un nouveau cas.\nLis le cadre sous ta preuve. Choisis « Oui » ou « Non », puis clique sur « Vérifier mon idée ».',
      'Voir le nouveau cas', '#transfer-title', 'Nous gardons le même modèle et nous changeons une seule situation. Utilise ce que tu viens d’observer.', 'thinking',
      ['transfer-context', 'transfer-signal', 'transfer-form']);
    window.echoReveal(panel);
  };
  get('form').addEventListener('change', () => {
    if (window.isEchoFreeMode()) return;
    const value = new FormData(get('form')).get('transfer-answer');
    window.echoAnswers.clear(get('feedback'));
    window.recordEchoTransfer(active, value, false);
  });
  get('form').addEventListener('submit', event => {
    event.preventDefault();
    if (window.isEchoFreeMode()) return;
    const trial = cases[active];
    const selected = panel.querySelector('input:checked');
    if (!trial || !selected) return;
    const passed = selected.value === trial.answer;
    window.recordEchoTransfer(active, selected.value, passed);
    if (!passed) { explain(trial, selected); return; }
    window.echoAnswers.clear(get('feedback'));
    window.echoAnswers.correct(trial.success, active === 3 ? 'Ouvrir le défi d’Écho' : 'Passer à l’étape ' + (active + 1), () => {
      window.hideEchoTransfer();
      window.continueEchoGame();
    });
  });
})();
