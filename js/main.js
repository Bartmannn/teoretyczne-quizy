import { loadData } from './data.js';
import { initLearn } from './learn.js';
import { initExam } from './exam.js';

const status = document.getElementById('status');
const views = { nauka: document.getElementById('learn'), egzamin: document.getElementById('exam') };

try {
  const data = await loadData();
  if (data.decks.length === 0) throw new Error('Brak pytań');
  if (data.problems.length) {
    status.textContent = `Nie udało się wczytać części pytań (${data.problems.join(', ')}). Pozostałe działają normalnie.`;
  } else {
    status.hidden = true;
  }

  const modes = { nauka: initLearn(views.nauka, data), egzamin: initExam(views.egzamin, data) };
  let mode = '';

  const show = () => {
    mode = location.hash === '#egzamin' ? 'egzamin' : 'nauka';
    for (const [name, view] of Object.entries(views)) view.hidden = name !== mode;
    for (const tab of document.querySelectorAll('[data-tab]')) {
      if (tab.dataset.tab === mode) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    scrollTo(0, 0);
  };

  addEventListener('hashchange', show);
  addEventListener('keydown', (event) => {
    if (event.target.closest?.('input, dialog, summary')) return;
    modes[mode].onKey(event);
  });
  show();
} catch (error) {
  console.error(error);
  if (location.protocol !== 'file:') {
    status.textContent = 'Nie udało się wczytać pytań. Sprawdź połączenie z internetem i odśwież stronę.';
  }
}
