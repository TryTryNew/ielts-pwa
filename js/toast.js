// toast.js：畫面底部的短暫提示，取代會打斷操作的 alert()。
let timer = null;

export function showToast(message, ms = 2200) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    el.className = 'fixed left-1/2 -translate-x-1/2 bottom-24 z-[60] px-4 py-2.5 rounded-xl ' +
      'bg-slate-900/90 text-white text-sm font-bold shadow-lg transition-opacity duration-300 opacity-0 pointer-events-none';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.remove('opacity-0');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.add('opacity-0'), ms);
}
