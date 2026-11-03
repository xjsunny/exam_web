<script setup>
import { ref, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import { api } from '@/api'

const auth = useAuthStore()
const router = useRouter()
const { push } = useToast()

// 登录与注册已合并：只有登录。验证码方式对未注册号码会自动建号，故设为默认。
const mode = ref('code') // code | password
const phone = ref('')
const pwd = ref('')
const code = ref('')
const remember = ref(true)
const showPwd = ref(false)
const submitting = ref(false)
const error = ref('')

const cd = ref(0)
let cdTimer = null
const PHONE = /^1[3-9]\d{9}$/

function reset() {
  error.value = ''
  submitting.value = false
}
function setMode(m) { mode.value = m; code.value = ''; reset() }
watch(() => auth.loginOpen, (v) => { if (v) { mode.value = 'code'; reset() } })

async function sendCode() {
  error.value = ''
  if (!PHONE.test(phone.value.trim())) { error.value = '请输入正确的手机号'; return }
  try {
    const res = await api.sendSmsCode(phone.value.trim())
    startCd(res.expiresIn || 60)
    if (res.devCode) { code.value = res.devCode; push('演示验证码：' + res.devCode) }
    else push('验证码已发送')
  } catch (e) {
    error.value = e.message || '发送失败'
  }
}
function startCd(sec) {
  cd.value = sec
  clearInterval(cdTimer)
  cdTimer = setInterval(() => { if (--cd.value <= 0) clearInterval(cdTimer) }, 1000)
}
onBeforeUnmount(() => clearInterval(cdTimer))

function validate() {
  if (!PHONE.test(phone.value.trim())) return '请输入正确的手机号'
  if (mode.value === 'code' && (!code.value || code.value.length !== 6)) return '请输入 6 位验证码'
  if (mode.value === 'password' && pwd.value.length < 6) return '密码至少 6 位'
  return ''
}

function successTip(res) {
  if (res.new_user) return '已为你创建账号并登录 · 初始密码是手机号后 6 位'
  if (res.password_is_default) return '欢迎回来 · 你仍在用默认密码，建议尽快修改'
  return '欢迎回来，' + (auth.user?.name || '')
}

async function submit() {
  const msg = validate()
  if (msg) { error.value = msg; return }
  submitting.value = true
  error.value = ''
  const p = phone.value.trim()
  try {
    const res = await api.login({
      phone: p,
      code: mode.value === 'code' ? code.value : '',
      password: mode.value === 'password' ? pwd.value : ''
    })
    auth.setSession({ user: res.user, token: res.token, remember: remember.value })
    auth.closeLogin()
    push(successTip(res))
    if (auth.redirect) { router.push(auth.redirect); auth.redirect = '' }
    phone.value = pwd.value = code.value = ''
  } catch (e) {
    error.value = e.message || '登录失败，请重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="auth">
      <div v-if="auth.loginOpen" class="auth-mask" @click.self="auth.closeLogin()">
        <div class="auth-modal">
          <button class="auth-close" title="关闭" @click="auth.closeLogin()">×</button>
          <div class="auth-logo">CET</div>
          <div class="auth-title">登录四六级模拟考场</div>
          <div class="auth-sub">未注册的手机号经验证码核验后自动开通账号</div>

          <div class="auth-tabs">
            <button :class="{ on: mode === 'code' }" @click="setMode('code')">验证码登录</button>
            <button :class="{ on: mode === 'password' }" @click="setMode('password')">密码登录</button>
          </div>

          <form @submit.prevent="submit" autocomplete="off">
            <div class="auth-field">
              <label>手机号</label>
              <input v-model="phone" inputmode="numeric" maxlength="11" placeholder="请输入 11 位手机号" />
            </div>

            <div v-if="mode === 'code'" class="auth-field">
              <label>验证码</label>
              <div class="auth-code-row">
                <input v-model="code" inputmode="numeric" maxlength="6" placeholder="6 位验证码" />
                <button type="button" class="auth-send" :disabled="cd > 0" @click="sendCode">
                  {{ cd > 0 ? cd + 's 后重发' : '获取验证码' }}
                </button>
              </div>
            </div>

            <div v-else class="auth-field">
              <label>密码</label>
              <div class="auth-input">
                <input :type="showPwd ? 'text' : 'password'" v-model="pwd" placeholder="请输入密码（默认手机号后 6 位）" />
                <button type="button" class="auth-eye" @click="showPwd = !showPwd">{{ showPwd ? '🙈' : '👁' }}</button>
              </div>
            </div>

            <div class="auth-row">
              <label><input type="checkbox" v-model="remember" /> 记住我</label>
              <a href="javascript:void(0)" @click="setMode('code')">忘记密码？用验证码登录</a>
            </div>

            <button class="auth-submit" type="submit" :disabled="submitting">
              {{ submitting ? '登录中…' : '登 录' }}
            </button>
            <div class="auth-err">{{ error }}</div>
          </form>

          <div class="auth-agree">登录即代表同意 <a>服务协议</a> 与 <a>隐私政策</a></div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.auth-mask { position: fixed; inset: 0; background: rgba(15, 23, 42, .45); display: flex; align-items: center; justify-content: center; z-index: 500; padding: 20px; }
.auth-modal { background: #fff; border-radius: 16px; width: 100%; max-width: 384px; padding: 28px 28px 22px; position: relative; box-shadow: 0 20px 60px rgba(16, 24, 40, .28); }
.auth-close { position: absolute; top: 14px; right: 14px; width: 28px; height: 28px; border: none; background: #f1f5f9; color: var(--text-2); border-radius: 8px; font-size: 16px; cursor: pointer; line-height: 1; }
.auth-close:hover { background: #e2e8f0; }
.auth-logo { width: 46px; height: 46px; border-radius: 12px; background: var(--primary); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; margin: 0 auto 10px; }
.auth-title { text-align: center; font-size: 18px; font-weight: 700; }
.auth-sub { text-align: center; font-size: 13px; color: var(--text-3); margin: 4px 0 18px; }
.auth-tabs { display: flex; border: 1px solid var(--border); border-radius: 9px; overflow: hidden; margin-bottom: 18px; }
.auth-tabs button { flex: 1; border: none; background: #fff; padding: 9px 0; font-size: 14px; color: var(--text-2); cursor: pointer; }
.auth-tabs button.on { background: var(--primary); color: #fff; font-weight: 500; }
.auth-field { margin-bottom: 14px; }
.auth-field label { display: block; font-size: 13px; color: var(--text-2); margin-bottom: 6px; }
.auth-field input { width: 100%; border: 1px solid var(--border); border-radius: 9px; padding: 11px 13px; font-size: 14px; color: var(--text); background: #fcfdfe; font-family: inherit; }
.auth-field input:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-light); }
.auth-input { position: relative; }
.auth-eye { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); border: none; background: transparent; cursor: pointer; font-size: 14px; padding: 4px 6px; color: var(--text-3); }
.auth-code-row { display: flex; gap: 8px; }
.auth-code-row input { flex: 1; }
.auth-send { flex-shrink: 0; width: 104px; border: 1px solid var(--primary); background: var(--primary-light); color: var(--primary-dark); border-radius: 9px; font-size: 13px; cursor: pointer; }
.auth-send:hover:not(:disabled) { background: #dbeafe; }
.auth-send:disabled { border-color: var(--border); background: #f3f4f6; color: var(--text-3); cursor: not-allowed; }
.auth-row { display: flex; align-items: center; justify-content: space-between; font-size: 13px; margin: 2px 0 18px; color: var(--text-2); }
.auth-row label { display: flex; align-items: center; gap: 6px; cursor: pointer; }
.auth-row a { color: var(--primary-dark); text-decoration: none; }
.auth-submit { width: 100%; background: var(--primary); color: #fff; border: none; border-radius: 9px; padding: 12px; font-size: 15px; font-weight: 600; cursor: pointer; }
.auth-submit:hover { background: var(--primary-dark); }
.auth-submit:disabled { opacity: .65; cursor: not-allowed; }
.auth-err { color: var(--red); font-size: 12.5px; margin-top: 10px; min-height: 18px; text-align: center; }
.auth-agree { font-size: 12px; color: var(--text-3); text-align: center; margin-top: 14px; line-height: 1.5; }
.auth-agree a { color: var(--primary-dark); text-decoration: none; }
.auth-enter-active, .auth-leave-active { transition: opacity .2s ease; }
.auth-enter-active .auth-modal, .auth-leave-active .auth-modal { transition: transform .2s ease; }
.auth-enter-from, .auth-leave-to { opacity: 0; }
.auth-enter-from .auth-modal, .auth-leave-to .auth-modal { transform: translateY(10px) scale(.98); }
</style>
