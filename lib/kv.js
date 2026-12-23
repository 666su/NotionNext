/**
 * 后台键值存储层（自研，零外部服务）
 *
 * - 纯进程内内存 Map（globalThis 单例，多模块共享同一份）。
 * - 不再依赖 Redis/Upstash：免费额度打满曾导致后台私信、阅读榜、构建
 *   预渲染一起挂掉，现全部改为自研内存实现。
 * - 代价：Serverless 冷启动/多实例之间不共享，计数与限流为近似值；
 *   管理员会话已改为无状态签名 token（lib/admin/session.js），不受影响；
 *   私信正文在 Supabase（既有），不受影响。
 *
 * 所有方法统一为 async 接口，便于调用方无条件 await。
 */
/* eslint-disable @typescript-eslint/require-await */

const memoryStore =
  globalThis.__jbaMemoryKv || (globalThis.__jbaMemoryKv = new Map())

const MAX_ENTRIES = 20000

export function kvBackendName() {
  return 'memory'
}

function sweepExpired() {
  const now = Date.now()
  for (const [key, hit] of memoryStore) {
    if (hit.exp && hit.exp < now) memoryStore.delete(key)
  }
  while (memoryStore.size > MAX_ENTRIES) {
    const oldest = memoryStore.keys().next().value
    if (oldest === undefined) break
    memoryStore.delete(oldest)
  }
}

function memGet(key) {
  const hit = memoryStore.get(key)
  if (!hit) return null
  if (hit.exp && hit.exp < Date.now()) {
    memoryStore.delete(key)
    return null
  }
  return hit.value
}

function memSet(key, value, ttlSec) {
  const exp = ttlSec ? Date.now() + ttlSec * 1000 : 0
  memoryStore.delete(key)
  memoryStore.set(key, { value: String(value), exp })
  if (memoryStore.size > MAX_ENTRIES) sweepExpired()
}

export async function kvGet(key) {
  return memGet(key)
}

export async function kvSet(key, value, ttlSec = 0) {
  memSet(key, value, ttlSec)
  return 'OK'
}

export async function kvDel(...keys) {
  let n = 0
  keys.flat().forEach(k => {
    if (memoryStore.delete(k)) n += 1
  })
  return n
}

export async function kvIncr(key) {
  const hit = memoryStore.get(key)
  const next = Number(memGet(key) || 0) + 1
  const ttlSec = hit?.exp ? Math.max(0, (hit.exp - Date.now()) / 1000) : 0
  memSet(key, next, ttlSec)
  return next
}

export async function kvExpire(key, ttlSec) {
  const hit = memoryStore.get(key)
  if (!hit) return 0
  hit.exp = Date.now() + ttlSec * 1000
  return 1
}

export async function kvTtl(key) {
  const hit = memoryStore.get(key)
  if (!hit) return -2
  if (!hit.exp) return -1
  return Math.max(0, Math.ceil((hit.exp - Date.now()) / 1000))
}

export async function kvLpush(key, value) {
  const raw = memGet(key)
  const list = raw ? JSON.parse(raw) : []
  list.unshift(String(value))
  memSet(key, JSON.stringify(list), 0)
  return list.length
}

export async function kvLtrim(key, start, stop) {
  const raw = memGet(key)
  if (!raw) return 'OK'
  const list = JSON.parse(raw).slice(start, stop === -1 ? undefined : stop + 1)
  memSet(key, JSON.stringify(list), 0)
  return 'OK'
}

export async function kvLrange(key, start, stop) {
  const raw = memGet(key)
  if (!raw) return []
  return JSON.parse(raw).slice(start, stop === -1 ? undefined : stop + 1)
}

export async function kvSadd(key, member) {
  const raw = memGet(key)
  const set = new Set(raw ? JSON.parse(raw) : [])
  const before = set.size
  set.add(String(member))
  memSet(key, JSON.stringify([...set]), 0)
  return set.size - before
}

export async function kvSrem(key, member) {
  const raw = memGet(key)
  const set = new Set(raw ? JSON.parse(raw) : [])
  const removed = set.delete(String(member)) ? 1 : 0
  memSet(key, JSON.stringify([...set]), 0)
  return removed
}

export async function kvSmembers(key) {
  const raw = memGet(key)
  return raw ? JSON.parse(raw) : []
}

export async function kvPing() {
  return true
}

/** SET NX（去重）：返回 true 表示"首次写入" */
export async function kvSetnx(key, value, ttlSec = 0) {
  if (memGet(key) !== null) return false
  memSet(key, value, ttlSec)
  return true
}

/** HyperLogLog 替代：内存 Set 精确计数 */
export async function kvPfadd(key, ...values) {
  const raw = memGet(key)
  const set = new Set(raw ? JSON.parse(raw) : [])
  values.flat().forEach(v => set.add(String(v)))
  memSet(key, JSON.stringify([...set]), 0)
  return 1
}

export async function kvPfcount(...keys) {
  const list = keys.flat().filter(Boolean)
  if (!list.length) return 0
  const set = new Set()
  list.forEach(key => {
    const raw = memGet(key)
    if (raw) JSON.parse(raw).forEach(v => set.add(v))
  })
  return set.size
}

export async function kvHincrby(key, field, by = 1) {
  const raw = memGet(key)
  const hash = raw ? JSON.parse(raw) : {}
  hash[field] = Number(hash[field] || 0) + Number(by)
  memSet(key, JSON.stringify(hash), 0)
  return hash[field]
}

export async function kvHgetall(key) {
  const raw = memGet(key)
  return raw ? JSON.parse(raw) : {}
}

export async function kvHset(key, fields) {
  const entries = Object.entries(fields || {})
  if (!entries.length) return 0
  const raw = memGet(key)
  const hash = raw ? JSON.parse(raw) : {}
  entries.forEach(([field, value]) => {
    hash[field] = String(value)
  })
  memSet(key, JSON.stringify(hash), 0)
  return entries.length
}

export async function kvHdel(key, fields) {
  const list = (Array.isArray(fields) ? fields : [fields]).filter(Boolean)
  if (!list.length) return 0
  const raw = memGet(key)
  const hash = raw ? JSON.parse(raw) : {}
  list.forEach(field => {
    delete hash[field]
  })
  memSet(key, JSON.stringify(hash), 0)
  return list.length
}

export async function kvMget(keys) {
  const list = keys.filter(Boolean)
  if (!list.length) return []
  return list.map(key => memGet(key))
}
