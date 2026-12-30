(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"wI+M+5w3Bgqc4U7/v/ea5g==","iv":"O/68Wy+sBDKwx10w","iterations":210000,"data":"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"};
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
      content.innerHTML = answerSheet;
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
      const sheet = JSON.parse(new TextDecoder().decode(plain)).html;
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
