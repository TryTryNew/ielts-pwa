// sanitize.js：把卡片文字安全地放進畫面。
// 卡片內容可能來自 AI 產生的 JSON，如果裡面有 <img onerror="..."> 之類的東西，
// 直接用 innerHTML 塞進畫面就會被執行（XSS）。所以：
//   正面、標籤等純文字 → escapeHtml()，全部當文字顯示
//   背面要保留彩色重點 → sanitizeBack()，只留下 <span class="hl-...">、<b>、<br>，其他標籤和屬性都拿掉

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const ALLOWED_TAGS = new Set(['SPAN', 'B', 'STRONG', 'I', 'EM', 'BR', 'U']);
const ALLOWED_CLASS = /^hl-(blue|green|amber|purple|red|rose)$/;

export function sanitizeBack(html = '') {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html);

  const clean = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) continue;
      if (child.nodeType !== Node.ELEMENT_NODE || !ALLOWED_TAGS.has(child.tagName)) {
        // 不允許的標籤：只留下裡面的文字
        child.replaceWith(document.createTextNode(child.textContent || ''));
        continue;
      }
      const cls = child.tagName === 'SPAN' ? (child.getAttribute('class') || '') : '';
      for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
      const keep = cls.split(/\s+/).filter((c) => ALLOWED_CLASS.test(c));
      if (keep.length) child.setAttribute('class', keep.join(' '));
      clean(child);
    }
  };
  clean(tpl.content);
  return tpl.innerHTML;
}

// 把值安全地放進 onclick="fn(...)" 裡當參數（處理引號、換行等）
export function jsArg(value) {
  return escapeHtml(JSON.stringify(String(value)));
}
