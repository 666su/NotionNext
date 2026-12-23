/**
 * 推送接口的轻量限流（防枚举 / 防滥用）
 *
 * 进程内 Map 计数（自研；多实例下为近似值）。
 * 注意：这不是安全边界，只是提高暴力尝试的成本。
 */

import { KV_PUSH_RL } from './constants'

const memoryCounters =
  globalThis.__notifyRateLimit || (globalThis.__notifyRateLimit = new Map())

function incrMemory(key, windowSec) {
  const now = Date.now()
  const hit = memoryCounters.get(key)
  if (!hit || hit.exp < now) {
    memoryCounters.set(key, { count: 1, exp: now + windowSec * 1000 })
    return 1
  }
  hit.count += 1
  return hit.count
}

/**
 * @returns {Promise<{allowed: boolean, count: number, limit: number}>}
 */
export async function hitRateLimit({ bucket, id, limit, windowSec }) {
  const safeId = String(id || 'unknown')
    .replace(/[^a-zA-Z0-9:_-]/g, '')
    .slice(0, 64)
  const key = `${KV_PUSH_RL}${bucket}:${safeId}`

  const count = incrMemory(key, windowSec)

  return { allowed: count <= limit, count, limit }
}
