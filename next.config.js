const fs = require('node:fs')
const path = require('node:path')
const BLOG = require('./blog.config')
const { extractLangPrefix } = require('./lib/utils/pageId')
const { isExport } = require('./lib/utils/buildMode')
const { getStaticPageGenerationTimeoutSec } = require('./lib/build/buildEnv')

// 打包时是否分析代码
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: BLOG.BUNDLE_ANALYZER
})

// 扫描项目 /themes下的目录名
const themes = scanSubdirectories(path.resolve(__dirname, 'themes'))
// 检测用户开启的多语言
const locales = (function () {
  // 根据BLOG_NOTION_PAGE_ID 检查支持多少种语言数据.
  // 支持如下格式配置多个语言的页面id xxx,zh:xxx,en:xxx
  const langs = [BLOG.LANG]
  if (BLOG.NOTION_PAGE_ID.indexOf(',') > 0) {
    const siteIds = BLOG.NOTION_PAGE_ID.split(',')
    for (const siteId of siteIds) {
      const prefix = extractLangPrefix(siteId)
      // 如果包含前缀 例如 zh , en 等
      if (prefix) {
        if (!langs.includes(prefix)) {
          langs.push(prefix)
        }
      }
    }
  }
  return langs
})()

// next dev 时配置可能被多个 worker 各自加载一次，globalThis 无法跨进程去重；用独占文件锁只打印一行。
;(function printDevCacheHint() {
  if (process.env.npm_lifecycle_event !== 'dev') return
  const lockFile = path.join(__dirname, '.next', 'dev-cache-hint.lock')
  const siblingWindowMs = 15_000 // 同一次 dev 内多 worker；间隔超过则视为新会话，删掉旧锁再提示
  try {
    fs.mkdirSync(path.dirname(lockFile), { recursive: true })
    if (fs.existsSync(lockFile)) {
      const age = Date.now() - fs.statSync(lockFile).mtimeMs
      if (age < siblingWindowMs) {
        return
      }
      try {
        fs.unlinkSync(lockFile)
      } catch (err) {
        if (err && err.code !== 'ENOENT') return
      }
    }
  } catch (_) {
    return
  }
  try {
    fs.closeSync(fs.openSync(lockFile, 'wx'))
  } catch (e) {
    if (e && e.code === 'EEXIST') return
    return
  }
  console.log(
    '[NotionNext] Dev cache ON (ENABLE_CACHE=true); live Notion data → ENABLE_CACHE=false in .env.local'
  )
})()

// 编译前执行
// eslint-disable-next-line no-unused-vars
const preBuild = (function () {
  if (
    process.env.npm_lifecycle_event !== 'export' &&
    process.env.npm_lifecycle_event !== 'build'
  ) {
    return
  }
  // 删除 public/sitemap.xml 文件 ； 否则会和/pages/sitemap.xml.js 冲突。
  if (process.env.NEXT_PRIVATE_BUILD_WORKER) {
    return
  }
  const sitemapPath = path.resolve(__dirname, 'public', 'sitemap.xml')
  if (fs.existsSync(sitemapPath)) {
    fs.unlinkSync(sitemapPath)
    console.log('Deleted existing sitemap.xml from public directory')
  }

  const sitemap2Path = path.resolve(__dirname, 'sitemap.xml')
  if (fs.existsSync(sitemap2Path)) {
    fs.unlinkSync(sitemap2Path)
    console.log('Deleted existing sitemap.xml from root directory')
  }

  // 构建前删除遗留的静态 RSS 产物，避免与生成逻辑不一致时读到过时 feed（源自 PR #3123 的单一补丁）
  const rssDir = path.resolve(__dirname, 'public', 'rss')
  for (const name of ['feed.xml', 'atom.xml', 'feed.json']) {
    const rssPath = path.join(rssDir, name)
    if (fs.existsSync(rssPath)) {
      fs.unlinkSync(rssPath)
      console.log(`Deleted existing ${name} from public/rss`)
    }
  }

  const notionCacheRoot = path.resolve(__dirname, '.next', 'cache', 'notion')
  const dataDir = path.join(notionCacheRoot, 'data')
  const prefetchDir = path.join(notionCacheRoot, 'sessions')
  const sessionFile = path.join(notionCacheRoot, 'build-session.json')
  const sessionId = `${process.env.npm_lifecycle_event}-${Date.now()}-${process.pid}`

  if (process.env.NOTION_BUILD_CACHE_PURGE_DATA === 'true') {
    fs.rmSync(dataDir, { recursive: true, force: true })
    console.log('Purged persistent Notion data cache')
  } else {
    pruneTransientNotionDataCache(dataDir)
    console.log('Preserved versioned Notion page block cache')
  }
  fs.rmSync(prefetchDir, { recursive: true, force: true })
  fs.mkdirSync(notionCacheRoot, { recursive: true })
  fs.writeFileSync(
    sessionFile,
    JSON.stringify(
      {
        sessionId,
        createdAt: new Date().toISOString(),
        lifecycle: process.env.npm_lifecycle_event,
        pid: process.pid
      },
      null,
      2
    )
  )
  console.log('Prepared Notion build session', sessionId)
})()

function isVersionedPageBlockCacheKey(key) {
  return /^page_block_.+_\d{10,}$/.test(String(key || ''))
}

function pruneTransientNotionDataCache(dataDir) {
  if (!fs.existsSync(dataDir)) {
    return
  }

  let removed = 0
  let kept = 0
  for (const name of fs.readdirSync(dataDir)) {
    if (!name.endsWith('.json')) continue

    const file = path.join(dataDir, name)
    try {
      const entry = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (isVersionedPageBlockCacheKey(entry?.key)) {
        kept++
        continue
      }
    } catch {}

    fs.rmSync(file, { force: true })
    removed++
  }

  console.log(
    `Pruned transient Notion cache entries: removed=${removed} kept=${kept}`
  )
}

/**
 * 扫描指定目录下的文件夹名，用于获取所有主题
 * @param {*} directory
 * @returns
 */
function scanSubdirectories(directory) {
  const subdirectories = []

  fs.readdirSync(directory).forEach(file => {
    const fullPath = path.join(directory, file)
    const stats = fs.statSync(fullPath)
    if (stats.isDirectory()) {
      subdirectories.push(file)
    }

    // subdirectories.push(file)
  })

  return subdirectories
}

/**
 * @type {import('next').NextConfig}
 */

function getOutput() {
  if (isExport()) return 'export'
  if (process.env.NEXT_BUILD_STANDALONE === 'true') return 'standalone'
  return undefined
}

const nextConfig = {
  // Windows 上 `.next/export` 偶尔被实时扫描锁住（EBUSY），可用 NEXT_DIST_DIR 换一个输出目录再构建；
  // 默认仍为 `.next`，不影响 Vercel。
  distDir: process.env.NEXT_DIST_DIR || '.next',
  eslint: {
    ignoreDuringBuilds: true
  },
  output: getOutput(),
  staticPageGenerationTimeout: getStaticPageGenerationTimeoutSec(),

  // 性能优化配置
  compress: true,
  poweredByHeader: false,
  generateEtags: true,

  // 构建优化（Next.js 15 起 SWC 压缩默认开启，swcMinify 已被移除）
  modularizeImports: {
    '@heroicons/react/24/outline': {
      transform: '@heroicons/react/24/outline/{{member}}'
    },
    '@heroicons/react/24/solid': {
      transform: '@heroicons/react/24/solid/{{member}}'
    }
  },
  // 多语言， 在export时禁用
  i18n: process.env.EXPORT
    ? undefined
    : {
      // 语言分流统一由 middleware.ts 实现（手动 cookie > Accept-Language，爬虫除外）；
      // 关闭 Next 内置检测，避免与 middleware 双重重定向甚至循环。
      localeDetection: false,
      defaultLocale: BLOG.LANG,
      // 支持的所有多语言,按需填写即可
      locales: locales
    },
  images: {
    // 图片压缩和格式优化
    formats: ['image/avif', 'image/webp'],
    // 图片尺寸优化
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // NotionNext 站长图源不可控（任意外链），这里放开 http/https 远程图片来源
    // 说明：这会显著降低“域名白名单漏配导致图片不显示”的概率
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**'
      },
      {
        protocol: 'http',
        hostname: '**'
      }
    ],
    // 图片加载器优化
    loader: 'default',
    // 图片缓存优化
    minimumCacheTTL: 60 * 60 * 24 * 7, // 7天
    // 危险的允许SVG
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;"
  },

  // 默认将feed重定向至 /public/rss/feed.xml
  redirects: process.env.EXPORT
    ? undefined
    : () => {
      return [
        {
          source: '/feed',
          destination: '/rss/feed.xml',
          permanent: true
        }
      ]
    },
  // 重写url
  rewrites: process.env.EXPORT
    ? undefined
    : () => {
      // 处理多语言重定向
      const langsRewrites = []
      if (BLOG.NOTION_PAGE_ID.indexOf(',') > 0) {
        const siteIds = BLOG.NOTION_PAGE_ID.split(',')
        const langs = []
        for (const siteId of siteIds) {
          const prefix = extractLangPrefix(siteId)
          // 如果包含前缀 例如 zh , en 等
          if (prefix) {
            langs.push(prefix)
          }
          console.log('[Locales]', siteId)
        }

        // 映射多语言
        // 示例： source: '/:locale(zh|en)/:path*' ; :locale() 会将语言放入重写后的 `?locale=` 中。
        langsRewrites.push(
          {
            source: `/:locale(${langs.join('|')})/:path*`,
            destination: '/:path*'
          },
          // 匹配没有路径的情况，例如 [domain]/zh 或 [domain]/en
          {
            source: `/:locale(${langs.join('|')})`,
            destination: '/'
          },
          // 匹配没有路径的情况，例如 [domain]/zh/ 或 [domain]/en/
          {
            source: `/:locale(${langs.join('|')})/`,
            destination: '/'
          }
        )
      }

      return {
        // sitemap 直接走 pages/sitemap.xml.js（双库并行拉取 + CDN
        // s-maxage/SWR 长缓存）；不要再加 app 目录静态 route：
        // 本仓库 next.config 用了 exportPathMap，Next 15 下与 app 目录
        // 不兼容，构建直接失败（2026-12-23 实测）。
        beforeFiles: [],
        afterFiles: [
        ...langsRewrites,
        // RSS fallback: when static file doesn't exist, route to API
        {
          source: '/rss/feed.xml',
          destination: '/api/rss'
        },
        {
          source: '/rss/atom.xml',
          destination: '/api/rss?format=atom'
        },
        {
          source: '/rss/feed.json',
          destination: '/api/rss?format=json'
        },
        // robots.txt 由 API 动态生成（Sitemap 域名随站点配置变化，静态文件写不死）
        {
          source: '/robots.txt',
          destination: '/api/robots'
        },
        // 伪静态重写
        {
          source: '/:path*.html',
          destination: '/:path*'
        }
        ]
      }
    },
  headers: process.env.EXPORT
    ? undefined
    : () => {
      return [
        {
          source: '/vendor/fontawesome/:path*',
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=31536000, immutable'
            }
          ]
        },
        {
          source: '/:path*{/}?',
          headers: [
            // 为了博客兼容性，不做过多安全限制
            { key: 'Access-Control-Allow-Credentials', value: 'true' },
            { key: 'Access-Control-Allow-Origin', value: '*' },
            {
              key: 'Access-Control-Allow-Methods',
              value: 'GET,OPTIONS,PATCH,DELETE,POST,PUT'
            },
            {
              key: 'Access-Control-Allow-Headers',
              value:
                'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
            }
            // 安全头部 相关配置，谨慎开启
            //   { key: 'X-Frame-Options', value: 'DENY' },
            //   { key: 'X-Content-Type-Options', value: 'nosniff' },
            //   { key: 'X-XSS-Protection', value: '1; mode=block' },
            //   { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            //   { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
            //   {
            //     key: 'Strict-Transport-Security',
            //     value: 'max-age=31536000; includeSubDomains; preload'
            //   },
            //   {
            //     key: 'Content-Security-Policy',
            //     value: [
            //       "default-src 'self'",
            //       "script-src 'self' 'unsafe-inline' 'unsafe-eval' *.googleapis.com *.gstatic.com *.google-analytics.com *.googletagmanager.com",
            //       "style-src 'self' 'unsafe-inline' *.googleapis.com *.gstatic.com",
            //       "img-src 'self' data: blob: *.notion.so *.unsplash.com *.githubusercontent.com *.gravatar.com",
            //       "font-src 'self' *.googleapis.com *.gstatic.com",
            //       "connect-src 'self' *.google-analytics.com *.googletagmanager.com",
            //       "frame-src 'self' *.youtube.com *.vimeo.com",
            //       "object-src 'none'",
            //       "base-uri 'self'",
            //       "form-action 'self'"
            //     ].join('; ')
            //   },

            //   // CORS 配置（更严格）
            //   { key: 'Access-Control-Allow-Credentials', value: 'false' },
            //   {
            //     key: 'Access-Control-Allow-Origin',
            //     value: process.env.NODE_ENV === 'production'
            //       ? siteConfig('LINK') || 'https://yourdomain.com'
            //       : '*'
            //   },
            //   { key: 'Access-Control-Max-Age', value: '86400' }
          ]
        },
        // Jason Blog Admin：后台页面与接口禁止缓存 / 禁止索引 / 禁止被 iframe 嵌套
        // 注意：这些规则写在全站规则之后，同 key 时后者生效。
        {
          source: '/admin',
          headers: [
            {
              key: 'Cache-Control',
              value: 'private, no-store, max-age=0, must-revalidate'
            },
            { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
            { key: 'X-Frame-Options', value: 'DENY' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'no-referrer' }
          ]
        },
        {
          source: '/admin/:path*',
          headers: [
            {
              key: 'Cache-Control',
              value: 'private, no-store, max-age=0, must-revalidate'
            },
            { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
            { key: 'X-Frame-Options', value: 'DENY' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'no-referrer' }
          ]
        },
        // 私信：页面与接口都禁止缓存 / 索引 / 被 iframe 嵌套
        {
          source: '/message/:path*',
          headers: [
            { key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' },
            { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
            { key: 'Referrer-Policy', value: 'no-referrer' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'X-Frame-Options', value: 'DENY' }
          ]
        },
        {
          // 覆盖全站 CORS：私信接口只接受同源（跨域 JS 读不到响应）
          source: '/api/messages/:path*',
          headers: [
            { key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' },
            { key: 'Access-Control-Allow-Origin', value: '' },
            { key: 'Vary', value: 'Origin' },
            { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
            { key: 'Referrer-Policy', value: 'no-referrer' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'X-Frame-Options', value: 'DENY' }
          ]
        },
        {
          source: '/api/admin/:path*',
          headers: [
            {
              key: 'Cache-Control',
              value: 'private, no-store, max-age=0, must-revalidate'
            },
            { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'no-referrer' }
          ]
        },
        //   {
        //     source: '/api/:path*',
        //     headers: [
        //       // API 特定的安全头部
        //       { key: 'X-Frame-Options', value: 'DENY' },
        //       { key: 'X-Content-Type-Options', value: 'nosniff' },
        //       { key: 'Cache-Control', value: 'no-store, max-age=0' },
        //       {
        //         key: 'Access-Control-Allow-Methods',
        //         value: 'GET,POST,PUT,DELETE,OPTIONS'
        //       }
        //     ]
        //   }
      ]
    },
  webpack: (config, { dev, isServer }) => {
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      {
        module: /[\\/]next[\\/]dist[\\/]esm[\\/]client[\\/]components[\\/]navigation\.js$/,
        message: /useContext.*not exported from ['"]react['"]/i
      }
    ]

    // 动态主题：添加 resolve.alias 配置，将动态路径映射到实际路径
    config.resolve.alias['@'] = path.resolve(__dirname)
    config.resolve.alias['lodash.throttle'] = path.resolve(
      __dirname,
      'lib/utils/throttle.js'
    )

    if (!isServer) {
      console.log(
        '[ThemeResolver][webpack]',
        JSON.stringify({
          note:
            'Layouts load via dynamic import(@/themes/<name>). Theme folder follows runtime NEXT_PUBLIC_THEME / Notion; no compile-time @theme-components alias.',
          envTheme: process.env.NEXT_PUBLIC_THEME || null,
          configTheme: BLOG.THEME,
          themeFolderPath: path.resolve(__dirname, 'themes', BLOG.THEME)
        })
      )
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        dns: false,
        path: false
      }
    }
    return config
  }
  ,
  experimental: {
    // 预渲染并发降到 2：全量预构建时多 worker 并发拉 Notion 易触发 429
    cpus: 2,
    scrollRestoration: true,
    // 性能优化实验性功能
    optimizePackageImports: ['@heroicons/react', 'lodash']
  },
  exportPathMap: function (
    defaultPathMap,
    { dev, dir, outDir, distDir, buildId }
  ) {
    // export 静态导出时 忽略/pages/sitemap.xml.js ， 否则和getServerSideProps这个动态文件冲突
    const pages = { ...defaultPathMap }
    delete pages['/sitemap.xml']
    delete pages['/auth']
    return pages
  },
  publicRuntimeConfig: {
    // 这里的配置既可以服务端获取到，也可以在浏览器端获取到
    THEMES: themes
  }
}

module.exports = process.env.ANALYZE
  ? withBundleAnalyzer(nextConfig)
  : nextConfig
