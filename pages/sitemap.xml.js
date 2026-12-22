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

export const getServerSideProps = async ctx => {
  const siteIds = BLOG.NOTION_PAGE_ID.split(',')
  const localesData = []

  for (let index = 0; index < siteIds.length; index++) {
    const siteId = siteIds[index]
    const id = extractLangId(siteId)
    const locale = extractLangPrefix(siteId)
    // 第一个id站点默认语言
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
    localesData.push({ link, allPages: siteData.allPages, locale })
  }

  // 先算清每个语言已发布的 slug 集合，hreflang 只声明真实存在的对应版本，
  // 中文已发、英文未译的文章不会在 sitemap 里指向 404 的英文页。
  const slugSets = {}
  localesData.forEach(({ allPages, locale }) => {
    const hreflang = locale === 'en' ? 'en' : 'zh-CN'
    slugSets[hreflang] = new Set(
      (allPages || [])
        .filter(p => p.status === BLOG.NOTION_PROPERTY_NAME.status_publish)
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

  // 缓存
  ctx.res.setHeader(
    'Cache-Control',
    'public, max-age=600, stale-while-revalidate=59'
  )
  return getServerSideSitemap(ctx, fields)
}

function buildAlternateRefs(normalizedLink, slug, slugSets) {
  // 系列页中英文 slug 不同（series/开源工具推荐 vs series/Open-Source Tool Picks），
  // 同 slug 推导不出对应版，复用分类/标签/系列配对表换名
  const slugFor = item => {
    if (!slug?.startsWith('series/')) return slug
    const name = slug.slice('series/'.length)
    // slugSets 里存的是当前语言的系列名；目标语言名靠配对表，
    // 配不上时原名（DeepSeek Harness 同名也在配对表里）
    const pair = SERIES_PAIRS.find(([zh, en]) => zh === name || en === name)
    if (!pair) return slug
    return `series/${item.hreflang === 'en' ? pair[1] : pair[0]}`
  }
  const available = LOCALES.filter(
    item => !slug || slugSets[item.hreflang]?.has(slugFor(item))
  )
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
      ?.filter(p => p.status === BLOG.NOTION_PROPERTY_NAME.status_publish)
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
