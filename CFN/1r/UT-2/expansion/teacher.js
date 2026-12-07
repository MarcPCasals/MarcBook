(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"z7ShJ3L/TXLKyZtoR3mPqg==","iv":"Y7BgeZWb18NmYZ8m","iterations":210000,"data":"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"};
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
