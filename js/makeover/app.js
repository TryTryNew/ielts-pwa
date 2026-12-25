// makeover/app.js：雅思大改造的畫面。
// 資料流向：store（存兩人做了什麼）→ rules.compute（算星星、連續、名次）→ 這裡畫出來。
import {
  DEFAULT_SETTINGS, PEOPLE, SLOTS, ROOMS, WARDROBE, MILESTONES, SKILLS, PHASES, SUBJECTS,
  DIVISION, PROMPTS, TIERS, WEEK_GOAL_STEPS, STARS, STREAK_CHESTS, LEAVE_PER_MONTH, SPECIAL,
  PHASE_GOALS, LEVEL
} from './data.js';
import { WORD_SETS } from './words.js';
import { SPEAK_BANK } from './speakbank.js';
import {
  GOAL_SEC, sameWord, diff, bookOf, wrongList, dueWrong, buildQueue, grade, addOwn, setName, WORD_TOTAL
} from './spell.js';
import { getSample, writingFeedback, speakingFeedback, grammarDrill, weeklyReport } from './coach.js';
import {
  compute, ymd, addDays, daysBetween, other, tasksFor, specialFor, overallBand,
  phaseFor, mondayOf, countsAsMain, dow
} from './rules.js';
import { createStore, newRoomCode, cleanCode } from './store.js';
import { houseSVG, avatarSVG } from './draw.js';

const $app = document.getElementById('app');
const ROOM_KEY = 'makeover-room';
const VOCAB_URL = window.MAKEOVER_VOCAB_URL || './index.html';
const ME_KEY = (c) => `makeover-me-${c}`;

// Claude 頁面版：頁面本身就是兩人的家，固定房間、不用輸入代碼
const FIXED = window.MAKEOVER_ROOM ? cleanCode(window.MAKEOVER_ROOM) : '';
let code = FIXED || cleanCode(localStorage.getItem(ROOM_KEY) || '');
let me = code ? localStorage.getItem(ME_KEY(code)) : null;
let store = null;
let S = null;      // 原始資料
let C = null;      // 算出來的結果
let info = { mode: 'connecting' };
const ui = { drafts: {}, open: {}, popups: [], takeover: false, onboardWho: null };

const today = () => ymd(new Date());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VIEWS = [
  ['today', '今日', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M8 13l3 3 5-6"/>'],
  ['overview', '總覽', '<path d="M4 5h16M4 12h16M4 19h10"/><circle cx="18" cy="19" r="2"/>'],
  ['train', '特訓', '<path d="M13 3L4 14h7l-1 7 9-11h-7z"/>'],
  ['home', '我們的家', '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>'],
  ['wardrobe', '衣櫃', '<path d="M9 4l3 2 3-2 5 3-2 4-2-1v10H8V10l-2 1-2-4z"/>'],
  ['league', '聯賽', '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M12 13v4M8 20h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/>'],
  ['plan', '計畫與模考', '<path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/>'],
  ['rewards', '獎勵', '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 13h16"/>'],
  ['settings', '資源與設定', '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>']
];
const icon = (p, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const star = '★';

/* ---------- 設定與名字 ---------- */
function settings() {
  const s = S?.settings?.main || {};
  return {
    ...DEFAULT_SETTINGS, ...s,
    names: { ...DEFAULT_SETTINGS.names, ...(s.names || {}) },
    targets: { ...DEFAULT_SETTINGS.targets, ...(s.targets || {}) },
    weekRewards: s.weekRewards || DEFAULT_SETTINGS.weekRewards,
    roomRewards: s.roomRewards || DEFAULT_SETTINGS.roomRewards
  };
}
// 倒數用的考試日：第一次考完後換成第二次
function examFor(d) {
  const st = settings();
  if (d <= st.exam) return st.exam;
  if (st.exam2 && d <= st.exam2) return st.exam2;
  return null;
}
const nm = (w) => esc(settings().names[w] || w);
function people() {
  const happy = !!C?.house.painted;
  const o = {};
  for (const w of PEOPLE) {
    const outfit = {};
    for (const k of WARDROBE.map((x) => x.k)) {
      const v = S?.outfits?.[`${w}_${k}`]?.opt;
      if (v != null) outfit[k] = v;
    }
    o[w] = { outfit, happy };
  }
  return o;
}

/* ---------- 啟動 ---------- */
function start() {
  if (!code) { renderSetup(); return; }
  store = createStore(code, (state, i) => { S = state; info = i; render(); });
}

// 有人正在打字時，對方的更新先不重畫（不然打到一半會被洗掉），離開輸入框再畫
let pending = false;
function typing() {
  const a = document.activeElement;
  return a && $app.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
}
function render() {
  if (typing()) { pending = true; return; }
  pending = false;
  draw();
}
document.addEventListener('focusout', () => setTimeout(() => { if (pending && !typing()) render(); }, 50));

// 跨過午夜時重新整理日期
let lastDay = today();
setInterval(() => { if (today() !== lastDay) { lastDay = today(); render(); } }, 60000);
window.addEventListener('hashchange', () => { ui.open = {}; render(); window.scrollTo(0, 0); });

function draw() {
  if (!S) return;
  C = compute(S, today());
  const goalDone = me && S.notes?.[`goal_${me}`];
  if (!me || !goalDone || !C.house.painted || partnerFirst()) { $app.innerHTML = onboarding(); return; }
  const v = (location.hash || '#today').slice(1);
  const view = VIEWS.some((x) => x[0] === v) ? v : 'today';
  const body = {
    today: viewToday, overview: viewOverview, train: viewTrain, home: viewHome, wardrobe: viewWardrobe, league: viewLeague,
    plan: viewPlan, rewards: viewRewards, settings: viewSettings
  }[view]();
  $app.innerHTML = `
    <div class="shell">
      <nav class="side">
        <div class="brand">雅思大改造</div>
        ${VIEWS.map(([k, t, p]) => `<a href="#${k}" class="nav ${k === view ? 'on' : ''}" ${k === view ? 'aria-current="page"' : ''}>${icon(p)}<span>${t}</span></a>`).join('')}
        <div class="side-foot">
          ${modeBadge()}
          <a class="nav small" href="${VOCAB_URL}" target="_blank" rel="noopener">${icon('<path d="M4 6h16M4 12h16M4 18h10"/>')}<span>單字卡</span></a>
          <div class="who-switch" role="group" aria-label="現在是誰在用">
            ${PEOPLE.map((w) => `<button data-act="switchMe" data-w="${w}" class="${w === me ? 'on' : ''}" aria-pressed="${w === me}">${nm(w)}</button>`).join('')}
          </div>
        </div>
      </nav>
      <main class="main">${rulesBanner()}${body}</main>
    </div>
    ${popupHTML()}`;
  if (view === 'train' && ui.tab === 'spell' && ui.spell?.card) focusSpell();
}

function modeBadge() {
  const m = info.mode;
  if (m === 'cloud') return `<div class="mode ok">● 兩人同步中</div>`;
  if (m === 'connecting') return `<div class="mode">● 連線中…</div>`;
  return `<div class="mode warn">● 只存在這台電腦</div>`;
}
function rulesBanner() {
  if (info.mode !== 'local') return '';
  if (info.why === 'noaccess') return `<div class="banner"><b>你目前只能看、不能存。</b>請頁面擁有者在右上角「分享」把你的權限改成可以編輯（Contributor 或 Editor），重新整理就好。現在的紀錄先存在這台電腦。</div>`;
  if (info.why === 'noclaude') return `<div class="banner soft">這裡連不到 Claude 的共用資料庫（可能沒登入），紀錄先存在這台電腦，不會同步給對方。</div>`;
  if (info.why === 'rules') return `
    <div class="banner">
      <b>還沒辦法兩人同步：Firebase 還差一條規則。</b>
      現在的紀錄先存在這台電腦，加好規則後重新整理就會同步。
      <details><summary>怎麼加（約 2 分鐘）</summary>
        <ol><li>打開 Firebase 主控台 → 這個專案 → Firestore Database → 「規則」分頁</li>
        <li>在 <code>match /databases/{database}/documents {</code> 裡面貼上下面這段，按「發布」</li></ol>
        <pre>match /duo/{room}/{col}/{id} {
  allow read, write: if request.auth != null;
}</pre>
      </details>
    </div>`;
  return `<div class="banner soft">目前沒有網路，紀錄先存在這台電腦。</div>`;
}

/* ---------- 第一次：選房間代碼 ---------- */
function renderSetup() {
  $app.innerHTML = `
    <div class="center">
      <div class="card narrow">
        <h1>雅思大改造</h1>
        <p class="sub">兩個人一起讀書、一起把家裝修好。先建立你們家的「房間代碼」，另一個人輸入同一組代碼，就會看到同一個家。</p>
        <button class="btn primary big" data-act="newRoom">建立新的家</button>
        <div class="or">或</div>
        <label class="lbl" for="joinCode">對方已經建立了？輸入他給你的代碼</label>
        <div class="row"><input id="joinCode" placeholder="例如 ROSE-4821" autocomplete="off"><button class="btn" data-act="joinRoom">加入</button></div>
      </div>
    </div>`;
}
function setRoom(c) {
  code = c;
  localStorage.setItem(ROOM_KEY, c);
  me = localStorage.getItem(ME_KEY(c));
  S = null;
  start();
}

/* ---------- 第一次：三步驟新手引導 ---------- */
// 第二個人加入時：牆已經刷好，輪到他用自己的 5 顆星鋪地板
function partnerFirst() {
  const h = C.house;
  return h.room === 0 && h.slot === 1 && h.turn === me && C.balance >= h.cost
    && !Object.values(S.picks || {}).some((p) => p.who === me);
}
function onboarding() {
  const ppl = people();
  const step = !me ? 1 : !S.notes?.[`goal_${me}`] ? 2 : 3;
  const dots = [1, 2, 3].map((n) => `<span class="dot ${n <= step ? 'on' : ''}"></span>`).join('');
  let body = '';
  if (step === 1) {
    const taken = PEOPLE.filter((w) => S.notes?.[`goal_${w}`]);
    body = `
      <h2>你是誰？</h2>
      <p class="sub">這台電腦之後都會記得，隨時可以在左下角切換。</p>
      <div class="pick-who">
        ${PEOPLE.map((w) => `<button class="who-card" data-act="chooseMe" data-w="${w}">${avatarSVG(w, ppl[w], nm(w))}<b>${nm(w)}</b>${taken.includes(w) ? '<small>已經加入</small>' : ''}</button>`).join('')}
      </div>`;
  } else if (step === 2) {
    body = `
      <h2>${nm(me)}，寫下你的目標</h2>
      <p class="sub">考完想做什麼？寫一句就好，寫完拿到第一筆 <b>${STARS.onboard} 顆星星</b>。</p>
      <textarea data-draft="goal" rows="3" placeholder="例如：拿到 ${settings().targets[me]}，一起去英國念書">${esc(ui.drafts.goal || '')}</textarea>
      <button class="btn primary big" data-act="saveGoal">寫好了，領 ${STARS.onboard} 顆星星</button>`;
  } else if (C.house.painted) {
    const s = SLOTS[1];
    body = `
      <h2>用 ${ROOMS[0].cost[1]} 顆星星，鋪上地板</h2>
      <p class="sub">${nm(other(me))}已經把牆刷好了，現在換你！挑一種地板，你們的小窩就更完整。之後傢具兩人輪流挑，星星是共用的。</p>
      <div class="opts">${s.o.map(([t, col], i) => `<button class="opt" data-act="pick" data-slot="1" data-opt="${i}" data-first="2"><span class="sw" style="background:${col}"></span>${t}</button>`).join('')}</div>`;
  } else {
    const s = SLOTS[0];
    body = `
      <h2>用 ${ROOMS[0].cost[0]} 顆星星，刷第一面牆</h2>
      <p class="sub">挑一個顏色，小窩就會亮起來。之後每完成讀書任務都會拿到星星，用來買下一件傢具。</p>
      <div class="opts">${s.o.map(([t, col], i) => `<button class="opt" data-act="pick" data-slot="0" data-opt="${i}" data-first="1"><span class="sw" style="background:${col}"></span>${t}</button>`).join('')}</div>`;
  }
  return `
    <div class="center">
      <div class="card narrow onboard">
        <div class="hero-mini">${houseSVG(0, S.picks || {}, ppl, { label: C.house.painted ? '我們的小窩' : '破舊的小窩，兩個人笑不出來' })}</div>
        <div class="dots" aria-label="第 ${step} 步，共 3 步">${dots}</div>
        ${body}
      </div>
    </div>${popupHTML()}`;
}

/* ---------- 今日 ---------- */
function heroCard() {
  const d = today();
  const ex = examFor(d);
  const h = C.house;
  return `
    <div class="hero">
      ${houseSVG(Math.min(h.room, 3), S.picks || {}, people(), { label: `${h.done ? ROOMS[3].n : ROOMS[h.room].n}，兩個人在家裡`, done: h.done })}
      <div class="chips">
        <span class="chip dark">${ex ? `距離考試 ${daysBetween(d, ex)} 天` : '考完了！'}</span>
        <span class="chip">共同星星 <b>${star} ${C.balance}</b></span>
        <span class="chip">${nm(me)}連續 <b>${C.streak[me].current}</b> 天</span>
        <span class="chip">兩人連續 <b>${C.coupleStreak.current}</b> 天</span>
      </div>
    </div>`;
}

function pickerCard(compact) {
  const h = C.house;
  if (h.done) return `<div class="card"><h3>全部房間都完工了！</h3><p class="sub">去「獎勵」兌現考完的大獎吧。</p></div>`;
  const s = SLOTS[h.slot];
  const name = s.k === 'big' ? ROOMS[h.room].big : s.n;
  const enough = C.balance >= h.cost;
  const myTurn = !h.turn || h.turn === me || ui.takeover;
  const can = enough && myTurn;
  let hint = '';
  if (!enough) hint = `還差 <b>${h.cost - C.balance}</b> 顆星星。完成今天兩項任務可以拿 ${STARS.both} 顆。`;
  else if (!myTurn) hint = `這次輪到 <b>${nm(h.turn)}</b> 挑。<button class="link" data-act="takeover">他不在，我先挑</button>`;
  else hint = h.turn ? `輪到你挑！下一件換 ${nm(other(me))}。` : '挑一個喜歡的。';
  return `
    <div class="card">
      <div class="card-h"><h3>${esc(ROOMS[h.room].n)}：下一件是「${esc(name)}」</h3><span class="cost">${star} ${h.cost}</span></div>
      <div class="bar" aria-label="這間完成 ${h.picksInRoom}/8"><i style="width:${h.picksInRoom / 8 * 100}%"></i></div>
      <p class="sub small">這間已完成 ${h.picksInRoom}/8 件・共 ${ROOMS.length} 間</p>
      <div class="opts">${s.o.map(([t, col], i) => `<button class="opt" data-act="pick" data-slot="${h.slot}" data-opt="${i}" ${can ? '' : 'disabled'}><span class="sw" style="background:${col}"></span>${esc(t)}</button>`).join('')}</div>
      <p class="hint">${hint}</p>
      ${compact ? '' : ''}
    </div>`;
}

function itemsDots(n) {
  return `<span class="dots2">${[0, 1].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
}

function progressCard() {
  const d = today();
  const rows = PEOPLE.map((w) => {
    const it = C.items(w, d);
    const st = it.both ? '今天完成！' : it.count ? '完成 1 項' : '還沒開始';
    return `<div class="prow ${w === me ? 'me' : ''}">
      <b>${nm(w)}</b>${itemsDots(it.count)}<span class="sub small">${st}・拼字 ${Math.floor(spellSecToday(w) / 60)} 分</span>
      <span class="sub small right">連續 ${C.streak[w].current} 天・請假卡剩 ${C.leaveLeft[w]}/${LEAVE_PER_MONTH}</span>
    </div>`;
  }).join('');
  const mine = C.items(me, d).both, theirs = C.items(other(me), d).both;
  let hint = '';
  if (mine && theirs) hint = `兩人今天都完成了，各多拿 ${STARS.couple} 顆！`;
  else if (mine) hint = `等 ${nm(other(me))} 也完成，兩人各多 ${STARS.couple} 顆，兩人連續才會加一天。`;
  else if (theirs) hint = `${nm(other(me))} 已經完成了，換你！一起完成各多 ${STARS.couple} 顆。`;
  else hint = '兩人同一天都完成兩項，各多拿 2 顆星星。';
  return `<div class="card"><h3>今天兩人進度</h3>${rows}<p class="hint">${hint}</p>
    <p class="sub small">沒完成的日子會自動用請假卡（每月 ${LEAVE_PER_MONTH} 張），週日休息不會斷。</p></div>`;
}

function taskCard() {
  const d = today();
  const t = tasksFor(me, d);
  const it = C.items(me, d);
  const sp = specialFor(d);
  const mineToday = Object.values(S.logs || {}).filter((l) => l.who === me && l.date === d);
  const mainLog = mineToday.find(countsAsMain);
  const ds = C.dayStars[me][d];
  const vocabRow = `
    <div class="task ${it.vocab ? 'done' : ''}">
      <div><b>1. ${esc(t.vocab.title)}</b><div class="sub small">${esc(t.vocab.text)}</div></div>
      ${it.vocab
        ? `<span class="ok">已完成 ✓</span><button class="link" data-act="undo" data-k="vocab">復原</button>`
        : `<button class="btn primary" data-act="goTrain" data-k="spell">開始拼字特訓</button>`}
    </div>
    ${it.vocab ? '' : `<div class="sub small sp-line">拼字 ${Math.floor(spellSecToday(me) / 60)}/15 分鐘，練滿自動打勾。<button class="link" data-act="done" data-k="vocab">已經在別的地方練完了</button></div>`}`;
  let mainRow;
  const m = t.main;
  if (mainLog) {
    const title = mainLog.kind === 'mock' ? '模考' : (mainLog.title || SKILLS[mainLog.skill] || '主練習');
    mainRow = `<div class="task done"><div><b>2. ${esc(title)}</b><div class="sub small">${esc(mainLog.note || mainLog.text || '')}${mainLog.recorded ? '・已錄音' : ''}</div></div>
      <span class="ok">已完成 ✓</span>${mainLog.kind === 'mock' ? '' : `<button class="link" data-act="undo" data-k="main">復原</button>`}</div>`;
  } else if (t.sunday) {
    mainRow = `<div class="task"><div><b>2. 主日休息</b><div class="sub small">不用做主練習，連續紀錄不會斷。</div></div></div>`;
  } else {
    const light = sp?.light ? `<div class="sub small">${esc(sp.t)}：這週只要單字就算完成，主練習有做更好。</div>` : '';
    mainRow = `<div class="task">
      <div><b>2. ${esc(m.title)}</b><div class="sub small">${esc(m.text)}</div>${light}</div>
      ${m.mock ? `<a class="btn primary" href="#plan">記成績</a>` : `${m.proof && ai.ok ? `<button class="btn" data-act="goTrain" data-k="write">AI 批改</button>` : ''}${m.record ? `<button class="btn" data-act="goTrain" data-k="speak">AI 口說</button>` : ''}<button class="btn primary" data-act="toggle" data-k="main">完成</button>`}
    </div>
    ${ui.open.main && !m.mock ? `<div class="form">
      ${m.record ? `<label class="check"><input type="checkbox" data-draft="main-rec" ${ui.drafts['main-rec'] === 'on' ? 'checked' : ''}> <b>我已經錄音了</b>（口說要錄音才算完成，錄在手機裡就好）</label>` : ''}
      ${m.proof ? `<label class="lbl">貼上你寫的內容（+${STARS.proof} 星）</label>
      <textarea data-draft="main-proof" rows="5">${esc(ui.drafts['main-proof'] || '')}</textarea>
      <button class="link" data-act="copy" data-k="write">複製給 Claude 的批改指令</button>` : ''}
      <label class="lbl">${m.record ? '心得（選填）：哪裡卡住、找到哪些錯' : '備註（選填）'}</label>
      <textarea data-draft="main-note" rows="2" placeholder="${m.record ? '例如：停頓太多、時態說錯 2 次' : '例如：Section 2 錯 3 題，都是地圖題'}">${esc(ui.drafts['main-note'] || '')}</textarea>
      ${m.record ? `<button class="link" data-act="copy" data-k="speak">複製口說模擬指令</button>` : ''}
      <div class="row end"><button class="btn" data-act="toggle" data-k="main">取消</button><button class="btn primary" data-act="saveMain">記錄完成</button></div>
    </div>` : ''}`;
  }
  const custom = mainLog || t.sunday ? '' : `
    <button class="link" data-act="toggle" data-k="custom">今天做了別的？自訂紀錄</button>
    ${ui.open.custom ? `<div class="form">
      <label class="lbl">做了哪一科？</label>
      <select data-draft="custom-skill">${['listen', 'read', 'write', 'speak', 'grammar', 'other'].map((k) => `<option value="${k}" ${ui.drafts['custom-skill'] === k ? 'selected' : ''}>${SKILLS[k]}</option>`).join('')}</select>
      <label class="lbl">做了什麼？</label>
      <textarea data-draft="custom-note" rows="2" placeholder="例如：看了一集 BBC 6 Minute English">${esc(ui.drafts['custom-note'] || '')}</textarea>
      <label class="check"><input type="checkbox" data-draft="custom-rec" ${ui.drafts['custom-rec'] === 'on' ? 'checked' : ''}> 我已經錄音了（選口說的話要勾才算完成）</label>
      <label class="lbl">寫作內容（選填，貼上 +${STARS.proof} 星）</label>
      <textarea data-draft="custom-proof" rows="3">${esc(ui.drafts['custom-proof'] || '')}</textarea>
      <div class="row end"><button class="btn" data-act="toggle" data-k="custom">取消</button><button class="btn primary" data-act="saveCustom">記錄完成</button></div>
    </div>` : ''}`;
  const starsLine = ds ? `今天已拿 <b>${star} ${ds.sum}</b>${ds.comeback ? '（回歸日加倍！）' : ''}` : `今天兩項都完成拿 ${STARS.both} 顆，只完成一項拿 ${STARS.one} 顆。`;
  return `<div class="card">
    <div class="card-h"><h3>${nm(me)}的今日任務</h3><span class="sub small">${t.phase ? esc(t.phase.t) + '・' : ''}${d.slice(5).replace('-', '/')} 週${'日一二三四五六'[dow(d)]}</span></div>
    ${sp ? `<div class="note">${esc(sp.t)}：${esc(sp.d)}</div>` : ''}
    ${vocabRow}${mainRow}${custom}
    <div class="row between top-gap"><span class="sub small">${starsLine}</span><a class="link" href="#plan">記模考成績</a></div>
  </div>`;
}

// 離目標最遠的一科（用每科最新成績比每科最低分）
function weakest(w) {
  const tgt = settings().targets[w];
  const lt = C.latest[w];
  const have = SUBJECTS.filter(([k]) => lt[k] !== undefined);
  if (!have.length) return null;
  const [k, n] = have.reduce((x, y) => (tgt - lt[y[0]] > tgt - lt[x[0]] ? y : x));
  const gap = tgt - lt[k];
  return { k, n, score: lt[k], gap, missing: SUBJECTS.length - have.length };
}
function weakText(w) {
  const x = weakest(w);
  if (!x) return `${nm(w)}：還沒有模考成績`;
  if (x.gap <= 0) return `${nm(w)}：有成績的科目都達到 ${settings().targets[w]} 了！${x.missing ? `（還有 ${x.missing} 科沒成績）` : ''}`;
  return `${nm(w)}：<b>${x.n}還差 ${x.gap.toFixed(1)}</b>（目前 ${x.score}，每科要 ${settings().targets[w]}）`;
}
function weakCard() {
  return `<a class="card link-card" href="#plan"><h3>離目標最遠的一科</h3>${PEOPLE.map((w) => `<p>${weakText(w)}</p>`).join('')}</a>`;
}

function leagueMini() {
  const L = C.league.current[me];
  const top = L.members.slice(0, 3).map((m, i) => `${i + 1}. ${m.bot ? esc(m.name) : nm(m.name)} ${m.score}`).join('　');
  return `<a class="card link-card" href="#league"><div class="card-h"><h3>${TIERS[L.tier]}聯賽</h3><span class="sub small">剩 ${C.league.daysLeft} 天</span></div>
    <p>你現在第 <b>${L.rank}</b> 名${L.rank <= 3 ? '，在升級區！' : L.rank > L.members.length - 2 ? '，在降級區，加油！' : ''}</p><p class="sub small">${top}</p></a>`;
}
function weekMini() {
  const w = C.week, r = settings().weekRewards;
  const next = WEEK_GOAL_STEPS.find((n) => w.count < n);
  return `<a class="card link-card" href="#rewards"><div class="card-h"><h3>本週合作目標</h3><span class="sub small">${w.count}/${WEEK_GOAL_STEPS[2]}</span></div>
    <div class="bar"><i style="width:${Math.min(100, w.count / WEEK_GOAL_STEPS[2] * 100)}%"></i></div>
    <p class="sub small">${next ? `再 ${next - w.count} 次就能換「${esc(r[WEEK_GOAL_STEPS.indexOf(next)])}」` : '三個階段都達成了！'}</p></a>`;
}

function viewToday() {
  return `<div class="cols">
    <div class="col-a">${heroCard()}${pickerCard()}</div>
    <div class="col-b">${taskCard()}${progressCard()}${weakCard()}${leagueMini()}${weekMini()}</div>
  </div>`;
}

/* ---------- 我們的家 ---------- */
function viewHome() {
  const h = C.house;
  const ppl = people();
  const rooms = ROOMS.map((r, i) => {
    const n = SLOTS.filter((_, s) => S.picks?.[`${i}_${s}`]).length;
    const total = r.cost.reduce((a, b) => a + b, 0);
    const locked = i > h.room;
    return `<div class="card room ${locked ? 'locked' : ''}">
      ${locked ? `<div class="lockbox">🔒 先完成上一間</div>` : houseSVG(i, S.picks || {}, ppl, { label: r.n })}
      <div class="card-h"><b>${i + 1}. ${esc(r.n)}</b><span class="sub small">${n}/8・共 ${star}${total}</span></div>
      ${n === 8 ? `<p class="sub small">${esc(r.story)}</p>` : ''}
    </div>`;
  }).join('');
  return `<h1 class="page-h">我們的家</h1>
    <p class="sub">四間房要在考前一週左右完工。傢具兩人輪流挑，星星是共用的。</p>
    <div class="cols"><div class="col-a">${heroCard()}</div><div class="col-b">${pickerCard()}</div></div>
    <div class="grid4">${rooms}</div>`;
}

/* ---------- 衣櫃 ---------- */
function viewWardrobe() {
  const ppl = people();
  const m = C.milestones[me];
  const list = C.wardrobe[me].map((w) => {
    if (!w.unlocked) return `<div class="wrow locked"><b>${w.n}</b><span class="sub small">🔒 ${MILESTONES[w.m]}${progressNote(w.m, m)}</span></div>`;
    return `<div class="wrow"><b>${w.n}</b><div class="opts">${w.o.map(([t, col], i) => `<button class="opt ${w.chosen === i ? 'on' : ''}" data-act="outfit" data-k="${w.k}" data-opt="${i}" aria-pressed="${w.chosen === i}">${col.startsWith('#') ? `<span class="sw" style="background:${col}"></span>` : ''}${esc(t)}</button>`).join('')}
      ${w.chosen != null ? `<button class="link" data-act="outfit" data-k="${w.k}" data-opt="">脫下</button>` : ''}</div></div>`;
  }).join('');
  return `<h1 class="page-h">衣櫃</h1>
    <p class="sub">達成讀書里程碑會解鎖一件新衣服，三選一，隨時可以換。</p>
    <div class="cols">
      <div class="col-a"><div class="card avatars">
        ${PEOPLE.map((w) => `<div>${avatarSVG(w, ppl[w], nm(w))}<b>${nm(w)}</b><span class="sub small">${C.wardrobe[w].filter((x) => x.unlocked).length}/${WARDROBE.length} 件解鎖</span></div>`).join('')}
      </div></div>
      <div class="col-b"><div class="card"><h3>${nm(me)}的衣服</h3>${list}</div></div>
    </div>`;
}
function progressNote(k, m) {
  const c = m.counts;
  if (k === 'write10') return `（${c.write}/10）`;
  if (k === 'speak10') return `（${c.speak}/10）`;
  if (k === 's7' || k === 's14') return `（最長 ${C.streak[me].best} 天）`;
  return '';
}

/* ---------- 聯賽 ---------- */
function leagueTable(w) {
  const L = C.league.current[w];
  const n = L.members.length;
  return `<div class="card">
    <div class="card-h"><h3>${nm(w)}：${TIERS[L.tier]}聯賽</h3><span class="sub small">本週剩 ${C.league.daysLeft} 天</span></div>
    <ol class="league">${L.members.map((m, i) => {
      const zone = i < 3 && L.tier < TIERS.length - 1 ? 'up' : i >= n - 2 && L.tier > 0 ? 'down' : '';
      return `<li class="${zone} ${m.bot ? '' : 'you'}"><span class="rk">${i + 1}</span><span>${m.bot ? esc(m.name) : nm(m.name)}</span><span class="sc">${star} ${m.score}</span></li>`;
    }).join('')}</ol>
    <p class="sub small">前三名升級（綠色）、最後兩名降級（紅色）。分數 = 本週拿到的星星。</p>
  </div>`;
}
function viewLeague() {
  const same = C.league.current.a.tier === C.league.current.b.tier;
  const hist = C.league.history.slice(-6).reverse().map((h) => `<li>${h.monday.slice(5).replace('-', '/')} 那週：${nm('a')} 第 ${h.a} 名（${TIERS[h.tiers.a]}）・${nm('b')} 第 ${h.b} 名（${TIERS[h.tiers.b]}）</li>`).join('');
  return `<h1 class="page-h">每週聯賽</h1>
    <p class="sub">每週一重新開始。其他 8 位是虛擬同學，分數會跟著你們的平常表現調整，努力一點就追得上。</p>
    <div class="cols"><div class="col-a">${leagueTable(me)}</div>
    <div class="col-b">${same ? '' : leagueTable(other(me))}
      <div class="card"><h3>升降級</h3><p class="sub small">${TIERS.join(' → ')}</p>${hist ? `<ul class="plain">${hist}</ul>` : '<p class="sub small">第一週還沒結束，週一會結算。</p>'}</div>
    </div></div>`;
}

/* ---------- 計畫與模考 ---------- */
function viewPlan() {
  const st = settings();
  const d = today();
  const ex = examFor(d);
  const cur = phaseFor(d);
  const phases = PHASES.filter((p) => p.from <= (st.exam2 || st.exam) || p === cur).map((p) => `<div class="chap ${p === cur ? 'on' : p.to < d ? 'past' : ''}"><div class="card-h"><b>${esc(p.t)}</b><span class="sub small">${p.from.slice(5).replace('-', '/')}–${p.to.slice(5).replace('-', '/')}</span></div><p class="sub small">${esc(p.d)}</p></div>`).join('');
  const wd = ['日', '一', '二', '三', '四', '五', '六'];
  const mon = mondayOf(d);
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i));
  const cell = (w, day) => { const t = tasksFor(w, day); return t.main ? `<b>${esc(t.main.title)}</b><br>${esc(t.main.text)}` : '休息'; };
  const sched = `<table class="tbl"><thead><tr><th></th>${PEOPLE.map((w) => `<th>${nm(w)}</th>`).join('')}</tr></thead><tbody>
    ${week.map((day) => `<tr class="${day === d ? 'on' : ''}"><th>週${wd[dow(day)]}</th>${PEOPLE.map((w) => `<td>${cell(w, day)}</td>`).join('')}</tr>`).join('')}
  </tbody></table>`;
  const upcoming = SPECIAL.filter((s) => s.to >= d).map((s) => `<li><b>${esc(s.t)}</b>（${s.from.slice(5).replace('-', '/')}–${s.to.slice(5).replace('-', '/')}）${esc(s.d)}</li>`).join('');
  const sets = C.sets.slice().sort((a, b) => b.date.localeCompare(a.date));
  const v = (m, k) => (m.parts[k] !== undefined ? m.parts[k] : '—');
  const mockRows = sets.map((m) => `<tr><td>${m.date.slice(5).replace('-', '/')}</td><td>${nm(m.who)}</td>${SUBJECTS.map(([k]) => `<td>${v(m, k)}</td>`).join('')}<td><b>${m.complete ? m.overall : '未填完'}</b></td></tr>`).join('');
  const open = C.sets.filter((m) => m.who === me && !m.complete);
  const target = ui.drafts['mock-set'] || (open[0] ? open[0].set : 'new');
  const openSet = open.find((m) => m.set === target);
  const inp = (k, lab) => {
    const done = openSet && openSet.parts[k] !== undefined;
    return `<label class="mini"><span>${lab}</span>${done ? `<input value="${openSet.parts[k]}" disabled>` : `<input type="number" min="0" max="9" step="0.5" data-draft="mock-${k}" value="${esc(ui.drafts['mock-' + k] || '')}">`}</label>`;
  };
  return `<h1 class="page-h">計畫與模考</h1>
    <p class="sub">${ex ? `考試 ${ex.replace(/-/g, '/')}，還有 ${daysBetween(d, ex)} 天。` : '考完了！'}每科最低分目標：${nm('a')} ${st.targets.a}・${nm('b')} ${st.targets.b}</p>
    <div class="cols">
      <div class="col-a">
        <div class="card"><h3>這週的課表${cur ? `（${esc(cur.t)}）` : ''}</h3><p class="sub small">程度不同所以內容不同，但完成拿的星星一樣。口說要錄音才算完成；寫作貼上內容 +${STARS.proof}。</p>${sched}</div>
        <div class="card"><h3>階段</h3><p class="sub small">課表會依日期自動換。</p>${phases}</div>
      </div>
      <div class="col-b">
        <div class="card"><h3>記模考成績</h3>
          <p class="sub small">可以分次填，同一套四科都填了才算總分，並拿 ${STARS.mock} 顆星星。分數 0–9，可以有 .5。</p>
          ${open.length ? `<label class="lbl">要填哪一套？</label><select data-draft="mock-set" data-rerender="1">${open.map((m) => `<option value="${esc(m.set)}" ${target === m.set ? 'selected' : ''}>${m.date.slice(5).replace('-', '/')} 那套（還沒填完）</option>`).join('')}<option value="new" ${target === 'new' ? 'selected' : ''}>新的一套</option></select>` : ''}
          <div class="row wrap">${SUBJECTS.map(([k, n]) => inp(k, n)).join('')}</div>
          <button class="btn primary" data-act="saveMock" data-set="${esc(target)}">記錄 ${nm(me)} 的成績</button>
        </div>
        ${weakCard()}
        <div class="card"><h3>模考紀錄</h3>
          ${mockRows ? `<table class="tbl"><thead><tr><th>日期</th><th>誰</th>${['聽', '讀', '寫', '說'].map((n) => `<th>${n}</th>`).join('')}<th>總分</th></tr></thead><tbody>${mockRows}</tbody></table>` : '<p class="sub small">還沒有模考紀錄。摸底週的週六（12/26）兩人各做一套。</p>'}
        </div>
        <div class="card"><h3>各自的重點</h3>${PEOPLE.map((w) => `<p><b>${nm(w)}</b>：${esc(DIVISION[w])}</p>`).join('')}</div>
        ${upcoming ? `<div class="card"><h3>特別週</h3><ul class="plain">${upcoming}</ul></div>` : ''}
      </div>
    </div>`;
}

/* ---------- 獎勵 ---------- */
function viewRewards() {
  const st = settings();
  const w = C.week;
  const red = (k) => !!S.redeems?.[k]?.done;
  const weekRows = WEEK_GOAL_STEPS.map((n, i) => {
    const k = `week_${w.monday}_${i}`;
    const ok = w.count >= n;
    return `<div class="rrow ${ok ? 'ok' : ''}"><span>${n} 次</span><b>${esc(st.weekRewards[i])}</b>
      ${ok ? `<button class="btn ${red(k) ? '' : 'primary'}" data-act="redeem" data-k="${k}">${red(k) ? '已兌現 ✓' : '兌現'}</button>` : `<span class="sub small">還差 ${n - w.count}</span>`}</div>`;
  }).join('');
  const roomRows = ROOMS.map((r, i) => {
    const k = `room_${i}`;
    const ok = C.house.roomsDone > i;
    return `<div class="rrow ${ok ? 'ok' : ''}"><span>${esc(r.n)}完工</span><b>${esc(st.roomRewards[i])}</b>
      ${ok ? `<button class="btn ${red(k) ? '' : 'primary'}" data-act="redeem" data-k="${k}">${red(k) ? '已兌現 ✓' : '兌現'}</button>` : '<span class="sub small">🔒</span>'}</div>`;
  }).join('');
  const notes = Object.entries(S.notes || {}).filter(([id]) => !id.startsWith('goal_') && !id.startsWith('report_')).map(([, n]) => n).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 20);
  const goals = PEOPLE.filter((p) => S.notes?.[`goal_${p}`]).map((p) => `<p><b>${nm(p)}的目標</b>：${esc(S.notes[`goal_${p}`].text)}</p>`).join('');
  return `<h1 class="page-h">獎勵</h1>
    <div class="cols">
      <div class="col-a">
        <div class="card"><h3>本週合作目標（${w.count}/${WEEK_GOAL_STEPS[2]}）</h3>
          <p class="sub small">兩人每完成一天兩項任務算 1 次，一週兩人合計。週一重新計算。</p>
          <div class="bar"><i style="width:${Math.min(100, w.count / WEEK_GOAL_STEPS[2] * 100)}%"></i></div>${weekRows}</div>
        <div class="card"><h3>完工大獎</h3>${roomRows}<p class="sub small">獎勵內容可以在「資源與設定」改。</p></div>
      </div>
      <div class="col-b">
        <div class="card"><h3>星星怎麼拿</h3><ul class="plain">
          <li>今天兩項都完成 ${STARS.both} 顆，只完成一項 ${STARS.one} 顆</li>
          <li>兩人同一天都完成，各再加 ${STARS.couple} 顆</li>
          <li>寫作日貼上寫的內容，每天 +${STARS.proof}（口說要錄音才算完成）</li>
          <li>一套模考四科成績都填完 +${STARS.mock}</li>
          <li>大約每 ${STARS.chestEvery} 次打卡開到一個驚喜寶箱 +${STARS.chest}</li>
          <li>連續 ${STREAK_CHESTS.join('、')} 天各開一個大寶箱 +${STARS.bigChest}</li>
          <li>文法挑戰每天第一次完成 +${STARS.drill}</li>
          <li>斷掉後回來的第一天，星星加倍</li></ul>
          <p class="sub small">目前共賺 ${star}${C.earned}（${nm('a')} ${C.totals.a}・${nm('b')} ${C.totals.b}），花掉 ${C.spent}，剩 ${C.balance}。</p></div>
        <div class="card"><h3>寫給對方</h3>${goals}
          <textarea data-draft="note" rows="2" placeholder="給 ${esc(settings().names[other(me)])} 的一句話">${esc(ui.drafts.note || '')}</textarea>
          <div class="row end"><button class="btn primary" data-act="saveNote">送出</button></div>
          ${notes.map((n) => `<div class="msg"><b>${nm(n.who)}</b> <span class="sub small">${esc((n.date || '').slice(5).replace('-', '/'))}</span><div>${esc(n.text)}</div></div>`).join('')}
        </div>
      </div>
    </div>`;
}

/* ---------- 資源與設定 ---------- */
const RESOURCES = [
  ['劍橋雅思真題（Cambridge IELTS 書）', '主要練習教材，聽讀寫都從這裡出題', ''],
  ['British Council：Take IELTS 免費練習', '官方免費題目與電腦考說明', 'https://takeielts.britishcouncil.org/take-ielts/prepare'],
  ['IDP：電腦考模擬介面', '考前熟悉電腦考畫面', 'https://ielts.idp.com/prepare'],
  ['IELTS Liz', '各題型技巧、寫作範文', 'https://ieltsliz.com/'],
  ['BBC Learning English：6 Minute English', '通勤聽力、補單字', 'https://www.bbc.co.uk/learningenglish/english/features/6-minute-english'],
  ['雅思哥 App', '口說最新題季（1–4 月新題）', '']
];
function viewSettings() {
  const st = settings();
  const recent = Object.values(S.logs || {}).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 30);
  const kindName = { vocab: '單字', main: '主練習', custom: '自訂', mock: '模考', onboard: '寫下目標' };
  const f = (k, v) => esc(ui.drafts[k] ?? v);
  return `<h1 class="page-h">資源與設定</h1>
    <div class="cols">
      <div class="col-a">
        <div class="card"><h3>免費資源</h3><ul class="plain">${RESOURCES.map(([t, d, u]) => `<li>${u ? `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>` : `<b>${esc(t)}</b>`}：${esc(d)}</li>`).join('')}</ul></div>
        <div class="card"><h3>給 Claude 的指令</h3><p class="sub small">這個 App 沒有接 AI。寫作和口說請複製指令，貼到 Claude 再加上你的內容。</p>
          <div class="row wrap"><button class="btn" data-act="copy" data-k="write">複製寫作批改指令</button><button class="btn" data-act="copy" data-k="speak">複製口說模擬指令</button></div></div>
        <div class="card"><h3>最近紀錄</h3><p class="sub small">記錯了可以刪掉，星星會自動重算。</p>
          <ul class="logs">${recent.map((l) => `<li><span>${l.date.slice(5).replace('-', '/')} ${nm(l.who)}・${kindName[l.kind] || l.kind}${l.skill ? '・' + esc(SKILLS[l.skill] || '') : ''}${l.note ? '：' + esc(l.note).slice(0, 40) : ''}</span>${l.kind === 'onboard' ? '' : `<button class="link danger" data-act="delLog" data-id="${esc(l.id)}">刪除</button>`}</li>`).join('') || '<li class="sub">還沒有紀錄</li>'}</ul></div>
      </div>
      <div class="col-b">
        <div class="card"><h3>你們的家</h3>
          ${FIXED ? `<p class="sub small">這個頁面就是你們兩個人的家，分享給對方（權限選可以編輯）就會同步。</p>` : `<p>房間代碼：<b class="code">${esc(code)}</b> <button class="link" data-act="copyCode">複製</button></p>
          <p class="sub small">另一個人在他的電腦打開這頁，輸入這組代碼就會看到同一個家。${info.mode === 'cloud' ? '' : '（要先加好 Firebase 規則才會同步）'}</p>
          `}
          <p>現在是 <b>${nm(me)}</b> 在用這台電腦。<button class="link" data-act="switchMe" data-w="${other(me)}">換成 ${nm(other(me))}</button></p>
          ${FIXED ? '' : '<button class="link" data-act="leaveRoom">換一個房間代碼</button>'}</div>
        <div class="card"><h3>名字、目標、考試日</h3>
          ${PEOPLE.map((w) => `<div class="row wrap"><label class="mini wide"><span>暱稱</span><input data-draft="set-name-${w}" value="${f('set-name-' + w, st.names[w])}"></label><label class="mini"><span>每科最低分</span><input type="number" step="0.5" min="4" max="9" data-draft="set-target-${w}" value="${f('set-target-' + w, st.targets[w])}"></label></div>`).join('')}
          <div class="row wrap"><label class="mini wide"><span>考試日</span><input type="date" data-draft="set-exam" value="${f('set-exam', st.exam)}"></label>
          <label class="mini wide"><span>第二次考試（選填）</span><input type="date" data-draft="set-exam2" value="${f('set-exam2', st.exam2 || '')}"></label></div>
          <h4>每週合作目標的獎勵（${WEEK_GOAL_STEPS.join(' / ')} 次）</h4>
          ${st.weekRewards.map((r, i) => `<input class="full" data-draft="set-week-${i}" value="${f('set-week-' + i, r)}">`).join('')}
          <h4>每間房完工的大獎</h4>
          ${st.roomRewards.map((r, i) => `<input class="full" data-draft="set-room-${i}" value="${f('set-room-' + i, r)}">`).join('')}
          <div class="row end"><button class="btn primary" data-act="saveSettings">儲存設定</button></div></div>
      </div>
    </div>`;
}


/* ======================================================================
   總覽：每天、每週、每月、階段目標放在同一頁
   ====================================================================== */
function timelineSVG(d) {
  const st = settings();
  const start = PHASES[0].from, end = st.exam2 && d > st.exam ? st.exam2 : st.exam;
  const span = Math.max(1, daysBetween(start, end));
  const x = (day) => Math.max(0, Math.min(100, daysBetween(start, day) / span * 100));
  const cols = ['#ffd3e0', '#ffe3a3', '#c3ecdf', '#c9b6ef', '#ffcabf', '#dcdad5'];
  const segs = PHASES.filter((p) => p.from <= end).map((p, i) => {
    const a = x(p.from), b = x(p.to < end ? addDays(p.to, 1) : end);
    return `<div class="seg" style="left:${a}%;width:${Math.max(0, b - a)}%;background:${cols[i % cols.length]}" title="${esc(p.t)}"><span>${esc(p.t)}</span></div>`;
  }).join('');
  return `<div class="timeline" aria-label="從 ${start} 到考試的階段">${segs}<div class="now" style="left:${x(d)}%"><span>今天</span></div><div class="flag" style="left:100%"><span>考試</span></div></div>`;
}

function subjectBars(w) {
  const tgt = settings().targets[w];
  const lt = C.latest[w];
  return SUBJECTS.map(([k, n]) => {
    const v = lt[k];
    const pct = v === undefined ? 0 : Math.min(100, (v / 9) * 100);
    const ok = v !== undefined && v >= tgt;
    return `<div class="sbar"><span class="sn">${n}</span><div class="track"><i class="${ok ? 'ok' : ''}" style="width:${pct}%"></i><b class="tg" style="left:${tgt / 9 * 100}%" title="目標 ${tgt}"></b></div><span class="sv">${v === undefined ? '—' : v}</span></div>`;
  }).join('');
}

function monthCalendar(d) {
  const first = d.slice(0, 8) + '01';
  const startPad = (dow(first) + 6) % 7;
  const days = [];
  for (let i = 0; i < 31; i++) { const x = addDays(first, i); if (x.slice(0, 7) !== d.slice(0, 7)) break; days.push(x); }
  const mockDays = new Set(PEOPLE.flatMap((w) => tasksForMonth(w, days)));
  const dot = (w, x) => {
    const s = C.status[w][x];
    const cls = s === 'done' ? 'on' : s === 'leave' ? 'leave' : s === 'miss' ? 'miss' : '';
    return `<i class="${cls}" title="${nm(w)}：${{ done: '完成', leave: '請假卡', miss: '沒完成', sun: '休息', pending: '進行中' }[s] || ''}"></i>`;
  };
  const cells = days.map((x) => `<div class="day ${x === d ? 'today' : ''} ${x > d ? 'future' : ''}"><span class="dn">${Number(x.slice(8))}</span>${mockDays.has(x) ? '<span class="mk">模考</span>' : ''}<span class="pd">${PEOPLE.map((w) => dot(w, x)).join('')}</span></div>`).join('');
  return `<div class="cal">${['一', '二', '三', '四', '五', '六', '日'].map((w) => `<div class="wd">${w}</div>`).join('')}${'<div></div>'.repeat(startPad)}${cells}</div>
    <p class="sub small">每格兩個點：左邊${nm('a')}、右邊${nm('b')}。綠色完成、黃色用了請假卡、紅色沒完成。</p>`;
}
function tasksForMonth(w, days) { return days.filter((x) => tasksFor(w, x).main?.mock); }

function viewOverview() {
  const st = settings();
  const d = today();
  const ex = examFor(d);
  const ph = phaseFor(d);
  const goals = ph ? PHASE_GOALS[ph.t] : null;
  const report = S.notes?.[`report_${mondayOf(d)}`];
  const lastReport = report || Object.entries(S.notes || {}).filter(([k]) => k.startsWith('report_')).sort().map(([, v]) => v).pop();
  const mon = mondayOf(d);
  const weekRows = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i)).map((x) => `<tr class="${x === d ? 'on' : ''}"><th>週${'日一二三四五六'[dow(x)]}</th>${PEOPLE.map((w) => { const t = tasksFor(w, x); return `<td>${t.main ? esc(t.main.title) : '休息'}</td>`; }).join('')}</tr>`).join('');
  return `<h1 class="page-h">總覽</h1>
    <p class="sub">${ex ? `距離考試 <b>${daysBetween(d, ex)}</b> 天` : '考完了！'}・現在是「${esc(ph?.t || '準備期')}」階段</p>
    <div class="card">${timelineSVG(d)}</div>
    <div class="cols">
      <div class="col-a">
        <div class="card"><h3>終點目標：每科都要過線</h3>
          <div class="two">${PEOPLE.map((w) => `<div><b>${nm(w)}</b>・每科 ${st.targets[w]}<div class="sbars">${subjectBars(w)}</div><p class="sub small">${weakText(w)}</p></div>`).join('')}</div>
          <p class="sub small">直線是目標，數字是最近一次模考的成績。</p></div>
        <div class="card"><h3>這個階段的目標${ph ? `（${esc(ph.t)}，到 ${ph.to.slice(5).replace('-', '/')}）` : ''}</h3>
          ${goals ? `<div class="two">${PEOPLE.map((w) => `<div><b>${nm(w)}</b><ul class="plain">${goals[w].map((g) => `<li>${esc(g)}</li>`).join('')}</ul></div>`).join('')}</div>` : '<p class="sub">12/21 摸底週開始。</p>'}</div>
        <div class="card"><h3>這個月</h3>${monthCalendar(d)}</div>
      </div>
      <div class="col-b">
        ${reportCard(lastReport, !!report)}
        <div class="card"><h3>這週</h3><table class="tbl"><tbody>${weekRows}</tbody></table>
          <p class="sub small">本週合作目標 ${C.week.count}/${WEEK_GOAL_STEPS[2]}・每天固定：拼字 15 分鐘＋上面的主練習</p></div>
        <div class="card"><h3>今天</h3>${PEOPLE.map((w) => { const it = C.items(w, d); const sp = spellSecToday(w); return `<p><b>${nm(w)}</b>：${it.both ? '今天完成 ✓' : `完成 ${it.count}/2`}・拼字 ${Math.floor(sp / 60)}/15 分</p>`; }).join('')}
          <a class="btn primary" href="#today">去今日任務</a></div>
      </div>
    </div>`;
}

function reportCard(r, isThisWeek) {
  const can = ai.ok;
  return `<div class="card report">
    <div class="card-h"><h3>Claude 週報</h3>${can ? `<button class="btn ${r && isThisWeek ? '' : 'primary'}" data-act="makeReport" ${ui.busy.report ? 'disabled' : ''}>${ui.busy.report ? '寫報告中…' : r && isThisWeek ? '重寫本週' : '產生本週戰報'}</button>` : ''}</div>
    ${r ? `<p class="rt">${esc(r.title)}</p><p>${esc(r.story)}</p><p><b>本週 MVP：</b>${esc(r.mvp)}</p>
      <p><b>${nm('a')}下週重點：</b>${esc(r.focus?.a)}</p><p><b>${nm('b')}下週重點：</b>${esc(r.focus?.b)}</p>
      <p class="note"><b>雙人挑戰：</b>${esc(r.challenge)}</p><p class="sub small">${esc(r.week || '')} 的週報</p>`
      : `<p class="sub small">${can ? '按一下，Claude 會看你們這週的紀錄，寫一篇有梗的戰報，順便給兩人下週各一個重點。' : '這裡沒辦法用 AI，週報先跳過。'}</p>`}
  </div>`;
}

/* ======================================================================
   特訓：拼字、AI 寫作考官、AI 口說考官、文法挑戰
   ====================================================================== */
const ai = { ok: false, tts: null, dict: null };
getSample().then((s) => { ai.ok = !!s; render(); });
if (window.claude?.use) {
  window.claude.use('tts').then((t) => { ai.tts = t; }).catch(() => {});
  window.claude.use('dictation').then((d) => { ai.dict = d; if (d) wireDictation(d); render(); }).catch(() => {});
}
ui.busy = {};
ui.tab = 'spell';

function spellSecToday(w) { return S.words?.[w]?.daily?.[today()]?.sec || 0; }

function viewTrain() {
  const tabs = [['spell', '拼字特訓'], ['write', 'AI 寫作考官'], ['speak', 'AI 口說考官'], ['drill', '文法挑戰']];
  const body = { spell: trainSpell, write: trainWrite, speak: trainSpeak, drill: trainDrill }[ui.tab]();
  return `<h1 class="page-h">特訓</h1>
    <div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${ui.tab === k}" class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-k="${k}">${t}</button>`).join('')}</div>
    ${body}`;
}

/* ---------- 拼字 ---------- */
let wordsSaving = Promise.resolve();
let wordsTimer = null;
function saveBookSoon(book) {
  ui.spell.dirty = book;
  clearTimeout(wordsTimer);
  wordsTimer = setTimeout(flushBook, 2500);
}
function flushBook() {
  clearTimeout(wordsTimer);
  const book = ui.spell?.dirty;
  if (!book) return wordsSaving;
  ui.spell.dirty = null;
  wordsSaving = wordsSaving.then(() => store.put('words', me, clean(book)));
  return wordsSaving;
}
window.addEventListener('pagehide', () => flushBook());

function spellBook() { return ui.spell?.book || bookOf(S, me); }

function trainSpell() {
  const sp = ui.spell;
  const book = spellBook();
  const sec = book.daily[today()]?.sec || 0;
  const done = C.items(me, today()).vocab;
  const bar = `<div class="card-h"><b>今天 ${Math.floor(sec / 60)} / 15 分鐘</b><span class="sub small">${done ? '今天單字任務已完成 ✓' : '練滿 15 分鐘自動打勾'}</span></div><div class="bar"><i style="width:${Math.min(100, sec / GOAL_SEC * 100)}%"></i></div>`;
  const wl = wrongList(book);
  if (!sp || !sp.card) {
    const dueN = dueWrong(book, today()).length;
    const learned = Object.keys(book.items).length;
    const other = other_(me);
    return `<div class="cols"><div class="col-a">
      <div class="card">${bar}
        <h3 class="top-gap">看中文，打出英文</h3>
        <p class="sub">電腦考沒有拼字檢查，漏一個字母就丟分。先複習錯字本（${dueN} 個到期），再學新字。打錯會標出漏掉的字母，要再打對一次才能繼續。</p>
        <div class="row wrap">
          <button class="btn primary big" data-act="spellStart" data-set="all">開始（先錯字、再新字）</button>
        </div>
        <details class="top-gap"><summary>只練某一類</summary><div class="opts">${Object.entries(WORD_SETS).map(([k, n]) => `<button class="opt" data-act="spellStart" data-set="${k}">${n}</button>`).join('')}</div></details>
        <p class="sub small top-gap">已練過 ${learned}/${WORD_TOTAL} 個內建字${sp?.summary ? `・剛剛這輪：${sp.summary}` : ''}</p>
      </div></div>
      <div class="col-b">
        <div class="card"><h3>今天誰拼得多？</h3>${PEOPLE.map((w) => { const d = S.words?.[w]?.daily?.[today()]; return `<p><b>${nm(w)}</b>：${Math.floor((d?.sec || 0) / 60)} 分鐘・答對 ${d?.ok || 0}/${d?.n || 0}</p>`; }).join('')}
          <p class="sub small">${nm(other)}也在練的話，這裡會即時更新。</p></div>
        <div class="card"><h3>${nm(me)}的錯字本（${wl.length}）</h3>
          ${wl.length ? `<ul class="wlist">${wl.slice(0, 40).map(([en, v]) => `<li><b>${esc(en)}</b><span class="sub small">${esc(v.zh)}・錯 ${v.wrong} 次${v.set === 'own' ? '・作文' : ''}</span></li>`).join('')}</ul>` : '<p class="sub small">還沒有錯字。打錯的字、AI 批改抓到的拼字錯誤都會自動進來。</p>'}
          <div class="row"><input data-draft="ownword" placeholder="自己加字，例如 environment" autocomplete="off" spellcheck="false"><input data-draft="ownzh" placeholder="中文" autocomplete="off"><button class="btn" data-act="addOwnWord">加入</button></div>
        </div>
      </div></div>`;
  }
  const c = sp.card;
  const hint = c.en.split('').map((ch, i) => (ch === ' ' ? '&nbsp;&nbsp;' : i === 0 && sp.hint ? esc(ch) : '_')).join(' ');
  let fb = '';
  if (sp.phase === 'wrong') fb = `<div class="fb bad"><div>正確是 <b>${esc(c.en)}</b></div><div class="diff">${diff(sp.last, c.en).map(([k, ch]) => `<span class="${k}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}</div><div class="sub small">紅色＝漏掉的字母，灰色刪除線＝多打的。再打一次正確的拼法。</div></div>`;
  else if (sp.flash) fb = `<div class="fb good">${esc(sp.flash)}</div>`;
  return `<div class="card spell">
    ${bar}
    <div class="sp-top"><span class="chip">${esc(setName(c.set))}${c.isNew ? '・新字' : '・複習'}</span><span class="sub small">剩 ${sp.queue.length - sp.idx} 題・連對 ${sp.combo}（最高 ${sp.best}）</span></div>
    <div class="zh">${esc(c.zh)}</div>
    <div class="hint" aria-label="提示：${c.en.length} 個字元">${hint}</div>
    ${fb}
    <div class="row"><input id="spellInput" class="sp-in" data-draft="spell" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${sp.phase === 'wrong' ? '再打一次' : '打出英文，按 Enter'}" value="${esc(ui.drafts.spell || '')}"><button class="btn primary" data-act="spellSubmit">送出</button></div>
    <div class="row between top-gap"><span>${ai.tts ? `<button class="link" data-act="spellSay">聽發音</button>　` : ''}<button class="link" data-act="spellHint">看第一個字母</button>　<button class="link" data-act="spellSkip">跳過（算錯）</button></span><button class="btn" data-act="spellStop">先練到這</button></div>
  </div>`;
}
const other_ = (w) => other(w);

function nextCard() {
  const sp = ui.spell;
  sp.idx++;
  sp.hint = false;
  sp.card = sp.queue[sp.idx] || null;
  sp.phase = 'ask';
  ui.drafts.spell = '';
  if (!sp.card) finishSpell('這一輪的字都練完了！');
}
function finishSpell(msg) {
  const sp = ui.spell;
  if (!sp) return;
  sp.summary = `答對 ${sp.ok}/${sp.n}`;
  sp.card = null;
  flushBook();
  if (msg) toast(msg);
}
function tickSpell() {
  // 只算真的在打字的時間：兩次按鍵間隔超過 20 秒，只算 20 秒
  const sp = ui.spell;
  if (!sp?.card) return;
  const now = Date.now();
  const gap = Math.min(20, (now - (sp.lastKey || now)) / 1000);
  sp.lastKey = now;
  const day = (sp.book.daily[today()] ||= { sec: 0, n: 0, ok: 0, newCount: 0 });
  day.sec = Math.round((day.sec || 0) + gap);
  if (day.sec >= GOAL_SEC && !sp.logged && !C.items(me, today()).vocab) {
    sp.logged = true;
    flushBook();
    addLog('vocab', { note: '拼字特訓 15 分鐘', spell: true });
  }
}
function focusSpell() { setTimeout(() => document.getElementById('spellInput')?.focus(), 0); }

/* ---------- AI 寫作考官 ---------- */
function bandPill(v, label) { return `<span class="band"><small>${label}</small>${v ?? '—'}</span>`; }
function writeHistory(w) {
  return Object.values(S.logs || {}).filter((l) => l.who === w && l.feedback && l.skill === 'write').sort((a, b) => (a.ts || 0) - (b.ts || 0));
}
function spark(vals) {
  if (vals.length < 2) return '';
  const W = 160, H = 40, lo = 4, hi = 9;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * W},${H - ((v - lo) / (hi - lo)) * H}`).join(' ');
  return `<svg viewBox="-4 -4 ${W + 8} ${H + 8}" class="spark" aria-label="寫作估分走勢：${vals.join('、')}"><polyline points="${pts}" fill="none" stroke="#c42a62" stroke-width="3" stroke-linecap="round"/></svg>`;
}
function feedbackHTML(f, kind) {
  if (!f) return '';
  if (f.error) return `<div class="fb bad">${esc(f.error)}</div>`;
  const bands = kind === 'write'
    ? bandPill(f.bands?.TA, '任務') + bandPill(f.bands?.CC, '連貫') + bandPill(f.bands?.LR, '詞彙') + bandPill(f.bands?.GRA, '文法')
    : bandPill(f.bands?.FC, '流暢') + bandPill(f.bands?.LR, '詞彙') + bandPill(f.bands?.GRA, '文法');
  const overall = kind === 'write' ? f.overall : f.band;
  return `<div class="feedback">
    <div class="bands"><span class="band big"><small>估分</small>${overall ?? '—'}</span>${bands}</div>
    ${f.note ? `<p><b>${esc(f.note)}</b></p>` : ''}${f.praise ? `<p class="ok-line">👍 ${esc(f.praise)}</p>` : ''}
    ${(f.top3 || f.fixes || []).length ? `<h4>${kind === 'write' ? '最影響分數的地方' : '可以說得更好的句子'}</h4><ol class="plain">${(f.top3 || f.fixes).map((x) => `<li>${esc(x.issue || x.why || '')}<br><span class="was">${esc(x.example || x.said || '')}</span> → <span class="now">${esc(x.fix || x.better || '')}</span></li>`).join('')}</ol>` : ''}
    ${f.misspellings?.length ? `<h4>拼錯的字（已加入錯字本）</h4><p>${f.misspellings.map((m) => `<span class="was">${esc(m.wrong)}</span> → <b>${esc(m.right)}</b>`).join('、')}</p>` : ''}
    ${f.extend ? `<h4>怎麼延伸</h4><p>${esc(f.extend)}</p>` : ''}
    ${f.better || f.model ? `<details><summary>${kind === 'write' ? '看高分改寫' : '看高分示範答案'}</summary><p class="model">${esc(f.better || f.model)}</p></details>` : ''}
    ${f.words?.length ? `<p class="sub small">好用的字：${f.words.map(esc).join('、')}</p>` : ''}
  </div>`;
}
function trainWrite() {
  const t = tasksFor(me, today()).main;
  const isWriteDay = t?.skill === 'write' && !C.items(me, today()).main;
  const hist = writeHistory(me);
  const last = ui.writeResult;
  return `<div class="cols"><div class="col-a">${last ? `<div class="card">${feedbackHTML(last, 'write')}</div>` : ''}<div class="card">
      <h3>${last ? '再批改一篇' : '貼上作文，AI 考官打分數'}</h3>
      ${isWriteDay ? `<p class="note">今天的寫作任務：${esc(t.title)}——${esc(t.text)}。批改完會自動幫你打勾，並加 ${STARS.proof} 顆星。</p>` : ''}
      <label class="lbl">類型</label>
      <select data-draft="w-task">${['Task 2 大作文', 'Task 1 圖表題', '段落練習', '改寫／重寫'].map((x) => `<option ${ui.drafts['w-task'] === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <label class="lbl">題目（選填，有題目會批改得更準）</label>
      <textarea data-draft="w-q" rows="2">${esc(ui.drafts['w-q'] || '')}</textarea>
      <label class="lbl">你的作文 <span class="sub small">${wc(ui.drafts['w-essay'])} 個英文字</span></label>
      <textarea data-draft="w-essay" rows="10" spellcheck="false">${esc(ui.drafts['w-essay'] || '')}</textarea>
      <p class="sub small">建議在電腦考一樣的環境下寫：先關掉拼字檢查。</p>
      ${ai.ok ? `<button class="btn primary big" data-act="aiWrite" ${ui.busy.write ? 'disabled' : ''}>${ui.busy.write ? 'AI 考官批改中…（約 20–40 秒）' : '請 AI 考官批改'}</button>`
        : `<p class="sub">這裡沒辦法用 AI 考官。請複製指令貼到 Claude。</p><button class="btn" data-act="copy" data-k="write">複製批改指令</button>`}
    </div></div>
    <div class="col-b"><div class="card"><h3>寫作估分走勢</h3>
      ${PEOPLE.map((w) => { const h = writeHistory(w).map((l) => l.feedback.overall).filter((v) => typeof v === 'number'); return `<div class="trend"><b>${nm(w)}</b> ${h.length ? `最近 ${h[h.length - 1]}・共 ${h.length} 篇` : '還沒有批改紀錄'}${spark(h.slice(-12))}</div>`; }).join('')}
      <p class="sub small">目標：${nm('a')} ${settings().targets.a}、${nm('b')} ${settings().targets.b}</p></div>
      ${hist.length ? `<div class="card"><h3>${nm(me)}批改紀錄</h3><ul class="logs">${hist.slice(-8).reverse().map((l) => `<li><span>${l.date.slice(5).replace('-', '/')}・${esc(l.title || '寫作')}・估分 <b>${l.feedback.overall ?? '—'}</b></span><button class="link" data-act="showFb" data-id="${esc(l.id)}">看</button></li>`).join('')}</ul></div>` : ''}
    </div></div>`;
}
const wc = (s) => (String(s || '').trim().match(/[A-Za-z0-9'’-]+/g) || []).length;

/* ---------- AI 口說考官 ---------- */
function trainSpeak() {
  const t = tasksFor(me, today()).main;
  const isSpeakDay = t?.skill === 'speak' && !C.items(me, today()).main;
  const part = Number(ui.drafts['s-part'] || (t?.title?.match(/Part (\d)/)?.[1]) || 1);
  const q = ui.drafts['s-q'] || '';
  const timer = ui.speakTimer;
  const listening = ui.listening;
  return `<div class="cols"><div class="col-a">${ui.speakResult ? `<div class="card">${feedbackHTML(ui.speakResult, 'speak')}</div>` : ''}<div class="card">
      <h3>模擬口說：念題、作答、拿回饋</h3>
      ${isSpeakDay ? `<p class="note">今天的口說任務：${esc(t.title)}——${esc(t.text)}。${ai.dict ? '用麥克風作答就算錄音完成。' : '請用手機錄音，錄完勾「已錄音」。'}</p>` : ''}
      <div class="row wrap">${[1, 2, 3].map((p) => `<button class="opt ${part === p ? 'on' : ''}" data-act="sPart" data-k="${p}">Part ${p}</button>`).join('')}<button class="btn" data-act="sDraw">抽一題</button></div>
      <label class="lbl">題目（可以貼雅思哥的題目）</label>
      <textarea data-draft="s-q" rows="${part === 2 ? 4 : 2}">${esc(q)}</textarea>
      <div class="row wrap">
        ${ai.tts ? `<button class="btn" data-act="sSay" ${q ? '' : 'disabled'}>🔊 考官唸題</button>` : ''}
        ${part === 2 ? `<button class="btn" data-act="sTimer">${timer ? `${timer.label} ${fmt(timer.left)}` : '計時：準備 1 分＋說 2 分'}</button>` : ''}
      </div>
      <label class="lbl">你的回答 ${ai.dict ? '（按麥克風直接說，或自己打）' : '（說完把重點打下來，或手機語音輸入貼上）'}</label>
      <textarea data-draft="s-ans" rows="6" spellcheck="false">${esc(ui.drafts['s-ans'] || '')}</textarea>
      ${listening ? `<p class="live">🎙️ 聽你說…　<span>${esc(ui.partial || '')}</span></p>` : ''}
      <div class="row wrap">
        ${ai.dict ? `<button class="btn ${listening ? 'primary' : ''}" data-act="sMic">${listening ? '■ 說完了' : '🎙️ 開始說'}</button>` : ''}
        <label class="check"><input type="checkbox" data-draft="s-rec" ${ui.drafts['s-rec'] === 'on' || ui.usedMic ? 'checked' : ''}> 我已經錄音了</label>
      </div>
      ${ai.ok ? `<button class="btn primary big" data-act="aiSpeak" ${ui.busy.speak ? 'disabled' : ''}>${ui.busy.speak ? 'AI 考官聽你說的內容中…' : '請 AI 考官給回饋'}</button>`
        : `<button class="btn" data-act="copy" data-k="speak">複製口說模擬指令</button>`}
      ${isSpeakDay ? `<button class="link" data-act="sDone">只要打勾完成，不用回饋</button>` : ''}
    </div></div>
    <div class="col-b"><div class="card"><h3>小提醒</h3><ul class="plain">
      <li>Part 1：每題至少 3 句：回答＋原因＋例子</li><li>Part 2：用 1 分鐘寫關鍵字，說滿 2 分鐘</li><li>Part 3：先表態，再說原因、舉例、補另一面</li>
      <li>AI 只能看文字，不能評發音；發音請聽自己的錄音</li></ul></div></div></div>`;
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function wireDictation(d) {
  d.onPartial(({ text }) => { ui.partial = text; const el = document.querySelector('.live span'); if (el) el.textContent = text; });
  d.onFinal(({ text }) => {
    ui.drafts['s-ans'] = ((ui.drafts['s-ans'] || '') + ' ' + text).trim();
    ui.partial = '';
    ui.usedMic = true;
    const ta = document.querySelector('textarea[data-draft="s-ans"]');
    if (ta) ta.value = ui.drafts['s-ans'];
  });
  d.onState(({ state }) => { const was = ui.listening; ui.listening = state === 'listening'; if (was !== ui.listening) draw(); });
}

/* ---------- 文法挑戰 ---------- */
function trainDrill() {
  const dr = ui.drill;
  const doneToday = Object.values(S.logs || {}).some((l) => l.who === me && l.date === today() && l.kind === 'drill');
  const errs = recentGrammar(me);
  if (!dr) return `<div class="card"><h3>5 題文法挑戰</h3>
    <p class="sub">每題一個錯，把整句改對。AI 會依照${errs.length ? '你作文裡最常錯的文法' : '時態、冠詞、單複數這些常見錯誤'}出題。每天第一次完成 +${STARS.drill} 顆星星。${doneToday ? '（今天已完成，可以再練）' : ''}</p>
    ${errs.length ? `<p class="sub small">最近作文常錯：${errs.slice(0, 5).map(esc).join('、')}</p>` : ''}
    ${ai.ok ? `<button class="btn primary big" data-act="drillMake" ${ui.busy.drill ? 'disabled' : ''}>${ui.busy.drill ? '出題中…' : '開始挑戰'}</button>` : '<p class="sub">這裡沒辦法用 AI 出題。</p>'}
  </div>`;
  const items = dr.items.map((it, i) => {
    const r = dr.res[i];
    return `<div class="drill ${r ? (r.ok ? 'good' : 'bad') : ''}"><p><b>${i + 1}.</b> ${esc(it.wrong)}</p>
      ${r ? `<p>${r.ok ? '✓ 答對！' : `✗ 你的答案：${esc(r.ans)}`}</p><p><b>正確：</b>${esc(it.answer)}</p><p class="sub small">${esc(it.tag)}：${esc(it.rule)}</p>`
        : `<div class="row"><input data-draft="dr-${i}" value="${esc(ui.drafts['dr-' + i] || '')}" placeholder="把整句改對" spellcheck="false" autocomplete="off"><button class="btn" data-act="drillCheck" data-i="${i}">對答案</button></div>`}
    </div>`;
  }).join('');
  const n = Object.keys(dr.res).length, ok = Object.values(dr.res).filter((x) => x.ok).length;
  return `<div class="card"><div class="card-h"><h3>文法挑戰</h3><span class="sub small">${ok}/${n} 題答對</span></div>${items}
    ${n === dr.items.length ? `<div class="row end"><button class="btn primary" data-act="drillAgain">再來 5 題</button></div>` : ''}</div>`;
}
function recentGrammar(w) {
  const tags = {};
  for (const l of writeHistory(w).slice(-6)) for (const g of l.feedback.grammar || []) tags[g] = (tags[g] || 0) + 1;
  return Object.entries(tags).sort((a, b) => b[1] - a[1]).map(([g]) => g);
}
const normSent = (s) => String(s || '').toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- 彈窗與提示 ---------- */
function popupHTML() {
  const p = ui.popups[0];
  if (!p) return '';
  return `<div class="overlay" role="dialog" aria-modal="true" aria-labelledby="popTitle"><div class="pop">
    ${p.art || ''}<h2 id="popTitle">${p.title}</h2><p>${p.body}</p>
    ${p.note ? `<textarea data-draft="popnote" rows="2" placeholder="順便寫一句話給 ${esc(settings().names[other(me)])}（選填）">${esc(ui.drafts.popnote || '')}</textarea>` : ''}
    <button class="btn primary big" data-act="closePop">${p.ok || '好耶'}</button></div></div>`;
}
function popup(p) { ui.popups.push(p); render(); }
let toastTimer;
function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 2600);
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); toast('已複製'); }
  catch (e) { window.prompt('請手動複製：', s); }
}

/* ---------- 寫入紀錄 ---------- */
const clean = (o) => JSON.parse(JSON.stringify(o));
async function addLog(kind, extra = {}) {
  const d = today();
  const before = C;
  const id = `${d}_${me}_${kind}_${Math.random().toString(36).slice(2, 8)}`;
  const log = clean({ id, who: me, date: d, kind, ts: Date.now(), ...extra });
  await store.put('logs', id, log);
  const after = compute(S, d);
  // 慶祝：完成今天、兩人都完成、寶箱、連續大寶箱、回歸日
  if (!before.items(me, d).both && after.items(me, d).both) {
    const both = after.items(other(me), d).both;
    toast(both ? `兩人今天都完成了！各多 ${STARS.couple} 顆星星` : `今天完成！+${STARS.both} 顆星星`);
    if (after.dayStars[me][d]?.comeback) toast(`歡迎回來！今天星星加倍`);
  }
  if (after.chestFor(log)) popup({ title: '驚喜寶箱！', body: `打開寶箱拿到 <b>${STARS.chest} 顆星星</b>。`, note: true, art: chestArt() });
  for (const n of STREAK_CHESTS) {
    if (before.streak[me].best < n && after.streak[me].best >= n) popup({ title: `連續 ${n} 天大寶箱！`, body: `${nm(me)}連續 ${n} 天完成，拿到 <b>${STARS.bigChest} 顆星星</b>。`, note: true, art: chestArt(true) });
  }
  for (const w of WARDROBE) {
    if (!before.milestones[me][w.m] && after.milestones[me][w.m]) popup({ title: `解鎖新衣服：${w.n}`, body: `${MILESTONES[w.m]}！去衣櫃挑一件吧。`, ok: '好' });
  }
}
function chestArt(big) {
  const c = big ? '#ffc928' : '#e8417a';
  return `<svg viewBox="0 0 120 90" class="chest" aria-hidden="true"><rect x="20" y="40" width="80" height="44" rx="8" fill="${c}"/><path d="M20 44q0-26 40-26t40 26z" fill="${c}" opacity=".85"/><rect x="52" y="44" width="16" height="16" rx="3" fill="#fff"/><path d="M60 4v10M40 10l5 8M80 10l-5 8" stroke="#ffc928" stroke-width="4" stroke-linecap="round"/></svg>`;
}

/* ---------- 按鈕動作 ---------- */
const act = {
  newRoom() { setRoom(newRoomCode()); },
  joinRoom() {
    const c = cleanCode(document.getElementById('joinCode').value);
    if (c.length < 4) { toast('代碼好像不完整'); return; }
    setRoom(c);
  },
  leaveRoom() {
    if (!confirm('要換到另一個房間代碼嗎？目前這個家的資料不會刪掉，輸入原本的代碼就能回來。')) return;
    localStorage.removeItem(ROOM_KEY); location.reload();
  },
  copyCode() { copyText(code); },
  chooseMe(el) { me = el.dataset.w; localStorage.setItem(ME_KEY(code), me); render(); },
  switchMe(el) { me = el.dataset.w; localStorage.setItem(ME_KEY(code), me); ui.open = {}; ui.takeover = false; render(); toast(`現在是 ${settings().names[me]}`); },
  async saveGoal() {
    const t = (ui.drafts.goal || '').trim();
    if (!t) { toast('寫一句就好'); return; }
    await store.put('notes', `goal_${me}`, clean({ who: me, text: t, date: today(), ts: Date.now() }));
    await addLog('onboard');
    ui.drafts.goal = '';
    toast(`拿到 ${STARS.onboard} 顆星星！`);
  },
  async pick(el) {
    const slot = Number(el.dataset.slot), opt = Number(el.dataset.opt);
    const h = C.house;
    if (slot !== h.slot) return;
    if (C.balance < h.cost) { toast('星星不夠'); return; }
    const room = h.room;
    await store.put('picks', `${room}_${slot}`, { opt, who: me, ts: Date.now() });
    ui.takeover = false;
    const after = compute(S, today());
    if (el.dataset.first === '2') popup({ title: '地板鋪好了！', body: `兩個人的小窩越來越像家了。接下來每天完成「拼字＋一項主練習」拿星星，下一件傢具換${nm(other(me))}挑。`, ok: '開始今天的任務', art: '' });
    else if (el.dataset.first) popup({ title: '小窩亮起來了！', body: '兩個人終於笑了。接下來每天完成「單字＋一項主練習」拿星星，繼續把家裝好。', ok: '開始今天的任務', art: '' });
    else if (after.house.room > room) popup({ title: `${ROOMS[room].n}完工！`, body: `${esc(ROOMS[room].story)}<br>大獎：<b>${esc(settings().roomRewards[room])}</b>（到「獎勵」按兌現）`, ok: '太棒了' });
    else toast('擺好了！');
  },
  async outfit(el) {
    const k = el.dataset.k;
    if (el.dataset.opt === '') await store.remove('outfits', `${me}_${k}`);
    else await store.put('outfits', `${me}_${k}`, { opt: Number(el.dataset.opt), ts: Date.now() });
  },
  takeover() { ui.takeover = true; render(); },
  toggle(el) { ui.open[el.dataset.k] = !ui.open[el.dataset.k]; render(); },
  async done(el) { await addLog(el.dataset.k); },
  async undo(el) {
    const k = el.dataset.k, d = today();
    const kinds = k === 'vocab' ? ['vocab'] : ['main', 'custom'];
    for (const l of Object.values(S.logs || {})) if (l.who === me && l.date === d && kinds.includes(l.kind)) await store.remove('logs', l.id);
  },
  async saveMain() {
    const t = tasksFor(me, today()).main;
    if (!t) return;
    const recorded = ui.drafts['main-rec'] === 'on';
    if (t.record && !recorded) { toast('口說要錄音才算完成，錄完勾「我已經錄音了」'); return; }
    const proofText = t.proof ? (ui.drafts['main-proof'] || '').trim() : '';
    await addLog('main', {
      skill: t.skill, title: t.title, text: t.text, note: (ui.drafts['main-note'] || '').trim(),
      recorded: t.record ? true : undefined, proof: proofText.length >= 20, proofText: proofText || undefined
    });
    for (const k of ['main-note', 'main-proof', 'main-rec']) ui.drafts[k] = '';
    ui.open.main = false; render();
  },
  async saveCustom() {
    const note = (ui.drafts['custom-note'] || '').trim();
    if (!note) { toast('寫一下做了什麼'); return; }
    const skill = ui.drafts['custom-skill'] || 'listen';
    const recorded = ui.drafts['custom-rec'] === 'on';
    if (skill === 'speak' && !recorded) { toast('口說要錄音才算完成，錄完勾「我已經錄音了」'); return; }
    const proofText = skill === 'speak' ? '' : (ui.drafts['custom-proof'] || '').trim();
    await addLog('custom', { skill, title: SKILLS[skill], note, recorded: recorded || undefined, proof: proofText.length >= 20, proofText: proofText || undefined });
    for (const k of ['custom-note', 'custom-proof', 'custom-rec']) ui.drafts[k] = '';
    ui.open.custom = false; render();
  },
  async saveMock(el) {
    const set = el.dataset.set === 'new' || !el.dataset.set ? `m${Date.now().toString(36)}` : el.dataset.set;
    const m = {};
    for (const [k, n] of SUBJECTS) {
      const raw = ui.drafts['mock-' + k];
      if (raw === undefined || raw === null || raw === '') continue;
      const v = Number(raw);
      if (!(v >= 0 && v <= 9)) { toast(`${n}分數要在 0–9 之間`); return; }
      m[k] = Math.round(v * 2) / 2;
    }
    if (!Object.keys(m).length) { toast('至少填一科'); return; }
    await addLog('mock', { skill: 'mock', set, mock: m, note: SUBJECTS.filter(([k]) => m[k] !== undefined).map(([k, n]) => `${n} ${m[k]}`).join('、') });
    for (const [k] of SUBJECTS) ui.drafts['mock-' + k] = '';
    ui.drafts['mock-set'] = '';
    const done = C.sets.find((x) => x.who === me && x.set === set);
    toast(done?.complete ? `四科都填完了！總分 ${done.overall}，+${STARS.mock} 顆星星` : '記好了，其他科之後再填');
    render();
  },
  // ---------- 特訓 ----------
  tab(el) { ui.tab = el.dataset.k; if (ui.tab !== 'spell') flushBook(); draw(); if (ui.tab === 'spell') focusSpell(); },
  goTrain(el) { ui.tab = el.dataset.k; if (location.hash === '#train') draw(); else location.hash = '#train'; },
  spellStart(el) {
    const book = bookOf(S, me);
    const queue = buildQueue(book, today(), el.dataset.set);
    if (!queue.length) { toast('這一類的字今天都練完了，換一類或明天再來'); return; }
    ui.spell = { book, queue, idx: -1, combo: 0, best: 0, n: 0, ok: 0, lastKey: Date.now(), flash: '' };
    nextCard(); draw(); focusSpell();
  },
  spellSubmit() {
    const sp = ui.spell;
    if (!sp?.card) return;
    const ans = (ui.drafts.spell || '').trim();
    if (!ans) return;
    tickSpell();
    const c = sp.card;
    if (sp.phase === 'wrong') {
      if (sameWord(ans, c.en)) { sp.flash = '對了，記住這個拼法！'; nextCard(); }
      else { ui.drafts.spell = ''; toast('還差一點，對照紅色的字母再打一次'); }
    } else {
      const ok = sameWord(ans, c.en);
      grade(sp.book, c, ok, today());
      sp.n++;
      if (ok) {
        sp.ok++; sp.combo++; sp.best = Math.max(sp.best, sp.combo);
        sp.flash = sp.combo >= 3 ? `🔥 ${sp.combo} 連對！` : '✓ 答對！';
        nextCard();
      } else {
        sp.combo = 0; sp.phase = 'wrong'; sp.last = ans; sp.flash = '';
        ui.drafts.spell = '';
        sp.queue.splice(sp.idx + 5, 0, { ...c, isNew: false });
      }
      saveBookSoon(sp.book);
    }
    draw(); focusSpell();
  },
  spellSkip() {
    const sp = ui.spell; if (!sp?.card || sp.phase === 'wrong') return;
    grade(sp.book, sp.card, false, today()); sp.n++; sp.combo = 0; sp.phase = 'wrong'; sp.last = ''; sp.flash = '';
    sp.queue.splice(sp.idx + 5, 0, { ...sp.card, isNew: false });
    saveBookSoon(sp.book); draw(); focusSpell();
  },
  spellHint() { if (ui.spell?.card) { ui.spell.hint = true; draw(); focusSpell(); } },
  spellSay() { const c = ui.spell?.card; if (c && ai.tts) ai.tts.speak(c.en, { language: 'en' }).catch(() => {}); focusSpell(); },
  spellStop() { finishSpell(); draw(); },
  async addOwnWord() {
    const en = (ui.drafts.ownword || '').trim();
    if (!/^[A-Za-z][A-Za-z '’-]{1,40}$/.test(en)) { toast('請輸入英文單字'); return; }
    const book = ui.spell?.book || bookOf(S, me);
    if (!addOwn(book, en, (ui.drafts.ownzh || '').trim(), today())) { toast('錯字本裡已經有了'); return; }
    ui.drafts.ownword = ''; ui.drafts.ownzh = '';
    if (ui.spell) saveBookSoon(book); else await store.put('words', me, clean(book));
    toast('加進錯字本了'); draw();
  },
  async aiWrite() {
    const essay = (ui.drafts['w-essay'] || '').trim();
    if (wc(essay) < 30) { toast('至少寫 30 個字再批改'); return; }
    ui.busy.write = true; ui.writeResult = null; draw();
    try {
      const task = ui.drafts['w-task'] || 'Task 2 大作文';
      const question = (ui.drafts['w-q'] || '').trim();
      const f = await writingFeedback({ task, question, essay, target: settings().targets[me], level: LEVEL[me] });
      ui.writeResult = f;
      if (f?.misspellings?.length) {
        const book = ui.spell?.book || bookOf(S, me);
        let n = 0;
        for (const m of f.misspellings) if (m?.right && addOwn(book, m.right, m.zh, today())) n++;
        if (n) { if (ui.spell) saveBookSoon(book); else await store.put('words', me, clean(book)); }
      }
      const t = tasksFor(me, today()).main;
      const asMain = t?.skill === 'write' && !C.items(me, today()).main;
      await addLog(asMain ? 'main' : 'extra', {
        skill: 'write', title: asMain ? t.title : task, text: asMain ? t.text : '', note: `AI 估分 ${f?.overall ?? '—'}`,
        question, proof: true, proofText: essay, feedback: f
      });
      ui.drafts['w-essay'] = ''; ui.drafts['w-q'] = '';
    } catch (e) {
      ui.writeResult = { error: e?.code === 'rate_limited' ? 'AI 現在太忙，等一兩分鐘再試。作文還在框框裡。' : `批改失敗（${e?.message || e?.code || '請再試一次'}），作文還在框框裡。` };
    }
    ui.busy.write = false; draw();
  },
  showFb(el) {
    const l = S.logs?.[el.dataset.id];
    if (!l) return;
    if (l.skill === 'write') { ui.writeResult = l.feedback; ui.tab = 'write'; } else { ui.speakResult = l.feedback; ui.tab = 'speak'; }
    draw(); window.scrollTo(0, 0);
  },
  sPart(el) { ui.drafts['s-part'] = el.dataset.k; ui.drafts['s-q'] = ''; ui.speakResult = null; draw(); },
  sDraw() {
    const t = tasksFor(me, today()).main;
    const part = Number(ui.drafts['s-part'] || (t?.title?.match(/Part (\d)/)?.[1]) || 1);
    const bank = SPEAK_BANK[part];
    ui.drafts['s-part'] = String(part);
    ui.drafts['s-q'] = bank[Math.floor(Math.random() * bank.length)];
    ui.drafts['s-ans'] = ''; ui.speakResult = null; ui.usedMic = false;
    draw();
  },
  sSay() { const q = ui.drafts['s-q']; if (q && ai.tts) ai.tts.speak(q.replace(/\n/g, ' '), { language: 'en' }).catch(() => {}); },
  sTimer() {
    if (ui.speakTimer) { clearInterval(ui.speakTimer.h); ui.speakTimer = null; draw(); return; }
    const tm = { label: '準備', left: 60 };
    tm.h = setInterval(() => {
      tm.left--;
      if (tm.left <= 0 && tm.label === '準備') { tm.label = '開始說'; tm.left = 120; toast('準備時間到，開始說！'); if (ai.tts) ai.tts.speak('Please start speaking now.', { language: 'en' }).catch(() => {}); }
      else if (tm.left <= 0) { clearInterval(tm.h); ui.speakTimer = null; toast('兩分鐘到了！'); }
      const b = document.querySelector('[data-act="sTimer"]');
      if (b) b.textContent = ui.speakTimer ? `${tm.label} ${fmt(tm.left)}` : '計時：準備 1 分＋說 2 分';
    }, 1000);
    ui.speakTimer = tm; draw();
  },
  sMic() {
    const d = ai.dict; if (!d) return;
    if (ui.listening) { d.stop().catch(() => {}); return; }
    d.start().catch((e) => { if (e?.code === 'not_granted') { ai.dict = null; draw(); toast('沒有麥克風權限，改用打字或手機錄音'); } });
  },
  async aiSpeak() {
    const ans = (ui.drafts['s-ans'] || '').trim();
    const q = (ui.drafts['s-q'] || '').trim();
    if (!q) { toast('先抽一題或貼上題目'); return; }
    if (wc(ans) < 5) { toast('先說或打一些回答'); return; }
    const part = Number(ui.drafts['s-part'] || 1);
    ui.busy.speak = true; ui.speakResult = null; draw();
    try {
      const f = await speakingFeedback({ part, question: q, transcript: ans, target: settings().targets[me], level: LEVEL[me] });
      ui.speakResult = f;
      const t = tasksFor(me, today()).main;
      const rec = ui.usedMic || ui.drafts['s-rec'] === 'on';
      const asMain = t?.skill === 'speak' && rec && !C.items(me, today()).main;
      await addLog(asMain ? 'main' : 'extra', {
        skill: 'speak', title: asMain ? t.title : `口說 Part ${part}`, text: asMain ? t.text : '', recorded: rec || undefined,
        note: `AI 估分 ${f?.band ?? '—'}`, question: q, transcript: ans, feedback: f
      });
      if (t?.skill === 'speak' && !rec && !C.items(me, today()).main) toast('記得錄音並勾「我已經錄音了」，今天的口說才算完成');
      ui.drafts['s-ans'] = ''; ui.usedMic = false;
    } catch (e) {
      ui.speakResult = { error: e?.code === 'rate_limited' ? 'AI 現在太忙，等一兩分鐘再試。' : `回饋失敗（${e?.message || e?.code || '請再試一次'}）` };
    }
    ui.busy.speak = false; draw();
  },
  async sDone() {
    if (!(ui.usedMic || ui.drafts['s-rec'] === 'on')) { toast('錄完音再勾「我已經錄音了」'); return; }
    const t = tasksFor(me, today()).main;
    await addLog('main', { skill: 'speak', title: t.title, text: t.text, recorded: true, question: ui.drafts['s-q'] || undefined, transcript: (ui.drafts['s-ans'] || '').trim() || undefined });
    ui.drafts['s-rec'] = ''; draw();
  },
  async drillMake() {
    ui.busy.drill = true; draw();
    try {
      const f = await grammarDrill({ errors: recentGrammar(me), level: LEVEL[me] });
      const items = (f?.items || []).filter((x) => x?.wrong && x?.answer).slice(0, 5);
      if (!items.length) throw { message: '沒有拿到題目' };
      ui.drill = { items, res: {} };
      for (let i = 0; i < 5; i++) ui.drafts['dr-' + i] = '';
    } catch (e) { toast(e?.code === 'rate_limited' ? 'AI 現在太忙，等一下再試' : '出題失敗，請再試一次'); }
    ui.busy.drill = false; draw();
  },
  async drillCheck(el) {
    const dr = ui.drill; const i = Number(el.dataset.i);
    if (!dr || dr.res[i]) return;
    const ans = (ui.drafts['dr-' + i] || '').trim();
    if (!ans) { toast('先把句子改好再對答案'); return; }
    dr.res[i] = { ok: normSent(ans) === normSent(dr.items[i].answer), ans };
    draw();
    if (Object.keys(dr.res).length === dr.items.length) {
      const ok = Object.values(dr.res).filter((x) => x.ok).length;
      await addLog('drill', { note: `文法挑戰 ${ok}/${dr.items.length}`, tags: dr.items.filter((_, k) => !dr.res[k].ok).map((x) => x.tag) });
      toast(ok === dr.items.length ? '全對！太強了 🎉' : `答對 ${ok} 題，錯的看一下規則`);
    }
  },
  drillAgain() { ui.drill = null; act.drillMake(); },
  async makeReport() {
    ui.busy.report = true; draw();
    try {
      const mon = mondayOf(today());
      const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i)).filter((x) => x <= today());
      const st = settings();
      const stats = { week_start: mon, days_so_far: days.length, couple_goal: `${C.week.count}/${WEEK_GOAL_STEPS[2]}`, couple_streak: C.coupleStreak.current };
      for (const w of PEOPLE) {
        const logs = Object.values(S.logs || {}).filter((l) => l.who === w && days.includes(l.date));
        const sp = days.map((x) => S.words?.[w]?.daily?.[x]).filter(Boolean);
        const wf = logs.filter((l) => l.skill === 'write' && l.feedback?.overall).map((l) => l.feedback.overall);
        const sf = logs.filter((l) => l.skill === 'speak' && l.feedback?.band).map((l) => l.feedback.band);
        stats[st.names[w]] = {
          days_completed: days.filter((x) => C.items(w, x).both).length,
          stars: days.reduce((s, x) => s + (C.dayStars[w][x]?.sum || 0), 0),
          spelling_minutes: Math.round(sp.reduce((s, x) => s + (x.sec || 0), 0) / 60),
          spelling_accuracy: sp.reduce((s, x) => s + x.n, 0) ? `${Math.round(sp.reduce((s, x) => s + x.ok, 0) / sp.reduce((s, x) => s + x.n, 0) * 100)}%` : 'n/a',
          wrong_words_in_book: wrongList(bookOf(S, w)).length,
          writing_band_estimates: wf, speaking_band_estimates: sf,
          grammar_drills: logs.filter((l) => l.kind === 'drill').map((l) => l.note),
          latest_mock: C.latest[w], target_each_skill: st.targets[w], streak: C.streak[w].current,
          league_rank: C.league.current[w].rank
        };
      }
      const r = await weeklyReport({ names: st.names, stats });
      await store.put('notes', `report_${mon}`, clean({ ...r, week: `${mon.slice(5).replace('-', '/')} 那週`, who: me, ts: Date.now(), report: true }));
    } catch (e) { toast(e?.code === 'rate_limited' ? 'AI 現在太忙，等一下再試' : '週報產生失敗，請再試一次'); }
    ui.busy.report = false; draw();
  },
  async redeem(el) {
    const k = el.dataset.k;
    const cur = !!S.redeems?.[k]?.done;
    await store.put('redeems', k, { done: !cur, who: me, ts: Date.now() });
  },
  async saveNote() {
    const t = (ui.drafts.note || '').trim();
    if (!t) return;
    await store.put('notes', `n_${Date.now()}_${me}`, clean({ who: me, text: t, date: today(), ts: Date.now() }));
    ui.drafts.note = ''; render();
  },
  async delLog(el) {
    if (!confirm('確定刪除這筆紀錄？')) return;
    await store.remove('logs', el.dataset.id);
  },
  copy(el) { copyText(PROMPTS[el.dataset.k === 'speak' ? 'speak' : 'write']); },
  async saveSettings() {
    const st = settings();
    const g = (k, v) => (ui.drafts[k] ?? v);
    const num = (k, v) => { const n = Number(g(k, v)); return n >= 4 && n <= 9 ? n : v; };
    const out = {
      names: Object.fromEntries(PEOPLE.map((w) => [w, String(g('set-name-' + w, st.names[w])).trim().slice(0, 12) || st.names[w]])),
      targets: Object.fromEntries(PEOPLE.map((w) => [w, num('set-target-' + w, st.targets[w])])),
      exam: /^\d{4}-\d{2}-\d{2}$/.test(g('set-exam', st.exam)) ? g('set-exam', st.exam) : st.exam,
      exam2: /^\d{4}-\d{2}-\d{2}$/.test(g('set-exam2', st.exam2 || '')) ? g('set-exam2', st.exam2) : '',
      weekRewards: st.weekRewards.map((r, i) => String(g('set-week-' + i, r)).trim() || r),
      roomRewards: st.roomRewards.map((r, i) => String(g('set-room-' + i, r)).trim() || r)
    };
    await store.put('settings', 'main', out);
    for (const k of Object.keys(ui.drafts)) if (k.startsWith('set-')) delete ui.drafts[k];
    toast('設定已儲存');
    render();
  },
  async closePop() {
    const p = ui.popups.shift();
    const t = (ui.drafts.popnote || '').trim();
    if (p?.note && t) await store.put('notes', `n_${Date.now()}_${me}`, clean({ who: me, text: t, date: today(), ts: Date.now() }));
    ui.drafts.popnote = '';
    render();
  }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const f = act[el.dataset.act];
  if (f) { e.preventDefault(); f(el); }
});
const draftVal = (el) => (el.type === 'checkbox' ? (el.checked ? 'on' : '') : el.value);
document.addEventListener('input', (e) => {
  const k = e.target.dataset?.draft;
  if (k) ui.drafts[k] = draftVal(e.target);
});
document.addEventListener('change', (e) => {
  const k = e.target.dataset?.draft;
  if (!k) return;
  ui.drafts[k] = draftVal(e.target);
  if (e.target.dataset.rerender) { e.target.blur(); render(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.popups.length) act.closePop();
  if (e.target.id === 'spellInput') {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); act.spellSubmit(); } else tickSpell();
  }
  const k = e.target.dataset?.draft;
  if (e.key === 'Enter' && !e.isComposing && k && k.startsWith('dr-')) { e.preventDefault(); act.drillCheck({ dataset: { i: k.slice(3) } }); }
});

start();
