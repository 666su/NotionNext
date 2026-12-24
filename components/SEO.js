import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import { createSiteUrl, normalizeSiteUrl } from '@/lib/sitemap-utils'
import { isHttpLink, loadExternalResource } from '@/lib/utils'
import Head from 'next/head'
import { CATEGORY_PAIRS, TAG_PAIRS, SERIES_PAIRS, pairedName, encodePath } from '@/lib/seo/taxonomyPairs'
import { useRouter } from 'next/router'
import { useEffect } from 'react'

/**
 * 页面的Head头，有用于SEO
 * @param {*} param0
 * @returns
 */
const SEO = props => {
  const { children, siteInfo, post, NOTION_CONFIG, seoAlternateLocales } = props
  const PATH = siteConfig('PATH')
  const LINK = normalizeSiteUrl(
    siteConfig('LINK', siteInfo?.link, NOTION_CONFIG)
  )
  const SUB_PATH = siteConfig('SUB_PATH', '')
  let url = PATH?.length ? createSiteUrl(LINK, SUB_PATH) || LINK : LINK
  let image
  const router = useRouter()
  const meta = getSEOMeta(props, router, useGlobal()?.locale)
  const webFontUrl = siteConfig('FONT_URL')
  const hasWebFontUrl = Array.isArray(webFontUrl)
    ? webFontUrl.filter(Boolean).length > 0
    : Boolean(webFontUrl)

  useEffect(() => {
    if (!hasWebFontUrl) return

    const timeoutId = window.setTimeout(() => {
      // 使用WebFontLoader字体加载
      loadExternalResource(
        'https://cdnjs.cloudflare.com/ajax/libs/webfont/1.6.28/webfontloader.js',
        'js'
      ).then(url => {
        const WebFont = window?.WebFont
        if (WebFont) {
          // console.log('LoadWebFont', webFontUrl)
          WebFont.load({
            custom: {
              // families: ['"LXGW WenKai"'],
              urls: webFontUrl
            }
          })
        }
      })
    }, 1500)

    return () => window.clearTimeout(timeoutId)
  }, [hasWebFontUrl, webFontUrl])

  // SEO关键词
  const KEYWORDS = siteConfig('KEYWORDS')
  let keywords = meta?.tags || KEYWORDS
  if (post?.tags && post?.tags?.length > 0) {
    keywords = post?.tags?.join(',')
  }
  const baseUrl = url
  // 中英文是两个独立站点：canonical 必须自指当前语言的 URL，
  // 英文页不能再指向中文版，否则搜索引擎会把英文内容当副本不单独收录。
  // 英文首页冷生成/ISR 兜底时 router.locale 偶尔缺失，再按路径前缀兜底，
  // 保证 shell 页的 canonical/hreflang/OG 语言也正确，不回退成中文。
  const asPath = router?.asPath || ''
  const currentLocale =
    router?.locale === 'en' ||
    asPath === '/en' ||
    asPath.startsWith('/en/') ||
    asPath.startsWith('/en?')
      ? 'en'
      : 'zh-CN'
  const LOCALES = [
    { locale: 'zh-CN', hreflang: 'zh-CN', prefix: '' },
    { locale: 'en', hreflang: 'en', prefix: 'en' }
  ]
  const rawSlug = typeof meta?.slug === 'string' ? meta.slug.trim() : ''
  const slugPath = rawSlug.replace(/^\/+/, '').replace(/\/+$/, '')
  const isExternalSlug = /^(https?:)?\/\//i.test(rawSlug) || rawSlug.startsWith('#')
  const localizedUrl = prefix =>
    createSiteUrl(baseUrl, encodePath([prefix, slugPath].filter(Boolean).join('/'))) || baseUrl
  if (meta) {
    url = isExternalSlug
      ? createSiteUrl(baseUrl, rawSlug) || baseUrl
      : localizedUrl(currentLocale === 'en' ? 'en' : '')
    const rawImage =
      typeof meta.image === 'string' &&
      meta.image.trim() &&
      !/^(undefined|null)$/.test(meta.image.trim())
        ? meta.image
        : '/bg_image.jpg'
    image = getAbsoluteImageUrl(rawImage, LINK)
  }
  // hreflang：只声明确实存在对应语言版本的页面。
  // 首页/归档/分类/标签索引中英文都有；文章页由服务端查过另一语言库
  // 是否有同 slug 已发布文章（seoAlternateLocales），没有就不声明，
  // 避免指向 404。分类/标签详情页 slug 是本地化名称，不做对应声明。
  const symmetricRoutes = ['/', '/archive', '/category', '/tag']
  let alternateLocales = []
  if (!isExternalSlug && symmetricRoutes.includes(router?.route)) {
    alternateLocales = LOCALES.map(item => item.locale)
  } else if (!isExternalSlug && post && Array.isArray(seoAlternateLocales)) {
    alternateLocales = seoAlternateLocales
  }
  let alternateLinks =
    alternateLocales.length > 1
      ? LOCALES.filter(item => alternateLocales.includes(item.locale)).map(
          item => ({ hreflang: item.hreflang, href: localizedUrl(item.prefix) })
        )
      : []
  // 分类/标签/系列详情：按配对表双向 hreflang（名称本地化、空格 %20）
  const taxonomyRoute = {
    '/category/[category]': [CATEGORY_PAIRS, 'category', props.category],
    '/tag/[tag]': [TAG_PAIRS, 'tag', props.tag],
    '/series/[series]': [SERIES_PAIRS, 'series', props.series]
  }[router?.route]
  if (taxonomyRoute && taxonomyRoute[2]) {
    const [pairs, kind, name] = taxonomyRoute
    const other = pairedName(pairs, name, currentLocale)
    if (other) {
      const zhName = currentLocale === 'en' ? other : name
      const enName = currentLocale === 'en' ? name : other
      alternateLinks = [
        { hreflang: 'zh-CN', href: createSiteUrl(baseUrl, encodePath(`${kind}/${zhName}`)) },
        { hreflang: 'en', href: createSiteUrl(baseUrl, encodePath(`en/${kind}/${enName}`)) }
      ]
    }
  }
  const TITLE = siteConfig('TITLE')
  // 首页等页面的 title/description 依赖 Notion siteInfo；拉取失败时
  // 模板字符串会拼出 "undefined | undefined"。服务端 head 必须始终有
  // 真实 title/description，这里做兜底，搜索引擎抓首页不再是空的。
  const cleanSeoText = value => {
    if (typeof value !== 'string') return ''
    const text = value.trim()
    if (!text || /(^|\|)\s*(undefined|null)\s*(\||$)/.test(text)) return ''
    return text
  }
  const fallbackSiteTitle =
    currentLocale === 'en' ? "Jason's Blog" : 'Jason的博客'
  const rawSiteDesc = cleanSeoText(siteInfo?.description)
  const descLangOk =
    rawSiteDesc &&
    (currentLocale === 'en'
      ? !/[\u4e00-\u9fff]/.test(rawSiteDesc)
      : /[\u4e00-\u9fff]/.test(rawSiteDesc))
  // 站点简介太短（一个NotionNext搭建的博客 / A blog built with
  // NotionNext）时搜索引擎摘要信息量不足，用完整版兜底描述。
  const longSiteDescription =
    currentLocale === 'en'
      ? "Jason's Blog: hands-on notes on AI tools, open-source projects, soft routers and site building, with real deployment tests, pitfalls and tools you can use on Windows."
      : 'Jason的博客：记录 AI 工具、开源项目、软路由与建站的真实折腾过程，分享 Windows 上能直接用上的工具、部署实测和踩坑经验。'
  const descLongEnough =
    descLangOk &&
    rawSiteDesc.length >= (currentLocale === 'en' ? 70 : 40)
  const fallbackDescription = descLongEnough
    ? rawSiteDesc
    : longSiteDescription
  const normalizeTitle = t =>
    t
      .replace(/NotionNext BLOG/g, fallbackSiteTitle)
      .replace(/Jason[’']\s*s Blog/g, "Jason's Blog")
      .replace(/\|\s*loading\s*$/i, `| ${fallbackSiteTitle}`)
  const title = normalizeTitle(
    cleanSeoText(meta?.title) ||
      (router?.route === '/'
        ? `${fallbackSiteTitle} | ${fallbackDescription}`
        : fallbackSiteTitle)
  )
  const rawDesc = cleanSeoText(meta?.description)
  const isNoticeTemplateDesc =
    rawDesc &&
    (/类型为Notice/.test(rawDesc) || /type Notice are shown/i.test(rawDesc))
  const taxonomyDesc = taxonomyRoute?.[2]
    ? currentLocale === 'en'
      ? `All posts in ${taxonomyRoute[2]} on Jason's Blog: hands-on notes on AI tools, open-source projects, soft routers and site building, with real tests and pitfalls.`
      : `Jason的博客「${taxonomyRoute[2]}」下的全部文章：记录 AI 工具、开源项目、软路由与建站的真实折腾过程、部署实测和踩坑经验。`
    : null
  const description = taxonomyDesc || (isNoticeTemplateDesc
    ? currentLocale === 'en'
      ? "Announcements and site updates from Jason's Blog: new features, layout improvements and front-end changes readers can see."
      : 'Jason的博客公告与更新记录：新功能、排版优化和读者能看到的前端更新都在这里。'
    : rawDesc &&
        (currentLocale !== 'en' ||
          !/[\u4e00-\u9fff]/.test(rawDesc) ||
          meta?.type === 'Post') &&
        // 非文章页的短简介（首页/归档/友链等）换完整版描述；
        // 文章摘要是作者写的，短也保留原文。
        (meta?.type === 'Post' ||
          rawDesc.length >= (currentLocale === 'en' ? 70 : 40))
      ? rawDesc
      : fallbackDescription)
  const type = meta?.type === 'Post' ? 'article' : 'website'
  const language = currentLocale
  const lang = currentLocale === 'en' ? 'en_US' : 'zh_CN'
  const alternateOgLocale = currentLocale === 'en' ? 'zh_CN' : 'en_US'
  const isSearchRoute =
    router?.route === '/search' || router?.route?.startsWith('/search/')
  const category = Array.isArray(meta?.category)
    ? meta?.category?.[0]
    : meta?.category || KEYWORDS // section 主要是像是 category 這樣的分類，Facebook 用這個來抓連結的分類
  const favicon = siteConfig('BLOG_FAVICON')
  const BACKGROUND_DARK = siteConfig('BACKGROUND_DARK', '', NOTION_CONFIG)

  const SEO_BAIDU_SITE_VERIFICATION =
    siteConfig('SEO_BAIDU_SITE_VERIFICATION', null, NOTION_CONFIG) ||
    'codeva-uE43Tqi6Gj'

  const SEO_YANDEX_SITE_VERIFICATION =
    siteConfig('SEO_YANDEX_SITE_VERIFICATION', null, NOTION_CONFIG) ||
    'fd9ef08b3b8b8dbf'

  const SEO_SOGOU_SITE_VERIFICATION =
    siteConfig('SEO_SOGOU_SITE_VERIFICATION', null, NOTION_CONFIG) ||
    'V0Ju3kfOBa'

  const SEO_GOOGLE_SITE_VERIFICATION = siteConfig(
    'SEO_GOOGLE_SITE_VERIFICATION',
    null,
    NOTION_CONFIG
  )

  const BLOG_FAVICON = siteConfig('BLOG_FAVICON', null, NOTION_CONFIG)

  const COMMENT_WEBMENTION_ENABLE = siteConfig(
    'COMMENT_WEBMENTION_ENABLE',
    null,
    NOTION_CONFIG
  )

  const COMMENT_WEBMENTION_HOSTNAME = siteConfig(
    'COMMENT_WEBMENTION_HOSTNAME',
    null,
    NOTION_CONFIG
  )
  const COMMENT_WEBMENTION_AUTH = siteConfig(
    'COMMENT_WEBMENTION_AUTH',
    null,
    NOTION_CONFIG
  )
  const ANALYTICS_BUSUANZI_ENABLE = siteConfig(
    'ANALYTICS_BUSUANZI_ENABLE',
    null,
    NOTION_CONFIG
  )

  const FACEBOOK_PAGE = siteConfig('FACEBOOK_PAGE', null, NOTION_CONFIG)
  const TWITTER_SITE = siteConfig('TWITTER_SITE', '', NOTION_CONFIG)
  const TWITTER_CREATOR = siteConfig('TWITTER_CREATOR', '', NOTION_CONFIG)

  const AUTHOR = siteConfig('AUTHOR')
  return (
    <Head>
      <link rel='icon' href={favicon} />
      <title>{title}</title>
      <meta name='theme-color' content={BACKGROUND_DARK} />
      <meta
        name='viewport'
        content='width=device-width, initial-scale=1.0, maximum-scale=5.0, minimum-scale=1.0'
      />
      <meta
        name='robots'
        content={
          isSearchRoute
            ? 'noindex, follow'
            : 'follow, index, max-snippet:-1, max-image-preview:large, max-video-preview:-1'
        }
      />
      <meta charSet='UTF-8' />
      <meta name='format-detection' content='telephone=no' />
      <meta name='mobile-web-app-capable' content='yes' />
      <meta name='apple-mobile-web-app-capable' content='yes' />
      <meta name='apple-mobile-web-app-status-bar-style' content='default' />
      <meta name='apple-mobile-web-app-title' content={title} />

      {/* 搜索引擎验证 */}
      {SEO_GOOGLE_SITE_VERIFICATION && (
        <meta
          name='google-site-verification'
          content={SEO_GOOGLE_SITE_VERIFICATION}
        />
      )}
      {SEO_BAIDU_SITE_VERIFICATION && (
        <meta
          name='baidu-site-verification'
          content={SEO_BAIDU_SITE_VERIFICATION}
        />
      )}
      {SEO_YANDEX_SITE_VERIFICATION && (
        <meta
          name='yandex-verification'
          content={SEO_YANDEX_SITE_VERIFICATION}
        />
      )}
      {SEO_SOGOU_SITE_VERIFICATION && (
        <meta
          name='sogou_site_verification'
          content={SEO_SOGOU_SITE_VERIFICATION}
        />
      )}

      {/* 基础SEO元数据 */}
      <link rel='canonical' href={url} />
      {alternateLinks.map(item => (
        <link
          key={item.hreflang}
          rel='alternate'
          hrefLang={item.hreflang}
          href={item.href}
        />
      ))}
      {alternateLinks.length > 0 && (
        <link
          rel='alternate'
          hrefLang='x-default'
          href={
            alternateLinks.find(item => item.hreflang === 'zh-CN')?.href || url
          }
        />
      )}
      <meta name='keywords' content={keywords} />
      <meta name='description' content={description} />
      <meta name='author' content={AUTHOR} />
      <meta name='generator' content='NotionNext' />

      {/* 语言和地区 */}
      <meta httpEquiv='content-language' content={language} />
      <meta name='geo.region' content={siteConfig('GEO_REGION', 'CN')} />
      <meta name='geo.country' content={siteConfig('GEO_COUNTRY', 'CN')} />
      {/* Open Graph 元数据 */}
      <meta property='og:locale' content={lang} />
      {alternateLinks.length > 0 && (
        <meta property='og:locale:alternate' content={alternateOgLocale} />
      )}
      <meta property='og:title' content={title} />
      <meta property='og:description' content={description} />
      <meta property='og:url' content={url} />
      <meta property='og:image' content={image} />
      <meta property='og:image:width' content='1200' />
      <meta property='og:image:height' content='630' />
      <meta property='og:image:alt' content={title} />
      <meta property='og:site_name' content={fallbackSiteTitle} />
      <meta property='og:type' content={type} />

      {/* Twitter Card 元数据 */}
      <meta name='twitter:card' content='summary_large_image' />
      {TWITTER_SITE && <meta name='twitter:site' content={TWITTER_SITE} />}
      {TWITTER_CREATOR && (
        <meta name='twitter:creator' content={TWITTER_CREATOR} />
      )}
      <meta name='twitter:title' content={title} />
      <meta name='twitter:description' content={description} />
      <meta name='twitter:image' content={image} />
      <meta name='twitter:image:alt' content={title} />

      <link rel='icon' href={BLOG_FAVICON} />

      {COMMENT_WEBMENTION_ENABLE && (
        <>
          <link
            rel='webmention'
            href={`https://webmention.io/${COMMENT_WEBMENTION_HOSTNAME}/webmention`}
          />
          <link
            rel='pingback'
            href={`https://webmention.io/${COMMENT_WEBMENTION_HOSTNAME}/xmlrpc`}
          />
          {COMMENT_WEBMENTION_AUTH && (
            <link href={COMMENT_WEBMENTION_AUTH} rel='me' />
          )}
        </>
      )}

      {ANALYTICS_BUSUANZI_ENABLE && (
        <meta name='referrer' content='no-referrer-when-downgrade' />
      )}
      {/* 文章特定元数据 */}
      {meta?.type === 'Post' && (
        <>
          {meta.publishTime && (
            <meta property='article:published_time' content={meta.publishTime} />
          )}
          {meta.modifiedTime && (
            <meta
              property='article:modified_time'
              content={meta.modifiedTime}
            />
          )}
          <meta property='article:author' content={AUTHOR} />
          <meta property='article:section' content={category} />
          <meta property='article:tag' content={keywords} />
          {FACEBOOK_PAGE && (
            <meta property='article:publisher' content={FACEBOOK_PAGE} />
          )}
        </>
      )}

      {/* 结构化数据 */}
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            generateStructuredData({ ...meta, title, description }, siteInfo, url, image, AUTHOR, LINK, currentLocale, baseUrl)
          )
        }}
      />

      {/* DNS预取和预连接 */}
      {hasWebFontUrl && <link rel='dns-prefetch' href='//fonts.googleapis.com' />}
      <link rel='dns-prefetch' href='//www.google-analytics.com' />
      <link rel='dns-prefetch' href='//www.googletagmanager.com' />
      {hasWebFontUrl && (
        <link
          rel='preconnect'
          href='https://fonts.gstatic.com'
          crossOrigin='anonymous'
        />
      )}

      {children}
    </Head>
  )
}

/**
 * 生成结构化数据
 * @param {*} meta
 * @param {*} siteInfo
 * @param {*} url
 * @param {*} image
 * @param {*} author
 * @returns
 */
export const generateStructuredData = (
  meta,
  siteInfo,
  url,
  image,
  author,
  siteUrl,
  locale = 'zh-CN',
  baseUrl = siteUrl
) => {
  const siteName = locale === 'en' ? "Jason's Blog" : 'Jason的博客'
  const homeUrl = locale === 'en' ? `${baseUrl}/en` : baseUrl
  const baseData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: siteName,
    inLanguage: locale,
    description: meta?.description || siteInfo?.description,
    url: siteUrl,
    author: {
      '@type': 'Person',
      name: author
    },
    publisher: {
      '@type': 'Organization',
      name: siteName,
      logo: {
        '@type': 'ImageObject',
        url: getAbsoluteImageUrl(siteInfo?.icon, siteUrl)
      }
    }
  }

  // 如果是文章页面，添加文章结构化数据
  if (meta?.type === 'Post') {
    const posting = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      inLanguage: locale,
      headline: meta.title,
      description: meta.description,
      image: image,
      url: url,
      datePublished: meta.publishTime,
      dateModified: meta.modifiedTime || meta.publishTime,
      author: {
        '@type': 'Person',
        name: author
      },
      publisher: {
        '@type': 'Organization',
        name: siteName,
        logo: {
          '@type': 'ImageObject',
          url: getAbsoluteImageUrl(siteInfo?.icon, siteUrl)
        }
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': url
      },
      keywords: meta.tags?.join(', '),
      articleSection: meta.category
    }
    const crumbs = [
      { '@type': 'ListItem', position: 1, name: siteName, item: homeUrl }
    ]
    if (meta.category) {
      const kind = locale === 'en' ? 'en/category' : 'category'
      crumbs.push({
        '@type': 'ListItem',
        position: 2,
        name: meta.category,
        item: `${baseUrl}/${kind}/${encodeURIComponent(meta.category)}`
      })
    }
    crumbs.push({
      '@type': 'ListItem',
      position: crumbs.length + 1,
      name: String(meta.title || '').split(' | ')[0],
      item: url
    })
    return [
      posting,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        inLanguage: locale,
        itemListElement: crumbs
      }
    ]
  }

  return baseData
}

const getAbsoluteImageUrl = (image, siteUrl) => {
  if (typeof image !== 'string') return ''

  const rawImage = image.trim()
  if (!rawImage) return ''
  if (isHttpLink(rawImage) || rawImage.startsWith('data:')) {
    return rawImage
  }

  return createSiteUrl(siteUrl, rawImage) || rawImage
}

const getIsoTime = value => {
  if (!value) return undefined

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return undefined

  return date.toISOString()
}

/**
 * 获取SEO信息
 * @param {*} props
 * @param {*} router
 */
const getSEOMeta = (props, router, locale) => {
  const { post, siteInfo, tag, category, page, series } = props
  const keyword = router?.query?.s

  const TITLE = siteConfig('TITLE')
  switch (router.route) {
    case '/':
      return {
        title: `${siteInfo?.title} | ${siteInfo?.description}`,
        description: `${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: '',
        type: 'website'
      }
    case '/archive':
      return {
        title: `${locale.NAV.ARCHIVE} | ${siteInfo?.title}`,
        description: `${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'archive',
        type: 'website'
      }
    case '/page/[page]':
      return {
        title: `${page} | Page | ${siteInfo?.title}`,
        description: `${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'page/' + page,
        type: 'website'
      }
    case '/category/[category]':
      return {
        title: `${category} | ${locale.COMMON.CATEGORY} | ${siteInfo?.title}`,
        description: `${category} | ${siteInfo?.description}`,
        slug: 'category/' + category,
        image: `${siteInfo?.pageCover}`,
        type: 'website'
      }
    case '/category/[category]/page/[page]':
      return {
        title: `${category} | ${locale.COMMON.CATEGORY} | ${siteInfo?.title}`,
        description: `${category} | ${siteInfo?.description}`,
        slug: 'category/' + category,
        image: `${siteInfo?.pageCover}`,
        type: 'website'
      }
    case '/tag/[tag]':
    case '/tag/[tag]/page/[page]':
      return {
        title: `${tag} | ${locale.COMMON.TAGS} | ${siteInfo?.title}`,
        description: `${tag} | ${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'tag/' + tag,
        type: 'website'
      }
    case '/series/[series]':
      return {
        title: `${series} | ${siteInfo?.title}`,
        description: `${series}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'series/' + series,
        type: 'website'
      }
    case '/search':
      return {
        title: `${keyword || ''}${keyword ? ' | ' : ''}${locale.NAV.SEARCH} | ${siteInfo?.title}`,
        description: `${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'search',
        type: 'website'
      }
    case '/search/[keyword]':
    case '/search/[keyword]/page/[page]':
      return {
        title: `${keyword || ''}${keyword ? ' | ' : ''}${locale.NAV.SEARCH} | ${siteInfo?.title}`,
        description: TITLE,
        image: `${siteInfo?.pageCover}`,
        slug: 'search/' + (keyword || ''),
        type: 'website'
      }
    case '/404':
      return {
        title: `${siteInfo?.title} | ${locale.NAV.PAGE_NOT_FOUND}`,
        image: `${siteInfo?.pageCover}`
      }
    case '/tag':
      return {
        title: `${locale.COMMON.TAGS} | ${siteInfo?.title}`,
        description: `${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'tag',
        type: 'website'
      }
    case '/category':
      return {
        title: `${locale.COMMON.CATEGORY} | ${siteInfo?.title}`,
        description: `${siteInfo?.description}`,
        image: `${siteInfo?.pageCover}`,
        slug: 'category',
        type: 'website'
      }
    default:
      const category = Array.isArray(post?.category)
        ? post?.category?.[0]
        : post?.category
      return {
        title: post
          ? `${post?.title} | ${siteInfo?.title}`
          : `${siteInfo?.title}`,
        description: post?.summary,
        type: post?.type,
        slug: post?.slug,
        image: post?.pageCoverThumbnail || `${siteInfo?.pageCover}`,
        category,
        tags: post?.tags,
        publishDay: post?.publishDay,
        lastEditedDay: post?.lastEditedDay,
        publishTime:
          getIsoTime(post?.publishDate) ||
          getIsoTime(post?.date?.start_date),
        modifiedTime: getIsoTime(post?.lastEditedTime || post?.lastEditedDate)
      }
  }
}

export default SEO
// seo verification meta deployed
