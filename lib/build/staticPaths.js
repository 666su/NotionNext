import BLOG from '@/blog.config'
import { getOrSetDataWithCache } from '@/lib/cache/cache_manager'
import { fetchGlobalAllData } from '@/lib/db/SiteDataApi'
import { getPriorityPages, prefetchAllBlockMaps } from '@/lib/build/prefetch'
import { isExport } from '@/lib/utils/buildMode'

const inProcessAllPagesPromises = new Map()

function getStaticPathsCacheKey({ pageId = BLOG.NOTION_PAGE_ID, locale }) {
  const safePageId = String(pageId || BLOG.NOTION_PAGE_ID).replace(
    /[^a-z0-9,_:-]/gi,
    '_'
  )
  const safeLocale = String(locale || 'default').replace(/[^a-z0-9_-]/gi, '_')
  return `build_static_paths_all_pages_${safeLocale}_${safePageId}`
}

export function getSharedAllPages({
  from = 'slug-paths',
  pageId = BLOG.NOTION_PAGE_ID,
  locale
} = {}) {
  const cacheKey = getStaticPathsCacheKey({ pageId, locale })

  if (!inProcessAllPagesPromises.has(cacheKey)) {
    const promise = getOrSetDataWithCache(cacheKey, async () => {
      const { allPages = [] } = await fetchGlobalAllData({
        pageId,
        from,
        locale
      })
      return Array.isArray(allPages) ? allPages : []
    })
    promise.catch(() => {
      inProcessAllPagesPromises.delete(cacheKey)
    })
    inProcessAllPagesPromises.set(cacheKey, promise)
  }

  return inProcessAllPagesPromises.get(cacheKey)
}

export async function getStaticPathsBase({
  filterFn = () => true,
  mapPageToParams,
  from = 'slug-paths',
  pageId = BLOG.NOTION_PAGE_ID,
  locale
}) {
  const allPages = await getSharedAllPages({ from, pageId, locale })

  if (isExport()) {
    await prefetchAllBlockMaps(allPages)
    return {
      paths: allPages.filter(filterFn).map(mapPageToParams),
      fallback: false
    }
  }

  // 文章量不大（几十篇量级）时预构建全部页面，避免未预构建文章
  // 首次访问走 blocking 生成时因 Notion 拉取抖动返回并缓存 404。
  // 只有页面数超过阈值才退回只预构建优先页面。
  const MAX_PREBUILD_PAGES = 200
  const prebuildPages =
    allPages.length <= MAX_PREBUILD_PAGES
      ? allPages
      : getPriorityPages(allPages) || []
  const basePaths = prebuildPages.filter(filterFn).map(mapPageToParams)
  // 英文页也要预构建：只预构建默认语言时，英文文章首次访问走 blocking
  // 冷生成，Notion 拉取抖动会直接 500（en dsh02/gift01 间歇 500 根因）。
  const paths = basePaths.flatMap(path => [
    path,
    { ...path, locale: 'en' }
  ])
  return { paths, fallback: 'blocking' }
}
