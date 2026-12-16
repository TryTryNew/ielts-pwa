// sync.js：本機和雲端的卡片要怎麼「合併」。純計算，不碰畫面、不碰網路。
//
// 原本的做法是「雲端有資料就整包蓋掉本機」，離線時做的複習、匿名時新增的卡片都會不見。
// 現在每張卡都有 updatedAt（最後修改時間）。同一張卡兩邊都有時，留比較新的那張；
// 只有一邊有，就兩邊都留。刪除不是真的刪，而是標記 deleted: true，這樣另一邊才知道「這張被刪了」。

const ts = (c) => c?.updatedAt || 0;

// 回傳：
//   merged     合併後的完整清單（存回本機）
//   toUpload   本機比較新、要送上雲端的卡
export function mergeCards(localCards, cloudCards) {
  const byId = new Map();
  for (const c of cloudCards) byId.set(String(c.id), { card: c, from: 'cloud' });

  const toUpload = [];
  for (const c of localCards) {
    if (c.demo) continue; // 示範卡只在本機，不上傳
    const id = String(c.id);
    const other = byId.get(id);
    if (!other || ts(c) > ts(other.card)) {
      byId.set(id, { card: c, from: 'local' });
      toUpload.push(c);
    }
  }
  return { merged: [...byId.values()].map((x) => x.card), toUpload };
}
