// makeover/store.js：兩人同步。資料放在 Firestore 的 duo/{房間代碼}/{類別}/{編號}。
// 兩個人輸入同一組房間代碼，就看到同一個家。
// 如果 Firestore 規則還沒加（被擋）或沒網路，會先存在這台電腦，畫面上會提醒。
import { db, auth } from '../firebase.js';
import {
  collection, doc, setDoc, deleteDoc, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

export const COLS = ['logs', 'picks', 'outfits', 'redeems', 'notes', 'settings'];
const LOCAL_KEY = (room) => `makeover-data-${room}`;

export function emptyState() {
  return Object.fromEntries(COLS.map((c) => [c, {}]));
}

export function newRoomCode() {
  const words = ['ROSE', 'MINT', 'SUNNY', 'LONDON', 'SYDNEY', 'TULIP', 'MAPLE', 'OCEAN'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}-${Math.floor(1000 + Math.random() * 9000)}`;
}
export const cleanCode = (s) => String(s || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);

export function createStore(room, onChange) {
  const state = emptyState();
  let mode = 'connecting'; // connecting | cloud | local
  let unsubs = [];

  const loadLocal = () => {
    try {
      const j = JSON.parse(localStorage.getItem(LOCAL_KEY(room)) || 'null');
      if (j) for (const c of COLS) state[c] = j[c] || {};
    } catch (e) { /* 壞掉的本機資料就略過 */ }
  };
  const saveLocal = () => {
    try { localStorage.setItem(LOCAL_KEY(room), JSON.stringify(state)); } catch (e) { /* 空間滿了就算了 */ }
  };
  const goLocal = (why) => {
    if (mode === 'local') return;
    mode = 'local';
    unsubs.forEach((u) => u());
    unsubs = [];
    loadLocal();
    onChange(state, { mode, why });
  };

  loadLocal(); // 先用本機的，畫面馬上有東西
  onChange(state, { mode });

  const listen = () => {
    let first = 0;
    for (const c of COLS) {
      const u = onSnapshot(
        collection(db, 'duo', room, c),
        (snap) => {
          const o = {};
          snap.forEach((d) => { o[d.id] = d.data(); });
          state[c] = o;
          if (mode !== 'cloud' && ++first >= 1) mode = 'cloud';
          saveLocal();
          onChange(state, { mode });
        },
        (err) => goLocal(err?.code === 'permission-denied' ? 'rules' : 'offline')
      );
      unsubs.push(u);
    }
  };

  const timer = setTimeout(() => { if (mode === 'connecting') goLocal('offline'); }, 12000);
  onAuthStateChanged(auth, (user) => {
    if (user) { clearTimeout(timer); if (mode === 'connecting') listen(); }
    else signInAnonymously(auth).catch(() => goLocal('offline'));
  });

  return {
    state,
    get mode() { return mode; },
    async put(col, id, data) {
      state[col][id] = data;
      saveLocal();
      onChange(state, { mode });
      if (mode === 'local') return;
      try { await setDoc(doc(db, 'duo', room, col, id), data); }
      catch (e) { goLocal(e?.code === 'permission-denied' ? 'rules' : 'offline'); }
    },
    async remove(col, id) {
      delete state[col][id];
      saveLocal();
      onChange(state, { mode });
      if (mode === 'local') return;
      try { await deleteDoc(doc(db, 'duo', room, col, id)); }
      catch (e) { goLocal(e?.code === 'permission-denied' ? 'rules' : 'offline'); }
    }
  };
}
