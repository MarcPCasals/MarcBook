(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"65BDyFegf7raURusIId0Nw==","iv":"h/MwbrfZN8X6uQ3m","iterations":210000,"data":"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"};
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
