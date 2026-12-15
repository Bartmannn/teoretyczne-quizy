// Lista odpowiedzi A–D używana w nauce i na egzaminie.
import { el } from './util.js';

const LETTERS = 'ABCDEFGH';

export function optionList(options, onPick) {
  const buttons = options.map((text, i) => el('button', { type: 'button', class: 'opt', onclick: () => onPick(i) },
    el('span', { class: 'opt-key', 'aria-hidden': 'true', text: LETTERS[i] }),
    el('span', { class: 'opt-text', text }),
    el('span', { class: 'opt-mark' })));
  return { node: el('div', { class: 'opts' }, buttons), buttons };
}

/** Zamienia klawisz 1–4 albo A–D na numer odpowiedzi; inaczej zwraca -1. */
export function optionFromKey(event, count) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return -1;
  const key = event.key.toUpperCase();
  const i = /^[1-9]$/.test(key) ? Number(key) - 1 : key.length === 1 ? LETTERS.indexOf(key) : -1;
  return i < count ? i : -1;
}

export const letter = (i) => LETTERS[i];
