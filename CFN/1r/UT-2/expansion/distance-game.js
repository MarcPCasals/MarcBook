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
    <details id="echo-notes" hidden><summary>Revoir mes preuves et mes réponses</summary>
      <ul id="echo-notes-list"></ul>
    </details>
    <form id="echo-shift">
      <h3 id="echo-shift-title" tabindex="-1">1 sur 3 · Compare les trois modèles</h3>
      <p>Reprenons la carte que nous présenterons demain. Avant d’y placer Écho, nous devons trouver lequel de nos essais ressemble au voyage de sa lumière.</p>
      <p>Compare les deux mesures de chaque essai. Pour le troisième, regarde seulement ce qui se passe entre l’arrêt de l’expansion et l’arrivée.</p>
      <ol class="echo-proofs">
        <li><strong>1 · Sans expansion</strong>Départ → arrivée<span id="echo-proof-first"></span></li>
        <li><strong>2 · Avec expansion</strong>Départ → arrivée<span id="echo-proof-second"></span></li>
        <li><strong>3 · Après l’arrêt</strong>Arrêt → arrivée<span id="echo-proof-stop"></span></li>
      </ol>
      <div id="echo-compare" hidden>
        <p><strong>Dans quel modèle la longueur d’onde augmente-t-elle entre les deux mesures indiquées ?</strong></p>
        <div role="group" aria-label="Choisis un modèle">
          <button type="button" data-proof="1">Modèle 1</button>
          <button type="button" data-proof="2">Modèle 2</button>
          <button type="button" data-proof="3">Modèle 3</button>
        </div>
      </div>
      <div id="echo-signal">
      <h3 id="echo-signal-title" tabindex="-1">Retrouvons le signal d’Écho</h3>
      <p>Notre équipe a identifié la même raie au départ et à l’arrivée. Compare ces deux mesures avec celles de tes essais pour choisir l’explication que nous donnerons aux visiteurs.</p>
      <ol class="instruction-points echo-signal">
        <li>Quand la lumière a quitté Écho, la raie était dans le bleu. <span>${signal.emitted} nm · bleu</span></li>
        <li>Cette nuit, notre télescope a retrouvé cette raie dans le rouge. <span>${signal.received} nm · rouge</span></li>
      </ol>
      <fieldset>
        <legend>D’après tes essais, pourquoi les crêtes sont-elles plus éloignées à l’arrivée ?</legend>
        <div class="echo-options">
          <div class="word-choice"><label><input id="echo-shift-same" type="radio" name="echo-shift" value="same" aria-labelledby="shift-same-text" required></label><span id="shift-same-text">Elles avaient déjà cet écart au départ.</span></div>
          <div class="word-choice"><label><input id="echo-shift-longer" type="radio" name="echo-shift" value="longer" aria-labelledby="shift-longer-text"></label><span id="shift-longer-text">L’espace s’est agrandi pendant le voyage.</span></div>
          <div class="word-choice"><label><input id="echo-shift-travel" type="radio" name="echo-shift" value="travel" aria-labelledby="shift-travel-text"></label><span id="shift-travel-text">Les crêtes s’écartent juste parce que le voyage dure longtemps.</span></div>
        </div>
      </fieldset>
      <p id="echo-final-tip" hidden>Un coup de pouce · Repense aux deux dessins de l’étape 2. Qu’est-ce qui a grandi en même temps que l’écart entre les crêtes ?</p>
      <button id="echo-check-shift">Vérifier ma réponse</button>
      </div>
    </form>

    <form id="echo-refs" hidden>
      <h3 id="echo-catalogue-title" tabindex="-1">2 sur 3 · Compare les galaxies</h3>
      <div id="echo-catalogue">
        <p>Nous avons compris pourquoi la lumière d’Écho a changé pendant le voyage. Il nous reste à savoir où placer la galaxie sur la carte.</p>
        <p>J’ai retrouvé trois galaxies dans le catalogue de l’observatoire. Comme pour Écho, nous avons suivi la même raie, à ${signal.emitted} nm au départ. Nous pouvons donc comparer les mesures à l’arrivée.</p>
        <details class="echo-word word-help" data-words="raie spectre"><summary>Raie, spectre · <span lang="ca">Ajuda en català</span></summary></details>
        <fieldset>
          <legend>La mesure d’Écho est de <strong>${signal.received} nm</strong>.</legend>
          <ol class="instruction-points" id="echo-ref-help">
            <li>Imagine que tu ajoutes Écho dans le tableau, en gardant les mesures dans l’ordre. Quelle galaxie serait juste avant Écho ? Coche sa ligne.</li>
            <li>Quelle galaxie serait juste après Écho ? Coche aussi sa ligne pour garder les deux voisines.</li>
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
      <p>Sur la carte, nous cherchons la distance d’Écho <strong>au moment où sa lumière nous arrive</strong>. Voici les distances des deux galaxies que tu as choisies.</p>
      <p>Dans notre catalogue, pour la même raie, la galaxie la plus éloignée donne la plus grande longueur d’onde. Puisque la mesure d’Écho se trouve entre les deux, que peux-tu dire de sa distance ?</p>
      <table>
        <caption>Distances au moment où la lumière arrive (arrondies)</caption>
        <thead><tr><th scope="col">Galaxie</th><th scope="col">Mesure reçue</th><th scope="col">Distance <small>(milliards d’années-lumière)</small></th></tr></thead>
        <tbody>${[lower, upper].map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
      </table>
      <details class="echo-word word-help" data-words="annee milliard"><summary>Année-lumière, milliard · <span lang="ca">Ajuda en català</span></summary></details>
      <fieldset>
        <legend>Entre quelles distances placerais-tu Écho sur la carte ?</legend>
        <ol class="instruction-points" id="echo-distance-unit">
          <li>Repère les deux valeurs de la colonne « Distance ». Tu vas t’en servir pour indiquer une zone sur la carte.</li>
          <li>Écris la plus petite dans la première case et la plus grande dans la seconde. Écris seulement les nombres.</li>
        </ol>
        <div class="echo-bounds">
          <label>Petite valeur <input id="echo-min" type="number" step="any" required inputmode="decimal" aria-describedby="echo-distance-unit"></label>
          <label>Grande valeur <input id="echo-max" type="number" step="any" required inputmode="decimal" aria-describedby="echo-distance-unit"></label>
        </div>
      </fieldset>
      <fieldset id="echo-hard-question" hidden disabled>
        <legend>Un visiteur a repéré deux autres galaxies. Leur lumière nous arrive à 675 nm dans les deux cas, mais les couleurs de départ étaient différentes. Peut-il en conclure que les deux galaxies sont à la même distance ?</legend>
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
      <p>Grâce à tes essais, nous pouvons enfin ajouter Écho à la carte de l’observatoire. Sa longueur d’onde est passée de <strong>${signal.emitted} nm</strong> au départ à <strong>${signal.received} nm</strong> à l’arrivée.</p>
      <p>${signal.received} nm est entre ${lower.received} nm (${lower.name}) et ${upper.received} nm (${upper.name}). Nous avons donc marqué toute la zone entre ces deux galaxies. Ces mesures ne nous donnent pas une distance exacte.</p>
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
          <p>Imaginons la visite de demain. Devant notre carte, un élève te dit « Je crois que la lumière s’étire juste parce qu’elle voyage longtemps. »</p>
          <div id="echo-oral-question">
            <p><strong>Quel essai lui montrerais-tu pour le faire changer d’avis ?</strong></p>
            <ol class="instruction-points">
              <li>Réponds à voix haute comme si cet élève était avec toi. Dis ce que tu as observé et cite les deux mesures que tu as comparées.</li>
              <li>Quand tu as fini de parler, clique sur le bouton de l’essai que tu as utilisé.</li>
            </ol>
          </div>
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
        <section id="echo-notebook" class="echo-notebook" aria-labelledby="echo-notebook-title"><h3 id="echo-notebook-title" tabindex="-1">Dans ton cahier · Le voyage de la lumière d’Écho</h3>
          <p>Pour la visite, prépare deux dessins qui nous aideront à montrer ce qui a changé pendant le voyage. Fais-les côte à côte dans ton cahier.</p>
          <ol class="instruction-points">
            <li>À gauche, écris <strong>« Au départ · 450 nm »</strong>. Dessine l’onde avec deux crêtes.</li>
            <li>À droite, écris <strong>« À l’arrivée · 675 nm »</strong>. Dessine la même onde après son voyage. Pense à ce que tu as vu dans le deuxième essai.</li>
            <li>Sur chaque dessin, trace une flèche d’une crête à l’autre. Écris « longueur d’onde » sous la flèche.</li>
          </ol>
          <div id="echo-notebook-checks">
            <label><input type="checkbox" id="echo-notebook-drawings"> J’ai fait les deux dessins et leurs flèches dans mon cahier.</label>
          </div>
          <div id="echo-transfer">
          <h3 id="echo-transfer-title" tabindex="-1">Une dernière observation pour notre carte</h3>
          <p>Avant de fermer l’observatoire, nous recevons le signal d’une autre galaxie. Pourrais-tu retrouver sa position avec la même méthode que pour Écho ?</p>
          <ol class="instruction-points">
            <li>La même raie passe cette fois de ${signal.emitted} nm à <strong>600 nm</strong>. Ouvre « Revoir le catalogue » et cherche entre quelles mesures tu placerais ce signal.</li>
            <li>Sur ces deux lignes, repère les distances. Sous tes dessins, recopie la phrase en remplaçant les points par les nombres du tableau.</li>
          </ol>
          <p class="echo-sentence">« 600 nm est entre … nm et … nm. Ma galaxie est donc entre … et … milliards d’années-lumière. »</p>
          <details class="echo-word"><summary>Revoir le catalogue</summary>
            <table><caption>Distances en milliards d’années-lumière</caption>
              <thead><tr><th scope="col">Galaxie</th><th scope="col">Signal reçu</th><th scope="col">Distance</th></tr></thead>
              <tbody>${references.map(ref => `<tr><th scope="row">${ref.name}</th><td>${ref.received} nm</td><td>${ref.distance}</td></tr>`).join('')}</tbody>
            </table>
          </details>
          <form id="echo-new-galaxy-check">
            <fieldset>
              <legend>Après avoir complété la phrase dans ton cahier, vérifie ta nouvelle zone. Où placerais-tu la galaxie dont la raie arrive à 600 nm ?</legend>
              <div class="echo-options">
                <label><input type="radio" id="echo-new-range-near" name="new-galaxy-range" value="near" required> Entre 3 et 5 milliards d’années-lumière.</label>
                <label><input type="radio" id="echo-new-range-far" name="new-galaxy-range" value="far" required> Entre 5 et 8 milliards d’années-lumière.</label>
              </div>
            </fieldset>
            <button type="submit" id="echo-check-new-galaxy">Vérifier ma nouvelle galaxie</button>
          </form>
          <p id="echo-new-galaxy-feedback" role="status" aria-atomic="true"></p>
          <div id="echo-transfer-check">
            <label><input type="checkbox" id="echo-notebook-transfer"> J’ai complété la phrase pour la nouvelle galaxie dans mon cahier.</label>
          </div>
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
  for (const id of ['shift', 'signal', 'refs', 'estimate', 'reason', 'notebook', 'transfer']) get(id).classList.add('piu-keep-title');
  const feedback = get('feedback');
  function correct(detail, next, proceed = advance) {
    window.echoAnswers.clear(feedback);
    window.echoAnswers.correct(detail, next, proceed);
  }
  const panels = [get('shift'), get('refs'), get('estimate'), get('report')];
  const headings = [get('shift-title'), get('catalogue-title'), get('estimate-title'), get('report-title')];
  const teacherNav = get('teacher-final-nav');
  const shortcuts = Array.from(teacherNav.querySelectorAll('button'));
  let stage = 0;
  let studentDraft = null;
  let compared = false;
  let notebookVerified = false;

  function notebookTasks() {
    const free = window.isEchoFreeMode?.();
    get('notebook-checks').hidden = get('transfer-check').hidden = window.isEchoStudyMode?.() === true;
    get('transfer').hidden = !free && !get('notebook-drawings').checked && !get('notebook-transfer').checked;
    get('new-galaxy-check').hidden = Boolean(free) || notebookVerified || get('notebook-transfer').checked;
    get('notebook-transfer').disabled = !free && !notebookVerified && !get('notebook-transfer').checked;
    if (notebookVerified && !free) {
      get('new-galaxy-feedback').classList.add('verified');
      get('new-galaxy-feedback').textContent = '✓ Tu as bien situé la nouvelle galaxie entre 3 et 5 milliards d’années-lumière. Tu peux confirmer ta phrase dans le cahier.';
    } else if (free) {
      window.echoAnswers.clear(get('new-galaxy-feedback'));
      get('new-galaxy-feedback').classList.add('verified');
      get('new-galaxy-feedback').textContent = 'Réponse pour la nouvelle galaxie · 600 nm est entre 560 nm (Alizé) et 630 nm (Boréal). Sa distance est donc entre 3 et 5 milliards d’années-lumière.';
    }
  }

  function previousAnswers() {
    const proofs = window.echoProofs?.() || [];
    get('notes').hidden = stage === 0 || proofs.length !== 3;
    if (get('notes').hidden) return;
    const lines = [
      'Sans expansion · ' + proofs[0].start + ' → ' + proofs[0].end + ' nm.',
      'Avec expansion · ' + proofs[1].start + ' → ' + proofs[1].end + ' nm.',
      'De l’arrêt à l’arrivée · ' + proofs[2].end + ' → ' + proofs[2].end + ' nm.',
      'Écho · ' + signal.emitted + ' → ' + signal.received + ' nm. L’espace a grandi pendant le voyage.'
    ];
    if (stage >= 2) lines.push('Catalogue · ' + lower.name + ' (' + lower.received + ' nm) et ' + upper.name + ' (' + upper.received + ' nm).');
    get('notes-list').replaceChildren(...lines.map(text => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
  }

  function compareModels() {
    const [first, second, stop] = window.echoProofs?.() ?? [];
    const measure = (from, to) => from + ' → ' + to + ' nm';
    get('proof-first').textContent = first ? measure(first.start, first.end) : 'Même écart';
    get('proof-second').textContent = second ? measure(second.start, second.end) : 'Écart plus grand';
    // Compare only the part of the flight after expansion stopped.
    get('proof-stop').textContent = stop ? measure(stop.end, stop.end) : 'Même écart';
    get('departure').textContent = second
      ? 'Dans ton deuxième essai, les galaxies étaient à ' + second.distance + ' milliards d’années-lumière l’une de l’autre au départ.'
      : 'Dans les essais, tu choisis la distance au départ.';
  }

  function showExplanation() {
    window.echoAnswers.clear(get('oral-feedback'));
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
    return 'Essai ' + model + ' · ' + when + ', la lumière avance. L’écart entre les crêtes reste' + value + '. Tu peux donc lui montrer que le voyage seul ne suffit pas à écarter les crêtes.';
  }

  get('models').addEventListener('click', event => {
    const model = Number(event.target.closest('button')?.dataset.model);
    if (!model || stage !== 3 || game.hidden) return;
    if (model === 2) {
      const hint = 'Dans l’essai 2, la lumière voyage et l’espace grandit en même temps. Cet essai ne permet donc pas de savoir si le voyage seul écarte les crêtes. Dans les modèles 1 et 3, la lumière avance sans expansion et la longueur d’onde reste la même. Choisis l’un de ces deux essais pour le montrer au visiteur.';
      window.echoAnswers.wrong(get('oral-feedback'), hint, event.target.closest('button'));
      window.echoTutor.retryExplanation(hint);
      return;
    }
    window.echoAnswers.clear(get('oral-feedback'));
    const free = window.isEchoFreeMode();
    correct('L’essai ' + model + ' te permet de répondre au visiteur. Tu peux t’appuyer sur tes mesures pour lui expliquer ton choix.', free ? 'Lire l’explication' : 'Préparer mon cahier', () => {
      if (free) {
        get('oral-feedback').textContent = explanationFor(model);
        return;
      }
      document.dispatchEvent(new CustomEvent('echo-oral-choice', {detail: model}));
      if (showExplanation()) return;
      window.echoReveal(get('reason-title'));
      window.echoTutor.finalStage(3);
    });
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
    notebookTasks();
    previousAnswers();
    const compare = stage === 0 && !compared && level !== 'challenge' && window.echoProofs?.().length === 3;
    get('compare').hidden = !compare;
    get('signal').hidden = Boolean(compare);
    get('signal').querySelector('fieldset').disabled = Boolean(compare);
    get('retry-final').hidden = stage === 0 && !window.isEchoFreeMode?.();
    for (const [index, panel] of panels.entries()) panel.hidden = index !== stage;
    for (const [index, button] of shortcuts.entries()) {
      if (index === stage) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    window.echoAnswers.clear(feedback);
    if (compare) {
      window.echoTutor.guide('compare-proofs', 'Voici tes 3 preuves. Pour retrouver le modèle qui nous aidera à placer Écho, compare les mesures.\nClique sur le modèle où la longueur d’onde augmente.', 'Comparer les 3 preuves', '#echo-shift-title',
        'Compare les nombres avant et après chaque flèche. Pour le modèle 3, compare seulement l’arrêt et l’arrivée.', 'thinking', [], ['echo-shift']);
    } else window.echoTutor.finalStage(stage, needsExplanation);
  }
  get('compare').addEventListener('click', event => {
    const model = event.target.closest('button')?.dataset.proof;
    if (!model || stage !== 0 || get('compare').hidden) return;
    if (model !== '2') {
      window.echoAnswers.wrong(feedback, 'Dans cette carte, les deux nombres sont égaux. Cherche la carte où le deuxième nombre est plus grand.', event.target.closest('button'));
      return;
    }
    correct('Dans le modèle 2, la longueur d’onde a augmenté pendant le voyage. Voyons si le signal d’Écho lui ressemble.', 'Voir le signal d’Écho', () => {
      compared = true;
      showStage(0);
      window.echoReveal(get('signal'));
    });
  });
  for (const button of shortcuts) {
    button.addEventListener('click', () => {
      if (!window.isEchoFreeMode?.() || teacherNav.hidden || game.hidden) return;
      showStage(Number(button.dataset.finalStage));
      headings[stage].focus();
    });
  }
  function advance() {
    showStage(stage + 1);
    headings[stage].focus({preventScroll: true});
    headings[stage].scrollIntoView({block: 'start'});
  }
  get('shift').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 0 || game.hidden || get('signal').hidden) return;
    if (!get('shift-longer').checked) {
      window.echoAnswers.wrong(feedback, get('shift-travel').checked
        ? 'Dans le modèle 3, après l’arrêt de l’expansion, la lumière avance encore mais la longueur d’onde reste la même. Le voyage seul ne suffit donc pas à écarter les crêtes. Pour Écho, l’écart est passé de 450 à 675 nm parce que l’espace s’est agrandi.'
        : `La raie part à ${signal.emitted} nm et arrive à ${signal.received} nm. Les crêtes n’avaient donc pas déjà cet écart au départ. Dans notre modèle, l’expansion de l’espace les écarte pendant le voyage.`, get('shift').querySelector('input:checked'));
      return;
    }
    correct('Tu as reconnu l’effet de l’expansion. Nous pouvons maintenant comparer la lumière d’Écho à celle des autres galaxies.', 'Ouvrir le catalogue');
  });
  game.addEventListener('input', () => window.echoAnswers.clear(feedback));
  get('refs').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 1 || game.hidden) return;
    const chosen = [...get('refs').querySelectorAll('input:checked')].map(input => input.value);
    if (chosen.length !== 2) {
      window.echoAnswers.wrong(feedback, 'Pour situer Écho, il nous faut deux repères. Coche uniquement la galaxie qui vient juste avant 675 nm et celle qui vient juste après.');
      return;
    }
    if (!chosen.includes(upper.id)) {
      window.echoAnswers.wrong(feedback, 'Pour la deuxième galaxie, cherche la première mesure qui dépasse 675 nm.');
      return;
    }
    if (!chosen.includes(lower.id)) {
      window.echoAnswers.wrong(feedback, 'Deux mesures sont plus petites que 675 nm. Pour la première galaxie, garde celle qui est la plus proche de 675 nm.');
      return;
    }
    correct('Tu as trouvé les deux voisines d’Écho dans le catalogue. Les distances de Boréal et de Céleste vont nous aider à placer Écho sur la carte.', 'Estimer la distance');
  });
  get('estimate').addEventListener('submit', event => {
    event.preventDefault();
    if (stage !== 2 || game.hidden) return;
    if (get('min').valueAsNumber !== lower.distance || get('max').valueAsNumber !== upper.distance) {
      const checkMin = get('min').valueAsNumber !== lower.distance;
      window.echoAnswers.wrong(feedback, checkMin
        ? 'Pour la petite valeur, lis la distance de Boréal dans le tableau.'
        : 'Pour la grande valeur, lis la distance de Céleste dans le tableau.', get(checkMin ? 'min' : 'max'));
      return;
    }
    if (!get('hard-question').disabled && new FormData(event.currentTarget).get('hard-reason') !== 'no') {
      window.echoAnswers.wrong(feedback, 'Une même mesure à l’arrivée ne suffit pas pour comparer les distances si les couleurs de départ sont différentes. Il faut connaître la longueur d’onde au départ de chaque signal pour savoir de combien il a été étiré. On ne peut donc pas conclure que ces deux galaxies sont à la même distance.', get('hard-question').querySelector('input:checked'));
      return;
    }
    correct(`Tu as situé Écho entre ${lower.distance} et ${upper.distance} milliards d’années-lumière de notre observatoire. Notre carte est prête pour la visite !`, 'Voir la carte', () => {
      advance();
      if (!studentDraft) game.dispatchEvent(new CustomEvent('echo-complete', {bubbles: true}));
    });
  });

  function clearFinal() {
    compared = false;
    notebookVerified = false;
    window.echoAnswers.clear(get('new-galaxy-feedback'));
    get('new-galaxy-feedback').classList.remove('verified');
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
        stage, compared, feedback: window.echoAnswers.hint(feedback),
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
    compared = studentDraft.compared;
    showStage(studentDraft.stage);
    window.echoAnswers.wrong(feedback, studentDraft.feedback, null, false);
    studentDraft = null;
  };
  window.openDistanceGame = ({completed = false, review = false} = {}) => {
    const restoredFeedback = window.echoAnswers.hint(feedback);
    showStage(review || (completed && !studentDraft) ? 3 : stage);
    window.echoAnswers.wrong(feedback, restoredFeedback, null, false);
    game.hidden = false;
    if (!window.isEchoStudyMode?.() && stage === 3 && get('notebook-drawings').checked && get('notebook-transfer').checked) get('title').textContent = 'Mission accomplie · Le bilan d’Écho';
    headings[stage].focus();
  };
  window.echoDistanceSnapshot = () => ({
    stage: studentDraft?.stage ?? stage,
    compared: studentDraft?.compared ?? compared,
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
    compared = saved.compared === true || Boolean(get('shift').querySelector('input:checked'));
    showStage(saved.stage);
  };
  window.showEchoNotebook = (notebook, done, verified = false) => {
    if (window.isEchoFreeMode?.()) return;
    get('notebook-drawings').checked = notebook.drawings;
    get('notebook-transfer').checked = notebook.transfer;
    notebookVerified = verified || notebook.transfer;
    notebookTasks();
    if (stage === 3) get('title').textContent = done ? 'Mission accomplie · Le bilan d’Écho' : 'Écho localisée · Ton bilan';
  };
  get('new-galaxy-check').addEventListener('submit', event => {
    event.preventDefault();
    if (window.isEchoFreeMode() || stage !== 3 || !get('notebook-drawings').checked) return;
    const selected = get('new-galaxy-check').querySelector('input:checked');
    if (!selected || selected.value !== 'near') {
      window.echoAnswers.wrong(get('new-galaxy-feedback'), 'La mesure de 600 nm se trouve entre 560 nm (Alizé) et 630 nm (Boréal). Leurs distances sont 3 et 5 milliards d’années-lumière. Dans notre catalogue, la même raie au départ permet de comparer ces signaux. La zone de 5 à 8 correspondait au signal d’Écho, à 675 nm.', selected);
      return;
    }
    window.echoAnswers.clear(get('new-galaxy-feedback'));
    notebookVerified = true;
    notebookTasks();
    document.dispatchEvent(new Event('echo-notebook-verified'));
    window.echoAnswers.celebrate(get('new-galaxy-feedback'));
    window.echoReveal(get('transfer-check'));
  });
  get('new-galaxy-check').addEventListener('input', () => window.echoAnswers.clear(get('new-galaxy-feedback')));
  for (const id of ['notebook-drawings', 'notebook-transfer']) {
    get(id).addEventListener('change', () => {
      notebookTasks();
      document.dispatchEvent(new CustomEvent('echo-notebook-change', {detail: {
        drawings: get('notebook-drawings').checked, transfer: get('notebook-transfer').checked
      }}));
      if (id === 'notebook-drawings' && get(id).checked && !get('notebook-transfer').checked) window.echoReveal(get('transfer'));
    });
  }
  window.resetDistanceGame = () => {
    clearFinal();
    game.hidden = true;
  };
  window.resetDistanceGame();
})();
