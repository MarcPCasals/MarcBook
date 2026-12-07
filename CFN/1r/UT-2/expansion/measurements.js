(() => {
  const comparison = document.getElementById('comparison');
  const stopRecord = document.getElementById('stop-record');
  const formatFactor = new Intl.NumberFormat('fr', {minimumFractionDigits: 2, maximumFractionDigits: 2});

  comparison.innerHTML = `
    <svg class="comparison-arrows" width="100%" height="39" aria-hidden="true">
      <g id="departure-arrow"><path/><text>Au départ</text></g>
      <g id="current-arrow"><path/><text>Maintenant</text></g>
    </svg>
    <table aria-label="Comparaison des deux dessins">
      <thead><tr><td></td><th scope="col">Au départ</th><th scope="col" id="measure-current">Maintenant</th></tr></thead>
      <tbody>
        <tr><th scope="row">Intervalle A–B</th><td>× 1,00</td><td id="measure-factor"></td></tr>
        <tr><th scope="row">Écart entre les crêtes</th><td id="measure-start-nm"></td><td id="measure-now-nm"></td></tr>
      </tbody>
    </table>`;

  stopRecord.innerHTML = `
    <h3>Longueur d’onde du signal</h3>
    <dl class="measure-record">
      <div><dt>À l’émission</dt><dd id="record-start"></dd></div>
      <div><dt>À l’arrêt de l’expansion</dt><dd id="record-freeze"></dd></div>
      <div><dt>À l’arrivée</dt><dd id="record-end"></dd></div>
    </dl>
    <div id="stop-question" hidden>
      <h4 id="stop-prompt" tabindex="-1"></h4>
      <div class="stop-answers" aria-labelledby="stop-prompt" role="group"></div>
      <p id="stop-feedback" role="status"></p>
    </div>`;
  const byId = id => document.getElementById(id);
  const departureArrow = byId('departure-arrow');
  const currentArrow = byId('current-arrow');
  const currentLabel = currentArrow.querySelector('text');
  const column = byId('measure-current');
  const factorCell = byId('measure-factor');
  const startCell = byId('measure-start-nm');
  const nowCell = byId('measure-now-nm');
  const startReading = byId('record-start');
  const freezeReading = byId('record-freeze');
  const endReading = byId('record-end');
  const review = byId('stop-question');
  const prompt = byId('stop-prompt');
  const answers = review.querySelector('.stop-answers');
  const feedback = byId('stop-feedback');
  let reviewNm;
  let reviewRun;

  function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
  }

  function drawArrow(group, left, width, y) {
    const right = left + width;
    group.querySelector('path').setAttribute('d',
      `M${left} ${y}H${right} m-5 -3.5 5 3.5 -5 3.5 M${left} ${y} m5 -3.5 -5 3.5 5 3.5`);
    const label = group.querySelector('text');
    label.setAttribute('x', right + 9);
    label.setAttribute('y', y + 4);
  }

  const questions = [
    {
      prompt: 'Après l’arrêt de l’expansion, qu’est-ce qui a continué d’avancer ?',
      options: ['Le signal lumineux', 'Le repère A par rapport au repère B'],
      correct: 0,
      hint: 'Recommence le voyage si besoin. Suis la flèche de lumière après l’arrêt.'
    },
    {
      prompt: 'Quelle mesure du signal est restée la même entre l’arrêt et l’arrivée ?',
      options: ['Sa distance à la galaxie observatrice', 'Sa longueur d’onde'],
      correct: 1,
      hint: 'Compare les deux dernières cases du relevé.'
    }
  ];

  function showQuestion(index) {
    answers.replaceChildren();
    const question = questions[index];
    setText(prompt, question.prompt);
    for (const [choice, text] of question.options.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', () => {
        if (choice !== question.correct) {
          setText(feedback, question.hint);
          return;
        }
        if (index === 0) {
          showQuestion(1);
          setText(feedback, 'Oui, le signal a poursuivi son voyage.');
        } else {
          answers.replaceChildren();
          setText(prompt, 'Tes observations');
          setText(feedback, `Le signal a continué d’avancer. À l’arrêt et à l’arrivée, les crêtes sont espacées de ${reviewNm} nm.`);
          document.dispatchEvent(new CustomEvent('echo-stop-reviewed', {detail: reviewRun}));
        }
        prompt.focus({preventScroll: true});
      });
      answers.append(button);
    }
  }

  window.drawMeasurements = ({step, initialNm, nm, scale, freezeNm, arrived, waveWidth, firstX, runId}) => {
    comparison.hidden = step !== 2;
    stopRecord.hidden = step !== 3;
    if (step === 2) {
      const current = arrived ? 'À l’arrivée' : 'Maintenant';
      setText(column, current);
      setText(currentLabel, current);
      setText(factorCell, '× ' + formatFactor.format(scale));
      setText(startCell, initialNm + ' nm');
      setText(nowCell, nm + ' nm');
      const initialWidth = waveWidth * .143 * initialNm / 450;
      drawArrow(departureArrow, firstX, initialWidth, 10);
      drawArrow(currentArrow, firstX, initialWidth * scale, 29);
    }

    if (step === 3) {
      setText(startReading, initialNm + ' nm');
      setText(freezeReading, freezeNm == null ? 'En attente' : freezeNm + ' nm');
      setText(endReading, arrived ? nm + ' nm' : 'En attente');
    }
    const canReview = step === 3 && arrived && freezeNm != null;
    if (canReview && (review.hidden || reviewRun !== runId)) {
      reviewRun = runId;
      reviewNm = freezeNm;
      showQuestion(0);
      setText(feedback, '');
    }
    review.hidden = !canReview;
  };
})();
