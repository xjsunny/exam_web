import { defineStore } from 'pinia'
import { api } from '@/api'

const USER_KEY = 'exam_auth_user'
const TOKEN_KEY = 'exam_auth_token'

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

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: load(), // { name, phone, id }
    loginOpen: false,
    redirect: '' // 登录成功后回跳的路径
  }),
  getters: {
    isLogged: (s) => !!s.user,
    hasToken: () => !!readToken()
  },
  actions: {
    openLogin(redirect = '') {
      this.redirect = redirect
      this.loginOpen = true
    },
    closeLogin() {
      this.loginOpen = false
    },
    /** 保存登录态：user 来自 api.login 返回，token 为服务端 access token。 */
    setSession({ user, token = '', remember = true }) {
      this.user = { id: user.id, name: user.nickname, phone: user.phoneMasked }
      if (remember) localStorage.setItem(USER_KEY, JSON.stringify(this.user))
      if (token) localStorage.setItem(TOKEN_KEY, JSON.stringify({ token }))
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
      this.user = null
      this.loginOpen = false
      localStorage.removeItem(USER_KEY)
      localStorage.removeItem(TOKEN_KEY)
      return revoked
    }
  }
})
