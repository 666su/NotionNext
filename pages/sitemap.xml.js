// pages/sitemap.xml.js
import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { fetchGlobalAllData } from '@/lib/db/SiteDataApi'
import {
  buildSitemapLoc,
  normalizeSitemapBaseUrl,
  normalizeSitemapLocale,
  toSitemapDateString
} from '@/lib/sitemap-utils'
import { extractLangId, extractLangPrefix } from '@/lib/utils/pageId'
import { SERIES_PAIRS } from '@/lib/seo/taxonomyPairs'
import { getServerSideSitemap } from 'next-sitemap'

// 中英文对应关系：默认语言无前缀标 zh-CN，en 前缀标 en，x-default 指中文版
const LOCALES = [
  { prefix: '', hreflang: 'zh-CN' },
  { prefix: 'en', hreflang: 'en' }
]


// 定时发布会把未来日期的已发布文章在 allPages 里标成 Invisible，
// sitemap 若只收 Published，这类文章（如提前发布、date 在明天之后）永远进不了。
// 已在 Notion 设 Published 且只是日期在未来的 Post，照常收录；
// 真正的 Invisible 模板页 type 不是 Post 或日期不在未来，不会误收。
function isSitemapVisible(p) {
  if (p?.status === BLOG.NOTION_PROPERTY_NAME.status_publish) return true
  if (p?.type !== 'Post' || p?.status !== 'Invisible') return false
  const ts = p.publishDate || (p.publishDay ? new Date(p.publishDay).getTime() : 0)
  return ts > Date.now()
}

export const getServerSideProps = async ctx => {
  const siteIds = BLOG.NOTION_PAGE_ID.split(',')

  // 中英文双库并行拉取（Promise.all 保序，第一个 id 仍是默认语言），
  // 串行时冷生成耗时是两库之和，sitemap 首访常要等数秒
  const localesData = await Promise.all(
    siteIds.map(async siteId => {
      const id = extractLangId(siteId)
      const locale = extractLangPrefix(siteId)
      const siteData = await fetchGlobalAllData({
        pageId: id,
        from: 'sitemap.xml',
        // 传 locale 与站点页面共用同一份全站数据缓存，
        // 否则 sitemap 走独立 default 缓存，新发布的文章迟迟进不了 sitemap
        locale: locale || undefined
      })
      const link = siteConfig(
        'LINK',
        siteData?.siteInfo?.link,
        siteData.NOTION_CONFIG
      )
      return { link, allPages: siteData.allPages, locale }
    })
  )

  // 先算清每个语言已发布的 slug 集合，hreflang 只声明真实存在的对应版本，
  // 中文已发、英文未译的文章不会在 sitemap 里指向 404 的英文页。
  const slugSets = {}
  localesData.forEach(({ allPages, locale }) => {
    const hreflang = locale === 'en' ? 'en' : 'zh-CN'
    slugSets[hreflang] = new Set(
      (allPages || [])
        .filter(isSitemapVisible)
        .map(p => p.slug)
        .filter(Boolean)
    )
  })

  let fields = []
  localesData.forEach(({ link, allPages, locale }) => {
    fields = fields.concat(
      generateLocalesSitemap(link, allPages, locale, slugSets)
    )
  })

  fields = getUniqueFields(fields)

  // 缓存：s-maxage 让 Vercel CDN 缓存 10 分钟，过期后
  // stale-while-revalidate 先回旧 sitemap、后台再生，
  // 爬虫不用等双库拉取；新文章最多延迟一个 s-maxage 周期进 sitemap
  ctx.res.setHeader(
    'Cache-Control',
    'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
  )
  return getServerSideSitemap(ctx, fields)
}

function buildAlternateRefs(normalizedLink, rawSlug, slugSets) {
  // allPages 里系列 slug 带前导斜杠（/series/开源工具推荐），先去掉再匹配
  const slug = rawSlug?.replace(/^\/+/, '')
  // 系列页中英文 slug 不同（series/开源工具推荐 vs series/Open-Source Tool Picks），
  // 同 slug 推导不出对应版，复用分类/标签/系列配对表换名
  const slugFor = item => {
    if (!slug?.startsWith('series/')) return slug
    let name = slug.slice('series/'.length).replace(/\/+$/, '').trim()
    for (let i = 0; i < 3; i++) {
      try {
        const d = decodeURIComponent(name)
        if (d === name) break
        name = d
      } catch (e) { break }
    }
    name = name.trim()
    // slugSets 里存的是当前语言的系列名；目标语言名靠配对表，
    // 配不上时原名（DeepSeek Harness 同名也在配对表里）
    const pair = SERIES_PAIRS.find(([zh, en]) => zh.trim() === name || en.trim() === name)
    if (!pair) return slug
    return `series/${item.hreflang === 'en' ? pair[1] : pair[0]}`
  }
  const inSet = (item, s) => {
    const set = slugSets[item.hreflang]
    if (!set) return false
    if (set.has(s)) return true
    // allPages 里的系列 slug 可能是 percent-encode 形式，解码后比
    for (const v of set) {
      try { if (decodeURIComponent(v).replace(/^\/+/, '') === s) return true } catch (e) {}
    }
    return false
  }
  // 系列页配对表里有的即双语都存在（系列页本身已在 sitemap 里），
  // 不再用 slugSets 门控：allPages 里系列 slug 编码形式不一，门控会误杀
  const isPairedSeries =
    slug?.startsWith('series/') &&
    (slugFor(LOCALES[0]) !== slugFor(LOCALES[1]) ||
      slugFor(LOCALES[0]) !== slug)
  const available = isPairedSeries
    ? LOCALES
    : LOCALES.filter(item => !slug || inSet(item, slugFor(item)))
  // 只有一个语言版本时不声明 hreflang，避免指向不存在的对应页
  if (available.length < 2) return undefined
  const refs = available.map(item => ({
    href: buildSitemapLoc({
      baseUrl: normalizedLink,
      locale: normalizeSitemapLocale(item.prefix),
      slug: slugFor(item)
    }),
    hreflang: item.hreflang
  }))
  refs.push({
    href: buildSitemapLoc({
      baseUrl: normalizedLink,
      slug: slugFor(LOCALES[0])
    }),
    hreflang: 'x-default'
  })
  return refs.filter(ref => Boolean(ref.href))
}

function generateLocalesSitemap(link, allPages, locale, slugSets) {
  const normalizedLink = normalizeSitemapBaseUrl(link)
  const normalizedLocale = normalizeSitemapLocale(locale)
  const dateNow = toSitemapDateString(new Date())

  const defaultField = slug => ({
    loc: buildSitemapLoc({
      baseUrl: normalizedLink,
      locale: normalizedLocale,
      slug
    }),
    lastmod: dateNow,
    changefreq: 'daily',
    priority: '0.7',
    // 首页/归档/分类/标签索引中英文都有，声明 hreflang 对应关系
    alternateRefs: buildAlternateRefs(normalizedLink, slug, {
      'zh-CN': new Set([slug]),
      en: new Set([slug])
    })
  })

  const defaultFields = [
    defaultField(undefined),
    defaultField('archive'),
    defaultField('category'),
    {
      loc: buildSitemapLoc({
        baseUrl: normalizedLink,
        locale: normalizedLocale,
        slug: 'rss/feed.xml'
      }),
      lastmod: dateNow,
      changefreq: 'daily',
      priority: '0.7'
    },
    // 搜索页 robots 禁抓，sitemap 不收录，避免自相矛盾
    defaultField('tag')
  ].filter(field => Boolean(field?.loc))

  const postFields =
    allPages
      ?.filter(isSitemapVisible)
      // 过滤掉外部链接(http开头)、锚点链接(#开头)和搜索页
      ?.filter(
        p =>
          p.slug &&
          !p.slug.startsWith('http') &&
          !p.slug.startsWith('#') &&
          p.slug !== 'search' &&
          !p.slug.startsWith('search/')
      )
      ?.map(post => {
        const loc = buildSitemapLoc({
          baseUrl: normalizedLink,
          locale: normalizedLocale,
          slug: post?.slug
        })
        if (!loc) return null

        const alternateRefs = buildAlternateRefs(
          normalizedLink,
          post.slug,
          slugSets
        )
        return {
          loc,
          // 未来日期（如提前发布的文章 date 在明天之后）钳到今天，
          // sitemap lastmod 写未来时间搜索引擎会忽略整条
          lastmod:
            toSitemapDateString(post?.publishDay, dateNow) > dateNow
              ? dateNow
              : toSitemapDateString(post?.publishDay, dateNow),
          changefreq: 'daily',
          priority: '0.7',
          ...(alternateRefs ? { alternateRefs } : {})
        }
      })
      ?.filter(Boolean) ?? []

  return defaultFields.concat(postFields)
}

function getUniqueFields(fields) {
  const uniqueFieldsMap = new Map()

  fields.forEach(field => {
    const existingField = uniqueFieldsMap.get(field.loc)

    if (!existingField || new Date(field.lastmod) > new Date(existingField.lastmod)) {
      uniqueFieldsMap.set(field.loc, field)
    }
  })

  return Array.from(uniqueFieldsMap.values())
}

export default () => { }
