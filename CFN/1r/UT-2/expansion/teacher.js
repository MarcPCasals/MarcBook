(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"GpFlcY3iECkIRLf6ApfkXw==","iv":"JnBFI97+PQTtsDpr","iterations":210000,"data":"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"};
  const opener = document.getElementById('teacher-open');
  const modeStatus = document.createElement('span');
  modeStatus.id = 'teacher-status';
  modeStatus.setAttribute('role', 'status');
  const exit = document.createElement('button');
  exit.id = 'teacher-exit';
  exit.type = 'button';
  exit.textContent = 'Quitter le mode enseignant';
  exit.hidden = true;
  opener.before(modeStatus);
  opener.after(exit);
  const dialog = document.createElement('dialog');
  dialog.id = 'teacher-dialog';
  dialog.setAttribute('aria-labelledby', 'teacher-title');
  dialog.innerHTML = `
    <div class="teacher-top">
      <h2 id="teacher-title" tabindex="-1">Espace enseignant</h2>
      <button id="teacher-close" type="button">Fermer</button>
    </div>
    <form id="teacher-login" autocomplete="off">
      <label for="teacher-code">Code enseignant</label>
      <p id="teacher-help">Entre les 4 chiffres pour ouvrir toutes les étapes et leurs réponses.</p>
      <div class="teacher-entry">
        <input id="teacher-code" type="password" inputmode="numeric" maxlength="4"
          pattern="[0-9]{4}" autocomplete="off" required aria-describedby="teacher-help teacher-error">
        <button id="teacher-unlock" type="submit">Activer le mode enseignant</button>
      </div>
      <p id="teacher-error" role="status"></p>
    </form>
    <p id="teacher-film" hidden>À l’étape 3, les élèves regardent un film commenté sans questions. En mode enseignant et en mode étude, le modèle reste manipulable. Les questions de cette étape peuvent servir au débat en classe.</p>
    <div id="teacher-content" hidden></div>`;
  document.body.append(dialog);
  const el = id => dialog.querySelector('#teacher-' + id);
  const login = el('login');
  const code = el('code');
  const content = el('content');
  let attempt = 0;
  let answerSheet = null;
  window.isEchoTeacherMode = () => answerSheet !== null;

  function updateMode(sheet) {
    answerSheet = sheet;
    const active = window.isEchoTeacherMode();
    el('film').hidden = !active;
    modeStatus.textContent = active ? 'Mode enseignant' : '';
    opener.textContent = active ? 'Voir les réponses' : 'Espace enseignant';
    exit.hidden = !active;
    document.dispatchEvent(new CustomEvent('echo-teacher-change', {detail: {active}}));
  }
  function clearDialog() {
    attempt++;
    login.reset();
    code.removeAttribute('aria-invalid');
    login.hidden = false;
    content.hidden = true;
    content.replaceChildren();
    el('title').textContent = 'Espace enseignant';
    el('error').textContent = '';
    el('unlock').disabled = false;
  }
  opener.addEventListener('click', () => {
    clearDialog();
    document.dispatchEvent(new Event('echo-teacher-open'));
    if (window.isEchoTeacherMode()) {
      // Only the authenticated, authored answer sheet is inserted into the dialog.
      content.innerHTML = document.documentElement.lang === 'es' ? answerSheet.htmlEs : answerSheet.html;
      content.hidden = false;
      login.hidden = true;
      el('title').textContent = 'Réponses du jeu';
    }
    dialog.showModal();
    (login.hidden ? el('title') : code).focus();
  });
  function dismiss() {
    dialog.close();
    clearDialog();
  }
  el('close').addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  exit.addEventListener('click', () => {
    updateMode(null);
    opener.focus({preventScroll: true});
  });
  // A restored tab (back/forward cache) must ask for the code again.
  window.addEventListener('pagehide', () => {
    if (dialog.open) dismiss();
    if (window.isEchoTeacherMode()) updateMode(null);
  });

  function bytes(base64) {
    return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
  }
  login.addEventListener('submit', async event => {
    event.preventDefault();
    if (el('unlock').disabled) return;
    if (!window.crypto?.subtle) {
      el('error').textContent = 'Ouvre le jeu sur MarcBook en HTTPS pour activer le mode enseignant.';
      return;
    }
    const id = ++attempt;
    el('unlock').disabled = true;
    el('error').textContent = '';
    try {
      const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(code.value),
        'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({
        name: 'PBKDF2', salt: bytes(packet.salt), iterations: packet.iterations, hash: 'SHA-256'
      }, material, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: bytes(packet.iv)}, key, bytes(packet.data));
      if (id !== attempt || !dialog.open) return;
      const sheet = JSON.parse(new TextDecoder().decode(plain));
      dismiss();
      updateMode(sheet);
    } catch {
      if (id !== attempt || !dialog.open) return;
      el('error').textContent = 'Code incorrect. Essaie encore.';
      code.setAttribute('aria-invalid', 'true');
      code.focus();
      code.select();
    } finally {
      if (id === attempt) el('unlock').disabled = false;
    }
  });
})();
