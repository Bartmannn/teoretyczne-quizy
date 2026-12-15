// Tryb nauki: jedno losowe pytanie z wybranego zakresu, od razu z prawidłową odpowiedzią.
import { el, pick, questionsLabel, shuffle, store } from './util.js';
import { letter, optionFromKey, optionList } from './options.js';
import { reportButton } from './report.js';

export function initLearn(root, data) {
  const { categories, decks } = data;
  const allIds = decks.map((d) => d.id);

  // Zapisany zakres: null = wszystko (także prezentacje dodane później), inaczej lista id.
  const saved = store.get('zakres', null);
  const selected = new Set(saved === null ? allIds : allIds.filter((id) => saved.includes(id)));

  // Postęp: id pytania -> 1 (dobrze) albo 0 (źle). Odpowiedziane pytania nie wracają do losowania.
  let progress = store.get('postep', {});
  let current = null;

  const inScope = () => decks.filter((d) => selected.has(d.id)).flatMap((d) => d.questions);
  const isDone = (q) => Object.hasOwn(progress, q.id);

  function saveScope() {
    store.set('zakres', selected.size === allIds.length ? null : [...selected]);
  }

  function forget(questions) {
    for (const q of questions) delete progress[q.id];
    store.set('postep', progress);
  }

  function draw() {
    const left = inScope().filter((q) => !isDone(q));
    const others = left.filter((q) => q !== current?.q);
    const q = others.length ? pick(others) : left[0];
    current = q ? { q, options: shuffle([q.correct, ...q.wrong]), picked: -1, done: false } : null;
  }

  // ---------- Zakres ----------

  const scopeSummary = el('span');
  const toggle = el('button', {
    type: 'button', class: 'scope-toggle', 'aria-expanded': 'false', 'aria-controls': 'scope',
    onclick: () => openScope(toggle.getAttribute('aria-expanded') !== 'true'),
  }, el('strong', { text: 'Zakres' }), scopeSummary);

  const deckInputs = new Map();
  const groups = categories.map((category) => {
    const ids = category.decks.map((d) => d.id);
    const total = category.decks.reduce((n, d) => n + d.questions.length, 0);
    const box = el('input', {
      type: 'checkbox', 'aria-label': `${category.name}: wszystkie prezentacje`,
      onchange: () => setDecks(ids, box.checked),
    });
    const count = el('span', { class: 'count' });
    const rows = category.decks.map((deck) => {
      const input = el('input', { type: 'checkbox', onchange: () => setDecks([deck.id], input.checked) });
      deckInputs.set(deck.id, input);
      return el('li', {}, el('label', {}, input, el('span', { text: deck.name }),
        el('span', { class: 'count', text: deck.questions.length, 'aria-label': questionsLabel(deck.questions.length) })));
    });
    const node = el('div', { class: 'group' }, box,
      el('details', {}, el('summary', {}, el('span', { text: category.name }), count), el('ul', {}, rows)));
    return { ids, box, count, total, node };
  });

  const done = el('button', { type: 'button', class: 'btn scope-done', onclick: () => { openScope(false); toggle.focus(); } });
  const panel = el('aside', { id: 'scope', class: 'panel scope', 'aria-label': 'Zakres pytań' },
    el('div', { class: 'panel-head' },
      el('h2', { text: 'Z czego chcesz się uczyć?' }),
      el('div', { class: 'links' },
        el('button', { type: 'button', class: 'link', text: 'Zaznacz wszystko', onclick: () => setDecks(allIds, true) }),
        el('button', { type: 'button', class: 'link', text: 'Odznacz wszystko', onclick: () => setDecks(allIds, false) }))),
    groups.map((g) => g.node),
    done);

  function openScope(open) {
    toggle.setAttribute('aria-expanded', String(open));
    panel.classList.toggle('open', open);
  }

  function setDecks(ids, on) {
    for (const id of ids) on ? selected.add(id) : selected.delete(id);
    saveScope();
    renderScope();
    // Pytanie zostaje na ekranie, jeśli nadal mieści się w zakresie.
    if (!current || !inScope().includes(current.q)) draw();
    render();
  }

  function renderScope() {
    for (const [id, input] of deckInputs) input.checked = selected.has(id);
    for (const g of groups) {
      const on = g.ids.filter((id) => selected.has(id)).length;
      g.box.checked = on === g.ids.length;
      g.box.indeterminate = on > 0 && on < g.ids.length;
      g.count.textContent = `${on} z ${g.ids.length}`;
      g.count.setAttribute('aria-label', `wybrano ${on} z ${g.ids.length} prezentacji`);
    }
    const n = selected.size;
    scopeSummary.textContent = n === allIds.length ? 'wszystkie prezentacje'
      : n === 0 ? 'nic nie wybrano'
      : n === 1 ? decks.find((d) => selected.has(d.id)).name
      : `${n} z ${allIds.length} prezentacji`;
    done.textContent = `Gotowe, ${questionsLabel(inScope().length)}`;
    done.disabled = n === 0;
  }

  // ---------- Pytanie ----------

  const stage = el('section', { class: 'stage', 'aria-label': 'Pytanie' });
  let view = null;

  function render() {
    const scope = inScope();
    const answered = scope.filter(isDone);
    const good = answered.filter((q) => progress[q.id] === 1).length;
    const bad = answered.length - good;
    view = null;

    if (scope.length === 0) {
      stage.replaceChildren(el('h2', { class: 'question', text: 'Wybierz przynajmniej jedną prezentację' }),
        el('p', { class: 'lead', text: 'Pytania będą losowane tylko z tych, które zaznaczysz w zakresie.' }));
      return;
    }

    const score = el('p', { class: 'score' },
      el('span', { text: `Rozwiązane ${answered.length} z ${scope.length}` }),
      answered.length > 0 && el('span', { class: 'good', text: `dobrze ${good}` }),
      answered.length > 0 && el('span', { class: 'bad', text: `źle ${bad}` }),
      answered.length > 0 && el('button', {
        type: 'button', class: 'link', text: 'Wyzeruj',
        'aria-label': 'Wyzeruj postęp w wybranym zakresie',
        onclick: () => { if (confirm(`Wyzerować postęp? Wróci do losowania: ${questionsLabel(answered.length)}.`)) restart(scope); },
      }));

    if (!current) {
      const missed = scope.filter((q) => progress[q.id] === 0);
      stage.replaceChildren(score,
        el('h2', { class: 'question', tabindex: '-1', text: 'To już wszystkie pytania z tego zakresu' }),
        el('p', { class: 'lead', text: `Dobrych odpowiedzi: ${good} z ${scope.length}.` }),
        el('div', { class: 'actions' },
          missed.length > 0 && el('button', { type: 'button', class: 'btn', text: `Powtórz błędne (${missed.length})`, onclick: () => restart(missed) }),
          el('button', { type: 'button', class: missed.length ? 'btn quiet' : 'btn', text: 'Zacznij od nowa', onclick: () => restart(scope) })));
      return;
    }

    const { q, options } = current;
    const list = optionList(options, answer);
    const feedback = el('div', { class: 'feedback', role: 'status' });
    const next = el('button', { type: 'button', class: 'btn quiet', text: 'Nie wiem', onclick: () => (current.done ? advance() : answer(-1)) });
    const heading = el('h2', { class: 'question', tabindex: '-1', text: q.text });
    view = { list, feedback, next, heading };
    stage.replaceChildren(score,
      el('p', { class: 'source' }, `${q.category} `, el('span', { text: q.deck })),
      heading, list.node, feedback, el('div', { class: 'actions' }, next));
    if (current.done) reveal();
  }

  /** i = numer wybranej odpowiedzi albo -1 dla „Nie wiem”, które liczy się jak błąd, żeby pytanie trafiło do powtórki. */
  function answer(i) {
    if (!current || current.done) return;
    current.picked = i;
    current.done = true;
    progress[current.q.id] = current.options[i] === current.q.correct ? 1 : 0;
    store.set('postep', progress);
    render();
    view.next.focus({ preventScroll: true });
    view.next.scrollIntoView({ block: 'nearest' });
  }

  function reveal() {
    const { q, options, picked } = current;
    const right = options.indexOf(q.correct);
    view.list.buttons.forEach((button, i) => {
      button.setAttribute('aria-disabled', 'true');
      const mark = button.querySelector('.opt-mark');
      if (i === right) { button.classList.add('is-right'); mark.textContent = picked === right ? 'dobrze' : 'prawidłowa'; }
      else if (i === picked) { button.classList.add('is-wrong'); mark.textContent = 'twoja odpowiedź'; }
      else button.classList.add('is-dim');
    });
    view.feedback.append(
      picked === right ? el('p', { class: 'verdict good', text: 'Dobrze!' })
        : picked < 0 ? el('p', { class: 'verdict', text: `Prawidłowa odpowiedź: ${letter(right)}` })
        : el('p', { class: 'verdict bad', text: `Źle. Prawidłowa odpowiedź: ${letter(right)}` }),
      el('p', { text: q.why }));
    view.next.textContent = 'Następne pytanie';
    view.next.classList.remove('quiet');
    view.next.after(reportButton(q));
  }

  function advance() {
    draw();
    render();
    stage.querySelector('.question').focus({ preventScroll: true });
    if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start' });
  }

  function restart(questions) {
    forget(questions);
    current = null;
    advance();
  }

  root.append(toggle, panel, stage);
  renderScope();
  draw();
  render();

  return {
    onKey(event) {
      const i = current ? optionFromKey(event, current.options.length) : -1;
      if (i >= 0) answer(i);
    },
  };
}
