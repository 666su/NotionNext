import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import Redis from 'ioredis'

// 构建/导出期禁用 Redis：Upstash Fixed plan 限额打满时每次读写都报错，
// 缓存链又只写第一层，文件缓存永远落不了盘，预渲染反复现拉 Notion
// 直至 429 中断构建。构建期改走文件+内存缓存（cache_manager 同步处理）。
const isBuildPhase =
  process.env.BUILD_MODE === 'true' ||
  process.env.EXPORT === 'true' ||
  process.env.NEXT_PHASE === 'phase-production-build' ||
  process.env.npm_lifecycle_event === 'build' ||
  process.env.npm_lifecycle_event === 'export'

export const redisClient =
  BLOG.REDIS_URL && !isBuildPhase
    ? new Redis(BLOG.REDIS_URL, {
        // Redis 不可用时快速失败走 Notion 兜底，别让缓存读写拖住页面/sitemap 生成
        connectTimeout: 3000,
        commandTimeout: 3000,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false
      })
    : null

// 熔断：运行期 Redis 报错（如 plan 限额）后本进程内直接跳过，不再逐请求
// 重试刷日志；缓存链会落到下一层。新实例自动恢复尝试。
let redisDisabled = !redisClient
let redisErrorLogged = false

if (redisClient) {
  // 必须挂 error 监听，否则 ioredis 的 Unhandled error event 刷屏
  redisClient.on('error', e => {
    if (!redisErrorLogged) {
      redisErrorLogged = true
      console.error(`[Redis] 连接错误，本进程熔断缓存层: ${String(e)}`)
    }
    redisDisabled = true
  })
}

function assertRedisUsable() {
  if (redisDisabled || !redisClient) {
    throw new Error('redis cache disabled (build phase or circuit open)')
  }
}

const cacheTime = Math.trunc(
  siteConfig('NEXT_REVALIDATE_SECOND', BLOG.NEXT_REVALIDATE_SECOND) * 1.5
)

// 失败必须抛错让 cache_manager 落到下一层；此前吞错返回 undefined，
// setDataToCache 以为写成功就 return，文件/内存缓存永远写不进去。
export async function getCache(key) {
  assertRedisUsable()
  try {
    const data = await redisClient.get(key)
    return data ? JSON.parse(data) : null
  } catch (e) {
    redisDisabled = true
    throw e
  }
}

export async function setCache(key, data, customCacheTime) {
  assertRedisUsable()
  try {
    await redisClient.set(
      key,
      JSON.stringify(data),
      'EX',
      customCacheTime || cacheTime
    )
  } catch (e) {
    redisDisabled = true
    throw e
  }
}

export async function delCache(key) {
  assertRedisUsable()
  try {
    await redisClient.del(key)
  } catch (e) {
    redisDisabled = true
    throw e
  }
}

export default { getCache, setCache, delCache }
