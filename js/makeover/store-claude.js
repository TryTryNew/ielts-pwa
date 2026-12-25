// makeover/store-claude.js：Claude 頁面版的同步（跟 store.js 同一套用法，資料改存 Claude 頁面的共用資料庫）。
// 兩個人打開同一個 Claude 頁面就是同一個家，不需要房間代碼。
import { COLS, emptyState } from './store-common.js';
export { COLS, emptyState, newRoomCode, cleanCode } from './store-common.js';

const LOCAL_KEY = (room) => `makeover-data-${room}`;

export function createStore(room, onChange) {
  const state = emptyState();
  let mode = 'connecting';
  let why;
  let db = null;
  const unsubs = [];

  const saveLocal = () => { try { localStorage.setItem(LOCAL_KEY(room), JSON.stringify(state)); } catch (e) { /* 空間滿了就算了 */ } };
  try {
    const j = JSON.parse(localStorage.getItem(LOCAL_KEY(room)) || 'null');
    if (j) for (const c of COLS) state[c] = j[c] || {};
  } catch (e) { /* 壞掉的本機資料就略過 */ }
  // 這台電腦上原本的紀錄（共用資料庫還沒接上時存的），雲端是空的話會補傳上去
  const localAtStart = JSON.parse(JSON.stringify(state));
  const hasLocal = COLS.some((c) => Object.keys(localAtStart[c]).length);
  let migrated = false;
  const migrate = async () => {
    migrated = true;
    if (!hasLocal || COLS.some((c) => Object.keys(state[c]).length)) return;
    for (const c of COLS) {
      for (const [id, data] of Object.entries(localAtStart[c])) {
        state[c][id] = data;
        try { await db.doc(`duo/${room}/${c}/${id}`).set(data); } catch (e) { fail(e); return; }
      }
    }
    emit();
  };
  const emit = () => onChange(state, { mode, why });
  const goLocal = (w) => { mode = 'local'; why = w; emit(); };
  emit();

  const timer = setTimeout(() => { if (mode === 'connecting') goLocal('offline'); }, 12000);
  (async () => {
    db = window.claude?.use ? await window.claude.use('db') : null;
    if (!db) { clearTimeout(timer); goLocal('noclaude'); return; }
    const seen = new Set();
    for (const c of COLS) {
      unsubs.push(db.collection(`duo/${room}/${c}`).onSnapshot((snap) => {
        const o = {};
        snap.docs.forEach((d) => { o[d.id] = d.data(); });
        state[c] = o;
        if (!snap.metadata.fromCache) seen.add(c);
        if (seen.size === COLS.length && mode !== 'local') { mode = 'cloud'; clearTimeout(timer); if (!migrated) migrate(); }
        saveLocal();
        emit();
      }, (e) => goLocal(e?.code === 'revoked' ? 'noaccess' : 'offline')));
    }
  })();

  const fail = (e) => goLocal(e?.code === 'invalid_argument' ? 'noaccess' : 'offline');
  return {
    state,
    get mode() { return mode; },
    async put(col, id, data) {
      state[col][id] = data; saveLocal(); emit();
      if (!db) return;
      try { await db.doc(`duo/${room}/${col}/${id}`).set(data); } catch (e) { fail(e); }
    },
    async remove(col, id) {
      delete state[col][id]; saveLocal(); emit();
      if (!db) return;
      try { await db.doc(`duo/${room}/${col}/${id}`).delete(); } catch (e) { fail(e); }
    }
  };
}
