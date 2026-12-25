// makeover/words.js：拼字特訓的內建字庫（看中文打英文）。
// 先放「最常拼錯的字」，再放雅思寫作／口說常用主題字。之後要加字直接加在陣列裡。
// 每筆：[英文, 中文, 分類]

export const WORD_SETS = {
  trap: '易拼錯',
  edu: '教育',
  env: '環境',
  tech: '科技',
  health: '健康',
  society: '社會',
  economy: '經濟',
  city: '城市與交通',
  academic: '學術動詞',
  link: '連接詞與片語',
  chart: '圖表（Task 1）'
};

export const WORDS = [
  // 易拼錯（漏字母、雙寫最常出事的字）
  ['accommodation', '住宿', 'trap'], ['environment', '環境', 'trap'], ['government', '政府', 'trap'],
  ['necessary', '必要的', 'trap'], ['recommend', '推薦；建議', 'trap'], ['definitely', '肯定地', 'trap'],
  ['separate', '分開的；分開', 'trap'], ['beginning', '開始', 'trap'], ['occurred', '發生了（過去式）', 'trap'],
  ['business', '商業；企業', 'trap'], ['Wednesday', '星期三', 'trap'], ['February', '二月', 'trap'],
  ['library', '圖書館', 'trap'], ['restaurant', '餐廳', 'trap'], ['committee', '委員會', 'trap'],
  ['tomorrow', '明天', 'trap'], ['address', '地址；處理（問題）', 'trap'], ['embarrass', '使尷尬', 'trap'],
  ['successful', '成功的', 'trap'], ['opportunity', '機會', 'trap'], ['occasionally', '偶爾', 'trap'],
  ['immediately', '立刻', 'trap'], ['particularly', '特別地', 'trap'], ['especially', '尤其', 'trap'],
  ['knowledge', '知識', 'trap'], ['foreign', '外國的', 'trap'], ['receive', '收到', 'trap'],
  ['believe', '相信', 'trap'], ['achieve', '達成', 'trap'], ['convenient', '方便的', 'trap'],
  ['different', '不同的', 'trap'], ['experience', '經驗；經歷', 'trap'], ['independent', '獨立的', 'trap'],
  ['interesting', '有趣的', 'trap'], ['probably', '可能', 'trap'], ['really', '真的', 'trap'],
  ['until', '直到', 'trap'], ['which', '哪一個；（關係代名詞）', 'trap'], ['their', '他們的', 'trap'],
  ['questionnaire', '問卷', 'trap'], ['millennium', '千禧年', 'trap'],
  ['maintenance', '維護', 'trap'], ['pronunciation', '發音', 'trap'], ['argument', '論點；爭論', 'trap'],
  ['equipment', '設備', 'trap'], ['guarantee', '保證', 'trap'], ['category', '類別', 'trap'],
  ['schedule', '時間表', 'trap'], ['psychology', '心理學', 'trap'], ['temperature', '溫度', 'trap'],
  ['vegetable', '蔬菜', 'trap'], ['actually', '實際上', 'trap'], ['finally', '最後', 'trap'],

  // 教育
  ['curriculum', '課程（整體）', 'edu'], ['tuition', '學費', 'edu'], ['scholarship', '獎學金', 'edu'],
  ['compulsory', '義務的；必修的', 'edu'], ['academic', '學術的', 'edu'], ['vocational', '職業的（技職）', 'edu'],
  ['assessment', '評估', 'edu'], ['graduate', '畢業生；畢業', 'edu'], ['undergraduate', '大學部學生', 'edu'],
  ['literacy', '識字能力', 'edu'], ['discipline', '紀律；學科', 'edu'], ['motivation', '動機', 'edu'],
  ['qualification', '資格；學歷', 'edu'], ['lecture', '講課', 'edu'], ['semester', '學期', 'edu'],

  // 環境
  ['pollution', '汙染', 'env'], ['emission', '排放', 'env'], ['renewable', '可再生的', 'env'],
  ['sustainable', '永續的', 'env'], ['deforestation', '森林砍伐', 'env'], ['biodiversity', '生物多樣性', 'env'],
  ['conservation', '保育', 'env'], ['climate', '氣候', 'env'], ['recycling', '回收', 'env'],
  ['consumption', '消耗；消費', 'env'], ['endangered', '瀕臨絕種的', 'env'], ['drought', '乾旱', 'env'],
  ['fossil fuel', '化石燃料', 'env'], ['carbon footprint', '碳足跡', 'env'], ['ecosystem', '生態系', 'env'],

  // 科技
  ['technology', '科技', 'tech'], ['artificial intelligence', '人工智慧', 'tech'], ['innovation', '創新', 'tech'],
  ['device', '裝置', 'tech'], ['automation', '自動化', 'tech'], ['privacy', '隱私', 'tech'],
  ['digital', '數位的', 'tech'], ['communication', '溝通；通訊', 'tech'], ['access', '取得；使用權', 'tech'],
  ['addiction', '上癮', 'tech'], ['algorithm', '演算法', 'tech'], ['convenience', '便利', 'tech'],

  // 健康
  ['obesity', '肥胖', 'health'], ['nutrition', '營養', 'health'], ['diet', '飲食', 'health'],
  ['exercise', '運動', 'health'], ['disease', '疾病', 'health'], ['prevention', '預防', 'health'],
  ['mental health', '心理健康', 'health'], ['life expectancy', '平均壽命', 'health'], ['sedentary', '久坐的', 'health'],
  ['healthcare', '醫療保健', 'health'], ['stress', '壓力', 'health'], ['vaccine', '疫苗', 'health'],

  // 社會
  ['community', '社區', 'society'], ['individual', '個人', 'society'], ['generation', '世代', 'society'],
  ['responsibility', '責任', 'society'], ['inequality', '不平等', 'society'], ['tradition', '傳統', 'society'],
  ['crime', '犯罪', 'society'], ['punishment', '懲罰', 'society'], ['rehabilitation', '更生；復健', 'society'],
  ['immigration', '移民（移入）', 'society'], ['diversity', '多樣性', 'society'], ['elderly', '年長的；老人', 'society'],
  ['volunteer', '志工', 'society'], ['influence', '影響', 'society'], ['behaviour', '行為（英式拼法）', 'society'],

  // 經濟
  ['economy', '經濟', 'economy'], ['unemployment', '失業', 'economy'], ['income', '收入', 'economy'],
  ['investment', '投資', 'economy'], ['tourism', '觀光業', 'economy'], ['globalisation', '全球化（英式拼法）', 'economy'],
  ['consumer', '消費者', 'economy'], ['advertising', '廣告', 'economy'], ['industry', '產業', 'economy'],
  ['budget', '預算', 'economy'], ['salary', '薪水', 'economy'], ['poverty', '貧窮', 'economy'],

  // 城市與交通
  ['infrastructure', '基礎建設', 'city'], ['congestion', '壅塞', 'city'], ['public transport', '大眾運輸', 'city'],
  ['urbanisation', '都市化（英式拼法）', 'city'], ['pedestrian', '行人', 'city'], ['residential', '住宅的', 'city'],
  ['commute', '通勤', 'city'], ['housing', '住房', 'city'], ['facility', '設施', 'city'],

  // 學術動詞
  ['analyse', '分析（英式拼法）', 'academic'], ['emphasise', '強調（英式拼法）', 'academic'], ['contribute', '貢獻；促成', 'academic'],
  ['demonstrate', '證明；展示', 'academic'], ['indicate', '指出；顯示', 'academic'], ['encourage', '鼓勵', 'academic'],
  ['implement', '實施', 'academic'], ['eliminate', '消除', 'academic'], ['enhance', '提升', 'academic'],
  ['acknowledge', '承認', 'academic'], ['determine', '決定；確定', 'academic'], ['establish', '建立', 'academic'],
  ['consequence', '後果', 'academic'], ['phenomenon', '現象', 'academic'], ['perspective', '觀點', 'academic'],
  ['significant', '顯著的；重要的', 'academic'], ['crucial', '關鍵的', 'academic'], ['beneficial', '有益的', 'academic'],

  // 連接詞與片語
  ['however', '然而', 'link'], ['therefore', '因此', 'link'], ['furthermore', '此外', 'link'],
  ['moreover', '而且', 'link'], ['nevertheless', '儘管如此', 'link'], ['consequently', '結果；因此', 'link'],
  ['although', '雖然', 'link'], ['whereas', '然而（對比）', 'link'], ['in addition', '此外', 'link'],
  ['on the other hand', '另一方面', 'link'], ['for instance', '例如', 'link'], ['in conclusion', '總而言之', 'link'],

  // 圖表（Task 1）
  ['increase', '增加', 'chart'], ['decrease', '減少', 'chart'], ['fluctuate', '波動', 'chart'],
  ['proportion', '比例', 'chart'], ['percentage', '百分比', 'chart'], ['approximately', '大約', 'chart'],
  ['significantly', '顯著地', 'chart'], ['gradually', '逐漸地', 'chart'], ['dramatically', '劇烈地', 'chart'],
  ['steadily', '穩定地', 'chart'], ['respectively', '分別地', 'chart'], ['overall', '整體而言', 'chart'],
  ['peak', '達到高峰', 'chart'], ['decline', '下降', 'chart'], ['remain stable', '維持穩定', 'chart']
];
