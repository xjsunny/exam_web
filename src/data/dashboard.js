// 首页仪表盘数据
export const DASHBOARD = {
  countdown: { days: 47, slot: '14:00-16:25', slotNote: 'CET-6 笔试时段 · CET-4 为 9:00-11:20', title: '距离 12 月四六级笔试还有 47 天' },
  stats: [
    { k: '已完成模拟', v: '12', unit: ' 套' },
    { k: '最近成绩（CET-6）', v: '486', unit: ' / 710', color: 'var(--primary)' },
    { k: '距上次提升', v: '+32', unit: ' 分', color: 'var(--green)' },
    { k: '待复习错题', v: '57', unit: ' 题', color: 'var(--amber)' }
  ],
  // 趋势折线：7 个点的分数（710 制）
  trend: [
    { d: '5-30', s: 402 }, { d: '6-06', s: 388 }, { d: '6-14', s: 440 },
    { d: '7-01', s: 456 }, { d: '7-12', s: 492 }, { d: '7-20', s: 484 }, { d: '今天', s: 486 }
  ],
  abilities: [
    { name: '听力理解', pct: 58 },
    { name: '阅读理解', pct: 74 },
    { name: '写作', pct: 66 },
    { name: '翻译', pct: 71 }
  ],
  abilityTip: '听力是当前最薄弱环节，建议每周完成 3 次听力专项练习。',
  recommend: [
    { badge: 'C6', cls: 'badge-6', name: '2025 年 6 月 CET-6 真题（第 2 套）', meta: '全真计时 125 分钟 · 难度 ★★★★ · 已有 1,240 人练习', tagCls: 'tag tag-red', tag: '未练习', btnCls: 'btn btn-p', btn: '开始' },
    { badge: 'C4', cls: 'badge-4', name: '2025 年 6 月 CET-4 高频词汇冲刺卷', meta: '专项 40 分钟 · 难度 ★★★ · 已有 863 人练习', tagCls: 'tag tag-amber', tag: '3 天后过期', btnCls: 'btn btn-o', btn: '练习' },
    { badge: 'C6', cls: 'badge-6', name: '听力讲座（Lecture）专项突破', meta: '专项 30 分钟 · 难度 ★★★★ · 你的听力正确率最低，建议优先', tagCls: 'tag tag-blue', tag: '弱项推荐', btnCls: 'btn btn-o', btn: '练习' }
  ],
  schedule: [
    { tagCls: 'tag tag-blue', tag: 'CET-4 笔试', time: '每年 6 月、12 月第三个周六 9:00–11:20', seq: '写作 30′ → 听力 25′ → 阅读 40′ → 翻译 30′', score: '710 分 / 425 分' },
    { tagCls: 'tag', tagStyle: 'background:#f5f3ff;color:#7c3aed', tag: 'CET-6 笔试', time: '同日下午 14:00–16:25', seq: '写作 30′ → 听力 30′ → 阅读 40′ → 翻译 30′', score: '710 分 / 425 分' }
  ],
  weights: [
    { name: '写作', pct: '15%', score: '106.5 分' },
    { name: '听力', pct: '35%', score: '248.5 分' },
    { name: '阅读', pct: '35%', score: '248.5 分' },
    { name: '翻译', pct: '15%', score: '106.5 分' }
  ]
}
