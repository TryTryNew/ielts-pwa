// makeover/draw.js：畫房子和角色（簡單的 SVG 圖形，之後可以換成漂亮的美術圖）。
import { SLOTS, WARDROBE } from './data.js';

const optColor = (slotIdx, pick) => (pick ? SLOTS[slotIdx].o[pick.opt][1] : null);

// room：要畫第幾間；picks：已挑的傢具；people：{a: 角色設定, b: 角色設定}
export function houseSVG(room, picks, people, { label = '我們的家', done = false } = {}) {
  const r = Math.min(room, 3);
  const g = (k) => { const s = SLOTS.findIndex((x) => x.k === k); return optColor(s, picks[`${r}_${s}`]); };
  const wall = g('wall'), floor = g('floor'), big = g('big'), win = g('win'), rug = g('rug'), lamp = g('lamp'), plant = g('plant'), fr = g('frame');
  const frPick = picks[`${r}_7`];
  let s = `<rect width="400" height="192" fill="${wall || '#b9adb2'}"/>`;
  if (!wall) s += `<path d="M70 20l14 30-10 18 16 30M300 120l-12 22 8 14M180 40l6 18-8 10" stroke="#8c7f85" stroke-width="2" fill="none"/><rect width="400" height="192" fill="#000" opacity=".06"/>`;
  s += `<rect y="192" width="400" height="68" fill="${floor || '#9b8f8a'}"/>`;
  if (floor) { for (let i = 0; i < 8; i++) s += `<path d="M${i * 55 - 10} 192l-18 68" stroke="#000" opacity=".08" stroke-width="2"/>`; }
  else s += `<path d="M40 210l30 6M210 240l40-4M300 205l20 10" stroke="#6f6460" stroke-width="2"/>`;
  s += `<rect x="248" y="28" width="104" height="84" rx="6" fill="#bfe6ff"/><circle cx="330" cy="52" r="10" fill="#ffe38a"/><path d="M248 96q26-18 52 0t52 0v16h-104z" fill="#8fd0a7"/><rect x="246" y="26" width="108" height="88" rx="8" fill="none" stroke="#fff" stroke-width="5"/><path d="M300 28v84" stroke="#fff" stroke-width="4"/>`;
  if (win) s += `<path d="M238 20h40q-8 50 0 100h-40z" fill="${win}" stroke="#0002"/><path d="M322 20h40v100h-40q8-50 0-100z" fill="${win}" stroke="#0002"/><rect x="232" y="16" width="136" height="7" rx="3" fill="#7a5566"/>`;
  else if (!wall) s += `<path d="M252 32l44 76M300 34l48 70" stroke="#fff" stroke-width="2" opacity=".7"/>`;
  if (fr) {
    const t = SLOTS[7].o[frPick.opt][0];
    s += `<rect x="58" y="40" width="74" height="54" rx="4" fill="#fff" stroke="#7a5566" stroke-width="4"/><rect x="66" y="48" width="58" height="38" fill="${fr}"/><text x="95" y="72" font-family="sans-serif" font-size="13" font-weight="800" fill="#fff" text-anchor="middle">${t}</text>`;
  } else s += `<rect x="70" y="52" width="50" height="34" fill="none" stroke="${wall ? '#b9a57a' : '#8c7f85'}" stroke-dasharray="4 4" stroke-width="2"/>`;
  if (rug) s += `<ellipse cx="200" cy="232" rx="120" ry="18" fill="${rug}"/><ellipse cx="200" cy="232" rx="96" ry="12" fill="none" stroke="#fff" stroke-width="3" opacity=".6"/>`;
  const bx = 120;
  if (big) {
    if (r === 0) s += `<rect x="${bx}" y="150" width="160" height="40" rx="14" fill="${big}"/><rect x="${bx - 8}" y="166" width="24" height="44" rx="10" fill="${big}"/><rect x="${bx + 144}" y="166" width="24" height="44" rx="10" fill="${big}"/><rect x="${bx + 8}" y="182" width="144" height="26" rx="8" fill="${big}"/><path d="M${bx + 80} 184v24" stroke="#0002" stroke-width="3"/>`;
    if (r === 1) s += `<rect x="${bx}" y="160" width="160" height="12" rx="4" fill="${big}"/><rect x="${bx + 8}" y="172" width="10" height="42" fill="${big}"/><rect x="${bx + 142}" y="172" width="10" height="42" fill="${big}"/><rect x="${bx + 30}" y="132" width="58" height="28" rx="3" fill="#33272d"/><rect x="${bx + 34}" y="136" width="50" height="20" fill="#bfe6ff"/><rect x="${bx + 108}" y="140" width="10" height="20" fill="#e8417a"/><rect x="${bx + 120}" y="136" width="10" height="24" fill="#3aa6c9"/>`;
    if (r === 2) s += `<rect x="${bx - 10}" y="130" width="14" height="84" rx="6" fill="#7a5566"/><rect x="${bx - 6}" y="168" width="176" height="40" rx="10" fill="${big}"/><rect x="${bx - 6}" y="160" width="176" height="16" rx="8" fill="#fff"/><rect x="${bx + 8}" y="148" width="40" height="18" rx="8" fill="#fff" stroke="#0001"/>`;
    if (r === 3) s += `<rect x="${bx + 20}" y="140" width="64" height="74" rx="10" fill="${big}"/><rect x="${bx + 40}" y="128" width="24" height="14" rx="5" fill="none" stroke="#33272d" stroke-width="4"/><rect x="${bx + 92}" y="160" width="56" height="54" rx="10" fill="#ffc928"/>`;
  } else {
    s += `<rect x="140" y="160" width="58" height="50" fill="#c99a63"/><path d="M140 160l29-14 29 14M169 146v64" stroke="#a87a45" stroke-width="2" fill="#d8ad78"/><rect x="200" y="176" width="52" height="34" fill="#c99a63"/><rect x="214" y="186" width="24" height="7" fill="#fff" opacity=".6"/>`;
  }
  if (lamp) s += `<path d="M372 120v94" stroke="#33272d" stroke-width="4"/><ellipse cx="372" cy="214" rx="14" ry="4" fill="#33272d"/><path d="M356 100h32l-6 22h-20z" fill="${lamp}" stroke="#0002"/><ellipse cx="372" cy="130" rx="26" ry="10" fill="#ffe38a" opacity=".35"/>`;
  if (plant) s += `<path d="M18 186h32l-5 28h-22z" fill="#c8735a"/><path d="M34 186c-20-20-18-42-2-56M34 186c14-22 26-28 16-52M34 186c-6-24 6-40 0-58" stroke="${plant}" stroke-width="10" stroke-linecap="round" fill="none"/>`;
  s += avatarG('a', people.a, 150, 258, 0.62) + avatarG('b', people.b, 250, 258, 0.66);
  if (done) s += `<rect x="110" y="8" width="180" height="30" rx="15" fill="#ffc928"/><text x="200" y="29" text-anchor="middle" font-weight="900" font-size="16" fill="#2b1020">全屋完工！</text>`;
  return `<svg viewBox="0 0 400 260" role="img" aria-label="${label}" class="house">${s}</svg>`;
}

// p = { outfit: {top: 0, hair: 1, ...}, happy: true/false }
export function avatarG(who, p, x, y, sc) {
  const o = p.outfit || {};
  const col = (k) => { const w = WARDROBE.find((z) => z.k === k); return o[k] != null ? w.o[o[k]][1] : null; };
  const top = col('top') || '#9a9095';
  const pants = col('pants') || '#b8b0b3';
  const jacket = col('jacket');
  const hairColor = who === 'a' ? '#3b2219' : '#1f1a18';
  const hairStyle = col('hair');
  const smile = p.happy;
  let g = `<g transform="translate(${x} ${y}) scale(${sc})"><ellipse cx="0" cy="-2" rx="26" ry="5" fill="#0002"/>`;
  g += `<rect x="-14" y="-62" width="12" height="60" rx="6" fill="${pants}"/><rect x="2" y="-62" width="12" height="60" rx="6" fill="${pants}"/>`;
  g += `<rect x="-22" y="-120" width="44" height="64" rx="16" fill="${top}"/>`;
  if (jacket) g += `<path d="M-22 -110q0-10 10-10l12 20 12-20q10 0 10 10v52h-44z" fill="${jacket}"/><path d="M-4 -118l4 14 4-14" fill="${top}"/>`;
  const scarf = col('scarf');
  if (scarf) g += `<rect x="-16" y="-124" width="32" height="10" rx="5" fill="${scarf}"/><rect x="4" y="-118" width="8" height="22" rx="3" fill="${scarf}"/>`;
  g += `<circle cx="0" cy="-144" r="24" fill="#f5c7a9"/>`;
  if (!hairStyle) {
    g += who === 'a'
      ? `<path d="M-26 -146q-4-34 26-30q34-2 26 34q-6-20-18-18q-6-14-22-2q-8 0-12 16z" fill="${hairColor}"/><path d="M14 -170l10-10M-18 -168l-8-10" stroke="${hairColor}" stroke-width="4"/>`
      : `<path d="M-24 -150q0-26 24-26t24 26q-6-8-12-6l-4-10-8 8-8-8-6 10q-6-2-10 6z" fill="${hairColor}"/>`;
  } else if (hairStyle === 'long') g += `<path d="M-27 -140q-4-40 27-36q32-2 27 36v30q-6 6-8 0v-28q-8-14-38-10v38q-2 6-8 0z" fill="${hairColor}"/>`;
  else if (hairStyle === 'short') g += `<path d="M-24 -148q0-28 24-28t24 28q-12-12-24-10q-12-2-24 10z" fill="${hairColor}"/>`;
  else g += `<path d="M-24 -148q0-28 24-28t24 28q-12-12-24-10q-12-2-24 10z" fill="${hairColor}"/><circle cx="24" cy="-160" r="9" fill="${hairColor}"/>`;
  g += `<circle cx="-8" cy="-142" r="2.6" fill="#2b1020"/><circle cx="8" cy="-142" r="2.6" fill="#2b1020"/>`;
  g += smile
    ? `<path d="M-7 -133q7 6 14 0" stroke="#2b1020" stroke-width="2.4" fill="none" stroke-linecap="round"/>`
    : `<path d="M-7 -131q7 -2 14 0" stroke="#2b1020" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  const gl = col('glasses');
  if (gl) g += `<circle cx="-8" cy="-142" r="7" fill="none" stroke="${gl}" stroke-width="2.4"/><circle cx="8" cy="-142" r="7" fill="none" stroke="${gl}" stroke-width="2.4"/><path d="M-1 -142h2" stroke="${gl}" stroke-width="2.4"/>`;
  const cap = col('cap');
  if (cap) g += `<path d="M-28 -166l28-12 28 12-28 12z" fill="${cap}"/><path d="M20 -164v14" stroke="#ffc928" stroke-width="3"/>`;
  const medal = col('medal');
  if (medal) g += `<circle cx="0" cy="-96" r="8" fill="${medal}" stroke="#fff" stroke-width="2"/>`;
  return g + '</g>';
}

export function avatarSVG(who, p, label) {
  return `<svg viewBox="-40 -190 80 196" role="img" aria-label="${label}" class="avatar">${avatarG(who, p, 0, 0, 1)}</svg>`;
}
