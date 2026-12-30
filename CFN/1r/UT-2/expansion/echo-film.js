// The film reuses the simulator's galaxies, wave, ruler and physical time.
// Piu's captions appear before the corresponding movement and stay in place.
window.echoFilm = (() => {
  const el = id => document.getElementById(id);
  const progress = el('film-progress');
  const {start, freeze, cue, resume, duration} = window.echoProgressData.filmTiming;
  progress.max = duration;
  const pause = el('film-pause');
  let active = false;
  let paused = false;
  let elapsed = 0;
  let previous;
  let frame;
  let shot;
  let stop;
  let finish;

  function render() {
    const scene = elapsed < freeze ? 0 : elapsed < cue ? 1 : elapsed < duration ? 2 : 3;
    freezeTime = scene === 0 ? null : stop;
    time = elapsed < freeze ? stop * Math.max(0, elapsed - start) / (freeze - start)
      : elapsed < resume ? stop
      : elapsed < duration ? stop + (arrivalTime() - stop) * (elapsed - resume) / (duration - resume)
      : arrivalTime();
    draw();
    progress.value = elapsed;
    if (scene === shot) return;
    shot = scene;
    const nm = frozenWavelength();
    const captions = [
      ['L’Univers est en expansion', 'Regarde les deux crêtes. Elles vont s’écarter.'],
      ['Arrêt sur image', 'Ici, l’expansion s’arrête. Le losange indique ' + nm + ' nm.'],
      ['En haut, la lumière avance', 'En bas, le losange reste à ' + nm + ' nm.'],
      ['La lumière est arrivée', 'Depuis l’arrêt de l’expansion, l’écart est resté à ' + nm + ' nm. C’est l’expansion qui a étiré l’onde.']
    ];
    el('film-phase').textContent = captions[scene][0];
    el('film-caption').textContent = captions[scene][1];
    el('film-end').hidden = scene !== 3;
    pause.textContent = scene === 3 ? 'Revoir' : paused ? 'Reprendre' : 'Pause';
    if (scene === 3) {
      finish({distance: initialDistance, start: initialNm, end: nm});
      requestAnimationFrame(() => {
        if (active && shot === 3) el('film-end').scrollIntoView({block: 'nearest'});
      });
    }
  }
  function tick(now) {
    if (!active || paused) return;
    // Do not let a background tab or an open help window skip a caption.
    if (document.hidden || document.querySelector('dialog[open]')) previous = null;
    else {
      if (previous != null) elapsed = Math.min(duration, elapsed + Math.min(250, now - previous) / 1000);
      previous = now;
      render();
    }
    if (elapsed < duration) frame = requestAnimationFrame(tick);
  }
  function showFilm() {
    if (active) el('experiment').scrollIntoView({block: 'start', behavior: 'instant'});
  }
  el('reading-dialog').addEventListener('close', showFilm);
  function open(reference, proof, savedTime, onFinish) {
    active = true;
    paused = false;
    previous = shot = null;
    finish = onFinish;
    elapsed = proof ? duration : savedTime || 0;
    initialNm = (proof || reference).start;
    initialDistance = (proof || reference).distance;
    el('initial-color').value = String(initialNm);
    el('initial-distance').value = String(initialDistance);
    el('echo-workspace').classList.add('watch-film');
    el('experiment').classList.remove('mission-completed');
    el('mark-reading').disabled = true;
    el('experiment').hidden = el('echo-film').hidden = el('film-title').hidden = false;
    selectStep(3, true);
    // Older completed missions can have a different stop, chosen by the pupil.
    stop = proof ? Math.min(tripDuration(), (proof.end / initialNm - 1) / expansionRate) : predictionTime();
    resize();
    render();
    el('film-title').focus({preventScroll: true});
    showFilm();
    if (elapsed < duration) frame = requestAnimationFrame(tick);
  }
  function close() {
    if (!active) return;
    active = false;
    cancelAnimationFrame(frame);
    el('echo-workspace').classList.remove('watch-film');
    el('echo-film').hidden = el('film-title').hidden = true;
  }
  pause.addEventListener('click', () => {
    if (!active) return;
    cancelAnimationFrame(frame);
    if (elapsed === duration) {
      elapsed = 0;
      paused = false;
      showFilm();
    } else paused = !paused;
    previous = shot = null;
    render();
    if (!paused) frame = requestAnimationFrame(tick);
  });
  return {open, close, active: () => active, elapsed: () => elapsed, running: () => active && !paused && elapsed < duration};
})();
