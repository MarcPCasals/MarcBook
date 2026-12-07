(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"42V6w/W6vT5cNwK2ou0aaA==","iv":"NGhMkkvISXhbVuBN","iterations":210000,"data":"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"};
  const opener = document.getElementById('teacher-open');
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
      <p id="teacher-help">Entre les 4 chiffres du code.</p>
      <div class="teacher-entry">
        <input id="teacher-code" type="password" inputmode="numeric" maxlength="4"
          pattern="[0-9]{4}" autocomplete="off" required aria-describedby="teacher-help teacher-error">
        <button id="teacher-unlock" type="submit">Voir les réponses</button>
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

  function clear() {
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
    clear();
    document.dispatchEvent(new Event('echo-teacher-open'));
    dialog.showModal();
    code.focus();
  });
  function dismiss() {
    clear();
    dialog.close();
  }
  el('close').addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    clear();
    opener.focus({preventScroll: true});
  });
  // A restored tab (back/forward cache) must ask for the code again.
  window.addEventListener('pagehide', () => {
    if (dialog.open) {
      clear();
      dialog.close();
    }
  });

  function bytes(base64) {
    return Uint8Array.from(atob(base64), char => char.charCodeAt(0));
  }
  login.addEventListener('submit', async event => {
    event.preventDefault();
    if (el('unlock').disabled) return;
    if (!window.crypto?.subtle) {
      el('error').textContent = 'Ouvre le jeu sur MarcBook en HTTPS pour lire les réponses.';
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
      // The authenticated packet contains only the authored, static answer sheet.
      content.innerHTML = JSON.parse(new TextDecoder().decode(plain)).html;
      code.value = '';
      login.hidden = true;
      content.hidden = false;
      el('title').textContent = 'Réponses du jeu';
      el('title').focus();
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
