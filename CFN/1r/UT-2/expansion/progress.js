(() => {
  const el = id => document.getElementById(id);
  const dialog = el('progress-dialog');
  const feedback = el('progress-feedback');
  const review = el('progress-import-review');
  const keys = ['marcbook-operation-echo-v1', 'marcbook-echo-prof-v1', 'marcbook-echo-reading-v1'];
  let pending = null;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key) || sessionStorage.getItem(key)); } catch { return null; }
  }
  el('progress-open').addEventListener('click', () => {
    document.dispatchEvent(new Event('echo-reading-open'));
    pending = null;
    review.hidden = true;
    feedback.textContent = '';
    el('progress-file').value = '';
    const backup = window.echoProgressData.makeBackup(window.echoGameSnapshot(), read(keys[1]), window.echoReadingSnapshot());
    el('progress-export').href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup, null, 2));
    el('progress-export').download = 'operation-echo-' + new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Andorra'}).format(new Date()) + '.json';
    dialog.showModal();
  });
  el('progress-export').addEventListener('click', () => {
    feedback.textContent = 'Garde ce fichier JSON pour reprendre ta partie.';
  });
  el('progress-file').addEventListener('change', async event => {
    pending = null;
    review.hidden = true;
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 524288) throw new Error('Trop grand');
      pending = window.echoProgressData.parseBackup(await file.text());
      const level = {guided: 'Facile', normal: 'Normal', challenge: 'Difficile'}[pending.game.level];
      el('progress-import-summary').textContent = 'Niveau ' + level + ' · ' + pending.game.evidence.length + '/3 preuves. Reprendre cette partie remplacera la partie actuelle sur cet appareil.';
      feedback.textContent = '';
      review.hidden = false;
    } catch {
      feedback.textContent = 'Ce fichier n’est pas une sauvegarde d’Écho valide. Ta partie actuelle est conservée.';
    }
  });
  el('progress-import-confirm').addEventListener('click', () => {
    if (!pending) return;
    let previous;
    try {
      previous = keys.map(key => localStorage.getItem(key));
      window.pauseEchoSaving(true);
      const values = [pending.game, pending.piu, pending.reading];
      keys.forEach((key, index) => localStorage.setItem(key, JSON.stringify(values[index])));
      try { sessionStorage.removeItem('marcbook-echo-study-page-v1'); } catch { /* The imported mission also works without tab storage. */ }
      location.reload();
    } catch {
      if (previous) keys.forEach((key, index) => {
        try { if (previous[index] === null) localStorage.removeItem(key); else localStorage.setItem(key, previous[index]); } catch { /* Keep the current game in memory. */ }
      });
      window.pauseEchoSaving(false);
      feedback.textContent = 'Impossible d’ouvrir cette sauvegarde sur ce navigateur. Ta partie actuelle est conservée.';
    }
  });
})();
