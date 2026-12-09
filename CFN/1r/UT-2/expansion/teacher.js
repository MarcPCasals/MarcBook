(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"i+DAL9Apoo4hYawKPshpFQ==","iv":"yYYEF8de1QwsXf0W","iterations":210000,"data":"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"};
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
