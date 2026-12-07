(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"oLxQgBBu/YUw50besGSIMw==","iv":"i8x6BqFr8GANvyYk","iterations":210000,"data":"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"};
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
