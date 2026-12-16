// auth.js：登入。這個檔案是 currentUserUID 的「主人」：
// 只有這裡能改它，別的檔案要知道目前是誰，只能呼叫 getCurrentUID()。
//
// 流程：
//   1. 第一次打開 → 匿名登入（Firebase 給一個 uid，卡片存在 users/{uid}/cards）
//   2. 按「登入」→ 用 linkWithPopup 把 Google 帳號「綁」到這個匿名帳號上，uid 不變，卡片原封不動
//   3. 如果這個 Google 帳號以前就用過（別台裝置），無法綁定 → 改成切換到那個帳號，
//      本機卡片會在同步時合併進去（見 sync.js），不會被蓋掉
//   4. 彈出視窗被擋（常見於 iPhone 加到主畫面的 App）→ 改用整頁跳轉（redirect）
// Firebase 會自己記住登入狀態，所以不需要（也不應該）在 localStorage 存帳號密碼。
import {
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  linkWithPopup,
  linkWithRedirect,
  signInWithCredential,
  getRedirectResult,
  signOut
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { auth } from './firebase.js';
import { showToast } from './toast.js';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let currentUserUID = null;
let hooks = { onUserReady: () => {}, onSignOut: () => {} };

// 給別的檔案讀取目前使用者的 uid（唯讀窗口）
export function getCurrentUID() {
  return currentUserUID;
}

// 舊版曾把管理員帳密存在 localStorage，這裡順手清掉
localStorage.removeItem('admin_email');
localStorage.removeItem('admin_pwd');

// onUserReady：登入（或換帳號）後要做什麼，例如同步雲端卡片，由 main.js 決定
// onSignOut：登出前要做什麼，例如清掉本機卡片
export function initAuth({ onUserReady, onSignOut }) {
  hooks = { onUserReady, onSignOut };

  document.getElementById('googleLoginBtn')?.addEventListener('click', () => {
    const user = auth.currentUser;
    if (!user || user.isAnonymous) loginWithGoogle();
    else logout();
  });

  // 從 redirect 登入回來時，在這裡拿結果或錯誤
  getRedirectResult(auth)
    .then((result) => { if (result?.user) showToast(`已登入：${result.user.displayName || 'Google 帳號'}`); })
    .catch(handleLoginError);

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      currentUserUID = user.uid;
      updateLoginUI(user);
      hooks.onUserReady();
    } else {
      currentUserUID = null;
      updateLoginUI(null);
      try {
        await signInAnonymously(auth); // 成功後會再觸發一次 onAuthStateChanged
      } catch (err) {
        console.warn('⚠️ 匿名登入失敗（可能離線），先用本機資料', err);
      }
    }
  });
}

async function loginWithGoogle() {
  const user = auth.currentUser;
  try {
    if (user?.isAnonymous) {
      const result = await linkWithPopup(user, googleProvider);
      // 綁定不會觸發 onAuthStateChanged（uid 沒變），所以自己更新畫面
      updateLoginUI(result.user);
      showToast(`已登入：${result.user.displayName || 'Google 帳號'}，卡片會自動同步`);
    } else {
      await signInWithPopup(auth, googleProvider);
    }
  } catch (err) {
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') {
      // 彈出視窗被擋 → 整頁跳轉，回來時由 getRedirectResult 接手
      if (user?.isAnonymous) await linkWithRedirect(user, googleProvider);
      else await signInWithRedirect(auth, googleProvider);
      return;
    }
    await handleLoginError(err);
  }
}

async function handleLoginError(err) {
  if (!err) return;
  if (err.code === 'auth/credential-already-in-use' || err.code === 'auth/email-already-in-use') {
    // 這個 Google 帳號以前就用過 → 切過去；本機卡片不清，同步時會合併進那個帳號
    const cred = GoogleAuthProvider.credentialFromError(err);
    if (cred) {
      await signInWithCredential(auth, cred);
      showToast('已切換到你的 Google 帳號，這台裝置的卡片會合併進去');
      return;
    }
  }
  if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') return;
  if (err.code === 'auth/network-request-failed') {
    showToast('目前沒有網路，連線後再登入');
    return;
  }
  if (err.code === 'auth/unauthorized-domain') {
    showToast('這個網址還沒加到 Firebase 的授權網域', 4000);
    console.error('請到 Firebase Console → Authentication → Settings → Authorized domains 加入：', location.hostname);
    return;
  }
  console.error('🔴 Google 登入失敗：', err);
  showToast('登入失敗：' + (err.code || err.message), 4000);
}

async function logout() {
  const name = auth.currentUser?.displayName || 'Google 帳號';
  if (!confirm(`要登出「${name}」嗎？\n\n這台裝置上的卡片會清除，雲端資料還在，重新登入就會回來。`)) return;
  hooks.onSignOut();
  await signOut(auth); // 之後 onAuthStateChanged 會自動建立新的匿名帳號
  showToast('已登出');
}

// 依登入狀態更新右上角按鈕
function updateLoginUI(user) {
  const btn = document.getElementById('googleLoginBtn');
  const label = document.getElementById('googleLoginLabel');
  const avatar = document.getElementById('googleLoginAvatar');
  const icon = document.getElementById('googleLoginIcon');
  if (!btn || !label) return;

  if (user && !user.isAnonymous) {
    const name = user.displayName || user.email || 'Google';
    label.textContent = name.split(' ')[0];
    btn.title = `已登入 ${name}（${user.email || ''}），點擊可登出`;
    btn.setAttribute('aria-label', btn.title);
    if (avatar && user.photoURL) {
      avatar.src = user.photoURL;
      avatar.classList.remove('hidden');
      icon?.classList.add('hidden');
    } else if (avatar) {
      avatar.classList.add('hidden');
      icon?.classList.remove('hidden');
    }
  } else {
    label.textContent = '登入';
    btn.title = '用 Google 登入，換裝置也能同步卡片';
    btn.setAttribute('aria-label', btn.title);
    avatar?.classList.add('hidden');
    icon?.classList.remove('hidden');
  }
}
