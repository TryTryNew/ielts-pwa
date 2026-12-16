// firebase.js：只負責「把 Firebase 接起來」，不做任何業務邏輯。
// 其他檔案要用資料庫或登入，就從這裡 import db 和 auth。
// 註：apiKey 公開在前端是正常的，Firebase 的資料安全靠 Firestore 安全規則，不靠這個 key 保密。
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyBEDhorQluZMJbE9KsApQja4MMW_K665CM",
  authDomain: "ielts-pwa.firebaseapp.com",
  projectId: "ielts-pwa",
  storageBucket: "ielts-pwa.firebasestorage.app",
  messagingSenderId: "378105720242",
  appId: "1:378105720242:web:ed712373f28d7ba8cf08ab",
  measurementId: "G-J6HRLGHLC1"
};

const app = initializeApp(firebaseConfig);

// 開啟 Firestore 離線快取：斷網時寫入的資料會排隊（重新整理也不會丟），恢復連線後自動送出。
// 少數瀏覽器（例如無痕模式）不支援，就退回一般模式。
let firestore;
try {
  firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true
  });
} catch (err) {
  console.warn('⚠️ 無法開啟離線快取，改用一般模式：', err);
  firestore = getFirestore(app);
}
export const db = firestore;
export const auth = getAuth(app);
