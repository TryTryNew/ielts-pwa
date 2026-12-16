// storage.js：本機（localStorage）讀、寫、匯出備份。
// 規則：所有「改卡片」都走 upsertCards / markDeleted，它們會自動蓋上 updatedAt，
// 同步時才知道哪一邊比較新（見 sync.js）。
import { todayStr } from './dates.js';

export const STORAGE_KEY = 'IELTS_CARDS_FINAL';

// 示範卡：還沒有任何自己的卡片時顯示。標 demo: true，不會上傳到雲端。
export const defaultCards = [
  {
    id: 'demo-1', demo: true,
    subject: 'writing_p1',
    c: 'C16', t: 'T1', p: 'P1',
    front: '雅思 Task 1 標準文章結構',
    back: '1. <span class="hl-blue">Introduction</span>: 改寫題目 (Paraphrase)\n2. <span class="hl-green">Overview</span>: 總結 2-3 個核心趨勢/極值\n3. <span class="hl-amber">Body Paragraph 1</span>: 第一組細節數據分析\n4. <span class="hl-purple">Body Paragraph 2</span>: 第二組細節數據比較',
    reviewCount: 0
  },
  {
    id: 'demo-2', demo: true,
    subject: 'writing_p1',
    c: 'C16', t: 'T1', p: 'P1',
    front: '雅思 Task 1 的三大核心痛點',
    back: '1. <span class="hl-amber">缺乏 Overview</span>：無整體趨勢總結導致無法拿 6 分以上\n2. <span class="hl-blue">流水帳列舉數據</span>：沒有進行類比或歸類\n3. <span class="hl-green">時態錯用</span>：未注意圖表數據對應的歷史年份或未來預測',
    reviewCount: 0
  },
  {
    id: 'demo-3', demo: true,
    subject: 'writing_p1',
    c: 'C18', t: 'T1', p: 'P1',
    front: 'delineate (描繪、詳細說明)',
    back: 'The line charts delineate <span class="hl-blue">[主題 A]</span> alongside <span class="hl-green">[主題 B]</span> in [地點] over a [時間] period.\n\n<span class="hl-amber">Key Note:</span> delineates 可替代 shows/illustrates。',
    reviewCount: 0
  }
];

// 本機存的「全部」卡片，包含已標記刪除的（同步要用）
export function getAllCards() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

// 畫面要顯示的卡片：去掉已刪除的；完全沒有自己的卡時顯示示範卡
export function getCards() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return defaultCards.map((c) => ({ ...c, nextReview: todayStr() }));
  return getAllCards().filter((c) => !c.deleted);
}

// 整包取代（只給同步用）
export function replaceAllCards(cards) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
}

// 新增或更新幾張卡：蓋上 updatedAt，回傳實際存進去的卡（拿去上傳雲端）
export function upsertCards(changed) {
  const now = Date.now();
  const stamped = changed.map((c) => ({ ...c, updatedAt: now }));
  const neverSaved = localStorage.getItem(STORAGE_KEY) === null;
  let all = neverSaved ? getCards() : getAllCards(); // 第一次存檔時，先把示範卡放進來
  // 加入第一張自己的卡時，示範卡就功成身退
  const hasRealCard = all.some((c) => !c.demo && !c.deleted);
  if (!hasRealCard && stamped.some((c) => !c.demo)) all = all.filter((c) => !c.demo);
  for (const c of stamped) {
    const i = all.findIndex((x) => String(x.id) === String(c.id));
    if (i === -1) all.push(c); else all[i] = c;
  }
  replaceAllCards(all);
  return stamped;
}

// 刪除：不是真的移除，而是標記 deleted，另一台裝置同步時才會跟著刪
export function markDeleted(id) {
  const card = getAllCards().find((c) => String(c.id) === String(id))
    || getCards().find((c) => String(c.id) === String(id));
  if (!card) return null;
  return upsertCards([{ ...card, deleted: true }])[0];
}

// 登出時清掉本機卡片（雲端還在），避免下一個人看到、或被上傳到新的匿名帳號
export function clearLocalCards() {
  localStorage.removeItem(STORAGE_KEY);
}

// 匯出 JSON 備份檔（只匯出看得到的卡）
export function exportData() {
  const cards = getCards().filter((c) => !c.demo);
  const blob = new Blob([JSON.stringify(cards, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `IELTS_Flashcards_Backup_${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
