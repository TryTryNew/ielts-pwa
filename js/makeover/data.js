// makeover/data.js：大改造的固定資料（房間、衣服、課表、計畫、資源）。
// 只放「內容」，不放規則；改數字或文字只要改這裡。

export const PEOPLE = ['a', 'b'];
export const DEFAULT_SETTINGS = {
  names: { a: '兔子', b: '烏龜' },
  targets: { a: 7, b: 6.5 },
  exam: '2027-03-06',
  // 每週合作目標的三個階段獎勵（兩人合計「完成兩項任務」的天數 6 / 9 / 12）
  weekRewards: ['一杯手搖飲', '對方按摩 15 分鐘', '選週末要看的電影'],
  // 每間房完工的大獎勵
  roomRewards: ['早午餐約會', 'NT$300 內小禮物', '一天家事豁免＋點外送', '考完的大獎：一起規劃出國第一站']
};
export const WEEK_GOAL_STEPS = [6, 9, 12];

// 星星規則（數字集中在這裡，之後要調只改這裡）
export const STARS = {
  both: 5,        // 今天兩項都完成
  one: 2,         // 只完成一項
  couple: 2,      // 兩人同一天都完成兩項，各再加
  proof: 2,       // 寫作貼文章／口說寫心得（每天最多一次）
  mock: 5,        // 整套模考並記成績
  chest: 3,       // 驚喜寶箱
  chestEvery: 5,  // 大約每 5 次完成開一個
  bigChest: 10,   // 連續 7、14、30 天的大寶箱
  onboard: 5      // 第一次打開寫下目標
};
export const STREAK_CHESTS = [7, 14, 30];
export const LEAVE_PER_MONTH = 2;

// 四間房，每間 8 件傢具。cost 是每件要的星星（第一件只要 5 顆）。
export const SLOTS = [
  { k: 'wall', n: '牆面', o: [['奶油黃', '#ffe3a3'], ['薄荷綠', '#c3ecdf'], ['蜜桃粉', '#ffcabf']] },
  { k: 'floor', n: '地板', o: [['淺橡木', '#e7c49a'], ['胡桃木', '#a8734b'], ['灰白磁磚', '#dcdad5']] },
  { k: 'big', n: '', o: [['桃紅', '#e8417a'], ['湖水藍', '#3aa6c9'], ['芥末黃', '#e8b62c']] },
  { k: 'win', n: '窗簾', o: [['白紗', '#ffffff'], ['鵝黃', '#ffd76b'], ['薰衣草', '#c9b6ef']] },
  { k: 'rug', n: '地毯', o: [['珊瑚', '#ff8a73'], ['薄荷', '#7fd8c0'], ['奶茶', '#d8b894']] },
  { k: 'lamp', n: '立燈', o: [['金色', '#f2b728'], ['白色', '#f4f1ec'], ['黑色', '#33272d']] },
  { k: 'plant', n: '盆栽', o: [['龜背芋', '#2f9e6a'], ['橄欖樹', '#7f9a4a'], ['仙人掌', '#3fb07a']] },
  { k: 'frame', n: '掛畫', o: [['Band 7', '#e8417a'], ['倫敦', '#3aa6c9'], ['雪梨', '#ffc928']] }
];
export const ROOMS = [
  { n: '台北小窩客廳', big: '沙發', cost: [5, 8, 10, 12, 12, 15, 18, 20], story: '客廳亮起來了！兩個人從亂糟糟的小窩出發。' },
  { n: '讀書房', big: '書桌', cost: [15, 18, 20, 22, 24, 25, 26, 30], story: '書房整理好了，寫作和口說有了專屬角落。' },
  { n: '臥室', big: '床', cost: [20, 25, 28, 30, 32, 33, 35, 37], story: '臥室完工，模考累了也有地方好好休息。' },
  { n: '出發前的新家', big: '行李箱', cost: [25, 30, 32, 35, 37, 38, 40, 43], story: '行李打包好，下一站：國外的新生活！' }
];

// 衣櫃：每個里程碑解鎖一件，三選一。
export const WARDROBE = [
  { k: 'top', n: '上衣', m: 'first', o: [['桃紅 T 恤', '#e8417a'], ['湖水藍 T 恤', '#3aa6c9'], ['芥末黃 T 恤', '#e8b62c']] },
  { k: 'hair', n: '髮型', m: 'write1', o: [['整齊長髮', 'long'], ['俐落短髮', 'short'], ['綁馬尾', 'pony']] },
  { k: 'glasses', n: '眼鏡', m: 's7', o: [['黑框', '#33272d'], ['金框', '#c8a032'], ['紅框', '#c42a62']] },
  { k: 'jacket', n: '外套', m: 'mock1', o: [['米色風衣', '#e3cfa8'], ['牛仔外套', '#5a7fa8'], ['黑色西裝', '#2b2b33']] },
  { k: 'pants', n: '褲子', m: 'write10', o: [['深藍', '#2d3a5a'], ['卡其', '#b89a6a'], ['黑色', '#222']] },
  { k: 'scarf', n: '圍巾', m: 'speak10', o: [['格紋紅', '#c0392b'], ['燕麥', '#d9c9a8'], ['墨綠', '#2f5d50']] },
  { k: 'cap', n: '學士帽', m: 's14', o: [['黑色', '#2b1020'], ['酒紅', '#7a1f3d'], ['深藍', '#1f3a6b']] },
  { k: 'medal', n: '勳章', m: 'mockUp', o: [['金牌', '#ffc928'], ['銀牌', '#c0c6cc'], ['玫瑰金', '#e3a58c']] }
];
export const MILESTONES = {
  first: '第一次完成任務',
  write1: '第一篇作文',
  s7: '連續 7 天',
  mock1: '第一次模考',
  write10: '寫滿 10 篇作文',
  speak10: '口說練習 10 次',
  s14: '連續 14 天',
  mockUp: '模考總分進步 0.5'
};

export const SKILLS = { listen: '聽力', read: '閱讀', write: '寫作', grammar: '文法', speak: '口說', mock: '整套模考', vocab: '單字', other: '其他' };

// 每週課表：週一到週六的主練習（a 兔子、b 烏龜），週日休息。
// 依程度不同：烏龜前期以文法和基礎為主，但拿的星星一樣。
export const SCHEDULE = [
  null, // 週日
  { a: ['listen', '聽力：劍橋真題一回（約 40 分）＋錯題重聽'], b: ['listen', '聽力：Section 1–2 ＋錯題重聽'] },
  { a: ['read', '閱讀：兩篇計時 20 分／篇＋整理同義替換'], b: ['read', '閱讀：Passage 1 計時＋查生字'] },
  { a: ['write', '寫作 Task 1：20 分鐘寫＋貼給 Claude 批改'], b: ['grammar', '文法：時態、冠詞、單複數練習 30 分鐘'] },
  { a: ['speak', '口說：Part 1／2 錄音＋Claude 回饋'], b: ['speak', '口說：Part 1 錄音＋Claude 回饋'] },
  { a: ['write', '寫作 Task 2：40 分鐘寫一篇'], b: ['write', '寫作 Task 2：寫一篇，先求結構完整、字數寫滿'] },
  { a: ['mock', '弱項補強，第三章起做整套模考'], b: ['mock', '弱項補強，第三章起做整套模考'] }
];

// 特別週：保溫週只要單字也算完成
export const SPECIAL = [
  { from: '2027-01-11', to: '2027-01-17', t: '面試保溫週', d: '這週有面試，只要完成單字就算完成今天，先顧好面試。', light: true },
  { from: '2027-02-05', to: '2027-02-14', t: '過年不斷線', d: '春節期間，看英文影集、聽 podcast 都可以記成聽力。', light: false }
];

export const CHAPTERS = [
  { t: '第一章 搬進小窩', f: 0, goals: ['兩人各做一回劍橋真題聽、讀，確認起點', '寫一篇 Task 2，請 Claude 估分', '熟悉四科題型與時間', '每天 15 分鐘單字，烏龜加一點基礎文法'] },
  { t: '第二章 打掉重練', f: 0.22, goals: ['每科學技巧：聽力定位、閱讀題型解法', '寫作 Task 1 圖表四種類型、Task 2 四段結構', '雅思哥 1–4 月新題季 Part 1、Part 2 備料', '1 月中面試那週改保溫模式'] },
  { t: '第三章 軟裝上身', f: 0.55, goals: ['每週六一套整套模考，計時進行', '寫作每週 2 篇，追蹤四項評分', '口說用 Claude 語音模式全真模擬', '春節那週輕量：一起看英文影集也算聽力'] },
  { t: '最終章 完工派對', f: 0.82, goals: ['只做真題與錯題，不再開新教材', '考前一週調作息、熟悉電腦考介面', '考完 3–5 天看分，差一科就排單科重測', '慶功：兌換大獎勵！'] }
];
export const PLAN_START = '2026-12-16';

export const DIVISION = {
  a: '讀、聽是強項，分數多半卡在寫作和口說。寫作要拿 7，需要每段論點完整展開、句型多樣、少拼錯；口說要練到不停頓地延伸回答 Part 3。',
  b: '要拉的幅度比較大，前四週先補單字和文法正確度（時態、單複數、冠詞），寫作先求結構清楚、字數寫滿。聽讀先從劍橋真題 Section 1–2、Passage 1 穩拿分開始。'
};

export const PROMPTS = {
  write: '你是 IELTS Academic 寫作考官。請依 Task Achievement/Response、Coherence and Cohesion、Lexical Resource、Grammatical Range and Accuracy 四項給我各自的 band 與總分，指出最影響分數的 3 個問題，列出拼錯的字，最後給我一個改寫成 band 7 的版本。用繁體中文說明。題目：（貼題目）我的作文：（貼作文）',
  speak: '請扮演 IELTS 口說考官，用英文依序進行 Part 1（4 題）、Part 2（給我題卡，1 分鐘準備、我說 2 分鐘）、Part 3（4 題）。過程中不要糾正我。結束後用繁體中文依 Fluency、Lexical Resource、Grammar、Pronunciation 給估計 band，並列出我說錯的句子與更自然的說法。'
};

// 聯賽：虛擬同學
export const TIERS = ['銅牌', '銀牌', '金牌', '鑽石'];
export const BOTS = [
  ['Mina', 1.35], ['Kenji', 1.2], ['Sophie', 1.1], ['Leo', 1.0],
  ['Ana', 0.92], ['Tom', 0.82], ['Yuki', 0.7], ['Ben', 0.55]
];
