(() => {
  const game = document.getElementById('distance-game');

  // In this fictitious catalogue every galaxy has the same emission line.
  // The redshift increases with present-day distance. Only a range is justified.
  const signal = {emitted: 450, received: 675};
  const references = [
    {id: 'alize', name: 'Alizé', received: 540, distance: 3},
    {id: 'boreal', name: 'Boréal', received: 630, distance: 5},
    {id: 'celeste', name: 'Céleste', received: 750, distance: 8}
  ];
  const lower = references.filter(ref => ref.received < signal.received).at(-1);
  const upper = references.find(ref => ref.received > signal.received);

  game.innerHTML = `
    <h2 id="echo-title" tabindex="-1">Défi final · Où est Écho ?</h2>
    <div id="echo-teacher-final-nav" role="group" aria-label="Accès direct au défi final" hidden>
      <button type="button" data-final-stage="0" aria-controls="echo-shift">1 · Signal</button>
      <button type="button" data-final-stage="1" aria-controls="echo-refs">2 · Catalogue</button>
      <button type="button" data-final-stage="2" aria-controls="echo-estimate">3 · Distance</button>
      <button type="button" data-final-stage="3" aria-controls="echo-report">Bilan et cahier</button>
    </div>
    <p id="echo-final-brief">Tu as tes trois preuves. Compare maintenant le signal d’Écho avec celui des galaxies du catalogue.</p>

    <form id="echo-shift">
      <h3 id="echo-shift-title" tabindex="-1">1 sur 3 · Le signal d’Écho</h3>
      <ol class="instruction-points echo-signal">
        <li>Lis la mesure au <strong>départ</strong>. <span>${signal.emitted} nm · bleu</span></li>
        <li>Compare avec la mesure à <strong>l’arrivée</strong>. <span>${signal.received} nm · rouge</span></li>
      </ol>
      <fieldset>
        <legend>Pourquoi les crêtes sont-elles plus espacées à l’arrivée ?</legend>
        <div class="echo-options">
          <label><input id="echo-shift-same" type="radio" name="echo-shift" value="same" required> Elles avaient déjà cet écart au départ.</label>
          <label><input id="echo-shift-longer" type="radio" name="echo-shift" value="longer"> L’espace s’est agrandi pendant le voyage.</label>
          <label><input id="echo-shift-travel" type="radio" name="echo-shift" value="travel"> Voyager plus longtemps suffit à écarter les crêtes.</label>
        </div>
      </fieldset>
      <button id="echo-check-shift">Vérifier ma réponse</button>
    </form>

    <form id="echo-refs" hidden>
      <h3 id="echo-catalogue-title" tabindex="-1">2 sur 3 · Les galaxies voisines</h3>
      <div id="echo-catalogue">
        <p>Dans ce jeu, chaque galaxie envoie la même raie à ${signal.emitted} nm.</p>
        <details class="echo-word"><summary>Que veut dire « raie » ?</summary>
          <p>Une raie est un trait du spectre qui indique une longueur d’onde précise.</p>
        </details>
        <fieldset>
          <legend>La mesure d’Écho est de <strong>${signal.received} nm</strong>.</legend>
          <ol class="instruction-points" id="echo-ref-help">
            <li>Coche la mesure juste en dessous de ${signal.received} nm.</li>
            <li>Coche la mesure juste au-dessus de ${signal.received} nm.</li>
          </ol>
          <table aria-describedby="echo-ref-help">
            <caption>Catalogue fictif du jeu</caption>
            <thead><tr><th scope="col">Galaxie</th><th scope="col">Mesure à l’arrivée</th></tr></thead>
            <tbody>${references.map(ref => `<tr><th scope="row"><label for="echo-ref-${ref.id}"><input id="echo-ref-${ref.id}" type="checkbox" value="${ref.id}" aria-describedby="echo-nm-${ref.id}"> ${ref.name}</label></th><td id="echo-nm-${ref.id}">${ref.received} nm</td></tr>`).join('')}</tbody>
          </table>
        </fieldset>
      </div>
      <button id="echo-check-refs">Vérifier mes deux galaxies</button>
    </form>

    <form id="echo-estimate" hidden>
      <h3 id="echo-estimate-title" tabindex="-1">3 sur 3 · La distance d’Écho</h3>
      <p>Dans ce modèle, plus la galaxie est loin, plus la mesure reçue est grande.</p>
      <table>
        <caption>Distances connues des deux galaxies</caption>
        <thead><tr><th scope="col">Galaxie</th><th scope="col">Mesure reçue</th><th scope="col">Distance <small>(milliards d’années-lumière)</small></th></tr></thead>
        <tbody>${[lower, upper].map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
      </table>
      <details class="echo-word"><summary>Qu’est-ce qu’une année-lumière ?</summary><p>C’est la distance que la lumière parcourt en un an.</p></details>
      <fieldset>
        <legend>Entre quelles distances se trouve Écho ?</legend>
        <ol class="instruction-points" id="echo-distance-unit">
          <li>Lis la colonne « Distance » du tableau.</li>
          <li>Écris les deux distances en milliards d’années-lumière.</li>
        </ol>
        <div class="echo-bounds">
          <label>Petite valeur <input id="echo-min" type="number" min="0" step="any" required inputmode="decimal" aria-describedby="echo-distance-unit"></label>
          <label>Grande valeur <input id="echo-max" type="number" min="0" step="any" required inputmode="decimal" aria-describedby="echo-distance-unit"></label>
        </div>
      </fieldset>
      <button id="echo-send">Placer Écho sur la carte</button>
    </form>

    <p id="echo-feedback" role="status"></p>
    <div id="echo-report" hidden>
      <h3 id="echo-report-title" tabindex="-1">Écho est entre ${lower.distance} et ${upper.distance} milliards d’années-lumière de l’observatoire.</h3>
      <p>La lumière d’Écho est partie à <strong>${signal.emitted} nm</strong>. Le télescope la reçoit à <strong>${signal.received} nm</strong>.</p>
      <p>Dans le catalogue du jeu, ${signal.received} nm est entre ${lower.received} nm (${lower.name}) et ${upper.received} nm (${upper.name}). Leurs distances donnent les deux limites sur la carte.</p>
      <figure class="echo-map" aria-label="Carte des distances dans le jeu">
        <figcaption>Distance en milliards d’années-lumière</figcaption>
        <div class="echo-axis">
          <span class="echo-range" style="left:${100 * lower.distance / upper.distance}%">Écho</span>
          <span class="echo-tick echo-origin" style="left:0%">0<small>Observatoire</small></span>
          ${references.map(ref => `<span class="echo-tick" style="left:${100 * ref.distance / upper.distance}%">${ref.distance}<small>${ref.name}</small></span>`).join('')}
        </div>
      </figure>
      <div class="echo-bilan">
        <section aria-labelledby="echo-lessons"><h3 id="echo-lessons">Ce que tu as observé</h3>
          <ul class="instruction-points">
            <li><strong>Sans expansion</strong>, la lumière avance. La distance entre deux crêtes reste la même.</li>
            <li><strong>Avec l’expansion</strong>, l’espace grandit entre les galaxies. Les crêtes s’écartent aussi. C’est la longueur d’onde qui augmente.</li>
            <li><strong>Quand l’expansion s’arrête</strong>, la lumière avance encore. Les crêtes gardent le même écart.</li>
          </ul>
        </section>
        <section class="echo-notebook" aria-labelledby="echo-notebook-title"><h3 id="echo-notebook-title">Dans ton cahier</h3>
          <ol class="instruction-points">
            <li><strong>Dessine</strong> deux crêtes au départ, puis deux crêtes à l’arrivée avec expansion. Ajoute une flèche pour montrer la longueur d’onde sur chaque dessin.</li>
            <li><strong>Place une autre galaxie.</strong> Sa lumière part aussi à ${signal.emitted} nm. Elle arrive à <strong>600 nm</strong>. Complète la phrase avec le catalogue.</li>
          </ol>
          <p class="echo-sentence">« 600 nm est entre … nm et … nm. Ma galaxie est donc entre … et … milliards d’années-lumière. »</p>
          <details class="echo-word"><summary>Revoir le catalogue</summary>
            <table><caption>Distances en milliards d’années-lumière</caption>
              <thead><tr><th scope="col">Galaxie</th><th scope="col">Signal reçu</th><th scope="col">Distance</th></tr></thead>
              <tbody>${references.map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
            </table>
          </details>
        </section>
      </div>
    </div>
    <button type="button" id="echo-retry-final">Refaire le défi final</button>
    <dialog id="echo-retry-dialog" aria-labelledby="echo-retry-title">
      <h3 id="echo-retry-title">Repartir à la question 1 ?</h3>
      <p id="echo-retry-note">Tu gardes les trois preuves de ton dossier.</p>
      <form method="dialog">
        <button value="cancel" id="echo-retry-cancel" autofocus>Annuler</button>
        <button value="restart" id="echo-retry-confirm">Recommencer le défi</button>
      </form>
    </dialog>`;

  const get = id => game.querySelector('#echo-' + id);
  const feedback = get('feedback');
  const panels = [get('shift'), get('refs'), get('estimate'), get('report')];
  const headings = [get('shift-title'), get('catalogue-title'), get('estimate-title'), get('report-title')];
  const teacherNav = get('teacher-final-nav');
  const shortcuts = Array.from(teacherNav.querySelectorAll('button'));
  let stage = 0;
  let studentDraft = null;

  function showStage(next) {
    stage = next;
    get('title').textContent = stage === 3 ? 'Mission accomplie · Le bilan d’Écho' : 'Défi final · Où est Écho ?';
    for (const [index, panel] of panels.entries()) panel.hidden = index !== stage;
    for (const [index, button] of shortcuts.entries()) {
      if (index === stage) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    get('final-brief').hidden = stage > 0;
    feedback.textContent = '';
  }
  for (const button of shortcuts) {
    button.addEventListener('click', () => {
      if (!window.isEchoTeacherMode?.() || teacherNav.hidden || game.hidden) return;
      showStage(Number(button.dataset.finalStage));
      headings[stage].focus();
    });
  }
  function advance() {
    showStage(stage + 1);
    headings[stage].focus();
  }
  get('shift').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 0 || game.hidden) return;
    if (!get('shift-longer').checked) {
      feedback.textContent = get('shift-travel').checked
        ? 'Après l’arrêt de l’expansion, la lumière avançait en gardant la même longueur d’onde.'
        : `Compare l’écart au départ (${signal.emitted} nm) avec l’écart à l’arrivée (${signal.received} nm).`;
      return;
    }
    advance();
  });
  get('refs').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 1 || game.hidden) return;
    const chosen = [...get('refs').querySelectorAll('input:checked')].map(input => input.value);
    if (chosen.length !== 2) {
      feedback.textContent = 'Coche deux galaxies.';
      return;
    }
    if (!chosen.includes(upper.id)) {
      feedback.textContent = 'Il manque la mesure juste au-dessus de 675 nm.';
      return;
    }
    if (!chosen.includes(lower.id)) {
      feedback.textContent = 'Sous 675 nm, choisis la mesure la plus proche de 675 nm.';
      return;
    }
    advance();
  });
  get('estimate').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 2 || game.hidden) return;
    if (get('min').valueAsNumber !== lower.distance || get('max').valueAsNumber !== upper.distance) {
      feedback.textContent = get('min').valueAsNumber !== lower.distance
        ? 'Pour la petite valeur, lis la distance de Boréal dans le tableau.'
        : 'Pour la grande valeur, lis la distance de Céleste dans le tableau.';
      return;
    }
    advance();
    if (!studentDraft) game.dispatchEvent(new CustomEvent('echo-complete', {bubbles: true}));
  });

  function clearFinal() {
    for (const form of game.querySelectorAll('form')) form.reset();
    for (const help of game.querySelectorAll('details')) help.open = false;
    showStage(0);
  }
  const retryDialog = get('retry-dialog');
  get('retry-final').addEventListener('click', () => {
    retryDialog.returnValue = '';
    retryDialog.showModal();
  });
  retryDialog.addEventListener('close', () => {
    if (retryDialog.open || retryDialog.returnValue !== 'restart') return;
    clearFinal();
    if (!studentDraft) game.dispatchEvent(new CustomEvent('echo-final-restarted', {bubbles: true}));
    headings[0].focus();
  });
  window.setDistanceTeacherMode = active => {
    if (active === Boolean(studentDraft) || (active && !window.isEchoTeacherMode?.())) return;
    if (retryDialog.open) retryDialog.close('cancel');
    retryDialog.returnValue = '';
    teacherNav.hidden = !active;
    get('retry-note').hidden = active;
    if (active) {
      studentDraft = {
        stage, feedback: feedback.textContent,
        min: get('min').value, max: get('max').value,
        checked: Array.from(game.querySelectorAll('input:checked')),
        openHelp: Array.from(game.querySelectorAll('details[open]'))
      };
      clearFinal();
      return;
    }
    clearFinal();
    for (const input of studentDraft.checked) input.checked = true;
    for (const help of studentDraft.openHelp) help.open = true;
    get('min').value = studentDraft.min;
    get('max').value = studentDraft.max;
    showStage(studentDraft.stage);
    feedback.textContent = studentDraft.feedback;
    studentDraft = null;
  };
  window.openDistanceGame = ({completed = false} = {}) => {
    if (completed && !studentDraft) showStage(3);
    game.hidden = false;
    headings[stage].focus();
  };
  window.resetDistanceGame = () => {
    clearFinal();
    game.hidden = true;
  };
  window.resetDistanceGame();
})();
