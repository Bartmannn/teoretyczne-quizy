// Drobne funkcje wspólne dla obu trybów.

/** Tworzy element. Tekst trafia do textContent, więc treść pytań nigdy nie jest traktowana jak HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Krótki, stały identyfikator pytania (djb2) – pozwala pamiętać postęp bez numerowania pytań w JSON-ie. */
export function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Polska odmiana: plural(5, 'pytanie', 'pytania', 'pytań'). */
export function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10, h = n % 100;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

export const questionsLabel = (n) => `${n} ${plural(n, 'pytanie', 'pytania', 'pytań')}`;

export function formatTime(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// GitHub Pages trzyma wszystkie strony użytkownika pod jedną domeną, stąd przedrostek.
// W trybie prywatnym zapis może być zablokowany – strona działa wtedy dalej, tylko bez pamięci.
const PREFIX = 'teoretyczne-quizy:';
export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, value) {
    try {
      if (value === null) localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch { /* brak miejsca lub blokada zapisu */ }
  },
};
