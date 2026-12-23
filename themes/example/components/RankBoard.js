'use client'

import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import SmartLink from '@/components/SmartLink'
import { useEffect, useRef, useState } from 'react'
import CONFIG from '../config'

/**
 * 新增排行榜功能
 * 左侧空白区域的双榜单：上「文章阅读榜」、下「文章点赞榜」
 * 两个榜单都按次数从高到低排序，数据来自 /api/rank/top
 */

const RANK_META = {
  views: {
    title: '阅读榜',
    titleEn: 'Most Read',
    emptyEn: 'No data yet — check back soon',
    icon: 'fas fa-fire',
    iconClass: 'text-orange-500',
    unit: '次',
    accent: 'text-orange-500'
  },
  likes: {
    title: '点赞榜',
    titleEn: 'Most Liked',
    emptyEn: 'No data yet — be the first to like a post',
    icon: 'fas fa-heart',
    iconClass: 'text-pink-500',
    unit: '赞',
    accent: 'text-pink-500'
  }
}

// 前三名使用奖牌配色
const MEDAL_STYLES = [
  'bg-amber-500 text-white', // 金牌
  'bg-slate-400 text-white', // 银牌
  'bg-orange-400 text-white' // 铜牌
]

const RankBadge = ({ index }) => (
  <span
    className={`flex-shrink-0 w-5 h-5 mr-2 rounded text-[11px] font-semibold flex items-center justify-center ${
      MEDAL_STYLES[index] ||
      'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
    }`}
  >
    {index + 1}
  </span>
)

const RankSkeleton = () => (
  <div className='p-4 space-y-3'>
    {[0, 1, 2, 3, 4].map(i => (
      <div key={i} className='flex items-center'>
        <div className='w-5 h-5 mr-2 rounded bg-gray-100 dark:bg-gray-700' />
        <div className='h-3 flex-1 rounded bg-gray-100 dark:bg-gray-700' />
      </div>
    ))}
  </div>
)

const RankList = ({ kind, items, loading, isEn }) => {
  const meta = RANK_META[kind]
  const asideRef = useRef(null)
  const scrollRef = useRef(null)

  // 悬停榜单滚轮只滚榜单、不滚页面，边界也完全拦截：
  // 捕获阶段原生非 passive 监听挂在整个 aside 上（标题/内边距也生效），
  // 先于页面/侧栏的任何滚动处理拿到事件；只要榜单已渲染就无条件
  // preventDefault + stopPropagation + stopImmediatePropagation，
  // 滚到顶/底继续滚、以及反向滚动，都不会把滚动链传给文章区。
  // scrollTop 手动钳制在 [0, max]，边界处多余 delta 直接丢弃。
  useEffect(() => {
    const aside = asideRef.current
    if (!aside) return
    const onWheel = e => {
      const box = scrollRef.current
      if (!box || box.scrollHeight <= box.clientHeight + 1) return
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      const delta =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * box.clientHeight
            : e.deltaY
      if (!delta) return
      const max = Math.max(0, box.scrollHeight - box.clientHeight)
      box.scrollTop = Math.min(max, Math.max(0, box.scrollTop + delta))
    }
    aside.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () =>
      aside.removeEventListener('wheel', onWheel, { capture: true })
  }, [loading, items.length])

  return (
    <aside
      ref={asideRef}
      className='w-full rounded shadow overflow-hidden mb-6'
    >
      <h3 className='text-sm bg-gray-100 text-gray-700 dark:bg-hexo-black-gray dark:text-gray-200 py-3 px-4 dark:border-hexo-black-gray border-b'>
        <i className={`${meta.icon} mr-2 ${meta.iconClass}`} />
        {isEn ? meta.titleEn : meta.title}
      </h3>

      {loading ? (
        <RankSkeleton />
      ) : items.length === 0 ? (
        <div className='p-4 text-xs text-gray-400 dark:text-gray-500'>
          {isEn ? meta.emptyEn : `暂无数据，${kind === 'views' ? '多来逛逛吧' : '快来抢首赞'}`}
        </div>
      ) : (
        <div ref={scrollRef} className='rank-scroll p-3'>
          {/* 20 篇全部展开显示、不设高度上限不滚动；
              ul 内联样式压过主题 CSS 的 .rank-board ul{max-height/overflow} */}
          <ul
            className='space-y-1'
            style={{ maxHeight: 'none', overflow: 'visible' }}
          >
            {items.map((item, index) => (
              <li key={item.id || item.href || index}>
                <SmartLink
                  href={item.href}
                  className='flex items-start py-1.5 px-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors group'
                >
                  <RankBadge index={index} />
                  <span className='flex-1 min-w-0 text-sm leading-snug text-gray-700 dark:text-gray-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors break-words'>
                    {item.title}
                  </span>
                  {(kind === 'views' ? item.views : item.likes) != null && (
                    <span
                      className={`flex-shrink-0 ml-2 text-xs tabular-nums ${meta.accent}`}
                    >
                      {kind === 'views' ? item.views : item.likes}
                    </span>
                  )}
                </SmartLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  )
}

export const RankBoard = ({ posts }) => {
  const { lang } = useGlobal()
  const isEn = String(lang || '').toLowerCase().startsWith('en')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [, setFailed] = useState(false)
  const mounted = useRef(true)

  // 总开关与分项开关
  const rankEnable = siteConfig('RANK_ENABLE', true, CONFIG)
  const viewEnable = siteConfig('RANK_VIEW_ENABLE', true, CONFIG)
  const likeEnable = false // 点赞榜已下线，代码侧强制关闭，不受 Notion 配置 RANK_LIKE_ENABLE 影响
  const listSize = 20 // 阅读榜固定 20 篇（点赞榜下线后扩大）

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!rankEnable || (!viewEnable && !likeEnable)) {
      setLoading(false)
      return
    }

    const controller = new AbortController()

    const load = async () => {
      try {
        const res = await fetch(`/api/rank/top?limit=${listSize}`, {
          signal: controller.signal
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = await res.json()
        if (!mounted.current) return
        setData({
          views: Array.isArray(json?.views) ? json.views : [],
          likes: Array.isArray(json?.likes) ? json.likes : []
        })
      } catch (e) {
        if (e?.name === 'AbortError') return
        if (mounted.current) setFailed(true)
      } finally {
        if (mounted.current) setLoading(false)
      }
    }

    load()
    return () => controller.abort()
  }, [rankEnable, viewEnable, likeEnable, listSize])

  if (!rankEnable) return null

  // 英文站：榜单接口返回中文标题，按 slug 映射到当前语言的文章标题/链接，映射不到的过滤掉
  const localize = items => {
    if (!isEn) return items
    const bySlug = new Map(
      (posts || []).map(post => [String(post.slug || '').split('/').pop(), post])
    )
    return items
      .map(item => {
        const key = String(item.slug || item.href || '').split('/').pop()
        const post = bySlug.get(key)
        return post ? { ...item, title: post.title, href: post.href } : null
      })
      .filter(Boolean)
  }

  const rankedViews = localize(data?.views || [])
  const likes = localize(data?.likes || [])

  // 降级：计数为空时接口返回空榜或请求失败，
  // 改显示当前语言最新文章，不编造阅读数（views 置空不渲染数字）
  const fallbackViews = (posts || [])
    .filter(post => post?.href && post?.title && post?.type !== 'Page')
    .slice()
    .sort((a, b) =>
      String(b.publishDate || b.date || '').localeCompare(
        String(a.publishDate || a.date || '')
      )
    )
    .slice(0, listSize)
    .map(post => ({
      id: post.id,
      title: post.title,
      href: post.href,
      views: null
    }))
  const views =
    !loading && rankedViews.length === 0 ? fallbackViews : rankedViews

  return (
    <div className='rank-board space-y-6'>
      {viewEnable && <RankList kind='views' items={views} loading={loading} isEn={isEn} />}
      {likeEnable && <RankList kind='likes' items={likes} loading={loading} isEn={isEn} />}
    </div>
  )
}

export default RankBoard
