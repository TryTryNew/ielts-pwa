// ui/hub.js：首頁（今日進度）與科目卡片庫。
import { getCards } from '../storage.js';
import { todayStr } from '../dates.js';
import { isMastered } from '../srs.js';
import { inSubject, groupKeyOf } from '../groups.js';
import { escapeHtml, jsArg } from '../sanitize.js';
import { switchPage } from './nav.js';

export function renderHub() {
  const cards = getCards();
  const today = todayStr();
  const dueCards = cards.filter((c) => (c.nextReview || today) <= today);
  const reviewedTodayCount = cards.filter((c) => c.lastReviewed === today).length;

  const totalTarget = dueCards.length + reviewedTodayCount;
  const pct = totalTarget === 0 ? 100 : Math.round((reviewedTodayCount / totalTarget) * 100);

  document.getElementById('hub-progress-pct').innerText = `${pct}%`;
  document.getElementById('hub-progress-bar').style.width = `${pct}%`;
  document.getElementById('hub-due-count').innerText = dueCards.length;

  document.getElementById('stat-total').innerText = cards.length;
  document.getElementById('stat-mastered').innerText = cards.filter(isMastered).length;
  document.getElementById('stat-reviewed-today').innerText = reviewedTodayCount;
}

export function openSubjectView(subjectKey) {
  const cards = getCards();
  switchPage('subject-detail');
  const titleEl = document.getElementById('subj-detail-title');
  const container = document.getElementById('test-accordion-container');

  const titles = { listening: '🎧 聽力卡片庫', reading: '📖 閱讀卡片庫', writing: '✍️ 寫作卡片庫', speaking: '🗣️ 口語卡片庫' };
  titleEl.innerText = titles[subjectKey] || '科目卡片';

  const filtered = cards.filter((c) => inSubject(c, subjectKey));

  if (filtered.length === 0) {
    container.innerHTML = `<div class="text-center py-12 text-themeSub text-sm">此科目還沒有卡片，點右上角「AI 匯入」或到卡片庫新增！</div>`;
    return;
  }

  // 依「C-T」分組（例如 C18-T1），不同冊的 T1 不會混在一起
  const groups = {};
  filtered.forEach((c) => {
    const key = groupKeyOf(c);
    (groups[key] ||= []).push(c);
  });
  const keys = Object.keys(groups).sort();

  container.innerHTML = keys.map((key, i) => `
    <div class="glass-card rounded-2xl overflow-hidden">
      <button onclick="toggleAccordion(${i})" aria-expanded="false" id="accordion-btn-${i}" class="w-full px-5 py-4 flex justify-between items-center glass-subcard hover:bg-indigo-500/10 font-bold text-sm">
        <span class="flex items-center gap-2"><i data-lucide="folder" class="w-4 h-4 text-indigo-500"></i> ${escapeHtml(key)}（${groups[key].length} 張）</span>
        <i id="accordion-icon-${i}" data-lucide="chevron-down" class="w-4 h-4 text-themeSub transition-transform"></i>
      </button>

      <div id="accordion-content-${i}" class="p-4 space-y-3 hidden border-t border-gray-200 dark:border-gray-800">
        <button onclick="startReviewForList(${jsArg(subjectKey)}, ${jsArg(key)})" class="w-full bg-indigo-600 hover:bg-indigo-500 py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-1 shadow-md shadow-indigo-600/20">
          <i data-lucide="play" class="w-4 h-4"></i> 複習這個單元
        </button>
        <div class="space-y-2 pt-2">
          ${groups[key].map((card) => `
            <div onclick="startReviewSingleCard(${jsArg(card.id)})" class="p-3 rounded-xl glass-subcard flex justify-between items-center cursor-pointer hover:border-indigo-500/50 transition-all">
              <div class="flex-1">
                <span class="text-[11px] text-indigo-500 font-bold">${escapeHtml(`${card.c || ''}-${card.t || ''}-${card.p || ''}`)}</span>
                <h5 class="text-sm font-bold text-themeText mt-0.5">${escapeHtml(card.front)}</h5>
              </div>
              <div class="flex items-center gap-2">
                <button onclick="event.stopPropagation(); speakCard(${jsArg(card.id)})" class="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-500" title="朗讀" aria-label="朗讀">
                  <i data-lucide="volume-2" class="w-4 h-4"></i>
                </button>
                <span class="text-[11px] text-themeSub">複習 ${card.reviewCount || 0} 次</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `).join('');

  if (window.lucide) window.lucide.createIcons();
}

export function toggleAccordion(i) {
  const hidden = document.getElementById(`accordion-content-${i}`).classList.toggle('hidden');
  document.getElementById(`accordion-icon-${i}`).classList.toggle('rotate-180', !hidden);
  document.getElementById(`accordion-btn-${i}`)?.setAttribute('aria-expanded', String(!hidden));
}
