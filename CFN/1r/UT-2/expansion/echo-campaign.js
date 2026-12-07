// Only completed investigations are kept. Reopening this tab resumes at the next station.
(() => {
  const key = 'marcbook-operation-echo-v1';
  const el = id => document.getElementById(id);
  const stations = Array.from(document.querySelectorAll('.echo-route button'));
  const names = ['Signal témoin', 'Lecture du spectre', 'Test de l’arrêt'];
  const empty = () => ({started: false, evidence: [], complete: false});
  let game = empty();
  let page = 0;

  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key));
      if (saved?.started !== true || !Array.isArray(saved.evidence) || saved.evidence.length > 3) return;
      if (!saved.evidence.every(proof => proof && Number.isFinite(proof.start) && Number.isFinite(proof.end))) return;
      game = {started: true, evidence: saved.evidence, complete: saved.complete === true && saved.evidence.length === 3};
    } catch { /* The activity also works in a tab with storage disabled. */ }
  }
  function save() {
    try { sessionStorage.setItem(key, JSON.stringify(game)); } catch { /* Keep playing in memory. */ }
  }
  function refreshRoute() {
    const count = game.evidence.length;
    el('echo-brief').hidden = game.started;
    el('echo-header').hidden = !game.started;
    el('echo-lab').hidden = el('missions').hidden = page < 1 || page > 3;
    el('distance-game').hidden = page !== 4;
    for (const [index, button] of stations.entries()) {
      const n = index + 1;
      const passed = n === 4 ? game.complete : n <= count;
      button.disabled = !game.started || n > count + 1;
      button.classList.toggle('echo-passed', passed);
      if (page === n) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      let status = 'À explorer';
      if (button.disabled) status = n === 4 ? 'Verrouillée' : 'Verrouillé';
      if (!game.started && n === 1) status = 'Premier poste';
      if (page === n) status = 'En cours';
      if (passed) status = n === 4 ? 'Écho localisée' : 'Preuve acquise';
      button.querySelector('small').textContent = status;
    }
    el('echo-count').textContent = 'Dossier · ' + count + '/3 preuves';
    const list = el('echo-evidence');
    list.replaceChildren();
    const notes = [
      p => `Sans expansion, le signal avance. Il est émis et reçu à ${p.end} nm.`,
      p => `Avec expansion, l’écart A–B et l’onde grandissent ensemble. Le signal passe de ${p.start} à ${p.end} nm.`,
      p => `Après l’arrêt de l’expansion, le signal continue. À l’arrêt et à l’arrivée, tu as mesuré ${p.end} nm.`
    ];
    game.evidence.forEach((proof, index) => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = names[index] + '. ';
      item.append(name, notes[index](proof));
      list.append(item);
    });
  }
  function open(n, announce = '', focus = true) {
    if (n !== 0 && (!game.started || n > game.evidence.length + 1 || n > 4)) return;
    page = n;
    stopClock();
    el('echo-journal').open = false;
    refreshRoute();
    el('echo-transmission').textContent = announce;
    if (n === 4) {
      window.openDistanceGame({completed: game.complete});
    } else if (n > 0) {
      selectStep(n);
      if (focus) el('step-title').focus({preventScroll: true});
    }
    if (focus) {
      const destination = n === 0 ? el('echo-brief') : document.querySelector('.echo-route');
      destination.scrollIntoView({block: 'start'});
      if (n === 0) el('echo-start').focus({preventScroll: true});
    }
  }
  window.echoStagePassed = n => n <= game.evidence.length;
  window.continueEchoGame = () => open(game.evidence.length + 1);
  window.passEchoStage = (n, outcome) => {
    if (page !== n || game.evidence.length + 1 !== n) return;
    const proof = evidenceForCurrentFlight(n);
    if (!proof) return;
    game.evidence.push(proof);
    save();
    const next = n < 3 ? 'Poste suivant : ' + names[n] + '.' : 'Le catalogue de référence est ouvert. À toi de situer Écho.';
    const revised = outcome?.revised ? ' Tu as corrigé ta prévision grâce à ta mesure.' : '';
    open(n + 1, 'Preuve acquise. ' + outcome.message + revised + ' ' + next);
  };
  window.addEventListener('echo-complete', () => {
    if (page !== 4 || game.evidence.length !== 3 || game.complete) return;
    game.complete = true;
    save();
    refreshRoute();
    el('echo-transmission').textContent = 'Rapport validé. La position d’Écho figure sur ta carte.';
  });
  stations.forEach((button, i) => button.addEventListener('click', () => {
    if (page !== i + 1) open(i + 1);
  }));
  el('echo-start').addEventListener('click', () => {
    game.started = true;
    save();
    open(1, 'Premier poste ouvert. Vérifie le signal de référence.');
  });
  const dialog = el('echo-reset-dialog');
  el('echo-reset').addEventListener('click', () => {
    if (page > 0 && page < 4 && playing) pause();
    dialog.returnValue = '';
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'reset') return;
    game = empty();
    save();
    window.resetDistanceGame();
    el('initial-color').value = '450';
    initialNm = 450;
    open(0);
  });
  window.startEchoCampaign = () => {
    restore();
    open(game.started ? game.evidence.length + 1 : 0, '', false);
  };
})();
