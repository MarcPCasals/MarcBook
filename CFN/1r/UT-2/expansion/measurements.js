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
        <tr><th scope="row">Écart entre A et B</th><td>× 1,00</td><td id="measure-factor"></td></tr>
        <tr><th scope="row">Écart entre les crêtes</th><td id="measure-start-nm"></td><td id="measure-now-nm"></td></tr>
      </tbody>
    </table>`;

  stopRecord.innerHTML = `
    <h3>Les trois mesures</h3>
    <p>Pour vérifier ton idée, compare surtout les deux dernières valeurs. Elles correspondent au moment où tu arrêtes l’expansion et au moment où la lumière nous arrive.</p>
    <dl class="measure-record">
      <div><dt>Au départ</dt><dd id="record-start"></dd></div>
      <div><dt>À l’arrêt de l’expansion</dt><dd id="record-freeze"></dd></div>
      <div><dt>À l’arrivée</dt><dd id="record-end"></dd></div>
    </dl>
    <div id="stop-question" hidden>
      <div id="teacher-observation-control" class="emission" hidden>
        <label for="teacher-observation">Observation à afficher</label>
        <select id="teacher-observation">
          <option value="1">1 · Le mouvement de la lumière</option>
          <option value="2">2 · La longueur d’onde</option>
          <option value="3">Bilan des observations</option>
        </select>
      </div>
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
  const teacherObservation = byId('teacher-observation');
  let reviewNm;
  let reviewRun;
  let reviewIndex = 0;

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
      prompt: 'Repense à ce que tu as vu après avoir arrêté l’expansion. Qu’est-ce qui a continué à avancer vers l’observatoire ?',
      options: ['La lumière', 'Le repère A'],
      correct: 0,
      hint: 'En haut, la petite onde est arrivée. Après l’arrêt, le repère A a gardé sa place.',
      tutorTarget: '#space-figure',
      tutorLabel: 'Revoir la petite onde'
    },
    {
      prompt: 'Entre l’arrêt de l’expansion et l’arrivée de la lumière, quelle mesure est restée la même ?',
      options: ['La distance entre la lumière et la galaxie d’arrivée', 'La longueur d’onde'],
      correct: 1,
      hint: 'Lis le nombre en nm à l’arrêt. Compare-le au nombre en nm à l’arrivée.',
      tutorTarget: '#stop-record',
      tutorLabel: 'Comparer les trois mesures'
    }
  ];

  function showQuestion(index) {
    window.echoAnswers.clear(feedback);
    reviewIndex = index;
    teacherObservation.selectedIndex = index;
    answers.replaceChildren();
    feedback.dataset.tutorTarget = '';
    feedback.dataset.tutorLabel = '';
    if (index === questions.length) {
      setText(prompt, 'Tes observations');
      setText(feedback, `La lumière a avancé. Sa longueur d’onde est restée à ${reviewNm} nm.`);
      return;
    }
    setText(feedback, '');
    const question = questions[index];
    setText(prompt, question.prompt);
    for (const [choice, text] of question.options.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', () => {
        if (choice !== question.correct) {
          feedback.dataset.tutorTarget = question.tutorTarget;
          feedback.dataset.tutorLabel = question.tutorLabel;
          window.echoAnswers.wrong(feedback, question.hint, button);
          return;
        }
        window.echoAnswers.clear(feedback);
        const result = index === 0
          ? 'Après ton intervention, la lumière a continué son voyage jusqu’à nous.'
          : `Entre l’arrêt et l’arrivée, la longueur d’onde est restée à ${reviewNm} nm.`;
        window.echoAnswers.correct(result, index === 0 ? 'Question suivante' : 'Voir mes observations', () => {
          showQuestion(index + 1);
          if (index === 1) document.dispatchEvent(new CustomEvent('echo-stop-reviewed', {detail: reviewRun}));
          else updateControls();
          window.echoReveal(prompt);
        });
      });
      answers.append(button);
    }
  }

  teacherObservation.addEventListener('change', () => {
    if (window.isEchoTeacherMode() && !review.hidden) showQuestion(teacherObservation.selectedIndex);
  });
  window.echoReviewSnapshot = () => ({index: reviewIndex, feedback: window.echoAnswers.hint(feedback), target: feedback.dataset.tutorTarget, label: feedback.dataset.tutorLabel});
  window.restoreEchoReview = saved => {
    if (!saved || review.hidden || ![0, 1, 2].includes(saved.index)) return;
    showQuestion(saved.index);
    if (saved.target && saved.index < questions.length && typeof saved.feedback === 'string') {
      window.echoAnswers.wrong(feedback, saved.feedback.slice(0, 1600), null, false);
    }
    feedback.dataset.tutorTarget = ['#space-figure', '#stop-record'].includes(saved.target) ? saved.target : '';
    feedback.dataset.tutorLabel = typeof saved.label === 'string' ? saved.label.slice(0, 100) : '';
  };
  window.captureEchoReview = () => {
    const saved = window.echoReviewSnapshot();
    return () => window.restoreEchoReview(saved);
  };

  window.drawMeasurements = ({step, initialNm, nm, scale, freezeNm, arrived, initialSpacing, firstX, runId}) => {
    comparison.hidden = step !== 2;
    stopRecord.hidden = step !== 3;
    if (step === 2) {
      const current = arrived ? 'À l’arrivée' : 'Maintenant';
      setText(column, current);
      setText(currentLabel, current);
      setText(factorCell, '× ' + formatFactor.format(scale));
      setText(startCell, initialNm + ' nm');
      setText(nowCell, nm + ' nm');
      drawArrow(departureArrow, firstX, initialSpacing, 10);
      drawArrow(currentArrow, firstX, initialSpacing * scale, 29);
    }

    if (step === 3) {
      setText(startReading, initialNm + ' nm');
      setText(freezeReading, freezeNm == null ? 'En attente' : freezeNm + ' nm');
      setText(endReading, arrived ? nm + ' nm' : 'En attente');
    }
    const canReview = step === 3 && arrived && freezeNm != null &&
      (window.isEchoFreeMode?.() || window.echoArrivalObserved?.());
    if (canReview && (review.hidden || reviewRun !== runId)) {
      reviewRun = runId;
      reviewNm = freezeNm;
      showQuestion(0);
    }
    review.hidden = !canReview;
    byId('teacher-observation-control').hidden = !canReview || !window.isEchoTeacherMode();
  };
})();
