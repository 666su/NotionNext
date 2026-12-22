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
  const toPaths = (pages, pathLocale) => {
    const prebuildPages =
      pages.length <= MAX_PREBUILD_PAGES
        ? pages
        : getPriorityPages(pages) || []
    return prebuildPages
      .filter(filterFn)
      .map(mapPageToParams)
      .map(path => (pathLocale ? { ...path, locale: pathLocale } : path))
  }
  // 中英文都要预构建，且按各自库的实际 slug 生成：只预构建默认语言时
  // 英文文章首次访问走 blocking 冷生成，Notion 拉取抖动直接 500；
  // 反过来把中文独有 slug 也生成英文路径，只会在构建期多打 Notion。
  // 顺序拉取两库，避免构建期并发把 Notion 打到限流。
  let paths = toPaths(allPages, locale)
  if (!locale) {
    try {
      const enPages = await getSharedAllPages({ from, pageId, locale: 'en' })
      paths = paths.concat(toPaths(enPages, 'en'))
    } catch (error) {
      console.warn('[staticPaths] en prebuild paths failed', error)
    }
  }
  return { paths, fallback: 'blocking' }
}
