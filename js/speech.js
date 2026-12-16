// 核心語音發音函式
import { showToast } from './toast.js';

export function speakText(text) {
  if (!('speechSynthesis' in window)) {
    showToast('這個瀏覽器不支援朗讀');
    return;
  }
  window.speechSynthesis.cancel();

  // 去掉 HTML 標籤（用 DOMParser 解析，不會執行裡面的程式）與特殊字元
  const doc = new DOMParser().parseFromString(String(text || ''), 'text/html');
  let cleanText = doc.body.textContent || '';
  cleanText = cleanText.replace(/^\s*\d+[\.\)]\s*/gm, '');
  cleanText = cleanText.replace(/[★【】]/g, '');

  if (!cleanText.trim()) return;

  const utterance = new SpeechSynthesisUtterance(cleanText);
  const hasEnglish = /[a-zA-Z]/.test(cleanText);
  utterance.lang = hasEnglish ? 'en-US' : 'zh-TW';
  utterance.rate = 0.95;

  window.speechSynthesis.speak(utterance);
}
