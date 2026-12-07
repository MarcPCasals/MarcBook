(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"VbVJDug/dovzTxadINoZ6w==","iv":"XjbihZESQPbWik9k","iterations":210000,"data":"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"};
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
