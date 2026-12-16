// ui/modals.js：彈出視窗（AI 匯入、手動新增）。
import { upsertCards } from '../storage.js';
import { todayStr } from '../dates.js';
import { subjectMap } from '../constants.js';
import { pushCards } from '../cloud.js';
import { showToast } from '../toast.js';
import { renderHub } from './hub.js';
import { renderDatabase } from './database.js';

export function openAIModal() { document.getElementById('ai-modal').classList.remove('hidden'); }
export function closeAIModal() { document.getElementById('ai-modal').classList.add('hidden'); }
export function openManualAddModal() { document.getElementById('add-modal').classList.remove('hidden'); }
export function closeAddModal() { document.getElementById('add-modal').classList.add('hidden'); }

const SUBJECT_KEYS = Object.keys(subjectMap);

export async function copyAIPrompt() {
  const prompt = `請幫我把以下雅思錯題／同義替換整理成 JSON 陣列，只輸出 JSON，不要其他文字。
subject 只能是：${SUBJECT_KEYS.join('、')}
c 是劍橋冊數（如 C18），t 是 Test（如 T1），p 是 Part 或 Passage（如 P1）。
back 可以用 <span class="hl-blue">、hl-green、hl-amber、hl-purple 標出重點，換行用 \\n。

格式：
[
  {
    "subject": "writing_p1",
    "c": "C18",
    "t": "T1",
    "p": "P1",
    "front": "題目/詞彙",
    "back": "解析/同義替換"
  }
]

我的內容：
`;
  try {
    await navigator.clipboard.writeText(prompt);
    showToast('已複製 AI 指令，貼到 ChatGPT / Claude 後面接你的內容');
  } catch {
    showToast('複製失敗，請手動選取');
  }
}

// AI 常常會在 JSON 外面包 ```json ... ```，先剝掉
function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced ? fenced[1] : text).trim();
}

export function processAIImport() {
  const input = document.getElementById('ai-json-input').value;
  let imported;
  try {
    imported = JSON.parse(extractJson(input));
  } catch (err) {
    alert('JSON 格式錯誤，請檢查輸入內容：\n' + err.message);
    return;
  }
  if (!Array.isArray(imported)) imported = [imported];

  const today = todayStr();
  const base = Date.now();
  const formatted = imported
    .filter((item) => item && (item.front || '').toString().trim())
    .map((item, idx) => ({
      id: `${base}_${idx}`,
      subject: SUBJECT_KEYS.includes(item.subject) ? item.subject : 'reading',
      c: String(item.c || ''),
      t: String(item.t || ''),
      p: String(item.p || ''),
      front: String(item.front).trim(),
      back: String(item.back || ''),
      nextReview: today,
      reviewCount: 0
    }));

  if (formatted.length === 0) {
    alert('沒有找到可以匯入的卡片（每張至少要有 front）');
    return;
  }

  const saved = upsertCards(formatted);
  pushCards(saved);

  document.getElementById('ai-json-input').value = '';
  closeAIModal();
  renderHub();
  renderDatabase();
  const skipped = imported.length - formatted.length;
  showToast(`已匯入 ${formatted.length} 張卡片${skipped ? `（略過 ${skipped} 張沒有正面的）` : ''}`, 3000);
}

export function saveManualCard() {
  const front = document.getElementById('add-front').value.trim();
  const back = document.getElementById('add-back').value.trim();
  if (!front || !back) {
    showToast('請填寫正面與背面內容');
    return;
  }

  const newCard = {
    id: String(Date.now()),
    subject: document.getElementById('add-subject').value,
    c: document.getElementById('add-c').value.trim(),
    t: document.getElementById('add-t').value.trim(),
    p: document.getElementById('add-p').value.trim(),
    front,
    back,
    nextReview: todayStr(),
    reviewCount: 0
  };

  const saved = upsertCards([newCard]);
  pushCards(saved);

  // 清空正反面，保留科目和 C/T/P，方便連續新增同一回的卡
  document.getElementById('add-front').value = '';
  document.getElementById('add-back').value = '';
  closeAddModal();
  renderHub();
  renderDatabase();
  showToast('已新增卡片');
}
