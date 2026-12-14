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
  let highlighted;
  let feedbackReady = false;

  function save() {
    if (teacher) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify(messages)); } catch { /* Guidance also works without storage. */ }
  }
  function bubble(message) {
    const item = document.createElement('div');
    item.className = 'prof-bubble ' + message.sender;
    const sender = document.createElement('strong');
    sender.className = 'prof-sender';
    sender.textContent = message.sender === 'student' ? 'Toi' : 'Prof Virtuel';
    item.append(sender);
    for (const line of message.text.split('\n')) {
      const paragraph = document.createElement('p');
      paragraph.textContent = line;
      item.append(paragraph);
    }
    log.append(item);
  }
  function latest() {
    log.scrollTop = log.scrollHeight;
    get('prof-unread').hidden = true;
  }
  function send(text, sender = 'prof') {
    if (messages.at(-1)?.text === text && messages.at(-1)?.sender === sender) return;
    const following = log.scrollHeight - log.scrollTop - log.clientHeight < 55;
    const message = {sender, text};
    messages.push(message);
    if (messages.length > 80) {
      messages.shift();
      log.firstElementChild?.remove();
    }
    bubble(message);
    if (following || sender === 'student') latest();
    else get('prof-unread').hidden = false;
    save();
  }
  function once(key, text) {
    if (seen.has(key)) return;
    seen.add(key);
    send(text);
  }
  function setAction(label, target, hint) {
    action = {label, target, hint};
    get('prof-action').textContent = label;
    get('prof-action').disabled = !target;
    get('prof-location').textContent = page === 4 && target === '#echo-notebook-title' ? 'À faire dans ton cahier' : 'À faire sur cet écran';
  }
  function pointTo(target) {
    const element = typeof target === 'string' ? document.querySelector(target) : target;
    if (!element || !element.checkVisibility()) return;
    highlighted?.classList.remove('prof-target');
    element.closest('details')?.setAttribute('open', '');
    element.classList.add('prof-target');
    highlighted = element;
    const showExperiment = ['toggle', 'freeze', 'space-figure'].includes(element.id);
    const scrollTarget = showExperiment ? element.closest('.instrument').querySelector('.flight-tools') : element;
    const alignTop = showExperiment || element.matches('#mission-title, #echo-shift-title, #echo-catalogue-title, #echo-notebook-title');
    scrollTarget.scrollIntoView({block: alignTop ? 'start' : 'center', behavior: 'instant'});
    if (!element.matches('button, input, select, a, [tabindex]')) element.tabIndex = -1;
    element.focus({preventScroll: true});
  }
  get('prof-action').addEventListener('click', () => pointTo(action?.target));
  get('prof-unread').addEventListener('click', latest);
  get('prof-help').addEventListener('click', () => {
    send('Je suis bloqué.', 'student');
    send(action?.hint || 'Lis mon dernier message. Le bouton violet te montre où aller.');
    pointTo(action?.target);
  });
  get('prof-cahier').addEventListener('click', () => {
    send('Quand dois-je écrire dans mon cahier ?', 'student');
    if (phase === 'notebook' && get('echo-notebook-drawings').checked && get('echo-notebook-transfer').checked) {
      send('Tu as confirmé les deux tâches de ton cahier. Tu peux revoir le bilan ou continuer avec le niveau suivant.');
      return;
    }
    send(phase === 'notebook'
      ? 'Maintenant, prends ton cahier. Fais les deux dessins et complète la phrase. Coche chaque tâche sur l’écran quand tu l’as faite dans ton cahier.'
      : 'Pour le moment, observe et réponds sur l’écran. À la fin, je te demanderai deux dessins et une phrase dans ton cahier. Tes mesures restent dans le jeu.');
  });

  function feedback(text, target) {
    if (!page || !text) return;
    send(text + '\nTu peux corriger ta réponse et vérifier à nouveau.');
    setAction('Revoir ma réponse', target, text);
  }
  function watchFeedback() {
    if (feedbackReady) return;
    feedbackReady = true;
    for (const [id, target] of [['mission-feedback', '#mission-title'], ['echo-feedback', '#distance-game'], ['stop-feedback', '#stop-prompt']]) {
      let previous = '';
      const element = get(id);
      new MutationObserver(() => {
        const text = element.textContent;
        if (text === previous) return;
        previous = text;
        if (id === 'stop-feedback' && (!text || text.startsWith('Oui.') || text.startsWith('La lumière a avancé.'))) return;
        if (element.checkVisibility()) feedback(text, target);
      }).observe(element, {childList: true, subtree: true});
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
    reset() {
      messages = [];
      seen.clear();
      phase = '';
      page = 0;
      log.replaceChildren();
      save();
    },
    enterPage(next) {
      page = next;
      phase = '';
      seen.clear();
      watchFeedback();
      get('prof-context').textContent = teacher ? 'Démonstration' : next === 4 ? 'Le défi d’Écho' : 'Étape ' + next + ' sur 3';
      if (!next) return;
      const intros = [
        '',
        'Bienvenue ! Je te guide.\nObserve et réponds sur l’écran. Tu écriras dans ton cahier au bilan final.\nIci, l’espace garde sa taille. Observe la lumière et les deux crêtes.',
        'Tu passes à l’essai avec expansion. L’espace entre les galaxies va grandir.\nAvant de lancer la lumière, compte les cases entre A et B. Tu les compareras à l’arrivée.',
        'Nouvel essai. La lumière est déjà en route.\nLance le voyage, puis arrête l’expansion. Tu vas vérifier ce qui continue et ce qui garde la même valeur.',
        'Tes trois essais sont finis. Maintenant, tu analyses le signal reçu par l’observatoire pour trouver Écho.\nLes mesures d’Écho sont données ici. Elles sont indépendantes des réglages de tes essais.'
      ];
      send(intros[next]);
    },
    flight(state, task) {
      if (!page || page === 4) return;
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
          text = 'La lumière est arrivée.\nLis les trois mesures. Réponds aux deux petites questions sous les mesures. Clique sur une réponse à la fois.';
        } else {
          text = state.step === 3
            ? 'Les deux observations sont validées.\nIl reste deux choix à faire dans « Épreuve 3 » avant d’ouvrir le catalogue d’Écho.'
            : 'À toi de répondre sur l’écran.\nRecopie seulement le nombre en nm dans la case. Coche aussi tes réponses, puis appuie sur « Vérifier ma réponse ».';
          label = 'Ouvrir les questions';
          target = '#mission-title';
          hint = state.step === 3
            ? 'Ouvre « ' + get('relation-help').querySelector('summary').textContent + ' ». Compare les deux lignes. Regarde la distance au départ et la mesure en nm à l’arrivée.'
            : 'Lis le nombre près de « Les deux crêtes ». Écris les chiffres seuls dans la case, puis choisis une réponse à chaque question.';
        }
      } else if (state.step === 3 && !state.frozen && (state.playing || state.waiting)) {
        key = 'freeze';
        text = 'Pendant que la lumière voyage, appuie sur « Arrêter l’expansion ».\nObserve ensuite la petite onde et la mesure en nm.';
      } else if (state.playing) {
        key = state.frozen ? 'frozen' : 'playing';
        text = state.frozen
          ? 'L’expansion est arrêtée. La lumière continue son voyage.\nRegarde si la mesure en nm change encore. Attends son arrivée.'
          : 'Le voyage est lancé.\nSuis la petite onde en haut. En bas, compare la séparation entre les deux crêtes. Tu peux faire une pause pour observer.';
      } else if (state.canPredict) {
        key = 'ready';
        if (window.echoLevel() === 'guided') once(prefix + 'guided', get('guided-tip').querySelector('p').textContent);
        text = 'Appuie sur « Lire ».\nSi tu veux, fais d’abord une prédiction dans « Mon idée avant le voyage ».';
        if (state.step === 3) text = 'La lumière est déjà en chemin.\nAppuie sur « Lire », puis sur « Arrêter l’expansion ».';
      } else {
        key = 'pause';
        text = 'Le voyage est en pause. Prends le temps de regarder.\nAppuie sur « Lire » pour reprendre.';
      }
      if (phase === 'pause' && state.playing) send('Le voyage reprend. Continue à observer les deux dessins.');
      else once(prefix + key, text);
      phase = key;
      setAction(label, target, hint);
    },
    stagePassed(stage, proof) {
      const conclusions = [
        '',
        'Première preuve validée. La lumière a avancé. Sa longueur d’onde est restée à ' + proof.end + ' nm.',
        'Deuxième preuve validée. Avec l’expansion, le signal de ' + proof.start + ' nm est arrivé à ' + proof.end + ' nm. Les crêtes se sont écartées. Chaque case de la règle a gardé sa largeur.',
        'Troisième preuve validée. Après l’arrêt de l’expansion, la lumière a avancé. Sa longueur d’onde est restée à ' + proof.end + ' nm.'
      ];
      send(conclusions[stage]);
    },
    finalStage(stage) {
      if (page !== 4) return;
      const messages = [
        ['Écho a envoyé 450 nm. L’observatoire reçoit 675 nm.\nCompare ces deux valeurs. Choisis l’explication, puis vérifie ta réponse.', 'Répondre sur le signal', '#echo-shift-title'],
        ['Tu arrives au catalogue.\nCherche deux mesures proches de 675 nm, une plus petite et une plus grande.\nCoche leurs galaxies, puis appuie sur « Vérifier mes deux galaxies ».', 'Voir le catalogue', '#echo-catalogue-title'],
        ['Tu as choisi tes deux galaxies de comparaison.\nLis leurs distances dans le tableau. Écris un nombre dans chaque case. L’unité est déjà indiquée. Puis place Écho sur la carte.', 'Écrire les distances', '#echo-min'],
        ['Tu as situé Écho ! Il reste un travail dans ton cahier.\nFais les deux dessins, puis complète la phrase pour une nouvelle galaxie.\nCoche les deux tâches sur l’écran quand tu les as faites dans ton cahier.', 'Voir le travail de cahier', '#echo-notebook-title']
      ];
      const hints = [
        'Repense aux essais. Que devenait la séparation entre les crêtes quand l’espace grandissait ? Compare avec l’essai où tu as arrêté l’expansion.',
        'Lis la colonne « Mesure à l’arrivée ». Cherche la valeur juste plus petite que 675 nm. Coche sa galaxie. Puis cherche la valeur juste plus grande et coche aussi sa galaxie.',
        'Lis la colonne « Distance ». Écris uniquement les nombres dans les cases « Petite valeur » et « Grande valeur ».',
        'Commence par les deux dessins. Sur le second, montre des crêtes plus espacées. Pour la phrase, ouvre « Revoir le catalogue ». Cherche les mesures juste avant et juste après 600 nm.'
      ];
      const [text, label, target] = messages[stage];
      phase = stage === 3 ? 'notebook' : 'final-' + stage;
      once(phase, text);
      setAction(label, target, hints[stage]);
    },
    notebook(done, partial) {
      if (page !== 4 || phase !== 'notebook') return;
      if (done) {
        once('notebook-done', 'Tu confirmes que tes dessins et ta phrase sont dans ton cahier. La mission est terminée !\nTu peux revoir le bilan ou essayer le niveau suivant, s’il en reste un.');
        setAction('Voir la suite', '#echo-level-finish', 'Les choix pour continuer se trouvent dans le bilan.');
      } else {
        if (partial) once('notebook-partial-' + partial, 'Une tâche de cahier est cochée. Termine l’autre, puis coche-la aussi.');
        const remainingHints = {
          drawings: 'Il reste la phrase. Ouvre « Revoir le catalogue ». Cherche les mesures juste avant et juste après 600 nm. Utilise leurs distances pour compléter la phrase dans ton cahier.',
          transfer: 'Il reste les deux dessins. Dessine deux crêtes au départ, puis deux crêtes plus espacées à l’arrivée. Ajoute une flèche entre les crêtes et écris « longueur d’onde ».'
        };
        const hint = remainingHints[partial] || 'Commence par les deux dessins et leurs flèches. Pour la phrase, ouvre « Revoir le catalogue » et compare les mesures avec 600 nm.';
        setAction('Terminer mon cahier', '#echo-notebook-title', hint);
      }
    }
  };
  document.addEventListener('echo-teacher-change', () => {
    if (window.isEchoTeacherMode()) {
      studentConversation = messages.slice();
      teacher = true;
      window.echoTutor.reset();
    } else {
      teacher = false;
      messages = studentConversation || [];
      log.replaceChildren();
      messages.forEach(bubble);
      latest();
      save();
    }
  });
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (Array.isArray(saved)) messages = saved.filter(item => item && ['prof', 'student'].includes(item.sender) && typeof item.text === 'string').slice(-80);
  } catch { /* Start a fresh conversation. */ }
  messages.forEach(bubble);
  latest();
})();
