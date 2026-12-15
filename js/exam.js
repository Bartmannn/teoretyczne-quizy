// Egzamin próbny: 40 pytań ze wszystkich kategorii i licznik czasu.
import { el, formatTime, pick, questionsLabel, shuffle, store } from './util.js';
import { letter, optionFromKey, optionList } from './options.js';
import { reportButton } from './report.js';

// Tak wygląda część pisemna egzaminu zawodowego MED.10.
const QUESTIONS = 40;
const MINUTES = 60;
const PASS = 0.5;
const WARN_MS = 5 * 60 * 1000;

/**
 * Losuje zestaw: najpierw po jednym pytaniu z każdej kategorii, potem na zmianę z kolejnych
 * prezentacji. Dzięki temu duże prezentacje nie wypierają małych.
 */
export function drawExam(categories, size = QUESTIONS) {
  const pools = categories.flatMap((c) => c.decks.map((d) => ({ category: c.name, left: shuffle(d.questions) })));
  const chosen = [];
  const used = new Set();
  const take = (pool) => { chosen.push(pool.left.pop()); used.add(pool); };

  for (const c of shuffle(categories)) {
    if (chosen.length < size) take(pick(pools.filter((p) => p.category === c.name)));
  }
  let round = shuffle(pools.filter((p) => !used.has(p)));
  while (chosen.length < size) {
    if (round.length === 0) {
      round = shuffle(pools.filter((p) => p.left.length > 0));
      if (round.length === 0) break;
    }
    take(round.pop());
  }
  return shuffle(chosen);
}

export function initExam(root, { categories, decks }) {
  const size = Math.min(QUESTIONS, decks.reduce((n, d) => n + d.questions.length, 0));
  const tabTime = document.getElementById('tab-time');
  const live = el('p', { class: 'sr-only', role: 'status' });

  // { items: [{ text, options, right, why, deck, category }], answers, at, start, end, finished }
  // Zapisujemy całe pytania, więc odświeżenie strony ani zmiana JSON-a nie psują trwającego egzaminu.
  let exam = store.get('egzamin', null);
  let timer = 0;
  let view = null;

  const save = () => store.set('egzamin', exam);
  const passMark = (n) => Math.ceil(n * PASS);

  function start() {
    const items = drawExam(categories).map((q) => {
      const options = shuffle([q.correct, ...q.wrong]);
      return { text: q.text, options, right: options.indexOf(q.correct), why: q.why, deck: q.deck, category: q.category };
    });
    const now = Date.now();
    exam = { items, answers: items.map(() => -1), at: 0, start: now, end: now + MINUTES * 60 * 1000, finished: 0 };
    save();
    render();
    view.heading.focus({ preventScroll: true });
    scrollTo(0, 0);
  }

  function finish() {
    if (!exam || exam.finished) return;
    exam.finished = Math.min(Date.now(), exam.end);
    save();
    if (dialog.open) dialog.close();
    render();
    if (!root.hidden) {
      scrollTo(0, 0);
      root.querySelector('h2').focus({ preventScroll: true });
    }
  }

  // ---------- Czas ----------

  function tick() {
    const left = exam.end - Date.now();
    if (left <= 0) { finish(); return; }
    const text = formatTime(left);
    if (tabTime.textContent !== text) {
      tabTime.textContent = text;
      view.time.textContent = text;
      view.clock.classList.toggle('late', left <= WARN_MS);
      const minutes = Math.round(left / 1000) / 60;
      if ([30, 10, 5, 1].includes(minutes)) live.textContent = `Pozostało minut: ${minutes}`;
    }
  }

  function setClock(on) {
    clearInterval(timer);
    tabTime.hidden = !on;
    tabTime.textContent = '';
    if (on) { timer = setInterval(tick, 250); tick(); }
  }

  // ---------- Zakończenie ----------

  const dialogText = el('p');
  const dialog = el('dialog', { 'aria-labelledby': 'finish-title' },
    el('h2', { id: 'finish-title', text: 'Zakończyć egzamin?' }), dialogText,
    el('div', { class: 'actions' },
      el('button', { type: 'button', class: 'btn', text: 'Zakończ i sprawdź', onclick: finish }),
      el('button', { type: 'button', class: 'btn quiet', text: 'Wróć do pytań', onclick: () => dialog.close() })));

  function askFinish() {
    const missing = exam.answers.filter((a) => a < 0).length;
    dialogText.textContent = missing
      ? `Bez odpowiedzi: ${questionsLabel(missing)}. Puste odpowiedzi liczą się jako błędne.`
      : 'Wszystkie pytania mają odpowiedź. Po zakończeniu nie da się ich zmienić.';
    dialog.showModal();
  }

  // ---------- Ekrany ----------

  function renderIntro() {
    root.className = 'single';
    root.replaceChildren(
      el('h2', { class: 'question', text: 'Egzamin próbny' }),
      el('p', { class: 'lead', text: 'Warunki jak w części pisemnej egzaminu zawodowego MED.10. Prawidłowe odpowiedzi zobaczysz dopiero po zakończeniu.' }),
      el('dl', { class: 'facts' },
        el('div', {}, el('dt', { text: 'Pytania' }), el('dd', { text: `${size}, ze wszystkich kategorii` })),
        el('div', {}, el('dt', { text: 'Czas' }), el('dd', { text: `${MINUTES} minut` })),
        el('div', {}, el('dt', { text: 'Próg zaliczenia' }), el('dd', { text: `${passMark(size)} dobrych odpowiedzi (${PASS * 100}%)` }))),
      el('div', { class: 'actions' }, el('button', { type: 'button', class: 'btn', text: 'Rozpocznij egzamin', onclick: start })));
  }

  function renderRunning() {
    root.className = 'layout exam';
    const time = el('span', { class: 'time' });
    const position = el('span', { class: 'position' });
    const clock = el('div', { class: 'clock' }, el('span', { class: 'clock-label', text: 'Pozostały czas' }), time, position);
    const cells = exam.items.map((_, i) => el('button', { type: 'button', class: 'cell', text: i + 1, onclick: () => go(i) }));
    const stage = el('section', { class: 'stage', 'aria-label': 'Pytanie' });
    const left = el('p', { class: 'left' });
    const sheet = el('div', { class: 'panel sheet' },
      el('div', { class: 'cells', role: 'group', 'aria-label': 'Przejdź do pytania' }, cells), left,
      el('button', { type: 'button', class: 'btn quiet', text: 'Zakończ egzamin', onclick: askFinish }));
    view = { time, clock, position, cells, stage, left };
    root.replaceChildren(clock, stage, sheet, live, dialog);
    renderQuestion();
  }

  function renderQuestion() {
    const item = exam.items[exam.at];
    const last = exam.at === exam.items.length - 1;
    view.list = optionList(item.options, choose);
    view.heading = el('h2', { class: 'question', tabindex: '-1', text: item.text });
    view.stage.replaceChildren(
      el('p', { class: 'source', text: `Pytanie ${exam.at + 1} z ${exam.items.length}` }),
      view.heading, view.list.node,
      el('div', { class: 'actions' },
        last ? el('button', { type: 'button', class: 'btn', text: 'Zakończ egzamin', onclick: askFinish })
          : el('button', { type: 'button', class: 'btn', text: 'Następne', onclick: () => go(exam.at + 1) }),
        exam.at > 0 && el('button', { type: 'button', class: 'btn quiet', text: 'Poprzednie', onclick: () => go(exam.at - 1) })));
    renderMarks();
  }

  function renderMarks() {
    const answer = exam.answers[exam.at];
    view.list.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === answer)));
    view.cells.forEach((cell, i) => {
      const filled = exam.answers[i] >= 0;
      cell.classList.toggle('filled', filled);
      cell.setAttribute('aria-label', `Pytanie ${i + 1}, ${filled ? 'z odpowiedzią' : 'bez odpowiedzi'}`);
      if (i === exam.at) cell.setAttribute('aria-current', 'true');
      else cell.removeAttribute('aria-current');
    });
    const filled = exam.answers.filter((a) => a >= 0).length;
    view.left.textContent = `Odpowiedzi: ${filled} z ${exam.items.length}`;
    view.position.textContent = `${exam.at + 1}/${exam.items.length}`;
  }

  function choose(i) {
    if (exam.finished) return;
    // Ponowne kliknięcie zaznaczonej odpowiedzi ją cofa.
    exam.answers[exam.at] = exam.answers[exam.at] === i ? -1 : i;
    save();
    renderMarks();
  }

  function go(i) {
    exam.at = i;
    save();
    renderQuestion();
    view.heading.focus({ preventScroll: true });
    if (view.stage.getBoundingClientRect().top < 0) scrollTo(0, 0);
  }

  function renderResult() {
    root.className = 'single';
    const { items, answers } = exam;
    const good = items.filter((item, i) => answers[i] === item.right).length;
    const passed = good >= passMark(items.length);
    const byCategory = new Map();
    items.forEach((item, i) => {
      const row = byCategory.get(item.category) ?? { good: 0, all: 0 };
      row.all += 1;
      row.good += answers[i] === item.right ? 1 : 0;
      byCategory.set(item.category, row);
    });

    const review = el('ol', { class: 'review' }, items.map((item, i) => {
      const ok = answers[i] === item.right;
      const line = (cls, label, n) => el('p', { class: cls }, el('span', { text: label }), ` ${letter(n)}. ${item.options[n]}`);
      return el('li', { class: ok ? 'ok' : 'miss', value: i + 1 },
        el('h3', { text: item.text }),
        !ok && (answers[i] < 0 ? el('p', { class: 'bad', text: 'Brak odpowiedzi' }) : line('bad', 'Twoja odpowiedź:', answers[i])),
        line('good', ok ? 'Dobrze:' : 'Prawidłowa odpowiedź:', item.right),
        item.why && el('p', { text: item.why }),
        el('p', { class: 'source' }, `${item.category} `, el('span', { text: item.deck })),
        reportButton({ ...item, correct: item.options[item.right], wrong: item.options.filter((_, n) => n !== item.right) }));
    }));
    const onlyWrong = el('input', { type: 'checkbox', onchange: () => review.classList.toggle('only-wrong', onlyWrong.checked) });
    const hasWrong = good < items.length;
    onlyWrong.checked = hasWrong;
    review.classList.toggle('only-wrong', hasWrong);

    root.replaceChildren(
      el('h2', { class: 'question', tabindex: '-1', text: passed ? 'Egzamin zdany' : 'Tym razem się nie udało' }),
      el('p', { class: 'result' },
        el('strong', { text: `${good}/${items.length}` }), ' ',
        el('span', { text: `${Math.round(good / items.length * 100)}%, próg to ${passMark(items.length)} dobrych odpowiedzi. Czas: ${formatTime(exam.finished - exam.start)}.` })),
      el('table', { class: 'by-category' },
        el('caption', { text: 'Wynik według kategorii' }),
        el('tbody', {}, [...byCategory].map(([name, row]) => el('tr', {},
          el('th', { scope: 'row', text: name }),
          el('td', { class: 'bar' }, el('div', {}, el('span', { style: `width:${row.good / row.all * 100}%` }))),
          el('td', { text: `${row.good} z ${row.all}` }))))),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'btn', text: 'Nowy egzamin', onclick: start }),
        el('a', { class: 'btn quiet', href: '#nauka', text: 'Wróć do nauki' })),
      el('div', { class: 'review-head' }, el('h2', { text: 'Przegląd odpowiedzi' }),
        hasWrong && el('label', {}, onlyWrong, el('span', { text: 'Pokaż tylko błędne' }))),
      review);
  }

  function render() {
    setClock(false);
    if (!exam) renderIntro();
    else if (exam.finished) renderResult();
    else { renderRunning(); setClock(true); }
  }

  render();

  return {
    onKey(event) {
      if (!exam || exam.finished) return;
      const i = optionFromKey(event, exam.items[exam.at].options.length);
      if (i >= 0) choose(i);
      else if (event.key === 'ArrowRight' && exam.at < exam.items.length - 1) go(exam.at + 1);
      else if (event.key === 'ArrowLeft' && exam.at > 0) go(exam.at - 1);
    },
  };
}
