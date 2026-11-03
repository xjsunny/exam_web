// 错题本：以「题」为单位。summary 为顶部汇总，filters 为筛选标签，list 为错题卡片
export const WRONG_SUMMARY = { total: 57, toReview: 41, mastered: 16 }

export const WRONG_FILTERS = [
  { key: 'all', label: '全部 57' },
  { key: 'listening', label: '听力 24' },
  { key: 'reading', label: '阅读 18' },
  { key: 'writing', label: '写作 3' },
  { key: 'translation', label: '翻译 12' }
]

// tag: 类型标签；wrongTimes: 错误次数；review: 复习优先级
export const WRONG_BOOK = [
  {
    id: 'l-25', part: 'listening', tagCls: 'tag tag-blue', tag: '听力 · Section C Passage 2',
    ref: 'Q25', source: '来自 2025-6 CET-6 真题第 2 套', wrongTimes: 2, review: 'today',
    stem: 'How long did the researchers follow the office workers?',
    yours: 'A（Six months）', correct: 'C（Two years）',
    explain: '原文关键句 "The study followed 2,400 office workers over a period of two years."。错因类型：细节捕捉失败——数字信息出现较晚，前半句的人数 2,400 是干扰项。此类「数字+时间段」考点在近 5 年真题中出现 8 次。'
  },
  {
    id: 'r-36', part: 'reading', tagCls: 'tag tag-blue', tag: '阅读 · 段落匹配',
    ref: 'Q36', source: '来自 2025-6 CET-6 真题第 2 套', wrongTimes: 1, review: 'today',
    stem: 'Remote workers report higher satisfaction than office-based staff.',
    yours: 'K', correct: 'E',
    explain: 'E 段 "employees working from home said they felt more fulfilled…" 为同义替换：higher satisfaction → more fulfilled。错因类型：同义替换识别不足。K 段是强干扰（同样提及 remote），但没有比较级信息。'
  },
  {
    id: 't-24-12', part: 'translation', tagCls: 'lv lv-mock', tag: '翻译',
    ref: '第 4 句', source: '来自 2024-12 CET-6 真题第 1 套 · AI 批改', wrongTimes: 1, review: 'today',
    stem: '原句：随着中国经济的持续发展，越来越多的外国人选择来华工作。（参考译文：With the sustained development of China\'s economy, an increasing number of foreigners choose to work in China.）',
    yours: 'Along with the economy develop, more and more foreigner choose work in China.', scoreLabel: '得分 6.5 / 15',
    explain: '主要问题：① "With the sustained development of…" 是固定高分句型；② "foreigner" 应为复数 foreigners；③ choose 后接不定式 to work。建议收藏「With+名词短语」引导的伴随状语模板。'
  }
]

export const REVIEW_PLAN = { count: 12, note: '基于艾宾浩斯遗忘曲线：错 1 次的今天复习，错 2 次的优先安排，已掌握 24 小时后抽查。' }
