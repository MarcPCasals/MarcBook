// The mission and unfinished answers are saved as local JSON; free modes keep a separate view.
(() => {
  const key = 'marcbook-operation-echo-v1';
  const studyKey = 'marcbook-echo-study-unlocked-v1';
  const studyPageKey = 'marcbook-echo-study-page-v1';
  const el = id => document.getElementById(id);
  const stations = Array.from(document.querySelectorAll('.echo-route button'));
  const plan = el('echo-plan');
  const names = ['Sans expansion', 'Avec expansion', 'Arrêt de l’expansion'];
  const levels = {guided: 'Facile', normal: 'Normal', challenge: 'Difficile'};
  const nextLevel = {guided: 'normal', normal: 'challenge'};
  const empty = (level = 'normal', earned = []) => ({started: false, level, earned, flights: [], evidence: [], visits: [], intro: 0, chosen: null, complete: false, oralModel: null, notebook: {drawings: false, transfer: false}, transferChecks: [false, false, false], transferAnswers: ['', '', ''], transferSubmitted: [false, false, false], transferOpen: 0, notebookVerified: false});
  let demoFlights = [];
  let studyFlights = [];
  let studying = false;
  let studyView = null;
  let studyUnlocked = false;
  try { studyUnlocked = localStorage.getItem(studyKey) === 'true'; } catch { /* Available in memory if storage is disabled. */ }
  const notebookDone = () => game.notebook.drawings && game.notebook.transfer;
  window.isEchoStudyMode = () => studying && !window.isEchoTeacherMode();
  window.isEchoFreeMode = () => studying || window.isEchoTeacherMode();
  window.echoLevel = () => window.isEchoTeacherMode() ? el('teacher-level').value : game.level;
  const flights = () => window.isEchoTeacherMode() ? demoFlights : studying ? studyFlights : game.flights;
  window.echoSavedFlights = () => flights().slice();
  window.echoHasComparison = nm => new Set(flights().filter(row => row.start === nm).map(row => row.distance)).size >= 2;

  function renderFlights() {
    const rows = flights();
    el('flight-log').hidden = page !== 2 || !rows.length;
    el('flight-rows').replaceChildren(...rows.map(row => {
      const tr = document.createElement('tr');
      tr.insertCell().textContent = row.distance;
      for (const nm of [row.start, row.end]) {
        const cell = tr.insertCell();
        cell.textContent = nm + ' nm';
        if (window.echoExploring()) {
          const colour = document.createElement('small');
          colour.textContent = nm > 700 ? 'infrarouge' : waveColor(nm).name;
          cell.append(colour);
        }
      }
      return tr;
    }));
    el('flight-compare-tip').textContent = window.echoExploring()
      ? 'Chaque ligne correspond à un essai différent. Pour voir l’effet de la distance, compare deux lignes avec la même couleur au départ.'
      : window.echoLevel() === 'challenge' && !window.echoHasComparison(initialNm)
      ? 'Pour savoir ce que la distance change, refais le voyage avec la même couleur. Choisis une autre distance au départ.'
      : 'Les résultats de tes voyages restent dans ce tableau. Tu pourras les comparer si tu refais un essai avec une autre distance.';
  }
  window.recordEchoFlight = (distance, start, end) => {
    if (page !== 2 || flights().some(row => row.distance === distance && row.start === start)) return;
    flights().push({distance, start, end});
    if (!window.isEchoFreeMode()) save();
    renderFlights();
  };
  let game = empty();
  window.echoProofs = () => window.isEchoFreeMode() ? [] : game.evidence.map(row => ({...row}));
  window.echoReturningPupil = () => game.earned.length > 0;
  window.echoFirstVisit = n => !window.isEchoFreeMode() && game.started && n === game.evidence.length + 1;
  window.echoOralModel = () => window.isEchoFreeMode() ? null : game.oralModel;
  window.echoTransferState = n => ({
    open: game.transferOpen === n, passed: game.transferChecks[n - 1] === true,
    answer: game.transferAnswers[n - 1] || '', submitted: game.transferSubmitted[n - 1]
  });
  window.recordEchoTransfer = (n, answer, passed, submitted = true) => {
    if (window.isEchoFreeMode() || n !== page || n > game.evidence.length) return;
    game.transferAnswers[n - 1] = answer;
    game.transferChecks[n - 1] = passed;
    game.transferSubmitted[n - 1] = submitted;
    if (passed) game.transferOpen = 0;
    refreshRoute();
    flushSave();
  };
  let page = 0;
  let practising = false;
  // Practising saves the current flight separately from the completed assessment.
  window.echoExploring = () => page === 2 && practising && game.transferChecks[1] && !window.isEchoFreeMode();
  let studentView = null;
  let restoring = false;
  window.echoRestoring = () => restoring;
  let saveTimer;

  function unlockStudy() {
    if (!game.earned.length && !(game.complete && notebookDone())) return;
    studyUnlocked = true;
    try { localStorage.setItem(studyKey, 'true'); } catch { /* Keep the unlock for this tab. */ }
  }

  function restore() {
    let json;
    try { json = localStorage.getItem(key); } catch { /* Try the previous tab-only save. */ }
    if (!json) try { json = sessionStorage.getItem(key); } catch { /* Start in memory. */ }
    if (!json) return;
    try {
      const saved = JSON.parse(json);
      game = window.echoProgressData.normaliseGame({...saved, level: saved.level || 'normal'});
      if (game.transferOpen === 3) game.transferOpen = 0;
      initialDistance = game.settings.distance;
      initialNm = game.settings.color;
      el('initial-color').value = String(initialNm);
      el('initial-distance').value = String(initialDistance);
      if (game.complete && notebookDone() && !game.earned.includes(game.level)) game.earned.push(game.level);
    } catch {
      el('echo-save-status').textContent = 'La sauvegarde ne peut pas être lue. Tu peux ouvrir un fichier JSON.';
    }
  }
  function flushSave() {
    clearTimeout(saveTimer);
    if (restoring || window.isEchoFreeMode()) return;
    game.settings = {distance: Number(el('initial-distance').value), color: Number(el('initial-color').value)};
    game.view = {page, practising,
      flight: page > 0 && page < 4 ? window.echoFlightSnapshot() : null,
      final: window.echoDistanceSnapshot()};
    if (game.view.flight && !practising) game.visits[page - 1] = game.view.flight;
    game.planOpen = !game.started && plan.open;
    game.version = 2;
    try {
      localStorage.setItem(key, JSON.stringify(game));
      if (window.echoSpanish.text(el('echo-save-status')) !== 'Progression enregistrée sur cet appareil.') el('echo-save-status').textContent = 'Progression enregistrée sur cet appareil.';
    } catch {
      el('echo-save-status').textContent = 'Sauvegarde impossible ici. Télécharge ta partie avec « Ma sauvegarde ».';
    }
  }
  function save() {
    if (restoring || window.isEchoFreeMode()) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 150);
  }
  window.echoGameSnapshot = () => { flushSave(); return JSON.parse(JSON.stringify(game)); };
  window.echoSaveNow = flushSave;
  window.pauseEchoSaving = active => { restoring = active; window.echoImporting = active; clearTimeout(saveTimer); if (active) stopClock(); };
  for (const type of ['input', 'change', 'click', 'submit']) document.addEventListener(type, event => {
    if (event.target.closest('#echo-workspace, #echo-header, #level-choice')) flushSave();
  });
  document.addEventListener('echo-teacher-open', flushSave);
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });
  setInterval(() => { if (playing || window.echoFilm.running()) flushSave(); }, 1000);
  function canOpen(n) {
    return n >= 1 && n <= stations.length &&
      (window.isEchoFreeMode() || (game.started && n <= game.evidence.length + 1 && game.transferChecks.slice(0, Math.min(2, n - 1)).every(Boolean)));
  }
  function showIntro() {
    window.echoAnswers.clear(el('intro-retry'));
    el('intro-goal').hidden = game.intro < 1;
    el('intro-choices').hidden = game.intro !== 1;
    el('intro-prep').hidden = el('level-choice').hidden = game.intro < 2;
    el('echo-start').hidden = !game.chosen;
    for (const input of el('level-choice').querySelectorAll('input')) input.checked = input.value === game.chosen;
    el('intro-instruction').textContent = [
      'Salut, c’est Piu ! Cette nuit, on fait équipe. Si un mot souligné te pose problème, je peux t’aider en catalan. Essaie en cliquant sur « galaxie », puis ferme l’aide.',
      'Avant de commencer, mettons-nous d’accord sur notre mission. Après avoir lu la suite, choisis ce que nous cherchons à découvrir.',
      game.chosen ? 'On est prêts ! Ouvre le plan de la mission pour découvrir les deux essais, le film et le défi final.' : 'Exactement ! Pour préparer la visite, nous allons avoir besoin de tes observations. Choisis le niveau qui te convient pour faire les essais.'
    ][game.intro];
  }
  el('echo-brief').addEventListener('click', event => {
    if (game.intro || !event.target.closest('[data-term="galaxie"]')) return;
    game.intro = 1;
    showIntro();
    flushSave();
    el('term-dialog').addEventListener('close', () => {
      el('intro-title').focus({preventScroll: true});
      window.echoReveal(el('intro-goal'), false);
    }, {once: true});
  });
  el('intro-colour').addEventListener('click', () => {
    window.echoAnswers.wrong(el('intro-retry'), 'Le télescope nous a déjà donné la couleur de la lumière reçue. Que devons-nous encore trouver pour placer Écho sur la carte ?', el('intro-colour'));
  });
  el('intro-distance').addEventListener('click', () => {
    window.echoAnswers.clear(el('intro-retry'));
    game.intro = 2;
    flushSave();
    window.echoAnswers.correct('C’est bien la distance d’Écho que nous cherchons. Elle nous permettra de placer la galaxie sur notre carte pour la visite de demain.', 'Choisir mon niveau', () => {
      showIntro();
      el('intro-ready').focus({preventScroll: true});
      window.echoReveal(el('intro-prep'), false);
    });
  });
  el('level-choice').addEventListener('change', event => {
    game.chosen = event.target.value;
    showIntro();
    window.echoReveal(el('echo-start'), false);
    flushSave();
  });
  function refreshRoute() {
    const count = game.evidence.length;
    const teacher = window.isEchoTeacherMode();
    const free = window.isEchoFreeMode();
    window.refreshEchoTransferReview?.(free);
    el('echo-brief').hidden = free || game.started;
    if (!el('echo-brief').hidden) showIntro();
    el('echo-header').hidden = !free && !game.started;
    document.querySelector('.echo-route').hidden = el('echo-header').hidden;
    el('echo-study-open').hidden = teacher || studying || !studyUnlocked;
    el('echo-study-panel').hidden = !window.isEchoStudyMode();
    el('echo-reset').hidden = studying && !teacher;
    el('echo-journal').hidden = free;
    el('teacher-level-control').hidden = !teacher;
    el('level-name').textContent = (window.isEchoStudyMode() ? 'Mode étude · ' : '') + 'Niveau ' + levels[window.echoLevel()];
    const history = game.earned.map(id => levels[id]).join(' · ');
    el('level-history').hidden = !history;
    el('level-history').textContent = 'Niveaux réussis : ' + history;
    const next = nextLevel[game.level];
    el('echo-level-finish').hidden = free || !game.complete || !notebookDone();
    el('echo-workspace').hidden = page === 0;
    // At the bottom of an exercise the footnote must not push Piu's unread badge off screen.
    const footnote = document.querySelector('.foot');
    const footnoteHost = document.querySelector(page === 0 ? 'main.wrap' : '.activity-work');
    if (footnote.parentElement !== footnoteHost) footnoteHost.append(footnote);
    window.showEchoNotebook(game.notebook, !teacher && notebookDone(), game.notebookVerified);
    el('echo-next-level').hidden = !next;
    el('echo-level-message').textContent = next
      ? 'Niveau ' + levels[game.level] + ' réussi ! Veux-tu essayer le niveau ' + levels[next] + ' ?'
      : 'Niveau Difficile réussi ! Tu as terminé le niveau le plus avancé.';
    if (next) el('echo-next-level').textContent = 'Commencer le niveau ' + levels[next];
    renderFlights();
    el('echo-reset').textContent = teacher ? 'Recommencer la démonstration' : 'Recommencer le jeu';
    el('echo-lab').hidden = page < 1 || page > 3;
    el('missions').hidden = el('echo-lab').hidden || (page === 3 && !free) || window.echoExploring();
    el('distance-game').hidden = page !== 4;
    for (const [index, button] of stations.entries()) {
      const n = index + 1;
      const passed = !free && (n === 4 ? game.complete : n <= count);
      button.disabled = !canOpen(n);
      button.classList.toggle('echo-passed', passed);
      if (page === n) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      let status = free ? 'Accès libre' : 'À faire';
      if (button.disabled) status = 'Fermée';
      if (!free && !game.started && n === 1) status = 'Départ';
      if (page === n) status = 'En cours';
      if (passed) status = n === 4 ? 'Écho trouvée' : n === 3 ? 'Film vu' : game.transferChecks[n - 1] ? 'Réussie' : 'Nouveau cas à vérifier';
      button.querySelector('small').textContent = status;
    }
    el('echo-count').textContent = 'Dossier · ' + count + '/3 preuves';
    const list = el('echo-evidence');
    list.replaceChildren();
    const notes = [
      p => `La lumière avance. Sa longueur d’onde reste à ${p.end} nm.`,
      p => {
        const previousTrip = p.end === 4 * p.start ? 'Ancien voyage (×4). ' : '';
        return previousTrip + `Distance au départ : ${p.distance ?? 4} milliards d’années-lumière. Entre A et B, il y a plus de cases à l’arrivée. Chaque case garde sa largeur. Entre deux crêtes, on passe de ${p.start} à ${p.end} nm.`;
      },
      p => `À l’arrêt : ${p.end} nm. À l’arrivée : ${p.end} nm. La lumière a continué son voyage.`
    ];
    game.evidence.forEach((proof, index) => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = names[index] + '. ';
      item.append(name, notes[index](proof));
      list.append(item);
    });
  }
  function guideNotebook() {
    const remaining = game.notebook.drawings ? (game.notebookVerified ? 'confirm' : 'drawings')
      : game.notebook.transfer ? 'transfer' : '';
    window.echoTutor.notebook(notebookDone(), remaining);
  }
  function open(n, announce = '', focus = true, resume = null) {
    if (n !== 0 && !canOpen(n)) return;
    window.echoFilm.close();
    window.hideEchoTransfer?.();
    page = n;
    if (studying && !window.isEchoTeacherMode()) {
      try { sessionStorage.setItem(studyPageKey, String(n)); } catch { /* Navigation also works without storage. */ }
    }
    practising = resume?.practising ?? (n === 2 && !window.isEchoFreeMode() && game.transferChecks[1]);
    stopClock();
    el('space-extension').open = false;
    el('echo-journal').open = resume?.journalOpen ?? false;
    refreshRoute();
    el('echo-transmission').textContent = announce;
    window.echoTutor.enterPage(n);
    if (n === 4) {
      window.openDistanceGame({completed: !window.isEchoFreeMode() && game.complete, review: resume?.review === true});
      guideNotebook();
    } else if (n === 3 && !window.isEchoFreeMode()) {
      practising = false;
      const saved = game.view?.page === 3 ? game.view.flight : game.visits[2];
      window.echoFilm.open(game.evidence[1], game.evidence[2], saved?.filmTime, proof => {
        if (game.evidence.length === 2) game.evidence.push(proof);
        refreshRoute();
        flushSave();
      });
    } else if (n > 0) {
      if (resume?.flight) resume.flight();
      else if (!window.isEchoFreeMode() && !window.echoExploring() && game.visits[n - 1]) window.restoreEchoFlight(game.visits[n - 1]);
      else selectStep(n);
      if (focus) el('step-title').focus({preventScroll: true});
    }
    if (!window.isEchoFreeMode() && game.transferOpen === n && !game.transferChecks[n - 1]) window.showEchoTransfer(n);
    if (focus) {
      const destination = n === 0 ? el('echo-brief') : el('echo-workspace');
      destination.scrollIntoView({block: 'start'});
      if (n === 0) el('echo-brief').querySelector('button:not([hidden])')?.focus({preventScroll: true});
    }
    flushSave();
  }
  el('film-next').addEventListener('click', () => {
    if (page === 3 && canOpen(4)) open(4);
  });
  const dialog = el('echo-reset-dialog');
  function enterStudy(n = 1, review = false) {
    if (!studyUnlocked || studying || window.isEchoTeacherMode()) return;
    studyView = {
      page, practising, color: initialNm, distance: initialDistance,
      journalOpen: el('echo-journal').open,
      message: window.echoSpanish.text(el('echo-transmission')),
      flight: page > 0 && page < 4 ? window.captureEchoFlight() : null
    };
    flushSave();
    studying = true;
    studyFlights = game.flights.slice();
    window.echoTutor.setStudyMode(true);
    window.setDistanceFreeMode(true);
    open(n, '', true, {review});
  }
  function exitStudy() {
    if (!studying || window.isEchoTeacherMode()) return;
    studying = false;
    try { sessionStorage.removeItem(studyPageKey); } catch { /* Keep playing in memory. */ }
    window.echoTutor.setStudyMode(false);
    window.setDistanceFreeMode(false);
    const resume = studyView;
    studyView = null;
    initialDistance = resume.distance;
    el('initial-distance').value = String(initialDistance);
    initialNm = resume.color;
    el('initial-color').value = String(initialNm);
    open(resume.page, resume.message, true, resume);
  }
  el('echo-study-open').addEventListener('click', () => enterStudy());
  el('echo-study-final').addEventListener('click', () => enterStudy());
  el('echo-study-exit').addEventListener('click', exitStudy);
  el('echo-study-bilan').addEventListener('click', () => open(4, '', true, {review: true}));
  document.addEventListener('echo-teacher-change', () => {
    if (dialog.open) dialog.close('cancel');
    dialog.returnValue = '';
    const teacher = window.isEchoTeacherMode();
    if (teacher) {
      if (studentView) return;
      studentView = {
        page, practising, color: initialNm, distance: initialDistance,
        journalOpen: el('echo-journal').open,
        message: window.echoSpanish.text(el('echo-transmission')),
        flight: page > 0 && page < 4 ? window.captureEchoFlight() : null
      };
      el('teacher-level').value = game.level;
      demoFlights = [];
      window.setDistanceFreeMode(true);
      open(page || 1, 'Choisissez une étape ou la carte d’Écho.');
    } else if (studentView) {
      const resume = studentView;
      studentView = null;
      window.setDistanceFreeMode(studying);
      initialDistance = resume.distance;
      el('initial-distance').value = String(initialDistance);
      initialNm = resume.color;
      el('initial-color').value = String(initialNm);
      open(resume.page, resume.message, false, resume);
    }
  });
  window.echoStagePassed = n => !window.isEchoFreeMode() && n <= game.evidence.length && !practising;
  window.replayEchoStage = () => {
    if (page < 1 || page > 3) return;
    practising = !window.isEchoFreeMode() && page <= game.evidence.length;
    selectStep(page);
    el('echo-transmission').textContent = window.isEchoStudyMode() ? 'Nouvel essai pour réviser. Ta mission reste enregistrée.' : window.isEchoTeacherMode() ? 'Démonstration reprise au début de cette étape.' : 'Tu recommences cette étape. Tu gardes tes preuves.';
    el('step-title').focus();
  };
  window.continueEchoGame = () => {
    if (page === 2 && !window.isEchoFreeMode() && game.transferChecks[1]) {
      open(2);
      return;
    }
    if (!window.isEchoFreeMode() && page <= 3 && !game.transferChecks[page - 1]) {
      game.transferOpen = page;
      flushSave();
      window.showEchoTransfer(page);
    } else open(page + 1);
  };
  function leaveExploration() {
    if (window.echoExploring()) open(3);
  }
  el('explore-next').addEventListener('click', leaveExploration);
  el('explore-finish').addEventListener('click', leaveExploration);
  window.passEchoStage = n => {
    if (page !== n) return;
    if (window.isEchoFreeMode()) {
      window.echoAnswers.correct('Tu as bien interprété les résultats de cet essai.', n === 3 ? 'Voir le défi final' : 'Passer à l’étape suivante', () => open(n + 1, 'Réponse correcte.'));
      return;
    }
    if (!practising && game.evidence.length + 1 !== n) return;
    const proof = evidenceForCurrentFlight(n);
    if (!proof) return;
    if (practising) {
      const checked = game.transferChecks[n - 1];
      window.echoAnswers.correct('Tu as réussi cet essai à nouveau. Ta preuve reste dans le dossier.',
        checked ? (n === 3 ? 'Voir le défi final' : 'Passer à l’étape suivante') : 'Vérifier un autre cas', () => {
          if (checked) open(n + 1, 'Étape réussie à nouveau !');
          else { open(n); window.continueEchoGame(); }
        });
      return;
    }
    game.evidence.push(proof);
    refreshRoute();
    el('echo-transmission').textContent = 'Étape réussie ! Ta preuve est dans le dossier. Tu peux la relire avant de continuer.';
    updateControls();
    flushSave();
    window.echoReveal(el('mission-proof-card'));
    window.echoAnswers.celebrate(el('proof-success'));
  };
  window.addEventListener('echo-final-restarted', () => {
    if (window.isEchoFreeMode() || page !== 4 || game.evidence.length !== 3) return;
    game.complete = false;
    save();
    refreshRoute();
    el('echo-transmission').textContent = 'Tu recommences le défi final. Tu gardes tes trois preuves.';
  });
  window.addEventListener('echo-complete', () => {
    if (window.isEchoFreeMode() || page !== 4 || game.evidence.length !== 3 || game.complete) return;
    game.complete = true;
    if (notebookDone() && !game.earned.includes(game.level)) game.earned.push(game.level);
    unlockStudy();
    save();
    refreshRoute();
    guideNotebook();
    el('echo-transmission').textContent = game.oralModel || game.notebook.drawings || game.notebook.transfer
      ? 'Tu as retrouvé Écho ! Tu gardes ton travail de cahier.'
      : 'Écho est sur la carte ! Il te reste à préparer ta réponse pour les visiteurs, puis à ouvrir ton cahier.'
  });
  document.addEventListener('echo-oral-choice', event => {
    if (window.isEchoFreeMode() || page !== 4 || !game.complete || ![1, 3].includes(event.detail)) return;
    game.oralModel = event.detail;
    el('echo-transmission').textContent = 'Nous avons notre réponse pour les visiteurs. Prépare maintenant tes dessins dans ton cahier.';
    flushSave();
  });
  document.addEventListener('echo-notebook-change', event => {
    if (window.isEchoFreeMode() || page !== 4 || !game.complete) return;
    game.notebook = event.detail;
    if (notebookDone() && !game.earned.includes(game.level)) game.earned.push(game.level);
    unlockStudy();
    save();
    refreshRoute();
    guideNotebook();
    el('echo-transmission').textContent = notebookDone() ? 'Mission terminée. Tu as confirmé les deux tâches dans ton cahier.' : 'Écho est localisée. Termine les deux tâches dans ton cahier.';
  });
  document.addEventListener('echo-notebook-verified', () => {
    if (window.isEchoFreeMode() || page !== 4 || !game.complete) return;
    game.notebookVerified = true;
    guideNotebook();
    flushSave();
  });
  stations.forEach((button, i) => button.addEventListener('click', () => {
    if (page !== i + 1) open(i + 1);
  }));
  function resetSettings() {
    initialNm = 450;
    initialDistance = 4;
    el('initial-color').value = '450';
    el('initial-distance').value = '4';
  }
  function startLevel(level) {
    if (!Object.hasOwn(levels, level)) return;
    const newMission = game.started;
    window.echoTutor.reset();
    game = empty(level, game.earned);
    game.started = true;
    window.resetDistanceGame();
    resetSettings();
    save();
    open(1);
    if (newMission) window.resetEchoWordReferences();
  }
  function showPlan(level, starting) {
    if (playing) pause();
    el('plan-level').textContent = 'Piu · Niveau ' + levels[level];
    el('plan-comparison').textContent = level === 'challenge'
      ? 'Tu feras deux essais pour découvrir ce que change la distance de départ.'
      : 'Tu compareras tes mesures avec celles du premier essai.';
    el('plan-cancel').hidden = !starting;
    el('plan-continue').textContent = starting ? 'Commencer l’étape 1' : 'Retour à mon activité';
    plan.returnValue = '';
    plan.addEventListener('close', () => {
      if (starting && plan.returnValue === 'continue') startLevel(level);
      else if (starting) flushSave();
    }, {once: true});
    plan.showModal();
    plan.scrollTop = 0;
    if (starting) flushSave();
  }
  el('echo-plan-open').addEventListener('click', () => showPlan(window.echoLevel(), false));
  for (const id of ['initial-color', 'initial-distance']) {
    el(id).addEventListener('change', () => {
      if (!window.isEchoFreeMode()) save();
    });
  }
  el('level-choice').addEventListener('submit', event => {
    event.preventDefault();
    if (game.intro === 2 && game.chosen) showPlan(game.chosen, true);
  });
  el('echo-next-level').addEventListener('click', () => {
    if (game.complete && notebookDone() && !window.isEchoFreeMode()) startLevel(nextLevel[game.level]);
  });
  el('teacher-level').addEventListener('change', () => {
    if (window.isEchoTeacherMode()) open(page);
  });
  el('echo-reset').addEventListener('click', () => {
    if (page > 0 && page < 4 && playing) pause();
    const teacher = window.isEchoTeacherMode();
    el('echo-reset-title').textContent = teacher ? 'Recommencer la démonstration ?' : 'Commencer une nouvelle partie ?';
    el('echo-reset-note').textContent = teacher ? 'Vous repartirez à l’étape 1, avec toutes les étapes ouvertes.' : 'Tu retournes au choix du niveau. Tu gardes les niveaux déjà réussis.';
    el('echo-cancel-reset').textContent = teacher ? 'Continuer la démonstration' : 'Continuer ma partie';
    el('echo-confirm-reset').textContent = teacher ? 'Recommencer la démonstration' : 'Recommencer le jeu';
    dialog.returnValue = '';
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'reset' || dialog.open) return;
    window.resetDistanceGame();
    resetSettings();
    if (window.isEchoTeacherMode()) {
      demoFlights = [];
      open(1, 'Choisissez une étape ou la carte d’Écho.');
      return;
    }
    window.echoTutor.reset();
    game = empty('normal', game.earned);
    el('level-choice').reset();
    save();
    open(0);
    window.resetEchoWordReferences();
  });
  window.startEchoCampaign = () => {
    restoring = true;
    restore();
    unlockStudy();
    const view = game.view;
    if (view?.final) window.restoreEchoDistance(view.final);
    let destination = view ? view.page : game.started ? game.evidence.length + 1 : 0;
    while (destination > 1 && !canOpen(destination)) destination--;
    open(destination, '', false, {practising: view?.practising, flight: view?.flight?.step === destination ? () => window.restoreEchoFlight(view.flight) : null});
    if (!game.started && game.planOpen && game.chosen) showPlan(game.chosen, true);
    restoring = false;
    flushSave();
    let studyPage;
    try { studyPage = Number(sessionStorage.getItem(studyPageKey)); } catch { /* Start on the mission if storage is disabled. */ }
    if ([1, 2, 3, 4].includes(studyPage)) enterStudy(studyPage, studyPage === 4);
  };
})();
