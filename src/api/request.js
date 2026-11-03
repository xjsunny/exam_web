// 轻量 fetch 封装：真实后端接入时，把 api/index.js 里的 mock 函数体换成这里的 http.* 调用即可。
// 通过 .env 配置后端地址，例如：VITE_API_BASE=/api  或  VITE_API_BASE=http://localhost:8080/api
const BASE = import.meta.env.VITE_API_BASE || '/api'

// 登录 token 存于 localStorage（由 auth store 在真实登录成功后写入）
function getToken() {
  try {
    const raw = localStorage.getItem('exam_auth_token')
    return raw ? (JSON.parse(raw).token || '') : ''
  } catch {
    return ''
  }
}

export class ApiError extends Error {
  constructor(message, { code, status } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code // 后端业务码，如 40100 / 40400
    this.status = status // HTTP 状态码
  }
}

// 后端约定：成功返回裸业务 JSON（如 {sent:true}、{token,...}），失败才返回 {code,message}。
// 同时兼容 {code:0,message,data} 包裹形态，接口语义统一为「返回业务数据 / 抛 ApiError」。
function unwrap(payload, status) {
  if (payload == null || typeof payload !== 'object') return payload
  const code = payload.code
  if (typeof code === 'number' && code !== 0) {
    throw new ApiError(payload.message || `请求失败：${status}`, { code, status })
  }
  if ('data' in payload) return payload.data
  return payload // 裸成功响应原样返回
}

async function parse(res) {
  const text = await res.text().catch(() => '')
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function request(path, { method = 'GET', body, headers = {}, signal } = {}) {
  const token = getToken()
  let res
  try {
    res = await fetch(BASE + path, {
      method,
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers
      },
      body: body != null ? JSON.stringify(body) : undefined
    })
  } catch (e) {
    // fetch 抛错 = 请求真的没发出去（后端没起 / 网络断），明确提示便于排查
    throw new ApiError('无法连接服务器，请确认后端已启动（make run）', { code: -1, status: 0 })
  }
  const payload = await parse(res)
  if (!res.ok) {
    const envelope = payload && typeof payload === 'object' ? payload : null
    throw new ApiError(
      (envelope && (envelope.message || envelope.error)) || `请求失败：${res.status}`,
      { code: envelope && envelope.code, status: res.status }
    )
  }
  return unwrap(payload, res.status)
}

export const http = {
  get: (p, opt) => request(p, { ...opt, method: 'GET' }),
  post: (p, body, opt) => request(p, { ...opt, method: 'POST', body }),
  put: (p, body, opt) => request(p, { ...opt, method: 'PUT', body }),
  del: (p, opt) => request(p, { ...opt, method: 'DELETE' })
}
