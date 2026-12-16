// srs.js：間隔複習的「規則」。只做計算，不碰畫面、不碰儲存。
//
// 使用 FSRS（Free Spaced Repetition Scheduler，Anki 23.10 起內建的演算法）。
// 每張卡記兩個數字：
//   stability（穩定度 S）：記憶能撐幾天。S = 10 代表 10 天後大約還有 90% 機率記得。
//   difficulty（難度 D）：1～10，越難的卡 S 長得越慢。
// 每次按「忘了／困難／記得／簡單」，就用公式更新 S 和 D，下次複習日 = S 天後（目標記住率 90%）。
// 參數是 FSRS-4.5 的預設值（和 ts-fsrs 3.5.7 相同），公式也和它一致，方便對照驗證。
import { todayStr, addDaysStr, daysBetween } from './dates.js';

export const Rating = { Again: 1, Hard: 2, Good: 3, Easy: 4 };

const W = [0.5701, 1.4436, 4.1386, 10.9355, 5.1443, 1.2006, 0.8627, 0.0362, 1.629,
  0.1342, 1.0166, 2.1174, 0.0839, 0.3204, 1.4676, 0.219, 2.8237];
const DECAY = -0.5;
const FACTOR = 19 / 81;          // 讓「過了 S 天」時記住機率剛好是 0.9
const MAX_INTERVAL = 365;        // 最多一年後再複習

const clampD = (d) => Math.min(Math.max(d, 1), 10);

// 過了 t 天、穩定度 S 時，還記得的機率
export function retrievability(t, s) {
  return Math.pow(1 + FACTOR * t / s, DECAY);
}

function initStability(g) { return Math.max(W[g - 1], 0.1); }
function initDifficulty(g) { return clampD(W[4] - (g - 3) * W[5]); }

function nextDifficulty(d, g) {
  const d1 = d - W[6] * (g - 3);
  return clampD(W[7] * W[4] + (1 - W[7]) * d1); // 往平均值拉回一點，避免難度一路衝到 10
}

function nextRecallStability(d, s, r, g) {
  const hardPenalty = g === Rating.Hard ? W[15] : 1;
  const easyBonus = g === Rating.Easy ? W[16] : 1;
  return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) *
    (Math.exp((1 - r) * W[10]) - 1) * hardPenalty * easyBonus);
}

function nextForgetStability(d, s, r) {
  const sf = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]);
  return Math.min(sf, s); // 忘記後的穩定度不會比原本高
}

function intervalFor(s) {
  return Math.min(Math.max(Math.round(s), 1), MAX_INTERVAL);
}

// 舊版卡片（只有 reviewCount、沒有 stability）轉成 FSRS 狀態。
// 舊規則的間隔是 2^(n-1) 天、上限 30 天，就拿它當初始穩定度。
export function fsrsState(card) {
  if (card.stability > 0 && card.difficulty > 0) {
    return { s: card.stability, d: card.difficulty, last: card.lastReviewed || null };
  }
  const n = card.reviewCount || 0;
  if (n === 0) return null; // 全新的卡
  const oldInterval = Math.min(Math.pow(2, n - 1), 30);
  return { s: oldInterval, d: 5, last: card.lastReviewed || null };
}

// 算出四個按鈕各自的結果（不改卡片），畫面可以用來顯示「記得 → 4 天」
export function previewSchedule(card, today = todayStr()) {
  const state = fsrsState(card);
  const out = {};
  for (const g of [1, 2, 3, 4]) {
    let s, d;
    if (!state) {
      s = initStability(g);
      d = initDifficulty(g);
    } else {
      // 沒有上次日期的舊卡：假設是「照排程準時來複習」
      const t = state.last ? Math.max(daysBetween(state.last, today), 0) : intervalFor(state.s);
      const r = retrievability(t, state.s);
      d = nextDifficulty(state.d, g);
      s = g === Rating.Again ? nextForgetStability(state.d, state.s, r)
                             : nextRecallStability(state.d, state.s, r, g);
    }
    out[g] = { s, d, days: g === Rating.Again ? 0 : intervalFor(s) };
  }
  // 確保「困難 ≤ 記得 < 簡單」，按鈕上的天數才不會顛倒
  out[2].days = Math.min(out[2].days, out[3].days);
  out[3].days = Math.max(out[3].days, out[2].days + 1);
  out[4].days = Math.max(out[4].days, out[3].days + 1);
  return out;
}

// 套用評分：回傳「更新後的新卡片」（不改傳進來的那張）
export function applyRating(card, grade, today = todayStr()) {
  const p = previewSchedule(card, today)[grade];
  return {
    ...card,
    stability: +p.s.toFixed(4),
    difficulty: +p.d.toFixed(4),
    reviewCount: (card.reviewCount || 0) + 1,
    lapses: (card.lapses || 0) + (grade === Rating.Again ? 1 : 0),
    lastReviewed: today,
    nextReview: addDaysStr(p.days, today)
  };
}

// 「已精通」：記憶可以撐 30 天以上
export function isMastered(card) {
  const state = fsrsState(card);
  return !!state && state.s >= 30;
}

// 把天數變成按鈕上的短字
export function formatDays(days) {
  if (days <= 0) return '今天';
  if (days < 30) return `${days} 天`;
  if (days < 365) return `${Math.round(days / 30)} 個月`;
  return '1 年';
}
