/**
 * 统一 API 出口。
 *  - 认证（发码 / 登录 / 登出）已接真实后端 go-zero：走 ./request 的 http.*，
 *    VITE_API_BASE 配前缀，开发期由 vite 代理转发到 127.0.0.1:8080（见 vite.config.js）。
 *    设 VITE_REAL_AUTH_API=false 可退回纯本地 mock。
 *  - 其余业务数据仍是本地 mock，接后端时同样换成 http.*，视图层不用改。
 */
import { http } from './request'
import { SESSIONS, LEVELS } from '@/data/papers'
import { RECORDS } from '@/data/records'
import { WRONG_BOOK } from '@/data/wrongBook'
import { DASHBOARD } from '@/data/dashboard'
import { MOCK_EXAM } from '@/data/examPaper'

const delay = (v, ms = 120) => new Promise((res) => setTimeout(() => res(v), ms))
const PHONE = /^1[3-9]\d{9}$/
const mask = (p) => (p.length >= 7 ? p.slice(0, 3) + '****' + p.slice(-4) : p)
const fail = (code, message) => { const e = new Error(message); e.code = code; throw e }
const mockUser = (phone, nickname) => ({ id: 1, phoneMasked: mask(phone), nickname: nickname || mask(phone) })

// 认证接口是否走真实后端。默认走真实；.env 里设 VITE_REAL_AUTH_API=false 可退回纯本地 mock。
const REAL_AUTH = import.meta.env.VITE_REAL_AUTH_API !== 'false'

// 真题接口是否走真实后端。默认走真实；.env 里设 VITE_REAL_EXAM_API=false 可退回本地 mock。
const REAL_EXAM = import.meta.env.VITE_REAL_EXAM_API !== 'false'

// 后端返回 snake_case，前端组件读 camelCase：在这里统一归一，组件层不用改。
const toAuthResult = (d) => ({
  token: d.token,
  expireAt: d.expire_at,
  user: {
    id: d.user.id,
    phoneMasked: d.user.phone_masked,
    nickname: d.user.nickname
  },
  new_user: !!d.new_user,
  password_is_default: !!d.password_is_default
})

// 后端真题返回 snake_case，前端读 camelCase：这里做定向归一（word_bank 等 map 键不做转换）。
const normQuestion = (q) => ({
  seq: q.seq,
  type: q.type,
  stem: q.stem,
  options: (q.options || []).map((o) => ({ letter: o.letter, text: o.text })),
  answer: q.answer || '',
  explanation: (q.explanation || []).map((b) => ({ key: b.key, label: b.label, text: b.text })),
  score: q.score
})
const normMaterial = (m) => ({
  itemNo: m.item_no,
  type: m.type,
  name: m.name,
  title: m.title,
  content: m.content,
  contentTrans: m.content_trans,
  wordBank: m.word_bank || {},
  glossary: m.glossary || [],
  questions: (m.questions || []).map(normQuestion)
})
const normSection = (s) => ({
  no: s.no,
  questionType: s.question_type,
  directions: s.directions,
  materials: (s.materials || []).map(normMaterial)
})
const normPart = (p) => ({
  no: p.no,
  name: p.name,
  timeLimit: p.time_limit,
  score: p.score,
  directions: p.directions,
  sections: (p.sections || []).map(normSection),
  materials: (p.materials || []).map(normMaterial)
})
const normalizeExam = (d) => ({
  paper: {
    id: d.paper.id,
    title: d.paper.title,
    level: d.paper.level,
    year: d.paper.year,
    month: d.paper.month,
    set: d.paper.set,
    totalScore: d.paper.total_score,
    durationMin: d.paper.duration_min
  },
  parts: (d.parts || []).map(normPart)
})

export const api = {
  fetchDashboard: () => delay(DASHBOARD),
  fetchSessions: () => delay(SESSIONS),
  fetchLevels: () => delay(LEVELS),
  fetchRecords: () => delay(RECORDS),
  fetchWrongBook: () => delay(WRONG_BOOK),
  /**
   * 拉取整套试卷。mode=mock（默认，不含答案与解析）| review（含答案与解析）。
   * 返回归一化后的 { paper, parts }，视图层统一读 camelCase。
   */
  fetchExam: ({ level, y, m, set, mode }) => {
    const params = { level, y, m, set }
    if (mode === 'review') params.mode = 'review'
    const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
    if (!REAL_EXAM) return delay(normalizeExam(MOCK_EXAM))
    return http.get('/exam?' + qs).then(normalizeExam)
  },

  /**
   * 交卷：上报整套作答，后端按标准答案自动批改客观题、落库提交记录。
   * 返回批改汇总：总分 / 客观题分 / 主观题分 / 客观题答对数 / 客观题总数。
   */
  submitExam: ({ level, y, m, set, durationSec, essays, answers }) => {
    const body = {
      level, y, m, set,
      duration_sec: durationSec,
      essays: { writing: essays?.writing || '', translation: essays?.translation || '' },
      answers: answers || []
    }
    if (!REAL_EXAM) {
      const total = answers?.length || 0
      const correct = (answers || []).filter((a) => a.answer && a.answer.trim()).length
      return delay({ submission_id: 0, total_score: 0, objective_score: 0, subjective_score: 0, correct_count: correct, total_objective: total })
    }
    return http.post('/exam/submit', body)
  },

  /** 发送验证码（登录与自动注册共用一个码）。 */
  sendSmsCode: (phone) => {
    if (!PHONE.test(phone)) fail(40000, '手机号格式不正确')
    if (!REAL_AUTH) return delay({ sent: true, expiresIn: 60, devCode: '123456' })
    return http.post('/auth/sms', { phone }).then((d) => ({
      sent: !!d.sent,
      expiresIn: d.expires_in,
      devCode: d.dev_code || '' // 仅后端 Sms.Mock=true 时有值，便于本地联调
    }))
  },

  /**
   * 登录（合并了注册）：带 code 走验证码（未注册即自动建号，初始密码=手机号后 6 位）；
   * 带 password 走密码登录（账号必须已存在）。
   */
  login: ({ phone, code, password }) => {
    if (!PHONE.test(phone)) fail(40000, '手机号格式不正确')
    if (!REAL_AUTH) {
      const byCode = code && code.length === 6
      const byPwd = password && password.length >= 6
      if (!byCode && !byPwd) fail(40100, '请输入验证码或密码')
      const newUser = !!byCode
      return delay({
        token: 'mock-' + Date.now(), expireAt: '', user: mockUser(phone),
        new_user: newUser, password_is_default: newUser || password === phone.slice(-6)
      })
    }
    return http.post('/auth/login', { phone, code: code || '', password: password || '' }).then(toAuthResult)
  },

  /** 退出当前会话。服务端幂等：token 失效也返回成功。 */
  logout: () => (REAL_AUTH ? http.post('/auth/logout').then((d) => ({ revoked: !!(d && d.revoked) })) : delay({ revoked: true }))
}
