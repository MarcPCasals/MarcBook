// The film reuses the simulator's galaxies, wave, ruler and physical time.
// Only playback time is scripted. The middle shot holds the image for reading.
window.echoFilm = (() => {
  const el = id => document.getElementById(id);
  const progress = el('film-progress');
  const duration = progress.max;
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
    const scene = elapsed < 6 ? 0 : elapsed < 10 ? 1 : elapsed < duration ? 2 : 3;
    freezeTime = scene === 0 ? null : stop;
    time = scene === 0 ? stop * elapsed / 6
      : scene === 1 ? stop
      : scene === 2 ? stop + (arrivalTime() - stop) * (elapsed - 10) / (duration - 10)
      : arrivalTime();
    draw();
    progress.value = elapsed;
    if (scene === shot) return;
    shot = scene;
    const nm = frozenWavelength();
    const captions = [
      ['L’Univers est en expansion', 'La lumière part à ' + initialNm + ' nm. Pendant son voyage, l’espace grandit et les deux crêtes s’écartent.'],
      ['Arrêt sur image', 'Dans ce modèle, l’expansion s’arrête ici. La règle indique ' + nm + ' nm.'],
      ['La lumière continue son voyage', 'La petite onde avance vers nous. L’espace ne grandit plus et les crêtes gardent le même écart.'],
      ['La lumière est arrivée', 'À l’arrêt de l’expansion, on lisait ' + nm + ' nm. À l’arrivée, on lit encore ' + nm + ' nm. Le voyage seul n’a pas étiré l’onde.']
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
    el('experiment').scrollIntoView({block: 'start', behavior: 'instant'});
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
      el('experiment').scrollIntoView({block: 'start'});
    } else paused = !paused;
    previous = shot = null;
    render();
    if (!paused) frame = requestAnimationFrame(tick);
  });
  return {open, close, active: () => active, elapsed: () => elapsed, running: () => active && !paused && elapsed < duration};
})();
