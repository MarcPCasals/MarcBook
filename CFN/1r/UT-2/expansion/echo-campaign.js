// Only completed investigations are kept. Reopening this tab resumes at the next station.
(() => {
  const key = 'marcbook-operation-echo-v1';
  const el = id => document.getElementById(id);
  const stations = Array.from(document.querySelectorAll('.echo-route button'));
  const names = ['Sans expansion', 'Avec expansion', 'Arrêt de l’expansion'];
  const empty = () => ({started: false, evidence: [], complete: false});
  let game = empty();
  let page = 0;
  let practising = false;
  let studentView = null;

  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key));
      if (saved?.started !== true || !Array.isArray(saved.evidence) || saved.evidence.length > 3) return;
      if (!saved.evidence.every(proof => proof && Number.isFinite(proof.start) && Number.isFinite(proof.end))) return;
      game = {started: true, evidence: saved.evidence, complete: saved.complete === true && saved.evidence.length === 3};
      const expansionProof = game.evidence[1];
      if (expansionProof) {
        const factor = expansionProof.end / expansionProof.start;
        if (factor === 4 || factor === 1.5) setExpansion(factor);
      }
    } catch { /* The activity also works in a tab with storage disabled. */ }
  }
  function save() {
    try { sessionStorage.setItem(key, JSON.stringify(game)); } catch { /* Keep playing in memory. */ }
  }
  function setExpansion(factor) {
    expansionFactor = factor;
    el('expansion-factor').value = String(factor);
  }
  function canOpen(n) {
    return n >= 1 && n <= stations.length &&
      (window.isEchoTeacherMode() || (game.started && n <= game.evidence.length + 1));
  }
  function refreshRoute() {
    const count = game.evidence.length;
    const teacher = window.isEchoTeacherMode();
    el('echo-brief').hidden = teacher || game.started;
    el('echo-header').hidden = !teacher && !game.started;
    el('echo-journal').hidden = teacher;
    el('echo-reset').textContent = teacher ? 'Recommencer la démonstration' : 'Recommencer le jeu';
    el('echo-lab').hidden = el('missions').hidden = page < 1 || page > 3;
    el('distance-game').hidden = page !== 4;
    for (const [index, button] of stations.entries()) {
      const n = index + 1;
      const passed = !teacher && (n === 4 ? game.complete : n <= count);
      button.disabled = !canOpen(n);
      button.classList.toggle('echo-passed', passed);
      if (page === n) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      let status = teacher ? 'Accès libre' : 'À faire';
      if (button.disabled) status = n === 4 ? 'Fermée' : 'Fermé';
      if (!teacher && !game.started && n === 1) status = 'Départ';
      if (page === n) status = 'En cours';
      if (passed) status = n === 4 ? 'Écho trouvée' : 'Réussi';
      button.querySelector('small').textContent = status;
    }
    el('echo-count').textContent = 'Dossier · ' + count + '/3 preuves';
    const list = el('echo-evidence');
    list.replaceChildren();
    const notes = [
      p => `La lumière avance. Sa longueur d’onde reste à ${p.end} nm.`,
      p => `Entre A et B, on passe de 2 à ${Math.round(2 * p.end / p.start)} cases. Chaque case garde sa largeur. Entre deux crêtes, on passe de ${p.start} à ${p.end} nm.`,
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
  function open(n, announce = '', focus = true, resume = null) {
    if (n !== 0 && !canOpen(n)) return;
    page = n;
    practising = resume?.practising ?? false;
    stopClock();
    el('echo-journal').open = resume?.journalOpen ?? false;
    refreshRoute();
    el('echo-transmission').textContent = announce;
    if (n === 4) {
      window.openDistanceGame({completed: !window.isEchoTeacherMode() && game.complete});
    } else if (n > 0) {
      if (resume?.flight) resume.flight();
      else selectStep(n);
      if (focus) el('step-title').focus({preventScroll: true});
    }
    if (focus) {
      const destination = n === 0 ? el('echo-brief') : document.querySelector('.echo-route');
      destination.scrollIntoView({block: 'start'});
      if (n === 0) el('echo-start').focus({preventScroll: true});
    }
  }
  const dialog = el('echo-reset-dialog');
  document.addEventListener('echo-teacher-change', () => {
    if (dialog.open) dialog.close('cancel');
    dialog.returnValue = '';
    const teacher = window.isEchoTeacherMode();
    if (teacher) {
      if (studentView) return;
      studentView = {
        page, practising, color: initialNm, factor: expansionFactor,
        journalOpen: el('echo-journal').open,
        message: el('echo-transmission').textContent,
        flight: page > 0 && page < 4 ? window.captureEchoFlight() : null
      };
      window.setDistanceTeacherMode(true);
      open(page || 1, 'Choisissez une étape ou la carte d’Écho.');
    } else if (studentView) {
      const resume = studentView;
      studentView = null;
      window.setDistanceTeacherMode(false);
      initialNm = resume.color;
      el('initial-color').value = String(initialNm);
      setExpansion(resume.factor);
      open(resume.page, resume.message, false, resume);
    }
  });
  window.echoStagePassed = n => !window.isEchoTeacherMode() && n <= game.evidence.length && !practising;
  window.replayEchoStage = () => {
    if (page < 1 || page > 3) return;
    practising = !window.isEchoTeacherMode() && page <= game.evidence.length;
    selectStep(page);
    el('echo-transmission').textContent = window.isEchoTeacherMode() ? 'Démonstration reprise au début de cette étape.' : 'Tu recommences cette étape. Tu gardes tes preuves.';
    el('step-title').focus();
  };
  window.continueEchoGame = () => open(game.evidence.length + 1);
  window.passEchoStage = (n, outcome) => {
    if (page !== n) return;
    if (window.isEchoTeacherMode()) {
      open(n + 1, 'Réponse correcte.');
      return;
    }
    if (!practising && game.evidence.length + 1 !== n) return;
    const proof = evidenceForCurrentFlight(n);
    if (!proof) return;
    if (practising) {
      open(n + 1, 'Étape réussie à nouveau !');
      return;
    }
    game.evidence.push(proof);
    save();
    const next = n < 3 ? 'Étape suivante : ' + names[n] + '.' : 'Tu peux ouvrir la carte d’Écho.';
    const revised = outcome?.revised ? ' Ta mesure t’a aidé à changer de réponse.' : '';
    open(n + 1, 'Étape réussie !' + revised + ' ' + next);
  };
  window.addEventListener('echo-final-restarted', () => {
    if (window.isEchoTeacherMode() || page !== 4 || game.evidence.length !== 3) return;
    game.complete = false;
    save();
    refreshRoute();
    el('echo-transmission').textContent = 'Tu recommences le défi final. Tu gardes tes trois preuves.';
  });
  window.addEventListener('echo-complete', () => {
    if (window.isEchoTeacherMode() || page !== 4 || game.evidence.length !== 3 || game.complete) return;
    game.complete = true;
    save();
    refreshRoute();
    el('echo-transmission').textContent = 'Bravo ! Tu as trouvé où placer Écho.';
  });
  stations.forEach((button, i) => button.addEventListener('click', () => {
    if (page !== i + 1) open(i + 1);
  }));
  el('echo-start').addEventListener('click', () => {
    game.started = true;
    save();
    open(1, 'Étape 1. Observe la lumière.');
  });
  el('echo-reset').addEventListener('click', () => {
    if (page > 0 && page < 4 && playing) pause();
    const teacher = window.isEchoTeacherMode();
    el('echo-reset-title').textContent = teacher ? 'Recommencer la démonstration ?' : 'Commencer une nouvelle partie ?';
    el('echo-reset-note').textContent = teacher ? 'Vous repartirez à l’étape 1, avec toutes les étapes ouvertes.' : 'Tu perdras les preuves de cette partie. Tu repartiras à l’étape 1.';
    el('echo-cancel-reset').textContent = teacher ? 'Continuer la démonstration' : 'Continuer ma partie';
    el('echo-confirm-reset').textContent = teacher ? 'Recommencer la démonstration' : 'Recommencer le jeu';
    dialog.returnValue = '';
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'reset' || dialog.open) return;
    window.resetDistanceGame();
    el('initial-color').value = '450';
    initialNm = 450;
    setExpansion(4);
    if (window.isEchoTeacherMode()) {
      open(1, 'Choisissez une étape ou la carte d’Écho.');
      return;
    }
    game = empty();
    save();
    open(0);
  });
  window.startEchoCampaign = () => {
    restore();
    open(game.started ? game.evidence.length + 1 : 0, '', false);
  };
})();
