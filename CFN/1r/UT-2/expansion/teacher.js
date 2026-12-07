(() => {
  // Same PBKDF2-SHA-256 / AES-GCM format as the iodine activity. Keeping the
  // encrypted packet here also lets a teacher use the downloaded game offline.
  const packet = {"salt":"3F0Rbfm8aCz+C8bpRQLd7A==","iv":"7LCExPCEeyWadL5M","iterations":210000,"data":"D19p8GBLUHrfr4HPe0prhfTveTkGsOj6DaMKWs9yG2geUBSSbMtq/EbETIoyoCMD5g5UIkJB92ZEZOCelcyxclFfFyIVRVtl/Rg1sN3MAbT8zxvgrQly+NB1nBplR2spl6NRR8FdxkGa15w5WcrrWY3AuXP3QnWUul57+JEkrsZSwAvZPRsnwuIxknISEA8VUP9bfFLk0DrjOmg+9gU9mSd46mEmJD/uoTU3IWUtT4k0Glvk3yuOUlZ//aD4TL/nFk6KUqJX/BIKspOTF316AKb9I5L/fKyg3raBFtSw0uFCuvGX1RuJjsZZNt/CFdwh/agQXI3PydUhv2lnJ8qJ1MTK3K0KZQX/gv+qe/9VWX0BB1bQOELLt0X8Fwn5MyD4eAlMMxmETu6dECxfAQUrwFMbLM3TKXSmiiRjtOlzV+IX9sTas81jsAUGpEYwMezjY5yCrnYQt88G9nIGf5BdDfclzpNkhmzIUjSRoKzjoBzsfy7L6E/4rNnD5qEl9+XVc+OL9brSwESJVJloEBiqW+x9ejYlOoSXndkCc3mim3nDHwyoKyVRWkhFLCP2pPQFRBRc8fqUHKuxSJCpwPNKLgCWiB3NmJckvuSqUbif2suoWkid/nxs+U5lrGH/2MPnrz0J/lFJQhhxqHVPB76RlMAinTPjpQ+81O9O5cGQyWVdmkSO7/xAKmE+8UL3UPQlx8ZpoZad8ibKp/YlsyeF/3ufujQ7PbWRtFp7H2IZrgy7OEGxUF/Qf4bcug5A/q62JBTw+tg2hh/oQ7xDjmlboalK+LgRWfYBekNidSvxjybK+QVvdtTl16p1AxnDB5u8tI/sQeStkWthYojnqvy3PaVQzGVkIiVXBkWjeV9XBaK83jbk4qiPmf1IBiBkHYqWUH7mqQZLp8+op7DJwk8zeSi/h/PVQbP/GWlYnZGHCal6WMcXpONyDTV0akZloSSbptJB2rlR9oQwC1Dp43FPdqp5pJZGftMxl61wJDkqqDMHV90LmjGb11ENPLRzVK9CAlmam1mi+0iwRV+QmSslOS0SxIcwoHgpwD5pE6UCNfRXxhl60hdliHjgiE6zt9ZjkO8MY6alOrs7NTK+ICBYbCNzMI0fiQcRO7wHOdyPyvBpYUhVlx1jCwCyL033XGSBxDZhQA7RigZrAjv4GwMxnh8VeatpWkQOQXBZ2W8gz589n86qjo6gntM24Yn+9EVfmpToyBcO8W67hPP0xb/jRkydmhy6JStsqg06iF1RKeeOYyVtn9Pt26f2CGLbhfevyqlAN3ugiPdBhu2sJHv9VBtWs5G24R3/b4YqwsRfsZcivAc8PoAhejjycrH15dsoPqVmvzgdyXllkBjHI/yL5RiTQp6FguoAShLMtbdF0KLZ5u1eZmkQddfV30dch7wgLSKJblGDAM6uAatI1gPQZHZHhiuph8pReq6Qhhakyirx+0zF6jd1y4umrpr6SlZbh8ZRjPSK+rb0AT0y213qEJSD27ybfh8qCLlrETkGhf2YNLTiA8cjXjm46tZ0clNwz+duqhymzVeA86H2mOWApY9M5uJLY5iJijwVz3qNFisSPqj+BwLXbwFp3xaomB3I2i4ZnQOz69s5lbrnGvoE7dSzBJEoxql6xhsNhV+Xv85OO8/A09BvdPB9O4L0AwJkKP62TwxtAq0gQRwxfp9GIttzZYuPIpA8a0ra36Z7/a50uaWasKiJ1Z1uJhmiK1Ea1zA+1cXEpF4oJ3DFREAqDVSgAsCEBf1+YdtqQx9+O5fLspSELmro5X4cauCGPxC71PqP20SYeUEVqNNdD4tCYFVJGtJW0oFAE1u9TEZLUDk8eT1eHC1P1y2nNeXjcAd9LEvOJgKKvzeQH2iNaxEFthaGsorj9CXieXpMFjmnpECfbw3coLaWEhI+3ADNsu88p1dkSrULuPQxbxSOjTe6wa1UppjF2cpl9+ruzBxGcdlfAztuO1Cxy2Z/U0BAjXJmA6MxA4bDoZyPpBq2LWDHpd9uSHUJFw5aw+qN7/QN+7hcR3KxWKn+0pdlnV+aWLhKw6f/IDqfGyM0TJlAEL3Qlzrqf41Dqc7HM+7PWEZG42l/EA98hJmafHrvtzR55HbA7TLGer1mj71/JVOnh+H8dYQSmYJp4FsN2Y9dTBmVixrFrG9M2e2RX/5Yz3VgK43Q4WFzIu2CV/N6vfsZSj0b5TO0U84fvn80w2pb2QAurSeE3Z8xTw4IRuuG+B5FAdO2PLPCYfdEKhWyR73dvk3k3hEtKq6ox9MI/eCQJEh69GKJogrTIB0mXbD8LP/I1R7Qh+WAxb1PZCBOAzLS3ZLFtqgFezQr054ggJeL5MrdDZwcTZP4OqHQlVulu7XrZGhxx4I8a9e482YSJlTVfiPNLT8DkWAPAC4fT8BHEt6fpNB/kFXuTn2Arwpqnn5qlYiBs3hrxa0HK64754sMQl+huymTeNqPV8shBiVL3gWq0hoV6llody1CWsct4pIxFbDdQQ2n+Zfs6VGqXdBPG142KVzlZKGB6Bg7CwQ5rygO3G/TPEAGeUQqJjar09h+3G9IevUOQB1RK9mAAuZDJvLDgIJ4lhn7EfMSPdCbRXXfEVAmSKw2Wn7BBAByJYElH511MZna6PrwWqvwBdhLpd5VIMkoBZ4uphs41AtJTdGajbcylCwQ7O+E9XESrpReHikz/ShF2lNcYzLEGSpq3mkC5OqC4BfzD+q45mh8fVEGU9kI0wNJXZKNtLvtRzOsXNefd6o2y7Wv7G0G5gSVT8UAzBnX8c6QqwhNdlXHz4IBA4CzwGOak/1RpZsM8Zfv08u5+wWxlNZknqi7/SlOt/kMtrpVKSySFMXZVu0mHHPzN/Y7qC7ODGpFg19G+wLHhoPtikxAJI9KIuRleNXiatsWgVDZFoTXDQsR04uj4fW5RalBYvTmo0gy2B9/5T3bcxJqLk021dkQQlqwZ4wjoxSTquwRTSW6t7dFn8+fQlNL4ibZq1SeQWHoy+xoaz1BfVN4r3goTZuml7xhNN1PO9ZIP/h6WYxabgfqAW9ccuAjCuiMUvTUw+VG+u+tpMhrakwTD3jow/6h75AG3s01y+c72s5VuF6RbMMIqDn+LK1mNzVtdd/LGCObW7eLJ7HRMOfzNiHgwYi8kNQP24hQ7jyoVlwApgoA6v5GyI3LKcfti9n7d3vD84UntyowMTbG4GPFr1bK3LbtZUxeYXMXdZTkjsjnTlN1tWz+hkItQls+VvYGhiiJt5mPPzk9LkdFW/Jy/dF5hjp5n+jCTkuoSY/1rnEi5AqL/a5xfHmQ7D5PTzVZar9gGpkLT3YNEq24R3+m7esWCG+l/HI8PRqNMOxIeq5P+BEZpC7jJbQSb8/ub8PLbVRNaKOeyxAtqjjCnSpR+k3TO++Aj3loqFHx7ym1odbgHjO8ar74BQFfsr07zoeO5I/UCmY7kRGDkEEoMXXYVFO0z/GaINLLaPt7CGPsFgbcbbklFl3USSd8RivQRJvdjT+c0h4VbrTI9MPImRGknJkpC425PV70gVzuCyDGjV3K4ZMAkA9QjMnkIwbGpMC2ECU2HTcnVzA+OixtZzK9sCbMbFxMJgyDL1Cn/FUuWEJvsZGowfQIRGcP5KgAZhicDQeiUVWkT0OiB559h47f+9S0+oImxmw1nts4I4ImJOcH4wXA8R9TNyByqZT4VgGuZtBasXXEkLgrw4NIUkpcpfdAYit/B/+xOq3jqjUvijAPh2P+W39QonAnohyMDwskV4wrVn5J3dfGDNQewVq86zdGmv5gGJGQL5AQWWqdpMxsX7XVDIkHN6PjARwO4x4JL1lQt87Wu+ZxTzOa7lr/Aa8XqJtxUGK37VbkizPGvJ6ssfAiHD29GtGePcABXjrzQl2XNZTVquj/UrdGWqcIzcIqnXozs1lcTjzsxoL0ItQ+dbPo74kWil9tp7MIQz5jw6LaswVOVoKZopaPHkFMSGETeI3GsYlypDeq9X3vGyHriF1kkde6Ma4y0BG4vwQ2KiUc83tt4sL0shgjJepT/5ndVvOemfu0VdpUIcplTqT6BDo+bnjTCSR6t1YGWhX3i5yHlgaje2ZlGzyfhYTz3L+zOqaaMB85gb+cpYSfMYWF5dSV5oBvNJuksMJbvwpJpQHL8dqjaiembo3N05tiehN3a5NOtnHQr+oodK0j/f5eLM7gOr+dxRy1mUIprZCQovuB/FNjwwAHFViz79LjxQFPuPgcHqPIeC0IWqullTjnSkFnhesLJqhIpBCaVZrDr8L/zevh7xliIVALWlcZFgUak9HMsAWya5XW6rMHO/OwgZ3cNHR0Zx+avcyo3PMQIO0tcBecML2j6WQlBGZaup9ROw/aEpdM8/HjS6K82aiOw4w1rjmWInSoiSbJLfMdrhT1V8BwoKvLm9WrdmvZQB4SPDEm73Nw4jZ/9U6KPj+0WFKrMcVi1+oz4vb0xgBjJR/RvV0IgAYJkfmdQjxWgG8HrDETKDSpnsV7qTLMrQEMfyqyOFebVaZNRD23WttBPuJYmim7EsLos3az87zhKNa8SbZrl9lnBOv/FzovhJ1BjNYfiQurPWeDKIYubjxwOWRQK/nDtQx+RdeFuWTbOfkcPobm4oyDHkCNtrRtVVO7YQ4hZ706gc2BJ4D4CLRxsOxqy5t4wbyKADsG8JZSg5XEoD8QepLQM9e77ZBLFrcB8ES2879zxzhNxjmsNuVEKMess+M7hHqni3yeNGpKUZm+ESxsUFfufRwyRz7ZVoEviZJvkyCeG60PfY0mW5cW1xy+fNWyWvYVFn03TbEfkF/Fe6wQjc2NI3Q3MDwL2JzUU3Vy77LwY1yQCwbY+MqrS7DNV8U2TQ=="};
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
