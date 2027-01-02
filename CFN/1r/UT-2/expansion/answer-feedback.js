(() => {
  const dialog = document.getElementById('answer-success');
  const heading = dialog.querySelector('.answer-celebration');

  // The animation is decorative. Reading the result and moving on never depend on it.
  function celebrate(host) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#8250bc', '#f9b63f', '#159671', '#ee7645', '#4381d0'];
    const burst = document.createElement('span');
    burst.className = 'answer-confetti';
    burst.setAttribute('aria-hidden', 'true');
    const full = host === heading;
    for (let i = 0; i < (full ? 20 : 7); i++) {
      const bit = document.createElement('i');
      bit.style.background = colors[i % colors.length];
      const right = !full || i % 2;
      bit.style.left = right ? '100%' : '0';
      bit.style.setProperty('--drift', (right ? -1 : 1) * (10 + Math.random() * (full ? 72 : 31)) + 'px');
      bit.style.animationDelay = Math.random() * 240 + 'ms';
      burst.append(bit);
    }
    host.append(burst);
    setTimeout(() => burst.remove(), 1300);
  }

  // Only pause when continuing would replace the answer on screen.
  function correct(detail, next, proceed) {
    if (dialog.open) return;
    document.getElementById('answer-detail').textContent = detail;
    document.querySelector('#answer-continue span').textContent = next;
    dialog.addEventListener('close', () => {
      heading.querySelector('.answer-confetti')?.remove();
      proceed();
      window.echoSaveNow();
    }, {once: true});
    dialog.showModal();
    celebrate(heading);
  }

  function clear(box) {
    const choice = document.querySelector('[aria-errormessage="' + box.id + '"]');
    choice?.removeAttribute('aria-invalid');
    choice?.removeAttribute('aria-errormessage');
    box.replaceChildren();
  }

  // Keep only the hint in the saved game and in Piu’s chat.
  function hint(box) {
    return window.echoSpanish.text(box.querySelector('.answer-hint') || box);
  }

  function wrong(box, text, choice, reveal = true) {
    clear(box);
    if (!text) return;
    const title = document.createElement('strong');
    title.className = 'answer-error';
    title.textContent = 'Ce n’est pas la bonne réponse. Réessaie !';
    const advice = document.createElement('span');
    advice.className = 'answer-hint';
    advice.textContent = text;
    box.setAttribute('aria-atomic', 'true');
    box.append(title, advice);
    if (choice) {
      choice.setAttribute('aria-invalid', 'true');
      choice.setAttribute('aria-errormessage', box.id);
    }
    if (reveal) box.scrollIntoView({block: 'nearest'});
  }

  window.echoAnswers = {correct, celebrate, wrong, clear, hint};
})();
