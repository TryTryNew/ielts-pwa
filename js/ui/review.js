// ui/review.js：複習畫面。複習用的狀態變數只有這個檔案用，所以放在這裡當私有變數。
//
// 兩種模式：
//   ⚡ 測驗：看正面 → 翻面 → 按「忘了／困難／記得／簡單」，用 FSRS 排下次複習日
//   📖 速覽：直接看答案、左右翻頁，「不會」改變複習排程（只是瀏覽）
import { getCards, upsertCards } from '../storage.js';
import { speakText } from '../speech.js';
import { todayStr } from '../dates.js';
import { subjectMap } from '../constants.js';
import { Rating, applyRating, previewSchedule, formatDays } from '../srs.js';
import { subjectFamily, groupKeyOf, cardsInGroup } from '../groups.js';
import { sanitizeBack } from '../sanitize.js';
import { pushCards } from '../cloud.js';
import { showToast } from '../toast.js';
import { switchPage } from './nav.js';

let currentReviewList = [];
let reviewIndex = 0;
let isFlipped = false;
let reviewMode = 'test';
let cardOrder = 'sequential';
let sessionDone = 0;      // 這回合評過幾次分
let sessionFinished = false;

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function beginSession(list, startIndex = 0) {
  currentReviewList = cardOrder === 'random' ? shuffle(list) : list;
  reviewIndex = startIndex;
  sessionDone = 0;
  sessionFinished = false;
  switchPage('review'); // 會呼叫 renderReviewPage
}

export function speakCurrentCardFront() {
  if (currentReviewList[reviewIndex]) speakText(currentReviewList[reviewIndex].front);
}

export function speakCurrentCardBack() {
  if (currentReviewList[reviewIndex]) speakText(currentReviewList[reviewIndex].back);
}

// 從單元清單點某一張：同科目、同 C-T 的卡一起複習，從點的那張開始
export function startReviewSingleCard(cardId) {
  const cards = getCards();
  const target = cards.find((c) => String(c.id) === String(cardId));
  if (!target) return;
  let list = cardsInGroup(cards, subjectFamily(target), groupKeyOf(target));
  if (cardOrder === 'random') list = [target, ...shuffle(list.filter((c) => c !== target))];
  currentReviewList = list;
  reviewIndex = Math.max(list.findIndex((c) => String(c.id) === String(cardId)), 0);
  sessionDone = 0;
  sessionFinished = false;
  switchPage('review');
}

export function startReviewForList(subjectKey, groupKey) {
  const list = cardsInGroup(getCards(), subjectKey, groupKey);
  if (list.length === 0) return;
  beginSession(list);
}

export function startReview(mode) {
  const cards = getCards();
  const today = todayStr();
  const pool = mode === 'due' ? cards.filter((c) => (c.nextReview || today) <= today) : cards;
  if (pool.length === 0) {
    showToast(mode === 'due' ? '🎉 今天的卡片都複習完了！' : '還沒有卡片，先新增或匯入吧');
    return;
  }
  beginSession(pool);
}

export function toggleCardOrder() {
  cardOrder = cardOrder === 'sequential' ? 'random' : 'sequential';
  renderOrderButton();

  if (currentReviewList.length > 0 && !sessionFinished) {
    const current = currentReviewList[reviewIndex];
    const rest = currentReviewList.slice(reviewIndex + 1);
    const reordered = cardOrder === 'random'
      ? shuffle(rest)
      : rest.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    currentReviewList = [...currentReviewList.slice(0, reviewIndex), current, ...reordered];
  }
  showToast(cardOrder === 'random' ? '接下來隨機出題' : '接下來依順序出題');
}

function renderOrderButton() {
  const btn = document.getElementById('review-order-btn');
  if (!btn) return;
  if (cardOrder === 'random') {
    btn.innerHTML = `<i data-lucide="shuffle" class="w-3.5 h-3.5 text-indigo-400"></i><span>隨機</span>`;
    btn.className = 'px-2.5 py-1.5 rounded-lg border border-indigo-500/50 bg-indigo-500/20 text-indigo-400 text-xs font-bold flex items-center justify-center gap-1 hover:border-indigo-500 transition-all shadow-sm';
  } else {
    btn.innerHTML = `<i data-lucide="list-ordered" class="w-3.5 h-3.5"></i><span>順序</span>`;
    btn.className = 'px-2.5 py-1.5 rounded-lg border border-gray-500/30 bg-gray-500/10 text-themeSub text-xs font-bold flex items-center justify-center gap-1 hover:border-indigo-500 transition-all';
  }
  if (window.lucide) window.lucide.createIcons();
}

export function toggleReviewMode() {
  reviewMode = reviewMode === 'test' ? 'browse' : 'test';
  renderModeButton();
  renderReviewCard();
  showToast(reviewMode === 'browse' ? '速覽模式：只看不排程' : '測驗模式：翻面後評分');
}

function renderModeButton() {
  const btn = document.getElementById('review-mode-btn');
  if (!btn) return;
  if (reviewMode === 'browse') {
    btn.innerHTML = `<i data-lucide="book-open" class="w-3.5 h-3.5"></i> 速覽`;
    btn.className = 'px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 text-xs font-bold flex items-center gap-1 transition-all';
  } else {
    btn.innerHTML = `<i data-lucide="zap" class="w-3.5 h-3.5"></i> 測驗`;
    btn.className = 'px-3 py-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-500 text-xs font-bold flex items-center gap-1 transition-all';
  }
  if (window.lucide) window.lucide.createIcons();
}

// 換到「沉浸複習」頁時呼叫：有進行中的回合就繼續，沒有就顯示空狀態
export function renderReviewPage() {
  renderOrderButton();
  renderModeButton();
  renderReviewCard();
}

function showEmptyState(html) {
  document.getElementById('review-active')?.classList.add('hidden');
  const empty = document.getElementById('review-empty');
  if (!empty) return;
  empty.innerHTML = html;
  empty.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function emptyStateHtml() {
  const today = todayStr();
  const due = getCards().filter((c) => (c.nextReview || today) <= today).length;
  if (sessionFinished) {
    return `
      <div class="text-5xl">🎉</div>
      <h2 class="text-lg font-extrabold">這回合完成了！</h2>
      <p class="text-sm text-themeSub">${sessionDone > 0 ? `評分了 ${sessionDone} 次，` : ''}今天還有 ${due} 張待複習</p>
      <div class="flex gap-2 justify-center pt-2">
        ${due > 0 ? `<button onclick="startReview('due')" class="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-3 rounded-xl font-bold text-sm">繼續複習 ${due} 張</button>` : ''}
        <button onclick="switchPage('hub')" class="glass-card px-5 py-3 rounded-xl font-bold text-sm hover:border-indigo-500">回總覽</button>
      </div>`;
  }
  return `
    <div class="text-5xl">${due > 0 ? '📚' : '☕'}</div>
    <h2 class="text-lg font-extrabold">${due > 0 ? `今天有 ${due} 張要複習` : '今天沒有待複習的卡片'}</h2>
    <p class="text-sm text-themeSub">${due > 0 ? '開始吧，一張大約 10 秒' : '可以全部再看一遍，或新增新卡片'}</p>
    <div class="flex gap-2 justify-center pt-2">
      ${due > 0 ? `<button onclick="startReview('due')" class="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-3 rounded-xl font-bold text-sm">開始複習</button>` : ''}
      <button onclick="startReview('all')" class="glass-card px-5 py-3 rounded-xl font-bold text-sm hover:border-indigo-500">全部複習</button>
    </div>`;
}

function setFlipped(flipped) {
  isFlipped = flipped;
  document.getElementById('review-card-inner')?.classList.toggle('rotate-y-180', flipped);
  renderControls();
}

function renderReviewCard() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  if (sessionFinished || reviewIndex >= currentReviewList.length || currentReviewList.length === 0) {
    if (currentReviewList.length > 0 && reviewIndex >= currentReviewList.length) sessionFinished = true;
    showEmptyState(emptyStateHtml());
    return;
  }
  document.getElementById('review-empty')?.classList.add('hidden');
  document.getElementById('review-active')?.classList.remove('hidden');
  if (reviewIndex < 0) reviewIndex = 0;

  const card = currentReviewList[reviewIndex];
  const ctpTag = [card.c, card.t, card.p].filter(Boolean).join('-');
  document.getElementById('review-tag-badge').innerText =
    [ctpTag, subjectMap[card.subject]?.name].filter(Boolean).join(' • ');
  document.getElementById('review-progress-text').innerText = `${reviewIndex + 1} / ${currentReviewList.length}`;
  document.getElementById('review-front-text').innerText = card.front;
  document.getElementById('review-back-text').innerHTML = sanitizeBack(card.back);

  document.getElementById('review-front-tip').innerText = '點卡片看答案';
  document.getElementById('review-back-tip').innerText = reviewMode === 'browse'
    ? '點左半邊上一張 ｜ 點右半邊下一張'
    : '你記得嗎？在下面選一個';

  // 速覽模式直接顯示背面；測驗模式先看正面（不播放翻轉動畫，避免偷看到答案）
  const inner = document.getElementById('review-card-inner');
  inner.classList.add('no-transition');
  setFlipped(reviewMode === 'browse');
  void inner.offsetWidth;
  inner.classList.remove('no-transition');
}

function renderControls() {
  const card = currentReviewList[reviewIndex];
  const showBtn = document.getElementById('review-show-btn');
  const rating = document.getElementById('review-rating');
  const browseNav = document.getElementById('review-browse-nav');
  const prevBtn = document.getElementById('review-prev-btn');
  if (!showBtn || !rating || !browseNav) return;

  const testMode = reviewMode === 'test';
  showBtn.classList.toggle('hidden', !testMode || isFlipped);
  rating.classList.toggle('hidden', !testMode || !isFlipped);
  browseNav.classList.toggle('hidden', testMode);
  prevBtn?.classList.toggle('invisible', !testMode || reviewIndex === 0);

  if (testMode && isFlipped && card) {
    const preview = previewSchedule(card);
    for (const g of [1, 2, 3, 4]) {
      const el = document.getElementById(`rate-days-${g}`);
      if (el) el.textContent = g === Rating.Again ? '再看一次' : formatDays(preview[g].days);
    }
  }
}

export function prevCard() {
  if (reviewIndex > 0) {
    reviewIndex--;
    renderReviewCard();
  } else {
    showToast('已經是第一張了');
  }
}

export function nextCard() {
  reviewIndex++;
  renderReviewCard();
}

// 評分：更新 FSRS 狀態 → 存本機 → 送雲端 → 下一張
export function rateCurrentCard(grade) {
  const card = currentReviewList[reviewIndex];
  if (!card || reviewMode !== 'test' || !isFlipped) return;

  const updated = applyRating(card, grade);
  const [saved] = upsertCards([updated]);
  pushCards([saved]);
  currentReviewList[reviewIndex] = saved;
  sessionDone++;

  // 忘了：這回合最後再出現一次
  if (grade === Rating.Again) currentReviewList.push(saved);

  reviewIndex++;
  renderReviewCard();
}

export function initCardGestures() {
  const box = document.getElementById('review-card-box');
  if (!box) return;

  box.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();

    if (reviewMode === 'test') {
      setFlipped(!isFlipped); // 測驗模式：點哪裡都是翻面
      return;
    }
    const rect = box.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 2) prevCard();
    else nextCard();
  });

  // 鍵盤：空白鍵翻面、1～4 評分、左右鍵翻頁
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('page-review')?.classList.contains('hidden')) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (!currentReviewList[reviewIndex] || sessionFinished) return;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (reviewMode === 'test') setFlipped(!isFlipped);
      else nextCard();
    } else if (['1', '2', '3', '4'].includes(e.key)) {
      rateCurrentCard(Number(e.key));
    } else if (e.key === 'ArrowLeft') {
      prevCard();
    } else if (e.key === 'ArrowRight' && reviewMode === 'browse') {
      nextCard();
    }
  });
}

