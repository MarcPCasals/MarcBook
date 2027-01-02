// Run with Playwright installed: node .github/scripts/echo-playthrough.cjs <simulator URL> [fr|es]
// Each level uses a fresh browser context. No teacher shortcuts or saved answers.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const url = process.argv[2];
const es = process.argv[3] === 'es';
assert.ok(url, 'Pass the URL of the expansion simulator');

async function play(browser, level) {
  const hard = level === 'challenge';
  const easy = level === 'guided';
  const viewport = easy ? {width: 1024, height: 600} : {width: 1366, height: 768};
  const page = await browser.newPage({viewport, locale: 'fr-FR'});
  const errors = [];
  const messages = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  const find = selector => page.locator(selector);
  const click = selector => find(selector).click();
  const visible = async (selector, expected = true) =>
    assert.equal(await find(selector).isVisible(), expected, level + ' ' + selector);
  const choose = (name, value) => click('input[name="' + name + '"][value="' + value + '"]');
  const receipt = find('.prof-read:enabled');
  const success = () => click('#answer-continue');

  async function read(target, words) {
    await receipt.first().waitFor();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await receipt.count(), 1, 'Unread messages piled up');
    assert.equal(await find('#prof-count').innerText(), '1');
    const badge = await find('#prof-unread').boundingBox();
    assert.ok(badge.y >= 0 && badge.y + badge.height <= viewport.height, 'Unread badge outside the viewport');
    await visible('#prof-typing', false);
    if (await find('#prof-context').innerText() !== (es ? 'Modo de estudio · Acceso libre' : 'Mode étude · Accès libre')) {
      assert.equal(await find('#prof-action').getAttribute('aria-disabled'), 'true');
    }
    const text = (await find('.prof-bubble.unread p').allTextContents()).join(' ');
    // DOM visibility alone doesn't tell us if the chat is still showing an older message.
    const chat = await find('#prof-messages').boundingBox();
    const bubble = await find('.prof-bubble.unread').boundingBox();
    const mark = await receipt.boundingBox();
    assert.ok(bubble.y >= chat.y - 1 && bubble.y < chat.y + chat.height,
      'Beginning of Piu’s message outside chat: ' + text);
    assert.ok(mark.y + mark.height <= chat.y + chat.height + 1, 'Unread receipt below chat: ' + text);
    if (words) assert.match(text, words);
    assert.ok(!messages.has(text), 'Repeated message: ' + text);
    messages.add(text);
    if (target) {
      await visible(target);
      const bounds = await find(target).boundingBox();
      assert.ok(bounds.y < viewport.height && bounds.y + bounds.height > 0,
        'Outside the viewport: ' + target + ' for ' + text);
    }
    const terms = await find('.science-term').evaluateAll(buttons => buttons.map(b => b.dataset.term));
    assert.equal(new Set(terms).size, terms.length, 'Repeated glossary link');
    await receipt.click();
    await visible('#prof-unread', false);
    assert.ok(await find('.prof-bubble.prof').last().locator('.prof-read svg').isVisible());
  }

  const waitForArrival = () => find('#status').filter({hasText: es ? 'La luz ha llegado' : 'Lumière arrivée'}).waitFor({timeout: 25000});
  async function arrive() {
    await waitForArrival();
    await read('#space-figure', (es ? /He terminado de observar/ : /J’ai terminé mon observation/));
    await visible('#missions', false);
    await click('#mission-observation-ready');
  }
  async function measure(nm, cells) {
    assert.equal((await find('#wave-ruler-now').textContent()).trim(), nm + ' nm');
    const count = await page.evaluate(() => {
      const span = document.querySelector('#wave-cell-window').getAttribute('width');
      const width = document.querySelector('#wave-space-cells').firstElementChild.getAttribute('width');
      return Number(span) / Number(width);
    });
    assert.ok(Math.abs(count - cells) < 1e-6, 'Unexpected number of cells under the wave');
  }
  async function answerNext() {
    if (hard) return;
    await click('#mission-check');
    await read('#mission-questions > li:not([hidden]):not(.answered)');
  }
  async function changeSettings(color, distance) {
    for (const [selector, value] of [['#initial-color', color], ['#initial-distance', distance]]) {
      await visible(selector);
      assert.ok(await find(selector).isEnabled());
      await find(selector).selectOption(String(value));
      assert.equal(await find(selector).inputValue(), String(value));
      assert.equal(await receipt.count(), 0);
      await visible('#prof-typing', false);
    }
    await measure(color, color / 225);
  }
  async function explore() {
    await read('#settings', (es ? /Reproducir/ : /Lire/));
    await visible('#flight-controls #explore-next');
    await visible('#missions', false);
    const proofs = await find('#echo-evidence li').allTextContents();
    assert.equal(proofs.length, 2);
    if (!easy) {
      const trace = await find('.prof-bubble.prof p').allTextContents();
      const flights = await find('#flight-rows tr').count();
      await changeSettings(610, 4);
      await click('#toggle');
      await waitForArrival();
      await measure(915, 915 / 225);
      await visible('#missions', false);
      await visible('#mission-observation-ready', false);
      await visible('#point-space', false);
      await visible('#point-wave', false);
      await visible('#prof-typing', false);
      if (!hard) await page.reload();
      await visible('#flight-log');
      assert.equal(await find('#flight-rows tr').count(), flights + 1);
      await click('#explore-results');
      assert.deepEqual(await find('#flight-rows tr').last().locator('td').allInnerTexts(), es ? ['4', '610 nm\nnaranja', '915 nm\ninfrarrojo'] : ['4', '610 nm\norange', '915 nm\ninfrarouge']);
      assert.deepEqual(await find('#echo-evidence li').allTextContents(), proofs);
      assert.deepEqual(await find('.prof-bubble.prof p').allTextContents(), trace);
      assert.equal(await receipt.count(), 0);
      await visible('#prof-typing', false);
      assert.ok(await find('#initial-color').isEnabled());
      assert.ok(await find('#initial-distance').isEnabled());
    }
    // Free flights are optional, including at the easiest level.
    await click(hard ? '#explore-finish' : '#explore-next');
  }
  async function prepare(n) {
    await read(n === 1 ? null : '#mission-context', n === 1 ? (es ? /aparecerá el contexto/ : /Le contexte apparaîtra/) : (es ? /segundo/ : /deuxième/));
    await visible('#prediction', false);
    await click('#mission-context-ready');
    await visible('#mission-question', false);
    await read(null, (es ? /Mi idea/ : /Mon idée/));
    await visible('#mission-question');
    await choose('mission-guess', 'unsure');
    await read(n === 1 ? '#space-figure' : '#settings', (es ? /He observado los dos dibujos/ : /J’ai regardé les deux dessins/));
    await visible('#space-figure');
    await visible('#wave-figure');
    await visible('#toggle', false);
    assert.equal(await find('#prediction').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(228, 226, 230)');
    await measure(450, 2);
    if (n === 1) {
      await visible('#initial-color', false);
      await visible('#initial-distance', false);
      assert.match(await find('#fixed-initial-color').innerText(), /450/);
      assert.match(await find('#fixed-initial-distance').innerText(), (es ? /4 mil millones/ : /4 milliards/));
      await click('.prof-bubble.prof [data-term=losange]');
      assert.match(await find('#lexicon-losange dd').innerText(), /Un rombe/);
      await page.keyboard.press('Escape');
      const count = await find('.prof-bubble.prof').count();
      await page.reload();
      await visible('#space-figure');
      await visible('#prof-typing', false);
      assert.equal(await find('html').getAttribute('lang'), es ? 'es' : 'fr');
      assert.equal(await find('.prof-bubble.prof').count(), count);
      assert.equal(await receipt.count(), 0);
      // The optional hint must survive reload without replaying the task.
      await click('#prof-help');
      await receipt.waitFor();
      if (!hard) await receipt.click();
      const history = await find('.prof-bubble p').allTextContents();
      await page.reload();
      await visible('#prof-typing', false);
      assert.deepEqual(await find('.prof-bubble p').allTextContents(), history);
      assert.equal(await receipt.count(), hard ? 1 : 0);
      if (hard) await receipt.click();
    } else {
      const intro = await find('.prof-bubble.prof').last().innerText();
      assert.match(intro, (es ? /Color inicial/i : /Couleur au départ/i));
      assert.match(intro, (es ? /Distancia inicial/i : /Distance au départ/i));
      await changeSettings(580, 3);
      await changeSettings(450, 4);
      assert.ok(await find('input[name="mission-guess"][value="unsure"]').isChecked());
    }
    await click('#mission-observation-ready');
    if (!hard) {
      const mark = n === 2 ? '#point-space' : '#mark-reading';
      await read(mark);
      await click(mark);
    }
  }
  async function watchFilm() {
    // No receipt or student action should be required to start or finish the example.
    await find('#echo-film').waitFor();
    await visible('#film-next', false);
    for (const id of ['missions', 'mission-context-ready', 'prediction', 'flight-controls', 'settings', 'mission-observation-ready']) {
      await visible('#' + id, false);
    }
    await find('#film-caption').filter({hasText: /\S/}).waitFor();
    const duration = await find('#film-progress').evaluate(el => el.max);
    assert.equal(duration, 36);
    async function shotAt(seconds) {
      await page.waitForFunction(t => document.getElementById('film-progress').value >= t,
        seconds, {timeout: 20000});
      const caption = await find('#film-caption').boundingBox();
      assert.ok(caption.y >= 0 && caption.y + caption.height <= viewport.height);
      return {
        light: await find('#space-light').getAttribute('transform'),
        wave: await find('#reading').textContent(),
        text: await find('#film-caption').innerText()
      };
    }
    const start = await shotAt(1);
    assert.deepEqual(await shotAt(5), start, 'Give time to read before departure');
    const moving = await shotAt(10);
    assert.equal(moving.text, start.text);
    assert.notEqual(moving.wave, start.wave);
    const stop = await shotAt(16);
    const cue = await shotAt(24);
    assert.notEqual(cue.text, stop.text);
    assert.equal(cue.light, stop.light, 'Show the next caption before resuming');
    const travelling = await shotAt(32);
    assert.equal(travelling.text, cue.text);
    assert.notEqual(travelling.light, stop.light);
    assert.equal(travelling.wave, stop.wave);
    await find('#film-next').waitFor();
    const stopped = (await find('#record-freeze').textContent()).trim();
    assert.match(stopped, /\d+\s*nm/);
    assert.equal((await find('#record-end').textContent()).trim(), stopped);
    assert.equal(await receipt.count(), 0);
    await visible('#prof-typing', false);
    await visible('#missions', false);
    assert.equal(await find('#echo-evidence li').count(), 3);
    await click('#film-next');
    console.log(level, 'model 3 automatic example OK');
  }
  async function model(n) {
    if (n === 3) return watchFilm();
    await prepare(n);
    await read('#toggle', (es ? /Reproducir/ : /Lire/));
    assert.ok((await find('#second').boundingBox()).y < viewport.height, 'Crests below the launch screen');
    await click('#toggle');
    await arrive();
    if (n === 1) await measure(450, 2);
    if (n === 2) {
      await measure(675, 3);
      if (hard) {
        await read('#initial-distance', (es ? /otra distancia/ : /autre distance/));
        await visible('#settings.mission-completed', false);
        assert.ok(await find('#initial-color').isDisabled());
        await find('#initial-distance').selectOption('2');
        await read('#toggle', (es ? /2 mil millones/ : /2 milliards/));
        assert.ok((await find('#second').boundingBox()).y < viewport.height);
        await click('#toggle');
        await arrive();
      }
      for (const target of ['#point-space', '#point-wave']) {
        await read(target);
        await click(target);
      }
    }
    await read('#mission-evidence');
    if (n === 2) {
      await visible('#cell-comparison');
      const [start, end] = await find('#cell-comparison i').evaluateAll(rows =>
        rows.map(row => Number(row.style.getPropertyValue('--cells'))));
      assert.equal(start, hard ? 1 : 2);
      assert.ok(Math.abs(end - start * (hard ? Math.sqrt(1.5) : 1.5)) < 1e-6);
      await choose('mission-cell-count', 'more');
      await answerNext();
      if (!hard) await visible('li:not(.answered) > #cell-comparison');
      await choose('mission-cell-width', 'same');
      await answerNext();
    }
    const nm = (await find('#reading').innerText()).match(/\d+/)[0];
    assert.ok((await find('#mission-reading-reference').innerText()).includes((es ? 'Al llegar · ' : 'À l’arrivée · ') + nm + ' nm'));
    await find('#mission-nm').fill(nm);
    await answerNext();
    await choose('mission-proof', n === 1 ? 'stationary-gap' : 'visible');
    await click('#mission-check');
    await read('#mission-proof-card');
    await click('#mission-continue');
    await read('#transfer-question', (es ? /Comprobar mi idea/ : /Vérifier mon idée/));
    const piu = await find('.prof-bubble.prof').last().innerText();
    assert.ok(piu.includes(await find('#transfer-question').innerText()));
    if (n === 2) assert.match(piu, /610 nm.*1,5.*700 nm/);
    await choose('transfer-answer', n === 2 ? 'yes' : 'no');
    await click('#transfer-check-button');
    await success();
    if (n === 2) await explore();
    console.log(level, 'model', n, 'OK');
  }

  try {
    await page.goto(url);
    const changeLanguage = lang => click('#echo-language [lang=' + lang + ']');
    if (es) await changeLanguage('es');
    assert.equal(await find('#echo-brief [data-term=galaxie]').innerText(), es ? 'galaxia' : 'galaxie');
    await click('#echo-brief [data-term=galaxie]');
    assert.match(await find('#term-title').innerText(), es ? /Una galaxia/ : /Une galaxie/);
    assert.match(await find('#term-meaning').innerText(), /Una galàxia/);
    await page.keyboard.press('Escape');
    await click('#intro-colour');
    const hint = await find('#intro-retry').innerText();
    await changeLanguage(es ? 'fr' : 'es');
    assert.match(await find('#intro-retry').innerText(), es ? /bonne réponse/ : /respuesta no es correcta/);
    await changeLanguage(es ? 'es' : 'fr');
    assert.equal(await find('#intro-retry').innerText(), hint);
    await click('#intro-distance');
    await success();
    await choose('level', level);
    await click('#echo-start');
    await click('#plan-continue');
    await receipt.waitFor();
    const firstMessage = await find('.prof-bubble.unread').innerText();
    await changeLanguage(es ? 'fr' : 'es');
    assert.equal(await receipt.count(), 1);
    await visible('#mission-context', false);
    assert.match(await find('.prof-bubble.unread').innerText(), es ? /Le contexte/ : /aparecerá el contexto/);
    await changeLanguage(es ? 'es' : 'fr');
    assert.equal(await find('.prof-bubble.unread').innerText(), firstMessage);
    for (const n of [1, 2, 3]) await model(n);
    if (!hard) {
      await read('#echo-proof-first');
      await click('[data-proof="2"]');
      await success();
    }
    await read(hard ? '#echo-proof-first' : '#echo-signal');
    await click('#echo-shift-longer');
    await click('#echo-check-shift');
    await success();
    await read('#echo-catalogue');
    await click('#echo-ref-boreal');
    await click('#echo-ref-celeste');
    await click('#echo-check-refs');
    await success();
    await read('#echo-estimate table');
    await find('#echo-min').fill('5');
    await find('#echo-max').fill('8');
    if (hard) await choose('hard-reason', 'no');
    await click('#echo-send');
    await success();
    await read('#echo-oral-question', (es ? /voz alta/ : /voix haute/));
    for (const key of ['first', 'second', 'stop']) {
      await visible('#echo-oral-proof-' + key);
      assert.equal(await find('#echo-oral-proof-' + key).textContent(), await find('#echo-proof-' + key).textContent());
    }
    await click('[data-model="1"]');
    await success();
    await read('#echo-notebook-title', (es ? /cuaderno/ : /cahier/));
    await click('#echo-notebook-drawings');
    await read('#echo-transfer', /600 nm/);
    assert.ok(await find('#echo-notebook-transfer').isDisabled());
    await click('#echo-new-range-near');
    await click('#echo-check-new-galaxy');
    await read('#echo-notebook-transfer', (es ? /frase/ : /phrase/));
    await click('#echo-notebook-transfer');
    await read('#echo-level-finish', (es ? /Misión cumplida/ : /Mission terminée/));
    await visible('#echo-next-level', !hard);
    await click('#echo-study-final');
    await read('#step-title', (es ? /Modelo 1/ : /Modèle 1/));
    assert.equal(await find('.echo-route button:disabled').count(), 0);
    await click('#echo-study-bilan');
    await read('#echo-report-title');
    await click('[data-step="3"]');
    await read('#step-title', (es ? /Modelo 3/ : /Modèle 3/));
    await visible('#echo-film', false);
    await visible('#flight-controls');
    assert.deepEqual(errors, []);
    console.log(level, messages.size, 'unique automatic messages, final challenge, notebook and study OK');
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({channel: process.env.ECHO_BROWSER || 'chrome'});
  try {
    const results = await Promise.allSettled(['guided', 'normal', 'challenge'].map(level => play(browser, level)));
    for (const result of results) if (result.status === 'rejected') {
      console.error(result.reason);
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
