// makeover/store-common.js：兩種同步方式共用的小工具。
export const COLS = ['logs', 'picks', 'outfits', 'redeems', 'notes', 'settings', 'words'];

export function emptyState() {
  return Object.fromEntries(COLS.map((c) => [c, {}]));
}

export function newRoomCode() {
  const words = ['ROSE', 'MINT', 'SUNNY', 'LONDON', 'SYDNEY', 'TULIP', 'MAPLE', 'OCEAN'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}-${Math.floor(1000 + Math.random() * 9000)}`;
}
export const cleanCode = (s) => String(s || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
