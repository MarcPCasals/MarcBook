(() => {
  const get = id => document.getElementById(id);
  const workspace = get('echo-workspace');
  const log = get('prof-messages');
  const typing = get('prof-typing');
  const controlSelector = '.activity-work button, .activity-work input, .activity-work select, .activity-work textarea, .activity-work a, .echo-route button, #prof-action, #prof-help, #prof-cahier';
  const exempt = element => element.closest('.science-term, .word-help, #prof-lexicon, #prof-unread, .prof-read, .prof-skip');
  const waiting = () => !workspace.hidden && !window.isEchoFreeMode?.() &&
    (log.querySelector('.prof-bubble.unread') || !typing.hidden);

  const notice = document.createElement('div');
  notice.id = 'piu-reading-notice';
  notice.hidden = true;
  notice.innerHTML = '<p role="alert" aria-atomic="true"><strong>Lis d’abord le message de Piu.</strong><span></span></p><button type="button">Voir le message</button>';
  document.body.append(notice);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'piu-reading-arrow';
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<defs><marker id="piu-reading-tip" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M2 2 10 6 2 10"/></marker></defs><path class="piu-reading-line" marker-end="url(#piu-reading-tip)"/>';
  document.body.append(svg);
  svg.setAttribute('hidden', '');
  let target;
  function point() {
    if (notice.hidden || !target?.isConnected) return;
    const a = notice.getBoundingClientRect();
    const chat = log.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const end = {x: Math.min(innerWidth - 12, b.right - 12), y: Math.max(chat.top + 8, Math.min(chat.bottom - 8, b.top + 32))};
    const side = a.left > end.x;
    const start = {x: side ? a.left + 6 : a.left + a.width / 2, y: side ? a.top + a.height / 2 : a.top + 3};
    svg.setAttribute('viewBox', '0 0 ' + innerWidth + ' ' + innerHeight);
    svg.querySelector('.piu-reading-line').setAttribute('d', 'M' + start.x + ' ' + start.y +
      ' Q' + end.x + ' ' + start.y + ' ' + end.x + ' ' + end.y);
  }
  function hide() {
    notice.hidden = true;
    svg.setAttribute('hidden', '');
    target?.classList.remove('piu-read-first');
    target = null;
  }
  function focusMessage() {
    const first = log.querySelector('.prof-bubble.unread');
    target?.classList.remove('piu-read-first');
    target = first || typing;
    get('prof-virtuel').scrollIntoView({block: 'nearest', behavior: 'instant'});
    log.scrollTop += target.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
    target.classList.add('piu-read-first');
    // The beginning stays in view even if the message needs scrolling.
    if (first && first.offsetHeight + 8 <= log.clientHeight) first.querySelector('.prof-read').focus({preventScroll: true});
    else {
      target.tabIndex = -1;
      target.focus({preventScroll: true});
    }
    point();
  }
  function show() {
    const busy = !log.querySelector('.prof-bubble.unread');
    notice.querySelector('strong').textContent = busy ? 'Piu prépare ta consigne.' : 'Lis d’abord le message de Piu.';
    notice.querySelector('span').textContent = busy
      ? 'Attends son message, puis lis-le et clique sur « Pas encore lu » avant de continuer.'
      : 'Puis clique sur « Pas encore lu » sous le message pour le marquer comme lu. Tu pourras ensuite continuer.';
    notice.querySelector('button').textContent = busy ? 'Voir Piu' : 'Voir le message';
    notice.hidden = false;
    svg.removeAttribute('hidden');
    focusMessage();
  }
  notice.querySelector('button').addEventListener('click', focusMessage);

  function lockedElement(element) {
    if (!(element instanceof Element) || exempt(element)) return null;
    const control = element.closest('button, input, select, textarea, a');
    if (control?.matches('#toggle') && window.echoSpanish.original(control, 'aria-label') === 'Pause') return null;
    if (control?.matches(controlSelector)) return control;
    // Radio/checkbox labels and the two observation drawings can be clicked directly.
    if (element.closest('.activity-work label, .activity-work .word-choice, .activity-work .observation-figure')) return element;
    if (element.matches('#mission-evidence, #echo-shift, #echo-refs, #echo-estimate')) return element;
    return null;
  }
  function intercept(event) {
    if (!waiting() || !lockedElement(event.target)) return;
    if (event.type === 'keydown' && ['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    show();
  }
  for (const type of ['pointerdown', 'click', 'keydown', 'beforeinput', 'submit']) {
    document.addEventListener(type, intercept, true);
  }

  let wasBlocked = false;
  function refresh() {
    const blocked = Boolean(waiting());
    if (blocked && !wasBlocked) {
      wasBlocked = true;
      document.dispatchEvent(new Event('echo-piu-reading'));
    }
    wasBlocked = blocked;
    for (const control of document.querySelectorAll(controlSelector)) {
      if (!exempt(control)) {
        if (blocked && !control.disabled && !control.hasAttribute('data-piu-locked')) {
          control.dataset.piuPreviousAria = control.getAttribute('aria-disabled') || '';
          control.dataset.piuLocked = '';
          control.setAttribute('aria-disabled', 'true');
        } else if (!blocked && control.hasAttribute('data-piu-locked')) {
          if (control.dataset.piuPreviousAria) control.setAttribute('aria-disabled', control.dataset.piuPreviousAria);
          else control.removeAttribute('aria-disabled');
          delete control.dataset.piuLocked;
          delete control.dataset.piuPreviousAria;
        }
      }
    }
    if (!blocked) hide();
    else if (!notice.hidden) {
      const next = log.querySelector('.prof-bubble.unread') || typing;
      if (next !== target) show();
    }
  }
  const observer = new MutationObserver(refresh);
  observer.observe(workspace, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled']});
  observer.observe(log, {subtree: true, attributes: true, attributeFilter: ['class']});
  observer.observe(get('prof-count'), {childList: true});
  document.addEventListener('echo-teacher-change', refresh);
  for (const event of ['scroll', 'resize']) window.addEventListener(event, point, true);
  refresh();
})();
