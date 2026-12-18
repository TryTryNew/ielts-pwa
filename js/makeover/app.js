// makeover/app.js：雅思大改造的畫面。
// 資料流向：store（存兩人做了什麼）→ rules.compute（算星星、連續、名次）→ 這裡畫出來。
import {
  DEFAULT_SETTINGS, PEOPLE, SLOTS, ROOMS, WARDROBE, MILESTONES, SKILLS, PHASES, SUBJECTS,
  DIVISION, PROMPTS, TIERS, WEEK_GOAL_STEPS, STARS, STREAK_CHESTS, LEAVE_PER_MONTH, SPECIAL
} from './data.js';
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
  if (!me || !goalDone || !C.house.painted) { $app.innerHTML = onboarding(); return; }
  const v = (location.hash || '#today').slice(1);
  const view = VIEWS.some((x) => x[0] === v) ? v : 'today';
  const body = {
    today: viewToday, home: viewHome, wardrobe: viewWardrobe, league: viewLeague,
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
      <b>${nm(w)}</b>${itemsDots(it.count)}<span class="sub small">${st}</span>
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
        : `<a class="btn" href="${VOCAB_URL}" target="_blank" rel="noopener">去單字卡</a><button class="btn primary" data-act="done" data-k="vocab">完成</button>`}
    </div>`;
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
      ${m.mock ? `<a class="btn primary" href="#plan">記成績</a>` : `<button class="btn primary" data-act="toggle" data-k="main">完成</button>`}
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
  const notes = Object.entries(S.notes || {}).filter(([id]) => !id.startsWith('goal_')).map(([, n]) => n).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 20);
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
    if (el.dataset.first) popup({ title: '小窩亮起來了！', body: '兩個人終於笑了。接下來每天完成「單字＋一項主練習」拿星星，繼續把家裝好。', ok: '開始今天的任務', art: '' });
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
});

start();
