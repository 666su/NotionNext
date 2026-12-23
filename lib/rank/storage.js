/**
 * 排行榜与点赞 - 数据存储层（自研，零外部服务）
 *
 * 此前优先 Redis，Upstash 免费额度打满后阅读榜变空。
 * 现改为进程内内存（权威）+ 本地文件落盘（/tmp，尽力而为）：
 * 同一实例内计数准确；冷启动/多实例之间可能重置或不一致，
 * 榜单为空时前端降级显示最新文章（RankBoard 已有逻辑）。
 *
 * 注意：本模块仅供服务端（API Route）使用，不要被客户端组件引入
 */
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

const KINDS = { views: true, likes: true }
const DEDUPE_PREFIX = 'rank:dedupe'

const isVercel = !!process.env.VERCEL
const STORAGE_PATH =
  process.env.RANK_STORAGE_PATH && process.env.RANK_STORAGE_PATH.trim()
    ? process.env.RANK_STORAGE_PATH.trim()
    : isVercel
      ? path.join('/tmp', 'rank-data.json')
      : path.join(process.cwd(), '.next', 'cache', 'rank-data.json')

function defaultData() {
  return { views: {}, likes: {}, updatedAt: 0 }
}

function readFromFile() {
  try {
    if (fs.existsSync(STORAGE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORAGE_PATH, 'utf8'))
      return { ...defaultData(), ...raw }
    }
  } catch (e) {
    console.warn('[rank] 读取文件失败:', e.message)
  }
  return defaultData()
}

// 进程内权威数据，首次访问时从文件种子加载
const state =
  globalThis.__rankState ||
  (globalThis.__rankState = { data: null, dedupe: new Map() })

function data() {
  if (!state.data) state.data = readFromFile()
  return state.data
}

let writeTimer = null
function persist() {
  if (writeTimer) return
  writeTimer = setTimeout(() => {
    writeTimer = null
    try {
      fs.mkdirSync(path.dirname(STORAGE_PATH), { recursive: true })
      fs.writeFileSync(STORAGE_PATH, JSON.stringify(state.data), 'utf8')
    } catch (e) {
      console.warn('[rank] 写入文件失败:', e.message)
    }
  }, 500)
  if (writeTimer.unref) writeTimer.unref()
}

export async function incrCounter(kind, postId, delta = 1) {
  if (!postId || !KINDS[kind]) return null
  const d = data()
  const next = (Number(d[kind]?.[postId]) || 0) + delta
  d[kind] = { ...(d[kind] || {}), [postId]: next }
  d.updatedAt = Date.now()
  persist()
  return next
}

export async function getCounters(kind) {
  if (!KINDS[kind]) return {}
  return { ...(data()[kind] || {}) }
}

export async function getCounter(kind, postId) {
  if (!KINDS[kind] || !postId) return null
  const value = data()[kind]?.[postId]
  return Number.isFinite(Number(value)) ? Number(value) : 0
}

export async function mergeCounters(kind, map, mode = 'set') {
  if (!KINDS[kind] || !map || typeof map !== 'object') return 0
  const entries = Object.entries(map)
    .map(([postId, value]) => [String(postId), Number(value)])
    .filter(([postId, value]) => postId && Number.isFinite(value) && value >= 0)
  if (entries.length === 0) return 0

  const d = data()
  const target = { ...(d[kind] || {}) }
  for (const [postId, value] of entries) {
    if (mode === 'incr') {
      target[postId] = (Number(target[postId]) || 0) + value
    } else if (mode === 'max') {
      target[postId] = Math.max(Number(target[postId]) || 0, value)
    } else {
      target[postId] = value
    }
  }
  d[kind] = target
  d.updatedAt = Date.now()
  persist()
  return entries.length
}

export async function clearCounters(kind) {
  if (!KINDS[kind]) return false
  const d = data()
  d[kind] = {}
  d.updatedAt = Date.now()
  persist()
  return true
}

// ========== 去重标记（进程内） ==========

function sweepDedupe() {
  if (state.dedupe.size < 5000) return
  const now = Date.now()
  for (const [key, expireAt] of state.dedupe) {
    if (expireAt <= now) state.dedupe.delete(key)
  }
}

export async function acquireDedupe(scope, identity, ttlSeconds) {
  if (!identity || !ttlSeconds || ttlSeconds <= 0) return true
  const key = `${DEDUPE_PREFIX}:${scope}:${identity}`
  const now = Date.now()
  const exist = state.dedupe.get(key)
  if (exist && exist > now) return false
  state.dedupe.set(key, now + ttlSeconds * 1000)
  sweepDedupe()
  return true
}

export async function hasDedupe(scope, identity) {
  if (!identity) return false
  const key = `${DEDUPE_PREFIX}:${scope}:${identity}`
  const expireAt = state.dedupe.get(key)
  if (!expireAt) return false
  if (expireAt <= Date.now()) {
    state.dedupe.delete(key)
    return false
  }
  return true
}

export async function releaseDedupe(scope, identity) {
  if (!identity) return
  state.dedupe.delete(`${DEDUPE_PREFIX}:${scope}:${identity}`)
}

export async function clearDedupe(scope) {
  const prefix = scope ? `${DEDUPE_PREFIX}:${scope}:` : `${DEDUPE_PREFIX}:`
  let removed = 0
  for (const key of [...state.dedupe.keys()]) {
    if (key.startsWith(prefix)) {
      state.dedupe.delete(key)
      removed++
    }
  }
  return removed
}

export function hashIdentity(...parts) {
  const raw = parts.filter(Boolean).join('|')
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32)
}

export async function getStorageBackend() {
  return 'memory+file'
}
