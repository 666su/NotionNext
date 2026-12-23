/**
 * 管理员会话（无状态签名 token，自研，零外部服务）
 *
 * 此前会话记录存 Redis，Upstash 免费额度打满后后台整体不可用。
 * 现改为自包含 token：`base64url(JSON 记录).HMAC(记录)`，
 * 服务端只验签名与过期时间，不查任何存储，冷启动/多实例都可用。
 *
 * - 绝对有效期 expiresAt（默认 12h）与空闲有效期 idleExpiresAt（默认 30min）
 *   都写进签名记录；touchSession 续空闲期并给出 renewedToken，
 *   守卫负责把新 token 写回 Cookie。
 * - 撤销：destroyUserSessions 记录进程内 epoch，改密前签发的 token
 *   在本进程内失效；跨实例靠绝对有效期兜底（最长 12h）。
 * - 记录不加密：只有 uid/role/csrf/时间/IP 与 UA 的哈希，持有者本人可见。
 */

import {
  hashIp,
  hmacBase64url,
  randomToken,
  sha256Hex,
  timingSafeEqualStr
} from './crypto'

const revokedBefore =
  globalThis.__jbaSessionRevokedBefore ||
  (globalThis.__jbaSessionRevokedBefore = new Map())

function encodeRecord(record) {
  return Buffer.from(JSON.stringify(record), 'utf8').toString('base64url')
}

function decodeRecord(payload) {
  try {
    const record = JSON.parse(
      Buffer.from(String(payload), 'base64url').toString('utf8')
    )
    return record && typeof record === 'object' ? record : null
  } catch (err) {
    return null
  }
}

export function signSessionToken(record, secret) {
  const payload = encodeRecord(record)
  return `${payload}.${hmacBase64url(secret, payload)}`
}

/** @returns {object|null} 通过签名校验的会话记录 */
export function verifySessionToken(token, secret) {
  const raw = String(token || '')
  const dot = raw.lastIndexOf('.')
  if (dot <= 0) return null
  const payload = raw.slice(0, dot)
  const sig = raw.slice(dot + 1)
  if (!payload || !sig) return null
  if (!timingSafeEqualStr(sig, hmacBase64url(secret, payload))) return null
  return decodeRecord(payload)
}

export async function createSession({
  username,
  role = 'admin',
  secret,
  idleSec,
  ttlSec,
  ip,
  userAgent
}) {
  const now = Date.now()
  const csrfToken = randomToken(24)
  const record = {
    uid: String(username),
    role,
    csrf: csrfToken,
    sid: randomToken(16),
    createdAt: now,
    lastSeenAt: now,
    idleExpiresAt: now + idleSec * 1000,
    expiresAt: now + ttlSec * 1000,
    ipHash: hashIp(ip, secret),
    uaHash: sha256Hex(userAgent || '').slice(0, 16)
  }
  return { token: signSessionToken(record, secret), csrfToken, record }
}

/** 读取并校验会话；返回 { sid, record } 或 null */
export async function readSession(token, secret) {
  const record = verifySessionToken(token, secret)
  if (!record?.uid || !record?.expiresAt) return null

  const now = Date.now()
  if (Number(record.expiresAt) <= now) return null
  if (record.idleExpiresAt && Number(record.idleExpiresAt) <= now) return null

  const epoch = revokedBefore.get(String(record.uid)) || 0
  if (Number(record.createdAt || 0) < epoch) return null

  return { sid: record.sid || '', record }
}

/**
 * 滑动续期：空闲期重置为 idleSec，但不超过绝对有效期。
 * 续期后的 token 放在 session.renewedToken，守卫写回 Cookie。
 * @returns {Promise<boolean>} 会话是否仍然有效
 */
export async function touchSession(session, idleSec, secret) {
  const { record } = session
  const now = Date.now()
  const remainingMs = Number(record.expiresAt) - now
  if (remainingMs <= 0) return false
  if (record.idleExpiresAt && Number(record.idleExpiresAt) <= now) return false

  const next = {
    ...record,
    lastSeenAt: now,
    idleExpiresAt: Math.min(now + idleSec * 1000, Number(record.expiresAt))
  }
  session.record = next
  if (secret) session.renewedToken = signSessionToken(next, secret)
  return true
}

/** 无状态 token 无法服务端单点销毁，靠清 Cookie；此处记录撤销时刻兜底 */
export async function destroySession(session) {
  if (!session?.record?.uid) return
  revokedBefore.set(String(session.record.uid), Date.now())
}

/** 使某个管理员的全部会话失效（改密 / 主动登出所有设备） */
export async function destroyUserSessions(username) {
  revokedBefore.set(String(username), Date.now())
  return 1
}
