// groups.js：科目與單元分組。純計算。
// 原本只用 T（如 T1）分組，點「聽力 T1」會混進寫作 T1，C16-T1 和 C18-T1 也被當成同一組。
// 現在分組 = 科目 + C + T。

// 首頁的「寫作」包含 Task 1 和 Task 2
export function inSubject(card, subjectKey) {
  if (subjectKey === 'writing') return card.subject === 'writing_p1' || card.subject === 'writing_p2';
  return card.subject === subjectKey;
}

// 首頁四大科目用的 key（writing_p1 / writing_p2 都算 writing）
export function subjectFamily(card) {
  return card.subject?.startsWith('writing') ? 'writing' : card.subject;
}

export function groupKeyOf(card) {
  return `${card.c || '未分類'}-${card.t || 'T?'}`;
}

export function cardsInGroup(cards, subjectKey, groupKey) {
  return cards.filter((c) => inSubject(c, subjectKey) && groupKeyOf(c) === groupKey);
}
