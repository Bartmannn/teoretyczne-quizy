// Wczytuje pytania/index.json i pliki kategorii, a potem spłaszcza je do wygodnej postaci.
import { hash } from './util.js';

const DIR = 'pytania/';

async function getJson(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';

function isValid(q) {
  return isText(q.pytanie) && isText(q.poprawna)
    && Array.isArray(q.bledne) && q.bledne.length > 0 && q.bledne.every(isText)
    && new Set([q.poprawna, ...q.bledne]).size === q.bledne.length + 1;
}

export async function loadData() {
  const { kategorie } = await getJson(DIR + 'index.json');
  const results = await Promise.allSettled(kategorie.map((file) => getJson(DIR + file)));
  const problems = [];
  const categories = [];

  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.error(result.reason);
      problems.push(kategorie[i]);
      return;
    }
    const { kategoria, prezentacje } = result.value;
    const decks = prezentacje.map((deck) => {
      const id = `${kategorie[i]}/${deck.id}`;
      const questions = deck.pytania.filter((q) => {
        if (isValid(q)) return true;
        console.warn(`Pominięto błędne pytanie w „${deck.nazwa}”:`, q);
        return false;
      }).map((q) => ({
        id: hash(`${id}|${q.pytanie}`),
        text: q.pytanie,
        correct: q.poprawna,
        wrong: q.bledne,
        why: q.wyjasnienie ?? '',
        deck: deck.nazwa,
        category: kategoria,
      }));
      return { id, name: deck.nazwa, questions };
    }).filter((deck) => deck.questions.length > 0);
    if (decks.length) categories.push({ name: kategoria, decks });
  });

  return { categories, decks: categories.flatMap((c) => c.decks), problems };
}
