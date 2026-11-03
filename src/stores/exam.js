import { defineStore } from 'pinia'

const KEY = 'exam_sessions'

function loadAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {}
  } catch {
    return {}
  }
}

/**
 * 进行中/已完成的答题快照，按试卷唯一键（level-年-月-套）存储。
 * 「继续作答」由此恢复上次答案与剩余时间；接入后端后把持久化换成接口即可。
 */
export const useExamStore = defineStore('exam', {
  state: () => ({
    sessions: loadAll()
  }),
  actions: {
    key(level, y, m, set) {
      return `${level}-${y}-${m}-${set}`
    },
    getSession(k) {
      return this.sessions[k] || null
    },
    saveSession(k, data) {
      this.sessions = { ...this.sessions, [k]: { ...data, updatedAt: Date.now() } }
      localStorage.setItem(KEY, JSON.stringify(this.sessions))
    },
    clearSession(k) {
      const next = { ...this.sessions }
      delete next[k]
      this.sessions = next
      localStorage.setItem(KEY, JSON.stringify(next))
    }
  }
})
