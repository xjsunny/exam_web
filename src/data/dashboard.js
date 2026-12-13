// 考试常量与考试说明：均为不随用户变化的制度信息，保留静态配置。
// 用户相关的统计 / 趋势 / 能力 / 推荐数据已全部改由后端 /dashboard 与 /papers 提供。

// 最近一场笔试：2026 年 12 月场，日期为 12 月 12 日（六/四级同日、分上/下午时段）。
// 倒计时天数不写死，由 HomeView 按系统时间实时计算。
export const EXAM = {
  date: '2026-12-12',
  label: '12 月四六级笔试',
  slots: [
    { level: 'CET-4', name: '四级', period: '上午', time: '9:00–11:20' },
    { level: 'CET-6', name: '六级', period: '下午', time: '14:00–16:25' }
  ]
}

export const DASHBOARD = {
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
