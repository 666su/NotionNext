// lib/seo/sitemapFields.js
// sitemap 字段生成逻辑：pages 版（SSR 兜底）与 app 静态 ISR route 共用同一份，
// 避免两处逻辑漂移导致 loc/hreflang 不一致。
import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { fetchGlobalAllData, isFallbackSiteData } from '@/lib/db/SiteDataApi'
import {
  buildSitemapLoc,
  normalizeSitemapBaseUrl,
  normalizeSitemapLocale,
  toSitemapDateString
} from '@/lib/sitemap-utils'
import { extractLangId, extractLangPrefix } from '@/lib/utils/pageId'
import { SERIES_PAIRS } from '@/lib/seo/taxonomyPairs'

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


/**
 * 拉中英文双库（并行）并生成 sitemap fields。
 * 任一语言库拉取失败（兜底数据）时抛错：静态 ISR 再生失败会保留旧 sitemap，
 * 而不是把只有 oops 占位页的坏 sitemap 缓存一小时。
 */
export async function buildSitemapFields() {
  const siteIds = BLOG.NOTION_PAGE_ID.split(',')

  const localesData = await Promise.all(
    siteIds.map(async siteId => {
      const id = extractLangId(siteId)
      const locale = extractLangPrefix(siteId)
      const siteData = await fetchGlobalAllData({
        pageId: id,
        from: 'sitemap.xml',
        locale: locale || undefined
      })
      if (isFallbackSiteData(siteData)) {
        throw new Error(`sitemap: Notion 数据拉取失败 pageId=${id}`)
      }
      const link = siteConfig(
        'LINK',
        siteData?.siteInfo?.link,
        siteData.NOTION_CONFIG
      )
      return { link, allPages: siteData.allPages, locale }
    })
  )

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

  return getUniqueFields(fields)
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** fields -> sitemap XML 字符串（与 next-sitemap 输出同构） */
export function serializeSitemapXml(fields) {
  const urls = fields
    .map(field => {
      const alternates = (field.alternateRefs || [])
        .map(
          ref =>
            `    <xhtml:link rel="alternate" hreflang="${escapeXml(ref.hreflang)}" href="${escapeXml(ref.href)}"/>`
        )
        .join('\n')
      return [
        '  <url>',
        `    <loc>${escapeXml(field.loc)}</loc>`,
        field.lastmod ? `    <lastmod>${escapeXml(field.lastmod)}</lastmod>` : '',
        field.changefreq
          ? `    <changefreq>${escapeXml(field.changefreq)}</changefreq>`
          : '',
        field.priority ? `    <priority>${escapeXml(field.priority)}</priority>` : '',
        alternates,
        '  </url>'
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`
}
