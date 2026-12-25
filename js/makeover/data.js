// makeover/data.js：大改造的固定資料（房間、衣服、課表、計畫、資源）。
// 只放「內容」，不放規則；改數字或文字只要改這裡。

export const PEOPLE = ['a', 'b'];
export const DEFAULT_SETTINGS = {
  names: { a: '兔子', b: '烏龜' },
  targets: { a: 7, b: 6.5 },   // 每科最低分
  exam: '2027-03-06',
  exam2: '',   // 第二次考試（預計 3 月底，確定後在設定填）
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
  onboard: 5,     // 第一次打開寫下目標
  drill: 1        // 文法挑戰（每天最多一次）
};
export const STREAK_CHESTS = [7, 14, 30];
export const LEAVE_PER_MONTH = 2;

// 四間房，每間 8 件傢具。cost 是每件要的星星（前兩件只要 5 顆：兩人各自一加入就能挑一件）。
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
  { n: '台北小窩客廳', big: '沙發', cost: [5, 5, 10, 12, 12, 15, 18, 20], story: '客廳亮起來了！兩個人從亂糟糟的小窩出發。' },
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

export const SKILLS = { listen: '聽力', read: '閱讀', write: '寫作', grammar: '文法', speak: '口說', mock: '模考', review: '複習', vocab: '單字', other: '其他' };
export const SUBJECTS = [['L', '聽力'], ['R', '閱讀'], ['W', '寫作'], ['S', '口說']];

// 每日單字（兩人相同）
export const VOCAB = {
  title: '單字拼寫 15 分鐘',
  text: '看中文，打出英文拼寫 15 分鐘。打錯的字加入錯字本，隔天先複習錯字本再學新字。'
};

// 每週課表（依老師的修改需求單 2026-12-18）。index = 星期（0 = 主日）。
// 每格：[科目, 標題, 說明]。科目 speak = 要勾「已錄音」才算完成；write = 貼上文章 +2 星。
// 週四兔子：單數週聽力、雙數週閱讀（從摸底週 12/21 算第 1 週）。
export const SCHEDULE = [
  null, // 主日休息
  { a: ['write', '寫作 Task 2', '限時 40 分鐘寫一篇大作文（250 字以上），貼進 App'],
    b: ['write', '寫作 Task 2', '用模板寫開頭段加一個主體段（約 20 分鐘），貼進 App'] },
  { a: ['speak', '口說 Part 2', '雅思哥抽一題，準備 1 分鐘、錄音講 2 分鐘，聽回放找出 3 個錯誤'],
    b: ['speak', '口說 Part 1', '雅思哥 3 題，每題至少回答 3 句，錄音'] },
  { a: ['write', '寫作 Task 1', '限時 20 分鐘寫一篇圖表題（150 字以上），貼進 App'],
    b: ['write', '寫作 Task 1', '寫圖表題的開頭段加概述段，貼進 App'] },
  { a: { odd: ['listen', '聽力', '聽力一個 section，錯題寫下原因'], even: ['read', '閱讀', '閱讀一篇（限時 20 分鐘），錯題寫下原因'] },
    b: ['speak', '聽說', 'BBC 6 Minute English：聽一集、跟讀 3 分鐘，關掉音檔用英文講 1 分鐘摘要並錄音'] },
  { a: ['write', '寫作修改', '依照批改重寫週一的作文，貼進 App'],
    b: ['write', '寫作修改', '把週一的句子改寫成複合句（because、although、which），貼給 Claude 檢查，再貼進 App'] },
  { a: ['speak', '口說 Part 3', '和烏龜互問 4 題並錄音，互相挑錯'],
    b: ['speak', '口說 Part 2', '和兔子互問並錄音，互相挑錯'] }
];
export const WEEK_ONE = '2026-12-21'; // 單／雙數週從這週算第 1 週

// 階段：依日期自動換課表。change 只寫「跟上面課表不一樣的地方」。
// sat: 週六改成什麼；all: 整週主練習都換掉；speakNote: 口說加一句；bMon: 烏龜週一換掉。
const MOCK_SAT = ['mock', '完整模考', '做一套完整模考，記下四科成績（可以分段，但每一科一次做完）'];
const MOCK_FULL = ['mock', '整套限時模考', '聽、讀、寫連續做，記下成績'];
export const PHASES = [
  { from: '2026-12-21', to: '2026-12-27', t: '摸底週', d: '週六兩人各做一套完整模考，記下四科成績', sat: MOCK_SAT },
  { from: '2026-12-28', to: '2027-01-10', t: '打基礎', d: '照每週課表' },
  { from: '2027-01-11', to: '2027-02-14', t: '強化', d: '口說改用雅思哥 1–4 月新題庫；烏龜週一寫完整一篇',
    speakNote: '（用雅思哥 1–4 月新題庫）', bMon: ['write', '寫作 Task 2', '限時 40 分鐘寫完整一篇大作文，貼進 App'] },
  { from: '2027-02-15', to: '2027-02-28', t: '衝刺', d: '每週六整套限時模考（聽、讀、寫連續做）', sat: MOCK_FULL },
  { from: '2027-03-01', to: '2027-03-06', t: '考前', d: '只複習錯字本、作文錯誤和口說素材',
    all: ['review', '考前複習', '複習錯字本、作文錯誤和口說素材'] },
  { from: '2027-03-07', to: '2027-12-31', t: '二次考試準備', d: '照每週課表，週六整套限時模考', sat: MOCK_FULL }
];

// 特別週：保溫週只要單字也算完成
export const SPECIAL = [
  { from: '2027-01-11', to: '2027-01-17', t: '面試保溫週', d: '這週有面試，只要完成單字就算完成今天，先顧好面試。', light: true },
  { from: '2027-02-05', to: '2027-02-14', t: '過年不斷線', d: '春節期間，看英文影集、聽 podcast 都可以記成聽力。', light: false }
];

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

// 程度（給 AI 考官參考）
export const LEVEL = {
  a: 'about B2; reading and listening are strong; writing and speaking are weaker; often drops letters when spelling',
  b: 'about B1; needs vocabulary and grammar accuracy (tenses, articles, plurals) first; often drops letters when spelling'
};

// 各階段的短期目標（總覽頁顯示）
export const PHASE_GOALS = {
  摸底週: { a: ['完成一套完整模考，記下四科', '找出離 7 最遠的一科'], b: ['完成一套完整模考，記下四科', '找出離 6.5 最遠的一科'] },
  打基礎: { a: ['錯字本保持在 20 個字以內', '每週 2 篇作文給 AI 考官批改，寫作估分到 6.5', '口說每次都錄音並聽回放'], b: ['拼字每天 15 分鐘不中斷', '每週 3 次文法挑戰，答對率 80%', '寫作開頭段＋主體段結構穩定'] },
  強化: { a: ['寫作估分到 7，四項沒有低於 6.5', '口說 Part 3 能延伸 4 句以上', '用雅思哥 1–4 月新題備好 Part 2 素材'], b: ['寫完整一篇 Task 2，估分 6', '口說 Part 1 每題 3 句以上不卡', '易拼錯字庫全部進到第 3 格以上'] },
  衝刺: { a: ['每週六整套限時模考，四科都 ≥ 7', '錯字本清空'], b: ['每週六整套限時模考，四科都 ≥ 6.5', '錯字本清空'] },
  考前: { a: ['只複習錯字本、作文錯誤和口說素材', '調作息，熟悉電腦考介面'], b: ['只複習錯字本、作文錯誤和口說素材', '調作息，熟悉電腦考介面'] },
  二次考試準備: { a: ['補強上次最低的一科'], b: ['補強上次最低的一科'] }
};
