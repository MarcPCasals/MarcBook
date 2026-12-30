// Messages are triggered by activity events. Playback frames never add messages.
(() => {
  const get = id => document.getElementById(id);
  const storageKey = 'marcbook-echo-prof-v1';
  const log = get('prof-messages');
  const unread = get('prof-unread');
  let messages = [];
  let seen = new Set();
  let page = 0;
  let phase = '';
  let action = null;
  let teacher = false;
  let studentConversation;
  let studying = false;
  let studyConversation;
  let highlighted;
  let feedbackReady = false;
  let entryReady = false;
  let revealSequence = 0;
  const reveals = new WeakMap();
  function coverContent(ids = [], view) {
    if ((!ids.length && !view) || window.isEchoFreeMode?.()) return null;
    const record = {key: String(++revealSequence), elements: ids.map(get).filter(Boolean), view};
    for (const element of record.elements) element.dataset.piuBeforeRead = record.key;
    return record;
  }
  function revealContent(record, scroll = true) {
    if (!record) return;
    const revealed = [];
    for (const element of record.elements) {
      if (element.dataset.piuBeforeRead === record.key) {
        delete element.dataset.piuBeforeRead;
        revealed.push(element);
      }
    }
    // The first thing to observe can be well above the button that just appeared.
    if (scroll && (revealed.length || record.view)) requestAnimationFrame(() => {
      if (window.isEchoFreeMode?.()) return;
      const first = (record.view && get(record.view)) || revealed.find(element => element.checkVisibility());
      if (first === get('flight-controls')) {
        // Frame the controls AND the drawings before the pupil starts the clock.
        first.closest('.flight-tools').scrollIntoView({block: 'start', behavior: 'instant'});
      } else if (first) window.echoReveal?.(first, false);
    });
  }
  function revealAll() {
    for (const element of document.querySelectorAll('[data-piu-before-read]')) delete element.dataset.piuBeforeRead;
  }

  function save() {
    if (teacher || studying || window.echoImporting) return;
    try { localStorage.setItem(storageKey, JSON.stringify(messages)); } catch { /* Guidance also works without storage. */ }
  }
  const typing = get('prof-typing');
  const moods = {
    hello: ['salutacio-alegre', 'Piu te salue'],
    thinking: ['pensant', 'Piu réfléchit avec toi'],
    working: ['concentrat-fent-feina', 'Piu prend des notes'],
    pleased: ['satisfet', 'Piu est content de ta découverte'],
    proud: ['orgullos', 'Piu est fier de ton travail'],
    celebrate: ['celebracio', 'Piu fête la mission réussie'],
    waiting: ['esperant', 'Piu te laisse observer']
  };
  let pending = [];
  let current = null;
  let typingTimer;
  let notebookStatus = '';
  function expression(mood) {
    const [file, alt] = moods[mood] || moods.working;
    return {src: 'piu/' + file + '.png', alt};
  }
  function react(mood) {
    const face = expression(mood);
    get('piu-avatar').src = face.src;
    get('piu-avatar').alt = face.alt;
  }
  function updateCount() {
    const count = messages.filter(message => message.unread).length;
    unread.hidden = count === 0;
    get('prof-count').textContent = count;
    unread.setAttribute('aria-label', count + (count === 1 ? ' message à lire.' : ' messages à lire.') + ' Voir le premier message non lu.');
  }
  function bubble(message) {
    const item = document.createElement('div');
    item.className = 'prof-bubble ' + message.sender;
    item.dataset.piuMessage = message.at || 'legacy';
    const sender = document.createElement('strong');
    sender.className = 'prof-sender';
    sender.textContent = message.sender === 'student' ? 'Toi' : 'Piu';
    item.append(sender);
    if (message.sender === 'prof') {
      const face = document.createElement('img');
      Object.assign(face, expression(message.mood), {width: 56, height: 56, className: 'piu-expression'});
      item.append(face);
    }
    for (const line of message.text.split('\n')) {
      const paragraph = document.createElement('p');
      paragraph.textContent = line;
      item.append(paragraph);
    }
    const footer = document.createElement('div');
    footer.className = 'prof-receipt';
    if (message.sender === 'prof') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'prof-read';
      function renderReceipt() {
        item.classList.toggle('unread', message.unread);
        button.replaceChildren();
        button.setAttribute('aria-label', message.unread ? 'Pas encore lu. Marquer ce message comme lu.' : 'Lu');
        if (message.unread) button.textContent = 'Pas encore lu';
        else {
          const ticks = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          ticks.setAttribute('viewBox', '0 0 26 18');
          ticks.setAttribute('width', '26');
          ticks.setAttribute('height', '18');
          ticks.setAttribute('aria-hidden', 'true');
          const strokes = document.createElementNS(ticks.namespaceURI, 'path');
          strokes.setAttribute('d', 'M2 9l4 4L17 2M11 11l2 2L24 2');
          ticks.append(strokes);
          button.append(ticks);
        }
        button.disabled = !message.unread;
      }
      button.addEventListener('click', () => {
        message.unread = false;
        revealContent(reveals.get(message));
        renderReceipt();
        updateCount();
        save();
      });
      renderReceipt();
      footer.append(button);
    }
    if (message.at && Number.isFinite(Date.parse(message.at))) {
      const time = document.createElement('time');
      time.dateTime = message.at;
      time.textContent = new Intl.DateTimeFormat('fr', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Andorra'}).format(new Date(message.at));
      footer.append(time);
    }
    item.append(footer);
    log.insertBefore(item, typing);
  }
  // Scroll only the chat. Looking up a word must not move the exercise or take focus.
  let following = true;
  function showMessage(item) {
    log.scrollTop += item.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
  }
  function latest() {
    following = true;
    const last = typing.previousElementSibling;
    if (last && typing.hidden) showMessage(last);
    else log.scrollTop = log.scrollHeight;
  }
  log.addEventListener('scroll', () => {
    const last = typing.previousElementSibling;
    const top = last ? last.getBoundingClientRect().top - log.getBoundingClientRect().top : 0;
    following = log.scrollHeight - log.scrollTop - log.clientHeight < 30 || (top >= -1 && top < 12);
  });
  new ResizeObserver(() => {
    if (following && log.clientHeight) latest();
  }).observe(log);
  unread.addEventListener('click', () => {
    const first = log.querySelector('.prof-bubble.unread');
    if (!first) return;
    showMessage(first);
    // Start a long message at the first line. Tab then reaches the receipt.
    if (first.offsetHeight + 8 > log.clientHeight) {
      first.tabIndex = -1;
      first.focus({preventScroll: true});
    } else first.querySelector('.prof-read').focus({preventScroll: true});
  });
  function displayHistory() {
    log.replaceChildren(typing);
    messages.forEach(bubble);
    updateCount();
    react(messages.findLast(message => message.sender === 'prof')?.mood || 'hello');
    latest();
  }
  function append(message) {
    const delivered = {sender: message.sender, text: message.text, mood: message.mood, at: new Date().toISOString(), unread: message.sender === 'prof'};
    if (message.reveal) reveals.set(delivered, message.reveal);
    messages.push(delivered);
    if (messages.length > 80) {
      messages.shift();
      log.querySelector('.prof-bubble')?.remove();
    }
    bubble(delivered);
    updateCount();
    // Observations and their instructions arrive together. Reading unlocks actions.
    revealContent(message.revealOnDelivery);
    if (message.sender === 'prof') react(message.mood);
    // Reading a receipt changes the footer height. Its scroll event can clear
    // "following" even though the pupil has just advanced to a new task.
    if (following || message.sender === 'student' || !window.isEchoFreeMode()) {
      latest();
      const item = typing.previousElementSibling;
      requestAnimationFrame(() => {
        if (delivered.unread && item === typing.previousElementSibling && typing.hidden) latest();
      });
    }
    save();
  }
  function cancelPending(test = () => true) {
    const forget = message => {
      if (message.key) seen.delete(message.key);
      revealContent(message.reveal, false);
      revealContent(message.revealOnDelivery, false);
    };
    if (current && test(current)) {
      clearTimeout(typingTimer);
      forget(current);
      current = null;
      typing.hidden = true;
    }
    pending = pending.filter(message => {
      if (!test(message)) return true;
      forget(message);
      return false;
    });
  }
  function pump() {
    if (current || !pending.length) return;
    current = pending.shift();
    // The first greeting is immediate. Later messages take 0.8–3.5 s,
    // depending on their length. Only one typing timer can be active.
    if (!messages.some(message => message.sender === 'prof')) {
      const first = current;
      current = null;
      append(first);
      pump();
      return;
    }
    typing.hidden = false;
    if (following) latest();
    const delay = Math.min(3500, Math.max(800, 500 + [...current.text].length * 10));
    typingTimer = setTimeout(() => {
      const message = current;
      current = null;
      typing.hidden = true;
      append(message);
      pump();
    }, delay);
  }
  function send(text, sender = 'prof', options = {}) {
    const kind = options.kind || 'guidance';
    if (sender === 'student') {
      cancelPending();
      append({sender, text});
      return;
    }
    // New instructions replace commands for an action already performed.
    if (kind === 'guidance') cancelPending(message => message.kind === 'guidance');
    const previous = messages.at(-1);
    const resuming = window.echoRestoring?.() && !window.isEchoFreeMode();
    // A request for help doesn't start a new task. Keep the reply and its receipt
    // when the restored instruction is the one just before the exchange.
    if (resuming && messages.at(-2)?.sender === 'student') {
      let index = messages.length - 1;
      while (index >= 2 && messages[index - 1].sender === 'student') index -= 2;
      if (messages[index].sender === 'prof' && messages[index].text === text) {
        revealContent(coverContent(options.withMessage, options.view));
        return;
      }
    }
    // Keep the receipt and glossary anchor when restoring an old instruction.
    // A pending step can only have one unread message in a guided game.
    const oldIntro = options.replaceText && previous?.text === options.replaceText;
    const pendingStep = previous?.unread && resuming && messages.at(-2)?.sender !== 'student' && previous.text !== text;
    if (previous?.sender === 'prof' && (oldIntro || pendingStep)) {
      previous.text = text;
      previous.mood = options.mood || 'working';
      displayHistory();
      save();
    }
    const reveal = coverContent(options.beforeRead);
    const revealOnDelivery = coverContent(options.withMessage, options.view);
    const tail = pending.at(-1) || current || messages.at(-1);
    if (tail?.text === text && tail.sender === sender) {
      if (reveal) {
        if (messages.includes(tail)) {
          if (tail.unread) reveals.set(tail, reveal);
          else revealContent(reveal);
        } else tail.reveal = reveal;
      }
      if (revealOnDelivery) {
        if (messages.includes(tail)) revealContent(revealOnDelivery);
        else tail.revealOnDelivery = revealOnDelivery;
      }
      pump();
      return;
    }
    pending.push({sender, text, mood: options.mood || 'working', kind, key: options.key, reveal, revealOnDelivery});
    pump();
  }
  function once(key, text, options = {}) {
    if (seen.has(key)) return;
    send(text, 'prof', {...options, key});
    seen.add(key);
  }
  function setAction(label, target, hint, returnTarget = null) {
    if (action?.target !== target) highlighted?.classList.remove('prof-target');
    action = {label, target, hint, returnTarget};
    get('prof-action').textContent = label;
    get('prof-action').disabled = !target;
    get('prof-location').textContent = target === '#echo-reason-title' ? 'À expliquer à voix haute'
      : ['#echo-notebook-title', '#echo-transfer-title'].includes(target) ? 'À faire dans ton cahier' : 'À faire sur cet écran';
  }
  window.echoReveal = (element, focus = true) => {
    if (!element || !element.checkVisibility()) return;
    element.classList.remove('echo-reveal');
    const rect = element.getBoundingClientRect();
    element.classList.add('echo-reveal');
    if (rect.top < 8 || rect.bottom > innerHeight - 10) {
      element.scrollIntoView({block: rect.height > innerHeight * .7 ? 'start' : 'center'});
    }
    if (!focus) return;
    if (!element.matches('button, input, select, a, summary, [tabindex]')) element.tabIndex = -1;
    element.focus({preventScroll: true});
  };
  function pointTo(target) {
    if (target === '#mission-guesses') get('mission-prediction').open = true;
    const element = typeof target === 'string' ? document.querySelector(target) : target;
    if (!element || !element.checkVisibility()) return;
    highlighted?.classList.remove('prof-target');
    element.closest('details')?.setAttribute('open', '');
    element.classList.add('prof-target');
    highlighted = element;
    const showExperiment = ['toggle', 'freeze', 'space-figure'].includes(element.id);
    const scrollTarget = showExperiment ? element.closest('.instrument').querySelector('.flight-tools') : element;
    const alignTop = showExperiment || element.matches('#mission-title, #echo-shift-title, #echo-catalogue-title, #echo-estimate-title, #echo-reason-title, #echo-notebook-title, #echo-report-title, #echo-transfer-title, #echo-signal-title');
    scrollTarget.scrollIntoView({block: alignTop ? 'start' : 'center', behavior: 'instant'});
    if (!element.matches('button, input, select, a, [tabindex]')) element.tabIndex = -1;
    element.focus({preventScroll: true});
  }
  function followAction() {
    const next = action;
    pointTo(next?.target);
    if (next?.returnTarget) setAction('Corriger ma réponse', next.returnTarget,
      'Garde tes autres réponses. Corrige la question, puis appuie sur « Vérifier ma réponse ».');
  }
  get('prof-action').addEventListener('click', followAction);
  function completionMessage() {
    const level = window.echoLevel();
    const ending = level === 'challenge'
      ? 'Tu as réussi le dernier niveau. Tu peux maintenant revoir les essais en mode étude.'
      : 'Tu peux revoir tes essais en mode étude ou tenter le niveau ' + (level === 'guided' ? 'Normal' : 'Difficile') + '.';
    return 'Mission terminée ! Grâce à toi, notre carte et nos dessins sont prêts pour la visite.\n' + ending + '\nPour garder une copie, ouvre « Ma sauvegarde » tout en haut de la page.';
  }
  get('prof-help').addEventListener('click', () => {
    send('Je suis bloqué.', 'student');
    send('On regarde ensemble.\n' + (action?.hint || 'Lis mon dernier message. Le bouton te montre où aller.'), 'prof', {mood: 'thinking'});
    followAction();
  });
  get('prof-cahier').addEventListener('click', () => {
    send('Quand dois-je écrire dans mon cahier ?', 'student');
    if (window.isEchoStudyMode()) {
      send('En mode étude, il n’y a pas de nouveau travail obligatoire.\nRelis ton cahier et compare tes dessins avec le bilan. Tu peux refaire un dessin pour t’entraîner.');
      return;
    }
    if (phase === 'notebook' && get('echo-notebook-drawings').checked && get('echo-notebook-transfer').checked) {
      send('Ton cahier est prêt pour la visite. Tu peux le comparer au bilan dans le mode étude.', 'prof', {mood: 'celebrate'});
      return;
    }
    if (phase === 'reason') {
      send('D’abord, explique ton idée à voix haute. Choisis ton essai à l’écran. Ensuite, je te montrerai le travail dans ton cahier.');
      return;
    }
    if (phase === 'notebook') {
      send(action.hint);
      return;
    }
    send('Pour le moment, tu peux laisser ton cahier fermé. Je garde tes mesures pendant que tu réponds à l’écran.\nJe te dirai quand l’ouvrir pour préparer la visite.');
  });

  get('answer-success').addEventListener('beforetoggle', event => {
    if (event.newState === 'open') cancelPending();
  });
  function feedback(text, target, label = 'Revoir ma réponse', returnTarget = null) {
    if (!page || !text) return;
    cancelPending();
    send('On reprend ensemble.\n' + text + '\nEssaie à nouveau.', 'prof', {mood: 'thinking'});
    setAction(label, target, text, returnTarget);
  }
  function newAttempt(element) {
    element.dataset.tutorRevision = String((Number(element.dataset.tutorRevision) || 0) + 1);
  }
  document.addEventListener('submit', event => {
    if (event.target.id === 'mission-evidence') newAttempt(get('mission-feedback'));
    else if (event.target.closest('#distance-game')) newAttempt(get('echo-feedback'));
  }, true);
  document.addEventListener('click', event => {
    if (event.target.closest('#stop-question button')) newAttempt(get('stop-feedback'));
  }, true);
  function watchFeedback() {
    if (feedbackReady) return;
    feedbackReady = true;
    for (const [id, target] of [['mission-feedback', '#mission-title'], ['echo-feedback', '#distance-game'], ['stop-feedback', '#stop-prompt']]) {
      let previous = '';
      const element = get(id);
      new MutationObserver(() => {
        const text = window.echoAnswers.hint(element);
        const update = (element.dataset.tutorRevision || '') + ':' + text;
        if (update === previous) return;
        previous = update;
        if (!element.querySelector('.answer-error')) return;
        if (element.checkVisibility()) {
          const observation = element.dataset.tutorTarget;
          const currentQuestion = id === 'mission-feedback' && document.querySelector('#mission-questions > li:not([hidden]):not(.answered)');
          const invalid = document.querySelector('[aria-errormessage="' + id + '"]');
          const retry = invalid?.closest('li') || invalid?.closest('fieldset') || invalid || currentQuestion ||
            (id === 'echo-feedback' && get('distance-game').querySelector('form:not([hidden])')) || target;
          feedback(text, observation || retry, element.dataset.tutorLabel || 'Revoir ma réponse', observation ? retry : null);
        }
      }).observe(element, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-tutor-revision']});
    }
  }
  let invalidQueued = false;
  document.addEventListener('invalid', event => {
    if (!page || !event.target.closest('#mission-evidence, #distance-game')) return;
    if (invalidQueued) return;
    invalidQueued = true;
    requestAnimationFrame(() => { invalidQueued = false; });
    feedback('Il nous manque une réponse pour vérifier ton travail. Reviens à la case indiquée avant de continuer.', event.target);
  }, true);

  window.echoTutor = {
    setStudyMode(active) {
      if (active === studying) return;
      if (active) {
        studyConversation = {messages: messages.slice(), pending: [current, ...pending].filter(Boolean)};
        studying = true;
        this.reset();
      } else {
        cancelPending();
        studying = false;
        messages = studyConversation?.messages || [];
        pending = studyConversation?.pending || [];
        displayHistory();
        save();
      }
    },
    reset() {
      revealAll();
      cancelPending();
      messages = [];
      seen.clear();
      notebookStatus = '';
      entryReady = false;
      phase = '';
      page = 0;
      displayHistory();
      save();
    },
    enterPage(next) {
      revealAll();
      cancelPending();
      page = next;
      phase = '';
      notebookStatus = '';
      seen.clear();
      // A saved instruction for the former interactive third task no longer applies.
      if (next === 3 && !window.isEchoFreeMode() && messages.some(message => message.unread)) {
        messages = messages.filter(message => !message.unread);
        displayHistory();
        save();
      }
      entryReady = next > 0 && next < 4;
      watchFeedback();
      get('prof-context').textContent = teacher ? 'Démonstration' : next === 4 ? 'Le défi d’Écho' : 'Étape ' + next + ' sur 3';
      if (window.isEchoStudyMode()) {
        get('prof-context').textContent = 'Mode étude · Accès libre';
        return;
      }
      if (!next || next === 4 || !teacher) return;
      const intros = [
        '',
        'Pour notre premier essai, nous allons tester le voyage sans expansion.\nRepère le nombre en nm avant de cliquer sur « Lire ». Nous le comparerons à la mesure reçue.',
        'Pour comparer ce voyage au premier, compte les cases entre A et B.\nAppuie sur « Lire » pour voir ce qui se passe pendant le voyage.',
        'Nous voulons savoir ce qui écarte les crêtes.\nAppuie sur « Lire », puis sur « Arrêter l’expansion » pour tester ton idée.'
      ];
      if (window.echoLevel() === 'guided') intros[2] = 'Pour garder une trace du départ, lis le nombre de cases sous les galaxies. Appuie sur « Lire » pour le comparer à celui de l’arrivée.';
      if (window.echoLevel() === 'challenge') intros[2] = 'Pour tester l’effet de la distance, organise deux voyages de même couleur à des distances différentes.\nAppuie sur « Lire » pour commencer.';
      send(intros[next], 'prof', {kind: 'context', mood: next === 1 ? 'hello' : 'working'});
    },
    guide(key, text, label, target, hint, mood = 'working', beforeRead = [], withMessage = [], replaceText = '') {
      if (!page || phase === key) return;
      cancelPending();
      phase = key;
      entryReady = false;
      highlighted?.classList.remove('prof-target');
      send(text, 'prof', {mood, beforeRead, withMessage, replaceText});
      setAction(label, target, hint || text);
    },
    flight(state, task) {
      if (!page || page === 4) return;
      if (window.isEchoStudyMode()) {
        const key = state.runId + ':study-' + (state.arrived ? 'arrived' : state.waiting ? 'waiting' : state.playing ? 'playing' : 'ready');
        if (phase !== key) cancelPending();
        const focus = state.step === 1 ? 'Compare la mesure de départ avec celle de l’arrivée sans expansion.'
          : state.step === 2 ? 'Compare les cases entre A et B avec celles sous l’onde.'
          : 'Pendant le voyage, clique sur « Arrêter l’expansion ». Compare la mesure à cet instant et celle de l’arrivée.';
        if (state.arrived) once(key, 'Tu as reçu ' + state.nm + ' nm. Les questions sous les dessins sont ouvertes pour t’entraîner.\nTu peux aussi choisir une autre étape en haut de la page.');
        else if (state.waiting) once(key, 'La lumière attend ton intervention. Clique sur « Arrêter l’expansion » pour terminer le voyage ou sur « Aller à l’arrivée » pour voir le résultat.');
        else if (state.atStart) once(key, 'Mode étude · Modèle ' + state.step + '\nChoisis tes réglages, puis descends jusqu’au bouton « Lire » et clique dessus.\n' + focus, {mood: 'working'});
        phase = key;
        entryReady = false;
        setAction(state.arrived ? 'Revoir les questions' : state.waiting ? 'Repérer « Arrêter l’expansion »' : 'Voir les boutons de l’essai',
          state.arrived ? '#mission-title' : state.waiting ? '#freeze' : '#toggle',
          state.arrived ? 'Tu peux t’entraîner sur les questions de cet essai ou choisir une autre étape.' : 'Utilise les boutons au-dessus des galaxies. « Aller à l’arrivée » affiche directement les mesures et les questions.');
        return;
      }
      const prefix = state.runId + ':';
      if (!window.isEchoFreeMode() && !state.arrived && !state.atStart) {
        // Observation instructions were read before starting. Keep the chat still during playback.
        if (state.waiting) {
          const key = prefix + 'waiting';
          if (phase !== key) cancelPending();
          once(key, 'Le voyage se met en pause pour te laisser intervenir.\nClique sur « Arrêter l’expansion ». Tu pourras alors lire la mesure au moment de l’arrêt.', {mood: 'waiting', view: 'freeze'});
          phase = key;
          setAction('Repérer « Arrêter l’expansion »', '#freeze', 'Le bouton « Arrêter l’expansion » est à côté de « Lire ».');
        } else if (state.frozen && !state.playing) {
          const key = prefix + 'freeze-inspection';
          if (phase !== key) cancelPending();
          once(key, 'L’expansion est arrêtée et l’animation est en pause. Repère la petite onde. Lis la mesure à côté de « Les deux crêtes ».\nClique sur « Lire » quand tu es prêt. Regarde si la mesure change jusqu’à l’arrivée.', {mood: 'thinking', view: 'flight-controls'});
          phase = key;
          setAction('Reprendre le voyage', '#toggle', 'La mesure à l’arrêt reste dans le tableau « Les trois mesures », sous l’onde. Quand tu as fini de regarder, remonte au bouton « Lire ».');
        } else setAction(state.playing ? (state.step === 3 && !state.frozen ? 'Repérer « Arrêter l’expansion »' : 'Observer le voyage') : 'Reprendre le voyage',
          state.playing ? (state.step === 3 && !state.frozen ? '#freeze' : '#space-figure') : '#toggle',
          'Tu peux faire une pause pour regarder les dessins. La suite attendra la fin de ton observation.');
        return;
      }
      let key;
      let text;
      let hint = task.text;
      let target = task.target;
      let label = task.link;
      if (state.stagePassed) {
        key = 'passed';
        text = 'Cette étape est déjà réussie. Tu peux continuer ou refaire l’essai.';
      } else if (state.arrived) {
        key = target;
        if (target === '#mission-observation-check') {
          const arriving = [
            '',
            'La lumière est arrivée. Regarde où se trouve la petite onde, puis descends jusqu’à la règle.\nCompare la position du losange au trait du départ. Les dessins restent immobiles pendant que tu observes.',
            window.echoLevel() === 'challenge' && window.echoHasComparison(state.initialNm)
              ? 'Ton deuxième voyage est terminé. Regarde les cases entre A et B, puis la règle sous l’onde.\nPlus bas, compare les deux lignes de « Mes voyages avec expansion ». Repère la mesure reçue pour chaque distance.'
              : 'Nous voici à l’observatoire. Compte à nouveau les cases entre A et B.\nDescends jusqu’à la règle et compare la position du losange au trait du départ. Prends le temps de regarder ce qui a changé.',
            'La petite onde a rejoint l’observatoire. Repère sa position sur le dessin.\nDescends jusqu’à « Les trois mesures ». Compare la valeur à l’arrêt de l’expansion avec celle de l’arrivée.'
          ];
          text = arriving[state.step] + '\nQuand tu as fini, clique sur « J’ai terminé mon observation » sous les dessins.';
        } else if (target === '#initial-distance') {
          text = 'Pour ce premier voyage, tu as reçu ' + state.nm + ' nm. J’ai gardé ta mesure.\nPour le deuxième voyage, garde la même couleur. Dans « Distance au départ », choisis une autre distance.';
        } else if (target === '#point-space') {
          text = 'Retrouve les cases sur le dessin des galaxies.\nClique dans le rectangle entre les lettres A et B pour me montrer la zone que tu as observée.';
        } else if (target === '#point-wave') {
          text = 'Tu viens de comparer l’espace entre A et B. Voyons si les crêtes ont changé de la même façon.\nLe rond marque la crête 1. Le losange marque la crête 2. Clique entre ces deux crêtes sur le dessin de l’onde.';
        } else if (target === '#stop-prompt') {
          text = window.echoLevel() === 'guided'
            ? 'Compare les deux dernières mesures du tableau. Regarde ce qui se passe entre l’arrêt et l’arrivée.\nClique sur ta réponse sous le tableau. La deuxième question apparaîtra ensuite.'
            : 'Lis les trois mesures pour vérifier ce qui s’est passé après l’arrêt.\nRéponds à la question sous le tableau. La deuxième apparaîtra après ta première réponse.';
        } else {
          text = state.step === 3
            ? 'Tu as retrouvé les mesures du modèle 2. Compare la première et la dernière colonne pour répondre à la première question.\nDescends pour répondre à la question sur Écho, puis clique sur « Vérifier ma réponse ».'
            : state.step === 2
              ? 'Utilise le dernier voyage pour les quatre questions. Compare les deux bandes entre A et B, puis lis la mesure et la bande de couleurs.\nDescends jusqu’à « Vérifier ma réponse » quand tu as fini.'
              : 'Pour compléter notre dossier, écris la mesure reçue et choisis la phrase qui décrit le voyage.\nClique ensuite sur « Vérifier ma réponse ».';
          label = 'Voir les questions';
          target = '#mission-title';
          hint = state.step === 3
            ? 'Compare les distances au départ. Puis compare les nombres en nm à l’arrivée. Les nm mesurent l’écart entre deux crêtes. Comment trouver la distance d’Écho en années-lumière ?'
            : 'Lis le nombre près de « Les deux crêtes ». Écris les chiffres seuls dans la case, puis choisis une réponse à chaque question.';
        }
      } else if (state.step === 3 && !state.frozen && (state.playing || state.waiting)) {
        key = 'freeze';
        text = 'C’est le moment de tester ton idée ! Pendant que la lumière voyage, appuie sur « Arrêter l’expansion ».\nQue deviennent la petite onde et la mesure en nm ?';
      } else if (state.playing) {
        key = state.frozen ? 'frozen' : 'playing';
        text = state.frozen
          ? 'L’expansion est arrêtée. Je garde la mesure de cet instant.\nSuis la petite onde jusqu’à l’arrivée pour voir si les crêtes continuent à s’écarter.'
          : 'Pendant que la petite onde rejoint notre observatoire, regarde les crêtes en bas. Le rond marque la crête 1. Le losange marque la crête 2.\nLeur écart change-t-il ? Tu peux appuyer sur « Pause » pour mieux voir.';
      } else if (state.canPredict) {
        key = 'ready';
        // The entry message already contains the next action. Do not repeat it.
        if (entryReady && teacher) seen.add(prefix + key);
        text = 'Appuie sur « Lire ».\nSi tu veux, fais d’abord une prédiction dans « Mon idée avant le voyage ».';
        if (state.step === 3) text = 'La lumière est déjà en chemin.\nAppuie sur « Lire », puis sur « Arrêter l’expansion ».';
      } else {
        key = 'pause';
        text = 'Tu peux prendre le temps de comparer les deux dessins. Quand tu voudras reprendre le voyage, appuie sur « Lire ».';
      }
      if (phase !== key && key !== 'ready') cancelPending();
      const mood = state.arrived && target === '#point-wave' ? 'pleased'
        : ['playing', 'pause', 'frozen'].includes(key) ? 'waiting' : 'working';
      if (phase === 'pause' && state.playing) send('Le voyage reprend là où tu l’as arrêté. Garde un œil sur la petite onde et sur la mesure en nm.', 'prof', {mood});
      else once(prefix + key, text, {mood, view: state.arrived && {
        '#mission-observation-check': 'space-figure', '#initial-distance': 'initial-distance',
        '#stop-prompt': 'stop-record', '#point-wave': 'wave-figure'
      }[target], withMessage: state.arrived
        ? target === '#mission-observation-check' ? ['mission-observation-check']
          : target === '#mission-title' ? ['mission-evidence']
          : target === '#stop-prompt' ? ['stop-question']
          : target === '#point-space' ? ['point-space']
          : target === '#point-wave' ? ['point-wave'] : []
        : []});
      entryReady = false;
      phase = key;
      if (target === '#mission-observation-check') {
        setAction('Aller sous les dessins', '#mission-observation-ready', 'Lis les dessins à ton rythme. Le bouton sous les dessins confirme que tu as fini de regarder.');
      } else setAction(label, target === '#stop-prompt' ? '#stop-record' : target, hint);
    },
    finalStage(stage, needsExplanation = false) {
      if (page !== 4) return;
      if (window.isEchoStudyMode()) {
        const key = 'study-final-' + stage;
        if (phase !== key) cancelPending();
        phase = key;
        const revision = [
          'Reprends le signal d’Écho. Compare les trois modèles et choisis une explication.',
          'Retrouve les deux galaxies qui entourent la mesure d’Écho dans le catalogue.',
          'Utilise le tableau des distances pour replacer Écho sur la carte.',
          'Voici la solution d’Écho et les idées à retenir. Compare-les avec ton cahier. Tu n’as pas besoin de cocher à nouveau les tâches.'
        ];
        once(key, revision[stage] + '\nPour changer de partie, utilise les boutons au-dessus du défi.', {mood: 'thinking'});
        const targets = ['#echo-shift-title', '#echo-catalogue-title', '#echo-estimate-title', '#echo-report-title'];
        setAction(stage === 3 ? 'Relire le bilan' : 'Voir la question', targets[stage], 'Clique sur un bouton au-dessus du défi pour choisir une question ou le bilan. Tu peux changer quand tu veux.');
        return;
      }
      const experiment = window.echoProofs()[1];
      const level = window.echoLevel();
      const messages = [
        ['Compare les deux nombres de chaque modèle. Pour le troisième, pars du moment où l’expansion s’arrête.\nDescends jusqu’au signal d’Écho. Choisis ce qui explique le passage de 450 à 675 nm et vérifie ta réponse.', 'Comparer les 3 modèles', '#echo-shift-title'],
        ['Descends jusqu’au catalogue. Cherche la mesure juste avant 675 nm et celle juste après.\nCoche les deux galaxies correspondantes et clique sur « Vérifier mes deux galaxies ».', 'Voir le catalogue', '#echo-catalogue table'],
        ['Pour situer Écho à l’arrivée, lis la colonne « Distance ». Sous le tableau, écris le plus petit nombre dans « Petite valeur » et l’autre dans « Grande valeur ».\nDescends jusqu’à « Placer Écho sur la carte » et clique dessus.', 'Voir les distances', '#echo-estimate-title'],
        ['Dans ton cahier, recopie les deux titres côte à côte (450 nm et 675 nm). Dessine deux crêtes sous chaque titre.\nRelie les crêtes par une flèche sur chaque dessin. Écris « longueur d’onde » dessous, puis coche la case à l’écran.', 'Voir les dessins à faire', '#echo-notebook-title']
      ];
      const hints = [
        'Repense aux essais. Que devenait la séparation entre les crêtes quand l’espace grandissait ? Repense au film où l’expansion s’est arrêtée.',
        'Lis la colonne « Mesure à l’arrivée ». Cherche la valeur juste plus petite que 675 nm. Coche sa galaxie. Puis cherche la valeur juste plus grande et coche aussi sa galaxie.',
        'Lis la colonne « Distance ». Écris uniquement les nombres dans les cases « Petite valeur » et « Grande valeur ».',
        'Dessine deux crêtes. Sur le second dessin, espace-les davantage. Ajoute les flèches, puis coche la case sur ton écran.'
      ];
      if (level === 'guided') {
        messages[1][0] = 'Descends jusqu’au catalogue. Dans la colonne des mesures, où se place 675 nm ?\nCoche la galaxie juste avant et celle juste après. Clique sur « Vérifier mes deux galaxies ».';
      } else if (level === 'challenge') {
        messages[1][0] = 'Dans le catalogue, cherche les deux mesures les plus proches de 675 nm, une de chaque côté.\nCoche les deux galaxies, puis descends jusqu’à « Vérifier mes deux galaxies ».';
        messages[2][0] = 'Lis la colonne « Distance ». Sous le tableau, écris la plus petite distance à l’arrivée, puis la plus grande.\nDescends pour répondre au visiteur, puis clique sur « Placer Écho sur la carte ».';
        messages[2][1] = 'Répondre au défi';
        hints[2] = 'Pour les distances, utilise le tableau.\nPour la question en plus, repense à tes deux voyages avec la même couleur de départ. Quelle donnée permettait de comparer les signaux ?';
      }
      if (stage === 0 && get('echo-compare').hidden && level !== 'challenge' && experiment) {
        messages[0] = [level === 'guided' ? 'Tu as trouvé le modèle 2. Regarde maintenant les deux mesures d’Écho, 450 nm et 675 nm.\nChoisis la phrase qui explique cet écart, puis clique sur « Vérifier ma réponse ».' : 'Dans ton deuxième essai, les crêtes se sont écartées. Pour Écho, la mesure passe de 450 à 675 nm.\nChoisis la phrase qui explique ce changement, puis clique sur « Vérifier ma réponse ».', 'Voir le signal d’Écho', '#echo-signal-title'];
      }
      if (needsExplanation) {
        messages[3] = ['Écho est sur la carte ! Lis ce que dit l’élève. Choisis dans ta tête un essai pour lui répondre.\nExplique à voix haute ce que tu as observé. Cite les deux mesures en nm. Puis clique sur l’essai que tu as utilisé.', 'Voir la question orale', '#echo-reason-title'];
        hints[3] = 'Cherche un moment où la lumière avance sans expansion. Compare les deux mesures en nm. Que font les crêtes ?';
      }
      const [text, label, target] = messages[stage];
      const nextPhase = needsExplanation ? 'reason' : stage === 3 ? 'notebook' : 'final-' + stage;
      if (phase !== nextPhase) {
        cancelPending();
        seen.delete(nextPhase);
        if (nextPhase === 'notebook') notebookStatus = '';
      }
      phase = nextPhase;
      // The saved notebook progress selects the actual next task in notebook().
      if (phase === 'notebook' && !window.isEchoFreeMode() &&
          (get('echo-notebook-drawings').checked || get('echo-notebook-transfer').checked)) return;
      const withMessage = stage === 3 ? [needsExplanation ? 'echo-reason' : 'echo-notebook']
        : [stage === 0 ? (get('echo-compare').hidden ? 'echo-signal' : 'echo-shift') : stage === 1 ? 'echo-refs' : 'echo-estimate'];
      once(phase, text, {mood: stage === 3 ? 'proud' : stage > 0 ? 'pleased' : 'working', withMessage});
      setAction(label, target, hints[stage]);
    },
    retryExplanation(text) {
      if (phase !== 'reason') return;
      send(text, 'prof', {mood: 'thinking'});
    },
    notebook(done, partial) {
      if (window.isEchoStudyMode()) return;
      if (page !== 4 || phase !== 'notebook') return;
      const status = done ? 'done' : partial || 'empty';
      if (notebookStatus !== status && (notebookStatus || status !== 'empty')) cancelPending();
      if (done) {
        if (notebookStatus !== status) send(completionMessage(), 'prof', {mood: 'celebrate', withMessage: ['echo-level-finish']});
        setAction('Voir le mode étude', '#echo-study-final', 'Le bouton « Ouvrir le mode étude » se trouve dans le bilan. Tu n’auras plus à débloquer les étapes pour réviser.');
      } else {
        const steps = {
          drawings: {
            text: 'Ouvre « Revoir le catalogue » pour situer le signal de 600 nm. Dans ton cahier, recopie la phrase sous tes dessins et complète les quatre nombres.\nÀ l’écran, descends pour choisir la zone. Clique sur « Vérifier ma nouvelle galaxie ».',
            hint: 'Dans « Revoir le catalogue », cherche les mesures juste avant et juste après 600 nm. Utilise leurs distances pour compléter ta phrase. Vérifie ensuite ta réponse à l’écran.',
            label: 'Voir la nouvelle galaxie', target: '#echo-transfer-title'
          },
          confirm: {
            text: 'Tu as bien situé la nouvelle galaxie ! Relis ta phrase dans ton cahier. Compare les quatre nombres avec la réponse en vert.\nCorrige si besoin, puis coche « J’ai complété la phrase ».',
            hint: 'Compare ta phrase au catalogue. Quand elle est prête, coche la case sous le résultat en vert.',
            label: 'Confirmer ma phrase', target: '#echo-notebook-transfer'
          },
          transfer: {
            text: 'Ta phrase est cochée. Il reste les deux dessins dans ton cahier.\nAjoute les flèches entre les crêtes. Puis coche la première tâche.',
            hint: 'Dessine deux crêtes au départ, puis deux crêtes plus espacées à l’arrivée. Ajoute une flèche entre les crêtes et écris « longueur d’onde ».'
          }
        };
        const step = steps[partial];
        if (step && notebookStatus !== status) send(step.text, 'prof', {
          mood: 'pleased', withMessage: partial === 'drawings' ? ['echo-transfer'] : [],
          view: partial === 'confirm' ? 'echo-transfer-check' : partial === 'transfer' ? 'echo-notebook-checks' : null
        });
        else if (notebookStatus && notebookStatus !== status) send('Les deux tâches sont à faire dans ton cahier. Coche-les sur l’écran quand tu les as terminées.');
        setAction(step?.label || 'Voir les dessins à faire', step?.target || '#echo-notebook-title',
          step?.hint || 'Prépare les deux dessins côte à côte. Ajoute les flèches entre les crêtes, puis coche la case qui apparaît sous la consigne.');
      }
      notebookStatus = status;
    }
  };
  document.addEventListener('echo-teacher-change', () => {
    if (window.isEchoTeacherMode()) {
      studentConversation = {messages: messages.slice(), pending: [current, ...pending].filter(Boolean)};
      teacher = true;
      window.echoTutor.reset();
    } else {
      cancelPending();
      teacher = false;
      messages = studentConversation?.messages || [];
      pending = studentConversation?.pending || [];
      displayHistory();
      pump();
      save();
    }
  });
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey));
    messages = window.echoProgressData.normaliseMessages(saved);
  } catch { /* Start a fresh conversation. */ }
  displayHistory();
  save();
})();
