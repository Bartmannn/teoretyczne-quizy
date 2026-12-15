// Zgłaszanie błędu w pytaniu. Strona nie ma serwera, więc przygotowuje gotową treść,
// a użytkownik sam ją udostępnia, kopiuje albo dodaje jako zgłoszenie na GitHubie.
import { el } from './util.js';

const ISSUES_URL = 'https://github.com/Bartmannn/teoretyczne-quizy/issues/new';
const OTHER = 'Coś innego';
const REASONS = ['Zła odpowiedź jest oznaczona jako prawidłowa', 'Więcej niż jedna odpowiedź jest dobra', 'Literówka albo niejasna treść', OTHER];

// Na telefonie otwieramy systemowe „Udostępnij”, na komputerze wygodniejsze jest kopiowanie.
const canShare = Boolean(navigator.share) && matchMedia('(pointer: coarse)').matches;

let question = null;

const quoted = el('p', { class: 'report-question' });
const radios = REASONS.map((value) => el('input', { type: 'radio', name: 'reason', value, required: true, onchange: () => { comment.required = value === OTHER; } }));
const comment = el('textarea', { id: 'report-comment', rows: '3', maxlength: '1000' });
const result = el('p', { class: 'report-result', role: 'status' });
const manual = el('textarea', { class: 'report-manual', rows: '6', readonly: true, hidden: true, 'aria-label': 'Treść zgłoszenia do skopiowania' });

const form = el('form', { onsubmit: send },
  el('h2', { id: 'report-title', text: 'Zgłoś błąd w pytaniu' }),
  quoted,
  el('fieldset', {}, el('legend', { text: 'Co jest nie tak?' }),
    REASONS.map((text, i) => el('label', {}, radios[i], el('span', { text })))),
  el('label', { class: 'report-label', for: 'report-comment', text: 'Jak powinno być?' }),
  comment,
  el('p', { class: 'report-hint', text: canShare
    ? 'Zgłoszenie nie wyśle się samo. Udostępnij je na przykład na grupie klasy.'
    : 'Zgłoszenie nie wyśle się samo. Skopiuj je i wklej na przykład na grupie klasy.' }),
  result, manual,
  el('div', { class: 'actions' },
    el('button', { type: 'submit', class: 'btn', text: canShare ? 'Udostępnij zgłoszenie' : 'Skopiuj zgłoszenie' }),
    el('button', { type: 'button', class: 'btn quiet', text: 'Zamknij', onclick: () => dialog.close() })),
  el('button', { type: 'button', class: 'link', text: 'Mam konto na GitHubie, zgłoszę tam', onclick: openIssue }));

const dialog = el('dialog', { class: 'report', 'aria-labelledby': 'report-title' }, form);
document.body.append(dialog);

function body() {
  const reason = radios.find((r) => r.checked).value;
  return [
    `Pytanie: ${question.text}`,
    `Skąd: ${question.category} / ${question.deck}`,
    `Na stronie jako prawidłowa: ${question.correct}`,
    `Pozostałe odpowiedzi: ${question.wrong.join('; ')}`,
    `Co jest nie tak: ${reason}`,
    comment.value.trim() && `Jak powinno być: ${comment.value.trim()}`,
  ].filter(Boolean).join('\n');
}

async function send(event) {
  event.preventDefault();
  const text = `Błąd w pytaniu na stronie z teorią masażu\n\n${body()}`;
  if (canShare) {
    try {
      await navigator.share({ text });
      dialog.close();
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // użytkownik zamknął okno udostępniania
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    result.textContent = 'Skopiowano. Teraz wklej zgłoszenie w wiadomości.';
  } catch {
    result.textContent = 'Przeglądarka nie pozwoliła skopiować. Zaznacz i skopiuj tekst poniżej.';
    manual.value = text;
    manual.hidden = false;
    manual.select();
  }
}

function openIssue() {
  if (!form.reportValidity()) return;
  const title = `Błąd w pytaniu: ${question.text}`;
  // Dwie spacje na końcu wiersza to w Markdownie nowa linia.
  const params = new URLSearchParams({ title, body: body().replaceAll('\n', '  \n') });
  window.open(`${ISSUES_URL}?${params}`, '_blank', 'noopener');
}

/** Przycisk otwierający okno zgłoszenia. q: { text, correct, wrong, deck, category } */
export function reportButton(q) {
  return el('button', {
    type: 'button', class: 'link report-open', text: 'Zgłoś błąd', 'aria-label': `Zgłoś błąd w pytaniu: ${q.text}`,
    onclick: () => {
      question = q;
      form.reset();
      comment.required = false;
      result.textContent = '';
      manual.hidden = true;
      quoted.textContent = q.text;
      dialog.showModal();
      dialog.scrollTop = 0;
    },
  });
}
