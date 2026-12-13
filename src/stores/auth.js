import { defineStore, getActivePinia } from 'pinia'
import { api } from '@/api'

const USER_KEY = 'exam_auth_user'
const TOKEN_KEY = 'exam_auth_token'
const AUTH_CHANGED_EVENT = 'exam:auth-changed'
const AUTH_EXPIRED_EVENT = 'exam:auth-expired'
// 401 后稍等一拍再清态：别的标签页可能正在重新登录，新 token 的 storage 事件还没到
const EXPIRE_DELAY = 150

function readToken() {
  try {
    return JSON.parse(localStorage.getItem(TOKEN_KEY) || '{}').token || ''
  } catch {
    return ''
  }
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null
  } catch {
    return null
  }
}

function notifyChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_CHANGED_EVENT))
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: load(), // { name, phone, id }
    token: readToken(), // localStorage 是唯一真源；放进 state 才能让 hasToken 保持响应式
    loginOpen: false,
    redirect: '' // 登录成功后回跳的路径
  }),
  getters: {
    isLogged: (s) => !!s.user,
    hasToken: (s) => !!s.token
  },
  actions: {
    openLogin(redirect = '') {
      this.redirect = redirect
      this.loginOpen = true
    },
    closeLogin() {
      this.loginOpen = false
    },
    /** 保存登录态：先写 token 再写 user，别的标签页看到 user 时 token 必定已就绪。 */
    setSession({ user, token = '', remember = true }) {
      if (token) localStorage.setItem(TOKEN_KEY, JSON.stringify({ token }))
      this.token = token
      this.user = { id: user.id, name: user.nickname, phone: user.phoneMasked }
      if (remember) localStorage.setItem(USER_KEY, JSON.stringify(this.user))
      notifyChanged()
      return this.user
    },
    /**
     * 退出登录（仅当前设备）。先请服务端吊销会话（否则 token 在有效期内仍能调用受保护接口），
     * 但无论成功/失败/超时都必须清本地 —— 不能因为后端不可达把用户「锁在已登录态」。
     * @returns {Promise<boolean|null>} 是否真的吊销了一条会话；null=本地无 token，未请求服务端
     */
    async logout() {
      let revoked = null
      if (readToken()) {
        try {
          const res = await api.logout()
          revoked = !!res?.revoked
        } catch {
          /* 忽略：本地必须退出 */
        }
      }
      this.expire()
      return revoked
    },
    /**
     * 登录态被动失效（后端 401 / 别的标签页登出）：只清本地，不再请求后端，避免 401 循环。
     * expectedToken 是发出 401 请求时携带的 token；若当前 token 已不同（别的标签页刚重新登录），
     * 说明这个 401 属于旧会话，既不能清 state，也不能删除共享的 localStorage。
     */
    expire(expectedToken) {
      if (expectedToken !== undefined && expectedToken !== readToken()) return
      if (!this.user && !this.token) return
      this.user = null
      this.token = ''
      this.loginOpen = false
      localStorage.removeItem(USER_KEY)
      localStorage.removeItem(TOKEN_KEY)
      notifyChanged()
    }
  }
})

// 请求层检测到 401、或其它标签页登录/登出时，同步本标签页的登录态。
if (typeof window !== 'undefined') {
  const withStore = (fn) => {
    const pinia = getActivePinia()
    if (pinia) fn(useAuthStore(pinia))
  }
  window.addEventListener(AUTH_EXPIRED_EVENT, (e) => {
    const token = e?.detail?.token
    setTimeout(() => withStore((s) => s.expire(token)), EXPIRE_DELAY)
  })
  window.addEventListener('storage', (e) => {
    if (e.key !== USER_KEY && e.key !== TOKEN_KEY) return
    withStore((s) => {
      // 只读不写：localStorage 由发起登录/登出的那个标签页维护，避免标签页之间互相删除
      const token = readToken()
      const u = load()
      const sameUser = (!s.user && !u) ||
        (!!s.user && !!u && s.user.id === u.id && s.user.phone === u.phone)
      if (sameUser && s.token === token) return
      s.user = u
      s.token = token
      if (!u) s.loginOpen = false
      notifyChanged()
    })
  })
}
