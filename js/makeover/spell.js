// makeover/spell.js：拼字特訓（看中文打英文）＋錯字本。
// 資料存在 words/{a 或 b} 一份文件：每個字的記憶盒子、下次複習日、錯幾次，還有每天練了幾秒。
// 記憶盒子：答對往上一格、答錯回到第 0 格；格子越高，隔越久再出現。
import { WORDS, WORD_SETS } from './words.js';
import { addDays } from './rules.js';

export const GOAL_SEC = 15 * 60;
const INTERVALS = [0, 1, 2, 4, 7, 15, 30];
const NEW_PER_DAY = 25;

const norm = (s) => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
// 英式／美式拼法都算對（雅思兩種都接受）
const us = (s) => s.replace(/isation/g, 'ization').replace(/ise\b/g, 'ize').replace(/yse\b/g, 'yze').replace(/our\b/g, 'or');
export const sameWord = (a, t) => { const x = norm(a), y = norm(t); return x === y || us(x) === us(y); };

// 逐字比對：標出漏掉的字母（miss）和多打的字母（extra）
export function diff(answer, target) {
  const a = norm(answer), t = norm(target);
  const n = a.length, m = t.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === t[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === t[j]) { out.push(['ok', t[j]]); i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) { out.push(['extra', a[i]]); i++; }
    else { out.push(['miss', t[j]]); j++; }
  }
  while (i < n) out.push(['extra', a[i++]]);
  while (j < m) out.push(['miss', t[j++]]);
  return out;
}

export function emptyBook() { return { items: {}, daily: {} }; }
export function bookOf(state, who) {
  const b = state.words?.[who];
  return { items: { ...(b?.items || {}) }, daily: { ...(b?.daily || {}) } };
}
// 錯字本：錯過、還沒熟（盒子 < 4）的字
export const wrongList = (book) => Object.entries(book.items).filter(([, v]) => v.wrong > 0 && v.box < 4).sort((x, y) => y[1].wrong - x[1].wrong);
export const dueWrong = (book, today) => wrongList(book).filter(([, v]) => (v.due || today) <= today);

// 今天的題目順序：先複習到期的錯字，再複習到期的舊字，最後學新字
export function buildQueue(book, today, set) {
  const items = book.items;
  const due = Object.entries(items).filter(([, v]) => (v.due || today) <= today);
  const wrongFirst = due.filter(([, v]) => v.wrong > 0).sort((x, y) => y[1].wrong - x[1].wrong);
  const review = due.filter(([, v]) => !v.wrong);
  const newToday = book.daily[today]?.newCount || 0;
  const fresh = WORDS.filter(([en, , s]) => !items[en] && (!set || set === 'all' || s === set)).slice(0, Math.max(0, NEW_PER_DAY - newToday));
  const q = [];
  for (const [en, v] of [...wrongFirst, ...review]) q.push({ en, zh: v.zh, set: v.set || 'own', isNew: false });
  for (const [en, zh, s] of fresh) q.push({ en, zh, set: s, isNew: true });
  return q;
}

export function grade(book, card, ok, today) {
  const existed = !!book.items[card.en];
  const cur = book.items[card.en] || { zh: card.zh, set: card.set, box: 0, wrong: 0, right: 0, added: today };
  const next = { ...cur };
  if (ok) { next.box = Math.min(INTERVALS.length - 1, cur.box + 1); next.right = (cur.right || 0) + 1; next.due = addDays(today, INTERVALS[next.box]); }
  else { next.box = 0; next.wrong = (cur.wrong || 0) + 1; next.due = today; next.last = today; }
  book.items[card.en] = next;
  const d = (book.daily[today] ||= { sec: 0, n: 0, ok: 0, newCount: 0 });
  d.n++; if (ok) d.ok++; if (!existed) d.newCount++;
  return next;
}

// 從作文批改加進錯字本（自己的字）
export function addOwn(book, en, zh, today) {
  const key = norm(en);
  if (!key || book.items[key]) return false;
  book.items[key] = { zh: zh || '（從作文抓到的錯字）', set: 'own', box: 0, wrong: 1, right: 0, added: today, due: today };
  return true;
}

export const setName = (s) => WORD_SETS[s] || (s === 'own' ? '我的錯字' : '');
export const WORD_TOTAL = WORDS.length;
