// makeover/coach.js：AI 考官（寫作批改、口說回饋、文法挑戰、每週戰報）。
// 用 Claude 頁面內建的「問 Claude」功能；不能用時（例如沒有權限）畫面會改成「複製指令」的舊做法。
let samplePromise = null;
export function getSample() {
  if (!samplePromise) samplePromise = window.claude?.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
  return samplePromise;
}

async function ask(prompt) {
  const sample = await getSample();
  if (!sample) throw { code: 'not_granted', message: '這裡沒辦法用 AI 考官' };
  return sample.json(prompt, { modelTier: 'default' });
}

const ROLE = 'You are a strict but encouraging IELTS Academic examiner and coach for a Taiwanese learner. Explain in Traditional Chinese (台灣用語) unless told otherwise; keep English examples in English.';

export function writingFeedback({ task, question, essay, target, level }) {
  return ask(`${ROLE}
The learner's target is at least band ${target} in every skill. Level: ${level}.
Task type: ${task}.
Question (may be empty): """${question || ''}"""
Learner's writing: """${essay}"""

Mark it using the official IELTS band descriptors. If it is only a paragraph or partial task, still estimate bands but say so in "note".
Return ONLY JSON:
{"overall": number (0-9, step 0.5),
 "bands": {"TA": number, "CC": number, "LR": number, "GRA": number},
 "words": integer word count,
 "note": "一句話總評（繁中）",
 "praise": "做得好的一點（繁中）",
 "top3": [{"issue": "最影響分數的問題（繁中）", "example": "learner's original words", "fix": "improved English"}],
 "misspellings": [{"wrong": "as written", "right": "correct spelling", "zh": "中文意思"}],
 "grammar": ["每一條是一個文法錯誤類型，例如：冠詞 a/the 漏用"],
 "better": "rewrite of the weakest paragraph at band ${Math.min(9, target + 0.5)} level"}
Return at most 3 items in top3, and every real spelling mistake in misspellings (empty array if none).`);
}

export function speakingFeedback({ part, question, transcript, target, level }) {
  return ask(`${ROLE}
Speaking Part ${part}. Target band ${target}. Level: ${level}.
Question: """${question}"""
Transcript of what the learner said (from speech-to-text or typed, so ignore punctuation and filler-word transcription quirks): """${transcript}"""

Pronunciation cannot be judged from text; do not score it.
Return ONLY JSON:
{"band": number (estimate from fluency/coherence, lexical resource, grammar; step 0.5),
 "bands": {"FC": number, "LR": number, "GRA": number},
 "note": "一句話總評（繁中）",
 "praise": "做得好的一點（繁中）",
 "fixes": [{"said": "learner's words", "better": "more natural English", "why": "原因（繁中）"}],
 "extend": "如何把答案延伸得更完整（繁中，具體說要補什麼）",
 "model": "a model answer at band ${Math.min(9, target + 0.5)} for this question, natural spoken English",
 "words": ["3-5 useful topic words or phrases to learn"]}
At most 4 fixes.`);
}

export function grammarDrill({ errors, level }) {
  return ask(`${ROLE}
Make a 5-question grammar error-correction drill for an IELTS learner (level ${level}).
Focus on these weak points from their recent writing (may be empty): ${JSON.stringify(errors || [])}.
If empty, cover: verb tense, articles a/the, singular/plural, subject-verb agreement, sentence fragments.
Each sentence should be about IELTS topics (education, environment, technology, work, cities) and contain exactly ONE error.
Return ONLY JSON:
{"items": [{"wrong": "sentence with one error", "answer": "corrected sentence", "rule": "規則說明（繁中，一句話）", "tag": "錯誤類型（繁中，2-6字）"}]}`);
}

export function weeklyReport({ names, stats }) {
  return ask(`You are a playful, warm study coach writing a weekly report for a Taiwanese couple preparing for IELTS together. They are nicknamed ${names.a} and ${names.b}. Write in Traditional Chinese (台灣用語), fun and specific, like a sports commentator, but honest about gaps. Use only the data given.
Data: ${JSON.stringify(stats)}
Return ONLY JSON:
{"title": "有梗的週報標題（15 字內）",
 "story": "80-150 字的戰況報導，提到兩人各自的亮點",
 "mvp": "${names.a} 或 ${names.b} 或 兩人並列",
 "focus": {"a": "下週${names.a}最該做的一件事（具體）", "b": "下週${names.b}最該做的一件事（具體）"},
 "challenge": "下週兩人一起完成的小挑戰（好玩、可量化）"}`);
}
