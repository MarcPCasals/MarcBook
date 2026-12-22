// Messages are triggered by activity events. Playback frames never add messages.
(() => {
  const get = id => document.getElementById(id);
  const storageKey = 'marcbook-echo-prof-v1';
  const log = get('prof-messages');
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
  function bubble(message) {
    const item = document.createElement('div');
    item.className = 'prof-bubble ' + message.sender;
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
    if (message.at && Number.isFinite(Date.parse(message.at))) {
      const time = document.createElement('time');
      time.dateTime = message.at;
      time.textContent = new Intl.DateTimeFormat('fr', {hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Andorra'}).format(new Date(message.at));
      item.append(time);
    }
    log.insertBefore(item, typing);
  }
  function latest() {
    log.scrollTop = log.scrollHeight;
    get('prof-unread').hidden = true;
  }
  function append(message) {
    const following = log.scrollHeight - log.scrollTop - log.clientHeight < 55;
    const delivered = {sender: message.sender, text: message.text, mood: message.mood, at: new Date().toISOString()};
    messages.push(delivered);
    if (messages.length > 80) {
      messages.shift();
      log.querySelector('.prof-bubble')?.remove();
    }
    bubble(delivered);
    if (message.sender === 'prof') react(message.mood);
    if (following || message.sender === 'student') latest();
    else get('prof-unread').hidden = false;
    save();
  }
  function cancelPending(test = () => true) {
    const forget = message => { if (message.key) seen.delete(message.key); };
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
    const following = log.scrollHeight - log.scrollTop - log.clientHeight < 55;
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
    const tail = pending.at(-1) || current || messages.at(-1);
    if (!options.repeat && tail?.text === text && tail.sender === sender) { pump(); return; }
    pending.push({sender, text, mood: options.mood || 'working', kind, key: options.key});
    pump();
  }
  function once(key, text, options = {}) {
    if (seen.has(key)) return;
    send(text, 'prof', {...options, key});
    seen.add(key);
  }
  function setAction(label, target, hint, returnTarget = null) {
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
  get('prof-unread').addEventListener('click', latest);
  function completionMessage() {
    const level = window.echoLevel();
    const ending = level === 'challenge'
      ? 'Tu as terminé le niveau Difficile, le plus avancé. Tu peux revoir ton bilan.'
      : 'Tu peux essayer le niveau ' + (level === 'guided' ? 'Normal' : 'Difficile') + '. Le bouton est dans le bilan.';
    return 'Tu as confirmé les deux tâches dans ton cahier. Mission terminée !\nLe mode étude est ouvert : tu peux tout revoir librement.\n' + ending + '\nPour garder une copie, ouvre « Ma sauvegarde », en haut de la page.';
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
      send(completionMessage(), 'prof', {mood: 'celebrate'});
      return;
    }
    if (phase === 'reason') {
      send('D’abord, explique ton idée à voix haute. Choisis ton essai à l’écran. Ensuite, je te montrerai le travail dans ton cahier.');
      return;
    }
    send(phase === 'notebook'
      ? 'Maintenant, prends ton cahier. Fais les deux dessins et complète la phrase. Coche chaque tâche sur l’écran quand tu l’as faite dans ton cahier.'
      : 'Pour le moment, observe et réponds sur l’écran. À la fin, je te demanderai deux dessins et une phrase dans ton cahier. Tes mesures restent dans le jeu.');
  });

  function feedback(text, target, label = 'Revoir ma réponse', returnTarget = null) {
    if (!page || !text) return;
    cancelPending();
    send('On reprend ensemble.\n' + text + '\nTu peux corriger ta réponse et vérifier à nouveau.', 'prof', {mood: 'thinking', repeat: true});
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
        const text = element.textContent;
        const update = (element.dataset.tutorRevision || '') + ':' + text;
        if (update === previous) return;
        previous = update;
        if (id === 'stop-feedback' && (!text || text.startsWith('Oui.') || text.startsWith('La lumière a avancé.'))) return;
        if (element.checkVisibility()) {
          const observation = element.dataset.tutorTarget;
          const currentQuestion = id === 'mission-feedback' && document.querySelector('#mission-questions > li:not([hidden]):not(.answered)');
          const retry = currentQuestion || target;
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
    feedback('Il manque une réponse. Complète la question indiquée.', event.target);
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
        log.replaceChildren(typing);
        messages.forEach(bubble);
        react(messages.findLast(message => message.sender === 'prof')?.mood || 'hello');
        latest();
        save();
      }
    },
    reset() {
      cancelPending();
      messages = [];
      seen.clear();
      notebookStatus = '';
      entryReady = false;
      react('hello');
      phase = '';
      page = 0;
      log.replaceChildren(typing);
      get('prof-unread').hidden = true;
      save();
    },
    enterPage(next) {
      cancelPending();
      page = next;
      phase = '';
      notebookStatus = '';
      seen.clear();
      entryReady = next > 0 && next < 4;
      watchFeedback();
      get('prof-context').textContent = teacher ? 'Démonstration' : next === 4 ? 'Le défi d’Écho' : 'Étape ' + next + ' sur 3';
      if (window.isEchoStudyMode()) {
        get('prof-context').textContent = 'Mode étude · Accès libre';
        if (next > 0 && next < 4) send('Tu peux réviser librement.\nChoisis une couleur et une distance, puis lance un essai avec « Lire ».\nPour changer d’étape, utilise les boutons en haut. « Revoir le bilan et le cahier » ouvre le résumé.', 'prof', {kind: 'context', mood: 'hello'});
        return;
      }
      if (!next || next === 4 || !teacher) return;
      const intros = [
        '',
        'Sans expansion, le voyage suffit-il à changer la lumière ?\nLis le nombre en nm. Appuie sur « Lire ». Compare à l’arrivée.',
        'Cette fois, l’espace grandit.\nCompte les cases entre A et B. Appuie sur « Lire ». Compte à nouveau à l’arrivée.',
        'Est-ce le voyage ou l’expansion qui écarte les crêtes ?\nAppuie sur « Lire », puis sur « Arrêter l’expansion ». Que fait la lumière ?'
      ];
      if (window.echoLevel() === 'guided') intros[2] = 'L’espace grandit. Lis « Entre A et B ». Compte aussi les parties de case.\nAppuie sur « Lire ». Compare à l’arrivée.';
      if (window.echoLevel() === 'challenge') intros[2] = 'Cette fois, l’espace grandit.\nFais deux voyages avec la même couleur et deux distances différentes. Commence par « Lire ».';
      send(intros[next], 'prof', {kind: 'context', mood: next === 1 ? 'hello' : 'working'});
    },
    guide(key, text, label, target, hint, mood = 'working') {
      if (!page || phase === key) return;
      cancelPending();
      phase = key;
      entryReady = false;
      highlighted?.classList.remove('prof-target');
      send(text, 'prof', {mood});
      setAction(label, target, hint || text);
    },
    flight(state, task) {
      if (!page || page === 4) return;
      if (window.isEchoStudyMode()) {
        const key = state.runId + ':study-' + (state.arrived ? 'arrived' : state.playing ? 'playing' : 'ready');
        if (phase !== key) cancelPending();
        if (state.arrived) once(key, 'Le voyage est terminé. Compare les dessins et la mesure en nm.\nTu peux répondre aux questions pour t’entraîner ou choisir une autre étape. Rien ne t’oblige à valider pour continuer.');
        else if (state.playing) once(key, state.step === 3 && !state.frozen
          ? 'Appuie sur « Arrêter l’expansion » pour observer ce qui continue d’avancer.\nTu peux aussi utiliser « Aller à l’arrivée ».'
          : 'Observe les deux dessins. Tu peux faire une pause ou utiliser « Aller à l’arrivée ».');
        phase = key;
        entryReady = false;
        setAction(state.arrived ? 'Revoir les questions' : 'Voir les boutons de l’essai', state.arrived ? '#mission-title' : '#toggle',
          'Utilise « Lire » pour observer le voyage, ou « Aller à l’arrivée » pour voir directement les mesures et les questions. Les boutons du haut restent tous ouverts.');
        return;
      }
      const prefix = state.runId + ':';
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
        if (target === '#initial-distance') {
          text = 'Mesure reçue et gardée dans la table !\nPour ce niveau, garde la même couleur et choisis une autre distance. Lance un deuxième voyage.';
        } else if (target === '#point-space') {
          text = 'La lumière est arrivée. La table garde ta mesure.\nClique sur une case entre A et B, dans le rectangle en pointillés. Ensuite, tu chercheras l’écart entre les crêtes.';
        } else if (target === '#point-wave') {
          text = 'Tu as trouvé les cases.\nDans le dessin de l’onde, clique dans le rectangle entre le rond et le losange.';
        } else if (target === '#stop-prompt') {
          text = window.echoLevel() === 'guided'
            ? 'La lumière est arrivée.\nCompare la mesure à l’arrêt avec celle à l’arrivée. Le nombre a-t-il changé ?\nRéponds aux deux questions sous les mesures, une à la fois.'
            : 'La lumière est arrivée.\nLis les trois mesures. Réponds aux deux petites questions sous les mesures. Clique sur une réponse à la fois.';
        } else {
          text = state.step === 3
            ? 'Après l’arrêt, la lumière avance. L’écart reste à ' + state.nm + ' nm.\nCompare les lignes du tableau. Même couleur au départ. Que change la distance ?\nRéponds aux 2 questions et vérifie.'
            : state.step === 2
              ? 'Réponds aux 4 questions sur l’écran.\nÉcris la mesure en nm à la question 3.\nDescends jusqu’à « Vérifier ma réponse ».'
              : 'Écris la mesure en nm dans la case.\nChoisis une réponse, puis appuie sur « Vérifier ma réponse ».';
          label = 'Ouvrir les questions';
          target = '#mission-title';
          hint = state.step === 3
            ? 'Compare les distances au départ. Puis compare les nombres en nm à l’arrivée. Les nm mesurent l’écart entre deux crêtes. Comment trouver la distance d’Écho en années-lumière ?'
            : 'Lis le nombre près de « Les deux crêtes ». Écris les chiffres seuls dans la case, puis choisis une réponse à chaque question.';
        }
      } else if (state.step === 3 && !state.frozen && (state.playing || state.waiting)) {
        key = 'freeze';
        text = 'Pendant que la lumière voyage, appuie sur « Arrêter l’expansion ».\nObserve ensuite la petite onde et la mesure en nm.';
      } else if (state.playing) {
        key = state.frozen ? 'frozen' : 'playing';
        text = state.frozen
          ? 'L’expansion est arrêtée.\nLa petite onde avance-t-elle encore ? Les crêtes continuent-elles à s’écarter ? Regarde le nombre en nm.'
          : 'Suis la petite onde en haut.\nEn bas, le rond et le losange marquent deux crêtes. Regarde si leur écart change. Tu peux faire une pause.';
      } else if (state.canPredict) {
        key = 'ready';
        // The entry message already contains the next action. Do not repeat it.
        if (entryReady && teacher) seen.add(prefix + key);
        text = 'Appuie sur « Lire ».\nSi tu veux, fais d’abord une prédiction dans « Mon idée avant le voyage ».';
        if (state.step === 3) text = 'La lumière est déjà en chemin.\nAppuie sur « Lire », puis sur « Arrêter l’expansion ».';
      } else {
        key = 'pause';
        text = 'Le voyage est en pause. Prends le temps de regarder.\nAppuie sur « Lire » pour reprendre.';
      }
      if (phase !== key && key !== 'ready') cancelPending();
      const mood = state.arrived && target === '#point-wave' ? 'pleased'
        : ['playing', 'pause', 'frozen'].includes(key) ? 'waiting' : 'working';
      if (phase === 'pause' && state.playing) send('Le voyage reprend. Continue à observer les deux dessins.', 'prof', {mood});
      else once(prefix + key, text, {mood});
      entryReady = false;
      phase = key;
      setAction(label, target, hint);
    },
    finalStage(stage, needsExplanation = false) {
      if (page !== 4) return;
      if (window.isEchoStudyMode()) {
        const key = 'study-final-' + stage;
        if (phase !== key) cancelPending();
        phase = key;
        once(key, stage === 3
          ? 'Voici la solution d’Écho et les idées à retenir.\nCompare-les avec ton cahier. Tu n’as pas besoin de cocher à nouveau les tâches.\nLes boutons « Signal », « Catalogue » et « Distance » te permettent de t’entraîner.'
          : 'Tu peux refaire cette question pour t’entraîner.\nLes boutons « Signal », « Catalogue », « Distance » et « Bilan et cahier » restent tous ouverts.', {mood: 'thinking'});
        const targets = ['#echo-shift-title', '#echo-catalogue-title', '#echo-estimate-title', '#echo-report-title'];
        setAction(stage === 3 ? 'Relire le bilan' : 'Voir la question', targets[stage], 'Clique sur un bouton au-dessus du défi pour choisir une question ou le bilan. Tu peux changer quand tu veux.');
        return;
      }
      const experiment = window.echoProofs()[1];
      const departure = experiment ? 'Essai 2 · Au départ, la distance était de ' + experiment.distance + ' milliards d’années-lumière.'
        : 'Dans les essais, tu choisis la distance au départ.';
      const messages = [
        ['Compare les 3 modèles. Quand les crêtes se sont-elles écartées ? Et après l’arrêt ?\nPour Écho, on passe de 450 à 675 nm. Choisis une explication et vérifie.', 'Comparer les 3 modèles', '#echo-shift-title'],
        ['Compare la même raie. Plus la galaxie est loin, plus le nombre en nm est grand à l’arrivée.\nCoche les galaxies juste avant et juste après 675 nm. Vérifie.', 'Voir le catalogue', '#echo-catalogue-title'],
        [departure + '\nPour Écho, on cherche la distance à l’arrivée.\nÉcris les deux distances du tableau. Puis place Écho sur la carte.', 'Voir les distances', '#echo-estimate-title'],
        ['Prends ton cahier. Dessine l’onde au départ, puis à l’arrivée. Ajoute les flèches.\nCoche la case sous les dessins pour découvrir la nouvelle galaxie.', 'Voir les dessins à faire', '#echo-notebook-title']
      ];
      const hints = [
        'Repense aux essais. Que devenait la séparation entre les crêtes quand l’espace grandissait ? Compare avec l’essai où tu as arrêté l’expansion.',
        'Lis la colonne « Mesure à l’arrivée ». Cherche la valeur juste plus petite que 675 nm. Coche sa galaxie. Puis cherche la valeur juste plus grande et coche aussi sa galaxie.',
        'Lis la colonne « Distance ». Écris uniquement les nombres dans les cases « Petite valeur » et « Grande valeur ».',
        'Dessine deux crêtes. Sur le second dessin, espace-les davantage. Ajoute les flèches, puis coche la case sur ton écran.'
      ];
      const level = window.echoLevel();
      if (level === 'guided') {
        messages[0][0] = 'Lis les 3 preuves. Où le nombre en nm augmente-t-il ? Et après l’arrêt ?\nPour Écho, il passe de 450 à 675 nm. Choisis une explication et vérifie.';
        messages[1][0] = 'On compare la même raie. Elle part à 450 nm.\nLis « Mesure à l’arrivée ». Coche la galaxie juste en dessous de 675 nm, puis celle juste au-dessus. Vérifie.';
        messages[2][0] = departure + '\nIci, lis « Distance » à l’arrivée. Écris le petit nombre, puis le grand. Clique sur « Placer Écho sur la carte ».';
      } else if (level === 'challenge') {
        messages[1][0] = 'Compare la même raie. Choisis les mesures les plus proches de 675 nm, une de chaque côté.\nCoche leurs galaxies, puis vérifie ton choix.';
        messages[2][0] = departure + '\nIci, estime la distance à l’arrivée. Écris les deux limites. Réponds à la question sur les couleurs, puis place Écho.';
        messages[2][1] = 'Répondre au défi';
        hints[2] = 'Pour les distances, utilise le tableau.\nPour la question en plus, repense à tes deux voyages avec la même couleur de départ. Quelle donnée permettait de comparer les signaux ?';
      }
      if (stage === 0 && get('echo-compare').hidden && level !== 'challenge' && experiment) {
        messages[0] = ['Dans le modèle 2, les crêtes se sont écartées. Et après l’arrêt, dans le modèle 3 ?\nPour Écho, on passe de 450 à 675 nm. Choisis une explication et vérifie.', 'Voir le signal d’Écho', '#echo-signal-title'];
      }
      if (needsExplanation) {
        messages[3] = ['Écho est entre 5 et 8 milliards d’années-lumière à l’arrivée !\n« Le voyage seul étire la lumière. » Quel essai montre le contraire ?\nExplique à voix haute. Puis clique sur ton essai.', 'Voir la question orale', '#echo-reason-title'];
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
      once(phase, text, {mood: stage === 3 ? 'proud' : stage > 0 ? 'pleased' : 'working'});
      setAction(label, target, hints[stage]);
    },
    retryExplanation(text) {
      if (phase !== 'reason') return;
      send(text, 'prof', {mood: 'thinking', repeat: true});
    },
    notebook(done, partial) {
      if (window.isEchoStudyMode()) return;
      if (page !== 4 || phase !== 'notebook') return;
      const status = done ? 'done' : partial || 'empty';
      if (notebookStatus !== status && (notebookStatus || status !== 'empty')) cancelPending();
      if (done) {
        if (notebookStatus !== status) send(completionMessage(), 'prof', {mood: 'celebrate'});
        setAction('Voir le mode étude', '#echo-study-final', 'Le bouton « Ouvrir le mode étude » se trouve dans le bilan. Tu n’auras plus à débloquer les étapes pour réviser.');
      } else {
        if (partial && notebookStatus !== status) send(partial === 'drawings'
          ? 'Tes dessins sont cochés. Il reste la phrase dans ton cahier.\nOuvre « Revoir le catalogue » et cherche les mesures autour de 600 nm. Puis coche la deuxième tâche.'
          : 'Ta phrase est cochée. Il reste les deux dessins dans ton cahier.\nAjoute les flèches entre les crêtes. Puis coche la première tâche.', 'prof', {mood: 'pleased'});
        else if (notebookStatus && notebookStatus !== status) send('Les deux tâches sont à faire dans ton cahier. Coche-les sur l’écran quand tu les as terminées.');
        const remainingHints = {
          drawings: 'Il reste la phrase. Ouvre « Revoir le catalogue ». Cherche les mesures juste avant et juste après 600 nm. Utilise leurs distances pour compléter la phrase dans ton cahier.',
          transfer: 'Il reste les deux dessins. Dessine deux crêtes au départ, puis deux crêtes plus espacées à l’arrivée. Ajoute une flèche entre les crêtes et écris « longueur d’onde ».'
        };
        const hint = remainingHints[partial] || 'Commence par les deux dessins et leurs flèches. Pour la phrase, ouvre « Revoir le catalogue » et compare les mesures avec 600 nm.';
        setAction(partial === 'drawings' ? 'Voir la nouvelle galaxie' : 'Voir les dessins à faire',
          partial === 'drawings' ? '#echo-transfer-title' : '#echo-notebook-title', hint);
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
      log.replaceChildren(typing);
      messages.forEach(bubble);
      react(messages.findLast(message => message.sender === 'prof')?.mood || 'hello');
      latest();
      pump();
      save();
    }
  });
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey));
    if (Array.isArray(saved)) messages = saved.filter(item => item && ['prof', 'student'].includes(item.sender) && typeof item.text === 'string').slice(-80);
  } catch { /* Start a fresh conversation. */ }
  messages.forEach(bubble);
  save();
  react(messages.findLast(message => message.sender === 'prof')?.mood || 'hello');
  latest();
  // Campaign restoration reveals the chat after this script has restored it.
  requestAnimationFrame(latest);
})();
