// 我做过的试卷记录（按做题时间倒序）。status: doing=进行中 / done=已完成
// 键与答题快照 session key 对应：level-y-m-set
export const RECORDS = [
  { level: 'CET-6', type: 'mock', y: 2025, m: 12, set: 2, title: '2025 年 12 月考前预测卷 · 第 2 套',
    doneAt: '今天 20:14 开始', status: 'doing', prog: [3, 57], remain: 84 * 60 + 36, acc: '听力 1/2 · 阅读 1/1' },
  { level: 'CET-6', type: 'real', y: 2025, m: 6, set: 2, title: '2025 年 6 月 CET-6 真题 · 第 2 套',
    doneAt: '2025-07-18 · 用时 123 分钟', status: 'done', score: 486, total: 710, delta: 32, acc: '阅读 74% · 听力 58% · 排名超 71%' },
  { level: 'CET-4', type: 'real', y: 2024, m: 12, set: 1, title: '2024 年 12 月 CET-4 真题 · 第 1 套',
    doneAt: '2025-06-25 · 用时 115 分钟', status: 'done', score: 512, total: 710, delta: 18, acc: '阅读 80% · 听力 66% · 排名超 84%' },
  { level: 'CET-6', type: 'real', y: 2024, m: 12, set: 1, title: '2024 年 12 月 CET-6 真题 · 第 1 套',
    doneAt: '2025-06-10 · 用时 118 分钟', status: 'done', score: 471, total: 710, delta: 17, acc: '阅读 72% · 听力 57% · 排名超 63%' },
  { level: 'CET-6', type: 'real', y: 2024, m: 12, set: 2, title: '2024 年 12 月 CET-6 真题 · 第 2 套',
    doneAt: '2025-05-30 · 用时 125 分钟', status: 'done', score: 454, total: 710, delta: -14, acc: '阅读 68% · 听力 55% · 排名超 52%' },
  { level: 'CET-6', type: 'real', y: 2023, m: 12, set: 1, title: '2023 年 12 月 CET-6 真题 · 第 1 套',
    doneAt: '2025-05-12 · 用时 120 分钟', status: 'done', score: 468, total: 710, delta: null, acc: '阅读 70% · 听力 56% · 首次模考' }
]

export const LEVEL_BADGE = {
  'CET-6': { cls: 'lv-c6', txt: 'C6' },
  'CET-4': { cls: 'lv-c4', txt: 'C4' }
}

export const TYPE_BADGE = {
  real: { cls: 'tag tag-blue', txt: '真题' },
  mock: { cls: 'lv lv-mock', txt: '考前模拟卷' }
}
