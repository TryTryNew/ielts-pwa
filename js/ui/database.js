// ui/database.js：卡片庫（搜尋、列表、刪除）。
import { getCards, markDeleted } from '../storage.js';
import { subjectMap } from '../constants.js';
import { pushCards } from '../cloud.js';
import { speakText } from '../speech.js';
import { escapeHtml, sanitizeBack, jsArg } from '../sanitize.js';
import { showToast } from '../toast.js';
import { renderHub } from './hub.js';

export function renderDatabase() {
  const cards = getCards();
  const search = (document.getElementById('db-search-input')?.value || '').toLowerCase();
  const listEl = document.getElementById('db-card-list');

  const filtered = cards.filter((c) =>
    (c.front || '').toLowerCase().includes(search) ||
    (c.back || '').toLowerCase().includes(search) ||
    `${c.c}-${c.t}-${c.p}`.toLowerCase().includes(search)
  );

  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="text-center py-12 text-themeSub text-sm">${search ? '沒有找到符合的卡片。' : '還沒有卡片，點右上角「新增」或「AI 匯入」開始吧！'}</div>`;
    return;
  }

  listEl.innerHTML = filtered.map((c) => `
    <div class="glass-card p-4 rounded-2xl flex justify-between items-start gap-3">
      <div class="space-y-1 flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-[11px] px-2 py-0.5 rounded ${subjectMap[c.subject]?.class || 'bg-gray-500/10'} font-bold">
            ${escapeHtml(subjectMap[c.subject]?.name || c.subject)}
          </span>
          <span class="text-[11px] text-themeSub font-mono">${escapeHtml(`${c.c || ''}-${c.t || ''}-${c.p || ''}`)}</span>
          ${c.demo ? '<span class="text-[11px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 font-bold">示範</span>' : ''}
        </div>
        <h4 class="font-bold text-sm text-themeText flex items-center gap-2">
          <span>${escapeHtml(c.front)}</span>
          <button onclick="speakCard(${jsArg(c.id)})" class="text-indigo-500 hover:text-indigo-600 shrink-0" title="朗讀" aria-label="朗讀">
            <i data-lucide="volume-2" class="w-4 h-4"></i>
          </button>
        </h4>
        <div class="text-sm text-themeSub whitespace-pre-wrap pt-1 break-words">${sanitizeBack(c.back)}</div>
      </div>
      <button onclick="deleteCard(${jsArg(c.id)})" class="text-rose-500 hover:text-rose-600 p-2 -m-1" title="刪除" aria-label="刪除">
        <i data-lucide="trash-2" class="w-4 h-4"></i>
      </button>
    </div>
  `).join('');

  if (window.lucide) window.lucide.createIcons();
}

// 用 id 找卡片再朗讀（不把文字塞進 onclick，避免引號讓 HTML 壞掉）
export function speakCard(id) {
  const card = getCards().find((c) => String(c.id) === String(id));
  if (card) speakText(card.front);
}

export function deleteCard(id) {
  const card = getCards().find((c) => String(c.id) === String(id));
  if (!card) return;
  if (!confirm(`確定要刪除這張卡片嗎？\n\n「${card.front}」`)) return;
  const tombstone = markDeleted(id);
  pushCards([tombstone]); // 雲端也標記刪除，其他裝置同步時會跟著刪
  renderDatabase();
  renderHub();
  showToast('已刪除');
}
