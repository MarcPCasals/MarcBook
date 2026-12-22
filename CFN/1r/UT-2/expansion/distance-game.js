(() => {
  const game = document.getElementById('distance-game');

  // In this fictitious catalogue every galaxy has the same emission line.
  // The redshift increases with present-day distance. Only a range is justified.
  const signal = {emitted: 450, received: 675};
  const references = [
    {id: 'alize', name: 'Alizé', received: 560, distance: 3},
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
    <form id="echo-shift">
      <h3 id="echo-shift-title" tabindex="-1">1 sur 3 · Compare les trois modèles</h3>
      <p>Dans les trois modèles, la lumière avance. Que devient l’écart entre les crêtes ?</p>
      <ol class="echo-proofs">
        <li><strong>1 · Sans expansion</strong>Départ → arrivée<span id="echo-proof-first"></span></li>
        <li><strong>2 · Avec expansion</strong>Départ → arrivée<span id="echo-proof-second"></span></li>
        <li><strong>3 · Après l’arrêt</strong>Arrêt → arrivée<span id="echo-proof-stop"></span></li>
      </ol>
      <h3>Le signal d’Écho</h3>
      <ol class="instruction-points echo-signal">
        <li>Lis la mesure au <strong>départ</strong>. <span>${signal.emitted} nm · bleu</span></li>
        <li>Compare avec la mesure à <strong>l’arrivée</strong>. <span>${signal.received} nm · rouge</span></li>
      </ol>
      <fieldset>
        <legend>À l’arrivée, les crêtes sont plus loin l’une de l’autre. Pourquoi ?</legend>
        <div class="echo-options">
          <div class="word-choice"><label><input id="echo-shift-same" type="radio" name="echo-shift" value="same" aria-labelledby="shift-same-text" required></label><span id="shift-same-text">Elles avaient déjà cet écart au départ.</span></div>
          <div class="word-choice"><label><input id="echo-shift-longer" type="radio" name="echo-shift" value="longer" aria-labelledby="shift-longer-text"></label><span id="shift-longer-text">L’espace s’est agrandi pendant le voyage.</span></div>
          <div class="word-choice"><label><input id="echo-shift-travel" type="radio" name="echo-shift" value="travel" aria-labelledby="shift-travel-text"></label><span id="shift-travel-text">Les crêtes s’écartent juste parce que le voyage dure longtemps.</span></div>
        </div>
      </fieldset>
      <p id="echo-final-tip" hidden>Un coup de pouce · Repense aux deux dessins de l’étape 2. Qu’est-ce qui a grandi en même temps que l’écart entre les crêtes ?</p>
      <button id="echo-check-shift">Vérifier ma réponse</button>
    </form>

    <form id="echo-refs" hidden>
      <h3 id="echo-catalogue-title" tabindex="-1">2 sur 3 · Compare les galaxies</h3>
      <div id="echo-catalogue">
        <p>Les nm mesurent l’écart entre les crêtes. Pour situer Écho, compare sa lumière à celle des galaxies du catalogue.</p>
        <p>Compare la même raie. Au départ, elle est toujours à ${signal.emitted} nm.</p>
        <details class="echo-word word-help" data-words="raie spectre"><summary>Raie, spectre · <span lang="ca">Ajuda en català</span></summary></details>
        <fieldset>
          <legend>La mesure d’Écho est de <strong>${signal.received} nm</strong>.</legend>
          <ol class="instruction-points" id="echo-ref-help">
            <li>Cherche le nombre juste en dessous de ${signal.received} nm. Coche sa ligne.</li>
            <li>Cherche le nombre juste au-dessus de ${signal.received} nm. Coche aussi cette ligne.</li>
          </ol>
          <table aria-describedby="echo-ref-help">
            <caption>Catalogue des galaxies du jeu</caption>
            <thead><tr><th scope="col">Galaxie</th><th scope="col">Mesure à l’arrivée</th></tr></thead>
            <tbody>${references.map(ref => `<tr><th scope="row"><label for="echo-ref-${ref.id}"><input id="echo-ref-${ref.id}" type="checkbox" value="${ref.id}" aria-describedby="echo-nm-${ref.id}"> ${ref.name}</label></th><td id="echo-nm-${ref.id}">${ref.received} nm</td></tr>`).join('')}</tbody>
          </table>
        </fieldset>
      </div>
      <button id="echo-check-refs">Vérifier mes deux galaxies</button>
    </form>

    <form id="echo-estimate" hidden>
      <h3 id="echo-estimate-title" tabindex="-1">3 sur 3 · La distance d’Écho</h3>
      <p id="echo-departure"></p>
      <p>L’espace a grandi pendant le voyage. Le catalogue donne les distances <strong>à l’arrivée</strong>. Pour la même raie, plus la galaxie est loin, plus la longueur d’onde reçue est grande.</p>
      <table>
        <caption>Distances au moment où la lumière arrive (arrondies)</caption>
        <thead><tr><th scope="col">Galaxie</th><th scope="col">Mesure reçue</th><th scope="col">Distance <small>(milliards d’années-lumière)</small></th></tr></thead>
        <tbody>${[lower, upper].map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
      </table>
      <details class="echo-word word-help" data-words="annee milliard"><summary>Année-lumière, milliard · <span lang="ca">Ajuda en català</span></summary></details>
      <fieldset>
        <legend>Entre quelles distances se trouve Écho ?</legend>
        <ol class="instruction-points" id="echo-distance-unit">
          <li>Lis la colonne « Distance » du tableau.</li>
          <li>Écris le plus petit nombre dans la première case.</li>
          <li>Écris le plus grand nombre dans la deuxième case.</li>
        </ol>
        <div class="echo-bounds">
          <label>Petite valeur <input id="echo-min" type="number" min="0" step="any" required inputmode="decimal" aria-describedby="echo-distance-unit"></label>
          <label>Grande valeur <input id="echo-max" type="number" min="0" step="any" required inputmode="decimal" aria-describedby="echo-distance-unit"></label>
        </div>
      </fieldset>
      <fieldset id="echo-hard-question" hidden disabled>
        <legend>Deux autres galaxies envoient des couleurs différentes. Les deux signaux arrivent à 675 nm. Peut-on dire que ces galaxies sont à la même distance ?</legend>
        <div class="echo-options">
          <label><input type="radio" name="hard-reason" value="yes" required> Oui, car les deux mesures à l’arrivée sont égales.</label>
          <label><input type="radio" name="hard-reason" value="no" required> Il faut aussi connaître la longueur d’onde au départ de chaque signal.</label>
        </div>
      </fieldset>
      <button id="echo-send">Placer Écho sur la carte</button>
    </form>

    <p id="echo-feedback" role="status"></p>
    <div id="echo-report" hidden>
      <h3 id="echo-report-title" tabindex="-1">À l’arrivée, Écho est entre ${lower.distance} et ${upper.distance} milliards d’années-lumière de l’observatoire.</h3>
      <p>Pour Écho, la longueur d’onde passe de <strong>${signal.emitted} nm</strong> au départ à <strong>${signal.received} nm</strong> à l’arrivée.</p>
      <p>${signal.received} nm est entre ${lower.received} nm (${lower.name}) et ${upper.received} nm (${upper.name}). Sur la carte du jeu, Écho est donc plus loin que ${lower.name} et plus proche que ${upper.name}.</p>
      <figure class="echo-map" aria-label="Carte des distances dans le jeu">
        <figcaption>Distance en milliards d’années-lumière</figcaption>
        <div class="echo-axis">
          <span class="echo-range" style="left:${100 * lower.distance / upper.distance}%">Écho</span>
          <span class="echo-tick echo-origin" style="left:0%">0<small>Observatoire</small></span>
          ${references.map(ref => `<span class="echo-tick" style="left:${100 * ref.distance / upper.distance}%">${ref.distance}<small>${ref.name}</small></span>`).join('')}
        </div>
      </figure>
      <div id="echo-level-finish" hidden><p id="echo-level-message"></p><button type="button" id="echo-study-final">Ouvrir le mode étude</button> <button type="button" id="echo-next-level"></button> <a class="mission-link" href="#echo-notebook-title">Revoir le travail de cahier</a></div>
      <div class="echo-bilan">
        <section id="echo-reason" aria-labelledby="echo-reason-title">
          <h3 id="echo-reason-title" tabindex="-1">À toi de l’expliquer à voix haute</h3>
          <p>Un élève dit « La lumière s’étire juste parce qu’elle voyage longtemps. »</p>
          <p id="echo-oral-question"><strong>Quel essai lui montrerais-tu ?</strong> Explique ce que tu as vu. Puis clique sur cet essai.</p>
          <p id="echo-oral-tip" hidden>Tu peux commencer par « Dans l’essai …, la lumière … et les crêtes … »</p>
          <div id="echo-models" role="group" aria-label="L’essai que j’ai expliqué">
            <button type="button" data-model="1">1 · Sans expansion</button>
            <button type="button" data-model="2">2 · Avec expansion</button>
            <button type="button" data-model="3">3 · Arrêt de l’expansion</button>
          </div>
          <p id="echo-oral-feedback" role="status"></p>
        </section>
        <section id="echo-summary" aria-labelledby="echo-lessons"><h3 id="echo-lessons">Ce que tu as observé</h3>
          <ul class="instruction-points">
            <li><strong>Sans expansion</strong>, la lumière avance. La distance entre deux crêtes reste la même.</li>
            <li><strong>Avec l’expansion</strong>, l’espace grandit entre les galaxies. Les crêtes s’écartent. La longueur d’onde augmente. C’est le décalage vers le rouge.</li>
            <li><strong>Quand l’expansion s’arrête</strong>, la lumière avance encore. Les crêtes gardent le même écart.</li>
          </ul>
          <details class="echo-word word-help" data-words="decalage longueur"><summary>Décalage vers le rouge · <span lang="ca">Ajuda en català</span></summary></details>
        </section>
        <section id="echo-notebook" class="echo-notebook" aria-labelledby="echo-notebook-title"><h3 id="echo-notebook-title" tabindex="-1">Dans ton cahier</h3>
          <ol class="instruction-points">
            <li><strong>Au départ.</strong> Dessine une onde avec deux crêtes.</li>
            <li><strong>À l’arrivée.</strong> Dessine la même onde après l’expansion.</li>
            <li>Sur chaque dessin, trace une flèche d’une crête à l’autre. Écris « longueur d’onde » sous la flèche.</li>
            <li><strong>Une nouvelle galaxie.</strong> Sa raie passe de ${signal.emitted} nm à <strong>600 nm</strong>. Ouvre « Revoir le catalogue ».</li>
            <li>Dans ton cahier, complète la phrase avec les nombres du tableau.</li>
          </ol>
          <p class="echo-sentence">« 600 nm est entre … nm et … nm. Ma galaxie est donc entre … et … milliards d’années-lumière. »</p>
          <details class="echo-word"><summary>Revoir le catalogue</summary>
            <table><caption>Distances en milliards d’années-lumière</caption>
              <thead><tr><th scope="col">Galaxie</th><th scope="col">Signal reçu</th><th scope="col">Distance</th></tr></thead>
              <tbody>${references.map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
            </table>
          </details>
          <div id="echo-notebook-checks">
            <p>Coche chaque tâche quand tu l’as faite dans ton cahier.</p>
            <label><input type="checkbox" id="echo-notebook-drawings"> J’ai fait les deux dessins et leurs flèches dans mon cahier.</label>
            <label><input type="checkbox" id="echo-notebook-transfer"> J’ai complété la phrase pour la nouvelle galaxie dans mon cahier.</label>
          </div>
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

  function compareModels() {
    const [first, second, stop] = window.echoProofs?.() ?? [];
    const measure = (from, to) => from + ' → ' + to + ' nm';
    get('proof-first').textContent = first ? measure(first.start, first.end) : 'Même écart';
    get('proof-second').textContent = second ? measure(second.start, second.end) : 'Écart plus grand';
    // Compare only the part of the flight after expansion stopped.
    get('proof-stop').textContent = stop ? measure(stop.end, stop.end) : 'Même écart';
    get('departure').textContent = second
      ? 'Dans ton essai 2, les galaxies étaient à ' + second.distance + ' milliards d’années-lumière l’une de l’autre au départ.'
      : 'Dans les essais, tu choisis la distance au départ.';
  }

  function showExplanation() {
    const free = window.isEchoFreeMode();
    const model = window.echoOralModel();
    // Keep the notebook open for pupils who had already started it in an earlier version.
    const needed = !free && !model && !get('notebook-drawings').checked && !get('notebook-transfer').checked;
    get('reason-title').textContent = model ? 'L’essai que tu as choisi' : 'À toi de l’expliquer à voix haute';
    get('oral-tip').hidden = Boolean(model) || window.echoLevel() !== 'guided';
    get('oral-question').hidden = get('models').hidden = !needed && !free;
    get('summary').hidden = get('notebook').hidden = needed;
    get('oral-feedback').textContent = model ? explanationFor(model) : free
      ? 'Les essais 1 et 3 permettent de le vérifier. Dans les deux cas, la lumière avance sans que les crêtes s’écartent pendant la partie sans expansion.' : '';
    get('reason').hidden = !needed && !model && !free;
    return needed;
  }

  function explanationFor(model) {
    const proof = window.echoProofs()[model - 1];
    const when = model === 1 ? 'Sans expansion' : 'Après l’arrêt de l’expansion';
    const value = proof ? ' à ' + proof.end + ' nm' : ' identique';
    return 'Essai ' + model + ' · ' + when + ', la lumière avance. L’écart entre les crêtes reste' + value + '. Le voyage seul ne suffit pas.';
  }

  get('models').addEventListener('click', event => {
    const model = Number(event.target.closest('button')?.dataset.model);
    if (!model || stage !== 3 || game.hidden) return;
    if (model === 2) {
      const hint = 'Dans l’essai 2, la lumière voyage et l’espace grandit en même temps. Cherche un essai où la lumière avance sans expansion. Essaie encore.';
      get('oral-feedback').textContent = hint;
      window.echoTutor.retryExplanation(hint);
      return;
    }
    if (window.isEchoFreeMode()) {
      get('oral-feedback').textContent = explanationFor(model);
      return;
    }
    document.dispatchEvent(new CustomEvent('echo-oral-choice', {detail: model}));
    if (showExplanation()) return;
    get('reason-title').focus({preventScroll: true});
    window.echoTutor.finalStage(3);
  });

  function showStage(next) {
    stage = next;
    const level = window.echoLevel?.() ?? 'normal';
    get('final-tip').hidden = level !== 'guided';
    get('hard-question').hidden = get('hard-question').disabled = level !== 'challenge';
    get('distance-unit').hidden = level === 'challenge';
    get('ref-help').hidden = level === 'challenge';
    get('catalogue').querySelector('legend').textContent = level === 'challenge'
      ? 'Coche les deux galaxies dont les mesures sont les plus proches de 675 nm, une de chaque côté.'
      : 'La mesure d’Écho est de 675 nm.';
    if (stage === 0 || stage === 2) compareModels();
    const needsExplanation = stage === 3 && showExplanation();
    get('title').textContent = window.isEchoStudyMode?.() ? 'Mode étude · Le défi d’Écho' : stage === 3 ? 'Écho localisée · Ton bilan' : 'Défi final · Où est Écho ?';
    get('notebook-checks').hidden = window.isEchoStudyMode?.() === true;
    for (const [index, panel] of panels.entries()) panel.hidden = index !== stage;
    for (const [index, button] of shortcuts.entries()) {
      if (index === stage) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    feedback.textContent = '';
    window.echoTutor.finalStage(stage, needsExplanation);
  }
  for (const button of shortcuts) {
    button.addEventListener('click', () => {
      if (!window.isEchoFreeMode?.() || teacherNav.hidden || game.hidden) return;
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
        ? 'Repense à l’étape 3. Après l’arrêt, la lumière avance encore. Que devient sa longueur d’onde ?'
        : `Au départ, tu lis ${signal.emitted} nm. À l’arrivée, tu lis ${signal.received} nm. Compare ces nombres.`;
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
    if (!get('hard-question').disabled && new FormData(event.currentTarget).get('hard-reason') !== 'no') {
      feedback.textContent = 'Deux signaux peuvent arriver à 675 nm après des changements différents. Quelle mesure manque au départ ?';
      return;
    }
    advance();
    if (!studentDraft) game.dispatchEvent(new CustomEvent('echo-complete', {bubbles: true}));
  });

  function clearFinal() {
    for (const form of game.querySelectorAll('form')) form.reset();
    get('notebook-drawings').checked = get('notebook-transfer').checked = false;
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
  window.setDistanceFreeMode = active => {
    if (active === Boolean(studentDraft) || (active && !window.isEchoFreeMode?.())) return;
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
  window.openDistanceGame = ({completed = false, review = false} = {}) => {
    const restoredFeedback = feedback.textContent;
    showStage(review || (completed && !studentDraft) ? 3 : stage);
    feedback.textContent = restoredFeedback;
    game.hidden = false;
    if (!window.isEchoStudyMode?.() && stage === 3 && get('notebook-drawings').checked && get('notebook-transfer').checked) get('title').textContent = 'Mission accomplie · Le bilan d’Écho';
    headings[stage].focus();
  };
  window.echoDistanceSnapshot = () => ({
    stage: studentDraft?.stage ?? stage,
    min: studentDraft?.min ?? get('min').value,
    max: studentDraft?.max ?? get('max').value,
    checked: (studentDraft?.checked ?? Array.from(game.querySelectorAll('input:checked'))).map(input => [input.id, input.name, input.value])
  });
  window.restoreEchoDistance = saved => {
    if (!saved || ![0, 1, 2, 3].includes(saved.stage)) return;
    clearFinal();
    get('min').value = typeof saved.min === 'string' ? saved.min.slice(0, 20) : '';
    get('max').value = typeof saved.max === 'string' ? saved.max.slice(0, 20) : '';
    for (const input of game.querySelectorAll('input')) {
      input.checked = saved.checked?.some(row => row[0] === input.id && row[1] === input.name && row[2] === input.value) === true;
    }
    showStage(saved.stage);
  };
  window.showEchoNotebook = (notebook, done) => {
    if (window.isEchoFreeMode?.()) return;
    get('notebook-drawings').checked = notebook.drawings;
    get('notebook-transfer').checked = notebook.transfer;
    if (stage === 3) get('title').textContent = done ? 'Mission accomplie · Le bilan d’Écho' : 'Écho localisée · Ton bilan';
  };
  for (const id of ['notebook-drawings', 'notebook-transfer']) {
    get(id).addEventListener('change', () => {
      document.dispatchEvent(new CustomEvent('echo-notebook-change', {detail: {
        drawings: get('notebook-drawings').checked, transfer: get('notebook-transfer').checked
      }}));
    });
  }
  window.resetDistanceGame = () => {
    clearFinal();
    game.hidden = true;
  };
  window.resetDistanceGame();
})();
