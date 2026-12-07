(() => {
  const synth = window.speechSynthesis;
  if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') return;

  // Read the same short instructions and choices the pupil can see. Restrict
  // text selection to these game elements, including for the final report.
  function spokenText(text) {
    return text.trim().replace(/\bnm\b/g, 'nanomètres').replace(/×/g, 'fois').replace(/\s+/g, ' ');
  }
  function lines(selectors) {
    return Array.from(document.querySelectorAll(selectors))
      .filter(element => element.getClientRects().length > 0)
      .map(element => spokenText(element.innerText))
      .filter(Boolean);
  }
  function finalInstructions() {
    if (!document.getElementById('echo-estimate').hidden) {
      const distances = Array.from(document.querySelectorAll('#echo-estimate tbody tr'), row => {
        const [name, signal, distance] = Array.from(row.cells, cell => spokenText(cell.innerText));
        return name + ', ' + signal + ', à ' + distance + ' milliards d’années-lumière.';
      });
      return [...lines('#echo-estimate h3, #echo-estimate > p'), ...distances,
        ...lines('#echo-estimate legend, #echo-distance-unit, #echo-estimate label, #echo-feedback')];
    }
    return lines('#echo-final-brief, #echo-shift h3, #echo-shift .echo-signal div, #echo-shift legend, #echo-shift label, ' +
      '#echo-refs h3, #echo-catalogue > p, #echo-refs legend, #echo-ref-help, #echo-refs tbody tr, ' +
      '#echo-report h3, #echo-report p, #echo-feedback');
  }
  // Some browsers load their voices asynchronously after this first call.
  synth.getVoices();
  function frenchVoice() {
    const voices = synth.getVoices().filter(voice => /^fr(?:[-_]|$)/i.test(voice.lang));
    const frenchFrance = voice => /^fr[-_]FR\b/i.test(voice.lang);
    return voices.find(voice => voice.localService && frenchFrance(voice)) ||
      voices.find(voice => voice.localService) || voices.find(frenchFrance) || voices[0];
  }
  let active;
  function finish(cancel) {
    if (!active) return;
    const {button} = active;
    active = null;
    button.textContent = 'Écouter';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', button.dataset.listenLabel);
    if (cancel) synth.cancel();
  }
  function stop() { finish(true); }

  function addButton(anchorId, label, read) {
    const anchor = document.getElementById(anchorId);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'echo-listen';
    button.dataset.listenLabel = 'Écouter ' + label;
    button.setAttribute('aria-label', button.dataset.listenLabel);
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Écouter';
    const message = document.createElement('span');
    message.className = 'echo-listen-note';
    message.setAttribute('role', 'status');
    anchor.after(button, message);

    button.addEventListener('click', () => {
      if (active?.button === button) { stop(); return; }
      stop();
      const sentences = read();
      if (!sentences.length) return;
      message.textContent = '';
      const session = {button, utterance: null};
      active = session;
      button.textContent = 'Arrêter la voix';
      button.setAttribute('aria-label', 'Arrêter la voix');
      button.setAttribute('aria-pressed', 'true');
      const voice = frenchVoice();
      function speak(index) {
        if (active !== session) return;
        if (index === sentences.length) { finish(false); return; }
        const utterance = new SpeechSynthesisUtterance(sentences[index]);
        session.utterance = utterance;
        utterance.lang = 'fr-FR';
        if (voice) utterance.voice = voice;
        utterance.rate = .88;
        utterance.onend = () => speak(index + 1);
        utterance.onerror = () => {
          if (active !== session) return;
          stop();
          message.textContent = 'La voix est indisponible sur cet appareil.';
        };
        synth.speak(utterance);
      }
      speak(0);
    });
  }
  addButton('brief-title', 'la mission', () => lines('.echo-intro > p:not(.echo-kicker)'));
  addButton('prompt', 'la consigne', () => lines('#mission-scene, #scenario, #prompt, #result, #point-feedback'));
  addButton('mission-question', 'la prévision et les choix', () => lines('#mission-question, #mission-guesses label'));
  addButton('stop-prompt', 'la question sur l’arrêt', () => lines('.measure-record > div, #stop-prompt, .stop-answers button, #stop-feedback'));
  addButton('mission-title', 'la question de l’étape', () => lines(
    '#mission-task span, #mission-reading label, #mission-vocabulary, #evidence-question, #evidence-choices label, #mission-feedback'
  ));
  addButton('echo-title', 'le défi final', finalInstructions);

  // Cancel before a click can change a stage, reveal a correction, or open
  // a dialog. Only this game’s own active utterance triggers cancellation.
  document.addEventListener('click', event => {
    if (active && !event.target.closest('.echo-listen') &&
        event.target.closest('button, a, input, select, summary, label')) stop();
  }, true);
  document.addEventListener('change', stop);
  document.addEventListener('submit', stop, true);
  document.addEventListener('echo-teacher-open', stop);
  document.addEventListener('echo-reading-open', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  new MutationObserver(stop).observe(document.querySelector('.echo-route'), {
    attributes: true, subtree: true, attributeFilter: ['aria-current']
  });
})();
