// main.js：整個 App 的入口（index.html 只載入這一個檔案）。
// 它不做業務邏輯，只做「接線」：啟動、把各檔案串起來、把按鈕接到函式。
import { getAllCards, replaceAllCards, clearLocalCards, exportData } from './storage.js';
import { speakText } from './speech.js';
import { initAuth } from './auth.js';
import { fetchCardsFromCloud, pushCards } from './cloud.js';
import { mergeCards } from './sync.js';
import { showToast } from './toast.js';
import { registerPageRenderer, switchPage, refreshCurrentPageUI } from './ui/nav.js';
import { renderHub, openSubjectView, toggleAccordion } from './ui/hub.js';
import {
  renderReviewPage, startReviewSingleCard, startReviewForList, startReview,
  toggleCardOrder, toggleReviewMode, initCardGestures,
  speakCurrentCardFront, speakCurrentCardBack, rateCurrentCard, prevCard, nextCard
} from './ui/review.js';
import { renderAnalytics, openCalDateModal, closeCalModal } from './ui/analytics.js';
import { renderDatabase, deleteCard, speakCard } from './ui/database.js';
import {
  openAIModal, closeAIModal, openManualAddModal, closeAddModal,
  copyAIPrompt, processAIImport, saveManualCard
} from './ui/modals.js';

// 登記各頁面的重畫函式（換頁、重新整理時，nav.js 會用到）
registerPageRenderer('hub', renderHub);
registerPageRenderer('review', renderReviewPage);
registerPageRenderer('analytics', renderAnalytics);
registerPageRenderer('database', renderDatabase);

// 雲端同步：本機和雲端「合併」，不是誰蓋掉誰（規則在 sync.js）。
let syncing = false;
async function syncFromCloud() {
  if (syncing) return;
  syncing = true;
  try {
    const cloudCards = await fetchCardsFromCloud();
    if (cloudCards === null) return; // 沒登入或離線：先用本機資料

    const localCount = getAllCards().filter((c) => !c.demo).length;
    const { merged, toUpload } = mergeCards(getAllCards(), cloudCards);
    if (localCount > 0 || cloudCards.length > 0) replaceAllCards(merged);
    if (toUpload.length > 0) {
      console.log(`☁️ 上傳 ${toUpload.length} 張本機較新的卡片`);
      pushCards(toUpload);
    }
    refreshCurrentPageUI();
    console.log(`☁️ 同步完成：共 ${merged.filter((c) => !c.deleted).length} 張卡片`);
  } finally {
    syncing = false;
  }
}

// 啟動登入：登入或換帳號後同步；登出前清掉本機卡片
initAuth({
  onUserReady: syncFromCloud,
  onSignOut: () => { clearLocalCards(); refreshCurrentPageUI(); }
});

// 恢復網路時再同步一次
window.addEventListener('online', () => {
  showToast('已恢復連線，同步中…');
  syncFromCloud();
});

// 主題：記住上次的選擇
function applySavedTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'pastel') {
    document.documentElement.classList.remove('theme-dark');
    document.documentElement.classList.add('theme-pastel');
  }
}
function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('theme-dark');
  document.documentElement.classList.toggle('theme-pastel', !isDark);
  localStorage.setItem('theme', isDark ? 'dark' : 'pastel');
}
applySavedTheme();

// 綁定全域 window 供 HTML 的 onclick 使用
Object.assign(window, {
  switchPage, toggleTheme, startReview, openSubjectView, toggleAccordion,
  startReviewSingleCard, startReviewForList, toggleCardOrder, toggleReviewMode,
  rateCurrentCard, prevCard, nextCard,
  openCalDateModal, closeCalModal, renderDatabase, deleteCard, speakCard,
  openAIModal, closeAIModal, openManualAddModal, closeAddModal,
  copyAIPrompt, processAIImport, saveManualCard, exportData,
  speakText, speakCurrentCardFront, speakCurrentCardBack
});

function start() {
  renderHub();
  renderAnalytics();
  renderDatabase();
  initCardGestures();
  if (window.lucide) window.lucide.createIcons();
}
// type="module" 的程式會在 HTML 解析完才執行，DOMContentLoaded 可能已經發生過
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', start);
else start();
