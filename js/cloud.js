// cloud.js：雲端（Firestore）的讀、寫。只跟資料庫說話，不碰畫面、不改本機卡片。
// 刪除不再呼叫 deleteDoc，而是寫入 deleted: true（見 sync.js 的說明）。
import {
  collection,
  getDocs,
  doc,
  setDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { db } from './firebase.js';
import { getCurrentUID } from './auth.js';

// 從 Firestore 載入所有卡片（包含標記刪除的）。
// 成功回傳陣列（可能是空的），失敗或沒登入回傳 null。
export async function fetchCardsFromCloud() {
  try {
    const uid = getCurrentUID();
    if (!uid) return null;
    const snap = await getDocs(collection(db, 'users', uid, 'cards'));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  } catch (err) {
    console.error('⚠️ 讀取 Firestore 失敗，先用本機資料:', err);
    return null;
  }
}

// 上傳一張或多張卡（新增、複習、刪除都走這裡）。示範卡不上傳。
// 不 await 也沒關係：開了離線快取，斷網時會排隊，連線後自動送出。
export async function pushCards(cards) {
  const uid = getCurrentUID();
  const list = cards.filter((c) => c && !c.demo);
  if (!uid || list.length === 0) return;
  try {
    if (list.length === 1) {
      const c = list[0];
      await setDoc(doc(db, 'users', uid, 'cards', String(c.id)), c, { merge: true });
      return;
    }
    // 一個 batch 最多 500 筆，分批送
    for (let i = 0; i < list.length; i += 450) {
      const batch = writeBatch(db);
      list.slice(i, i + 450).forEach((c) => {
        batch.set(doc(db, 'users', uid, 'cards', String(c.id)), c, { merge: true });
      });
      await batch.commit();
    }
  } catch (err) {
    console.error('⚠️ 上傳雲端失敗:', err);
  }
}
