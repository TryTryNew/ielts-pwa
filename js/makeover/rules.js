// makeover/rules.js：大改造的所有規則（純計算，不碰畫面、不碰資料庫）。
// 資料庫只存「做了什麼」（打卡紀錄、挑了哪件傢具），星星、連續天數、名次都由這裡即時算出來。
// 好處：之後改規則或數字，已經存的進度不會不見，只是重新算一次。
import {
  STARS, STREAK_CHESTS, LEAVE_PER_MONTH, ROOMS, SLOTS, WARDROBE, SCHEDULE, SPECIAL,
  PHASES, WEEK_ONE, VOCAB, SUBJECTS, WEEK_GOAL_STEPS, TIERS, BOTS, PEOPLE
} from './data.js';

/* ---------- 日期小工具（一律用本地時間，避免台灣早上變成昨天） ---------- */
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const dow = (s) => parse(s).getDay();
export const mondayOf = (s) => addDays(s, -((dow(s) + 6) % 7));
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const other = (w) => (w === 'a' ? 'b' : 'a');

// 固定的小雜湊：同一筆紀錄永遠得到同一個結果（寶箱、虛擬同學分數用）
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const specialFor = (date) => SPECIAL.find((s) => date >= s.from && date <= s.to) || null;

// 雅思總分：四科平均，.25 進到 .5、.75 進到下一個整數
export function overallBand(m) {
  const avg = (Number(m.L) + Number(m.R) + Number(m.W) + Number(m.S)) / 4;
  const f = Math.floor(avg), r = avg - f;
  return r < 0.25 ? f : r < 0.75 ? f + 0.5 : f + 1;
}

const TASK_KINDS = new Set(['vocab', 'main', 'custom', 'mock']);
const isChest = (log) => TASK_KINDS.has(log.kind) && hash(log.id) % STARS.chestEvery === 0;

/* ---------- 今天的任務 ---------- */
export const phaseFor = (date) => PHASES.find((p) => date >= p.from && date <= p.to) || null;
export const weekNo = (date) => Math.floor(daysBetween(WEEK_ONE, mondayOf(date)) / 7) + 1;

export function tasksFor(who, date) {
  const wd = dow(date);
  const ph = phaseFor(date);
  if (wd === 0) return { vocab: VOCAB, main: null, sunday: true, phase: ph };
  let m = SCHEDULE[wd][who];
  if (!Array.isArray(m)) m = Math.abs(weekNo(date)) % 2 === 1 ? m.odd : m.even;
  if (ph?.all) m = ph.all;
  else if (wd === 6 && ph?.sat) m = ph.sat;
  else if (wd === 1 && who === 'b' && ph?.bMon) m = ph.bMon;
  const [skill, title, base] = m;
  const text = skill === 'speak' && ph?.speakNote ? base + ph.speakNote : base;
  return {
    vocab: VOCAB, sunday: false, phase: ph,
    main: { skill, title, text, record: skill === 'speak', proof: skill === 'write', mock: skill === 'mock' }
  };
}

// 主練習算不算完成：口說要勾「已錄音」，模考有記任何一科就算
export const countsAsMain = (l) =>
  l.kind === 'mock' || ((l.kind === 'main' || l.kind === 'custom') && (l.skill !== 'speak' || !!l.recorded));

// 模考：同一套可以分好幾次填（set 相同），四科都填了才算總分、才給模考星星
export function mockSets(logs) {
  const sets = {};
  for (const l of logs) {
    if (l.kind !== 'mock' || !l.mock) continue;
    const k = `${l.who}|${l.set || l.id}`;
    const m = (sets[k] ||= { who: l.who, set: l.set || l.id, date: l.date, parts: {}, doneDate: null, doneLog: null });
    for (const [s] of SUBJECTS) {
      const v = l.mock[s];
      if (v !== undefined && v !== null && v !== '') m.parts[s] = Number(v);
    }
    if (!m.doneDate && SUBJECTS.every(([s]) => m.parts[s] !== undefined)) { m.doneDate = l.date; m.doneLog = l.id; }
  }
  return Object.values(sets).map((m) => ({ ...m, complete: !!m.doneDate, overall: m.doneDate ? overallBand(m.parts) : null }));
}

/* ---------- 主計算 ---------- */
// state = { logs: {id: log}, picks: {'房_格': {opt, who}}, outfits: {'a_top': {opt}}, redeems: {key: {done}} }
export function compute(state, today) {
  const logs = Object.values(state.logs || {}).sort((x, y) => (x.ts || 0) - (y.ts || 0));
  const byPerson = { a: {}, b: {} }; // who -> date -> [logs]
  for (const l of logs) {
    if (!byPerson[l.who]) continue;
    (byPerson[l.who][l.date] ||= []).push(l);
  }

  // 每人每天：兩項完成了幾項
  const items = (who, date) => {
    const ls = byPerson[who][date] || [];
    const vocab = ls.some((l) => l.kind === 'vocab');
    const main = ls.some(countsAsMain);
    const sp = specialFor(date);
    const both = (vocab && main) || (vocab && !!sp?.light) || (dow(date) === 0 && (vocab || main));
    return { vocab, main, both, count: both ? 2 : (vocab || main ? 1 : 0) };
  };

  const firstDate = logs.length ? logs.map((l) => l.date).sort()[0] : today;

  // 每人每天的狀態：done / leave / sun / miss / pending（今天還沒完成）
  const status = { a: {}, b: {} };
  const leaveUsed = { a: {}, b: {} }; // who -> 'YYYY-MM' -> 次數
  for (const who of PEOPLE) {
    for (let d = firstDate; d <= today; d = addDays(d, 1)) {
      const it = items(who, d);
      if (it.both) status[who][d] = 'done';
      else if (d === today) status[who][d] = 'pending';
      else if (dow(d) === 0) status[who][d] = 'sun';
      else {
        const mon = d.slice(0, 7);
        const used = leaveUsed[who][mon] || 0;
        if (used < LEAVE_PER_MONTH) { leaveUsed[who][mon] = used + 1; status[who][d] = 'leave'; }
        else status[who][d] = 'miss';
      }
    }
  }
  const coupleStatus = {};
  for (let d = firstDate; d <= today; d = addDays(d, 1)) {
    const sa = status.a[d], sb = status.b[d];
    if (sa === 'done' && sb === 'done') coupleStatus[d] = 'done';
    else if (sa === 'pending' || sb === 'pending') coupleStatus[d] = 'pending';
    else if (sa === 'miss' || sb === 'miss') coupleStatus[d] = 'miss';
    else coupleStatus[d] = 'sun'; // 請假或主日：不算斷也不加
  }

  const streakOf = (st) => {
    const days = Object.keys(st).sort();
    let best = 0, cur = 0;
    const comeback = new Set();
    let brokeBefore = false;
    for (const d of days) {
      const s = st[d];
      if (s === 'done') { if (brokeBefore) comeback.add(d); brokeBefore = false; cur++; best = Math.max(best, cur); }
      else if (s === 'miss') { cur = 0; brokeBefore = true; }
      // sun / leave / pending：不加也不斷
    }
    return { current: cur, best, comeback };
  };
  const streak = { a: streakOf(status.a), b: streakOf(status.b) };
  const coupleStreak = streakOf(coupleStatus);

  const sets = mockSets(logs);

  // 每人每天拿到的星星（明細）
  const dayStars = { a: {}, b: {} };
  const totals = { a: 0, b: 0 };
  for (const who of PEOPLE) {
    for (const [date, ls] of Object.entries(byPerson[who])) {
      const it = items(who, date);
      let base = it.both ? STARS.both : it.count ? STARS.one : 0;
      let couple = it.both && items(other(who), date).both ? STARS.couple : 0;
      const comeback = streak[who].comeback.has(date);
      if (comeback) { base *= 2; couple *= 2; }
      const proof = ls.some((l) => l.proof && l.skill !== 'speak') ? STARS.proof : 0;
      const mock = sets.filter((m) => m.who === who && m.doneDate === date).length * STARS.mock;
      const chests = ls.filter(isChest).length * STARS.chest;
      const onboard = ls.some((l) => l.kind === 'onboard') ? STARS.onboard : 0;
      const drill = ls.some((l) => l.kind === 'drill') ? STARS.drill : 0;
      const sum = base + couple + proof + mock + chests + onboard + drill;
      dayStars[who][date] = { base, couple, proof, mock, chests, onboard, drill, comeback, sum };
      totals[who] += sum;
    }
    const bigChests = STREAK_CHESTS.filter((n) => streak[who].best >= n).length;
    totals[who] += bigChests * STARS.bigChest;
  }

  // 房子
  const picks = state.picks || {};
  let spent = 0;
  for (const k of Object.keys(picks)) {
    const [r, s] = k.split('_').map(Number);
    if (ROOMS[r]) spent += ROOMS[r].cost[s];
  }
  const earned = totals.a + totals.b;
  const balance = earned - spent;
  let room = 0;
  while (room < ROOMS.length && SLOTS.every((_, s) => picks[`${room}_${s}`])) room++;
  const slot = room < ROOMS.length ? SLOTS.findIndex((_, s) => !picks[`${room}_${s}`]) : -1;
  const pickList = Object.values(picks).sort((x, y) => (x.ts || 0) - (y.ts || 0));
  const lastPicker = pickList.length ? pickList[pickList.length - 1].who : null;
  const house = {
    room, slot, done: room >= ROOMS.length,
    cost: slot >= 0 ? ROOMS[room].cost[slot] : 0,
    turn: lastPicker ? other(lastPicker) : null,
    roomsDone: room,
    picksInRoom: room < ROOMS.length ? SLOTS.filter((_, s) => picks[`${room}_${s}`]).length : SLOTS.length,
    painted: !!picks['0_0']
  };

  // 里程碑與衣櫃
  const milestones = {};
  for (const who of PEOPLE) {
    const mine = logs.filter((l) => l.who === who);
    const cnt = (sk) => mine.filter((l) => (l.kind === 'main' || l.kind === 'custom') && l.skill === sk).length;
    const mocks = sets.filter((m) => m.who === who && m.complete).sort((x, y) => x.doneDate.localeCompare(y.doneDate)).map((m) => m.overall);
    milestones[who] = {
      first: Object.values(status[who]).includes('done'),
      write1: cnt('write') >= 1,
      write10: cnt('write') >= 10,
      speak10: cnt('speak') >= 10,
      s7: streak[who].best >= 7,
      s14: streak[who].best >= 14,
      mock1: mocks.length >= 1,
      mockUp: mocks.length >= 2 && Math.max(...mocks.slice(1)) >= mocks[0] + 0.5,
      counts: { write: cnt('write'), speak: cnt('speak'), mocks: mocks.length }
    };
  }
  const wardrobe = {};
  for (const who of PEOPLE) {
    wardrobe[who] = WARDROBE.map((w) => ({
      ...w,
      unlocked: !!milestones[who][w.m],
      chosen: state.outfits?.[`${who}_${w.k}`]?.opt ?? null
    }));
  }

  // 每週合作目標
  const mon = mondayOf(today);
  let weekCount = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i);
    for (const who of PEOPLE) if (items(who, d).both) weekCount++;
  }
  const week = { monday: mon, count: weekCount, reached: WEEK_GOAL_STEPS.filter((n) => weekCount >= n).length };

  // 聯賽
  const league = computeLeague(dayStars, firstDate, today);

  // 請假卡
  const thisMonth = today.slice(0, 7);
  const leaveLeft = { a: LEAVE_PER_MONTH - (leaveUsed.a[thisMonth] || 0), b: LEAVE_PER_MONTH - (leaveUsed.b[thisMonth] || 0) };

  // 每科最新成績（不管那套有沒有填完）
  const latest = { a: {}, b: {} };
  for (const l of logs) {
    if (l.kind !== 'mock' || !l.mock || !latest[l.who]) continue;
    for (const [s] of SUBJECTS) { const v = l.mock[s]; if (v !== undefined && v !== null && v !== '') latest[l.who][s] = Number(v); }
  }

  return {
    sets, latest,
    items, status, coupleStatus, streak, coupleStreak, dayStars, totals, earned, spent, balance,
    house, milestones, wardrobe, week, league, leaveLeft, firstDate,
    chestFor: isChest
  };
}

/* ---------- 聯賽 ---------- */
// 每週一到週日一季。兩人各自有等級；同等級的話會在同一個聯賽裡。
// 虛擬同學的分數參考你們前兩週的平均，讓名次永遠「再努力一點就追得上」。
export function computeLeague(dayStars, firstDate, today) {
  const weekScore = (who, mon) => {
    let s = 0;
    for (let i = 0; i < 7; i++) s += dayStars[who][addDays(mon, i)]?.sum || 0;
    return s;
  };
  const tier = { a: 0, b: 0 };
  const history = [];
  const thisMon = mondayOf(today);
  const botScores = (mon, base, frac) =>
    BOTS.map(([name, f]) => {
      const noise = 0.9 + (hash(name + mon) % 21) / 100; // 0.90–1.10
      return { name, bot: true, score: Math.round(base * f * noise * frac) };
    });
  const baseFor = (mon) => {
    const prev = [addDays(mon, -7), addDays(mon, -14)].filter((m) => m >= mondayOf(firstDate));
    if (!prev.length) return 30;
    const tot = prev.reduce((s, m) => s + weekScore('a', m) + weekScore('b', m), 0);
    return Math.max(20, tot / prev.length / 2);
  };
  const standings = (mon, frac) => {
    const base = baseFor(mon);
    const out = {};
    for (const who of PEOPLE) {
      const members = botScores(mon + tier[who], base, frac);
      for (const p of PEOPLE) if (tier[p] === tier[who]) members.push({ name: p, bot: false, score: weekScore(p, mon) });
      members.sort((x, y) => y.score - x.score || (x.bot ? 1 : -1));
      // 每個聯賽 10 人：兩人不同級時補一位虛擬同學
      if (members.length < 10) members.push({ name: 'Iris', bot: true, score: Math.round(base * 0.4 * frac) });
      members.sort((x, y) => y.score - x.score || (x.bot ? 1 : -1));
      out[who] = { tier: tier[who], members, rank: members.findIndex((m) => m.name === who) + 1 };
    }
    return out;
  };
  // 第一週如果是週中才開始，虛擬同學也只算你們開始之後的天數，不會一開始就被拉開
  const fracFor = (mon, upto) => {
    const from = firstDate > mon ? firstDate : mon;
    return Math.max(1, daysBetween(from, upto) + 1) / 7;
  };
  for (let mon = mondayOf(firstDate); mon < thisMon; mon = addDays(mon, 7)) {
    const st = standings(mon, fracFor(mon, addDays(mon, 6)));
    history.push({ monday: mon, a: st.a.rank, b: st.b.rank, tiers: { ...tier } });
    for (const who of PEOPLE) {
      const n = st[who].members.length;
      if (st[who].rank <= 3) tier[who] = Math.min(TIERS.length - 1, tier[who] + 1);
      else if (st[who].rank > n - 2) tier[who] = Math.max(0, tier[who] - 1);
    }
  }
  const elapsed = daysBetween(thisMon, today) + 1;
  const current = standings(thisMon, fracFor(thisMon, today));
  return { current, history, daysLeft: 7 - elapsed, monday: thisMon };
}
