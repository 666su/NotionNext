// import '@/styles/animate.css' // @see https://animate.style/
import '@/styles/globals.css'
import '@/styles/utility-patterns.css'

// core styles shared by all of react-notion-x (required)
import 'react-notion-x/src/styles.css' // 原版的react-notion-x
import '@/styles/notion.css' //  重写部分notion样式
import '@/styles/blogPet.css' // 桌宠样式（blog-pet- 前缀，独立命名）

import useAdjustStyle from '@/hooks/useAdjustStyle'
import { GlobalContextProvider } from '@/lib/global'
import { getBaseLayoutByTheme } from '@/themes/theme'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useMemo } from 'react'
import { getQueryParam } from '../lib/utils'
import ErrorHandler from '@/lib/utils/errorHandler'

// 各种扩展插件 这个要阻塞引入
import BLOG from '@/blog.config'
import ExternalPlugins from '@/components/ExternalPlugins'
import BlogPet from '@/components/BlogPet/BlogPet'
import Tracker from '@/components/Tracker'
import SEO from '@/components/SEO'
import { zhCN } from '@clerk/localizations'
import dynamic from 'next/dynamic'
// import { ClerkProvider } from '@clerk/nextjs'
const ClerkProvider = dynamic(() =>
  import('@clerk/nextjs').then(m => m.ClerkProvider)
)
// 私信悬浮入口：只在公开页面挂载，懒加载，不阻塞首屏
const MessageWidget = dynamic(() => import('@/components/messages/MessageWidget'), {
  ssr: false
})
const AppErrorBoundary = ErrorHandler.createErrorBoundary(
  <div style={{ padding: '2rem', textAlign: 'center', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
    <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Something went wrong</h1>
    <p style={{ color: '#666', marginBottom: '1.5rem' }}>An unexpected error occurred. Please refresh the page.</p>
    <button onClick={() => window.location.reload()} style={{ padding: '0.5rem 1.5rem', cursor: 'pointer', border: '1px solid #ccc', borderRadius: '4px', background: 'transparent' }}>Refresh</button>
  </div>
)

/**
 * App挂载DOM 入口文件
 * @param {*} param0
 * @returns
 */
const MyApp = ({ Component, pageProps }) => {
  // 一些可能出现 bug 的样式，可以统一放入该钩子进行调整
  useAdjustStyle()

  const route = useRouter()
  const queryTheme = getQueryParam(route.asPath, 'theme')
  const notionTheme = pageProps?.NOTION_CONFIG?.THEME
  const configTheme = BLOG.THEME
  const theme = useMemo(() => {
    return queryTheme || notionTheme || configTheme
  }, [queryTheme, notionTheme, configTheme])

  useEffect(() => {
    const source = queryTheme
      ? 'url:theme'
      : notionTheme
        ? 'notion:config'
        : 'blog/env:config'
    console.log(
      '[ThemeResolver][runtime-final]',
      JSON.stringify(
        {
          note: 'This is the final theme used for rendering.',
          configTheme,
          notionTheme: notionTheme || null,
          queryTheme: queryTheme || null,
          finalTheme: theme,
          source
        },
        null,
        2
      )
    )
  }, [configTheme, notionTheme, queryTheme, theme])

  // Previous Posts / 之前文章链接：给该小节的链接行打标，去掉下划线（样式见 globals.css）
  useEffect(() => {
    const mark = () => {
      document.querySelectorAll('.notion-text, .notion-h1, .notion-h2, .notion-h3').forEach(el => {
        const text = (el.textContent || '').trim()
        if (text !== 'Previous Posts' && text !== '之前文章链接') return
        let node = el.nextElementSibling
        while (node && !/notion-h[123]/.test(node.className || '')) {
          node.classList.add('prev-posts-row')
          node = node.nextElementSibling
        }
      })
    }
    mark()
    const t = setTimeout(mark, 800)
    return () => clearTimeout(t)
  }, [route.asPath])

  // 整体布局
  const GLayout = useCallback(
    props => {
      const Layout = getBaseLayoutByTheme(theme)
      return <Layout {...props} />
    },
    [theme]
  )

  const enableClerk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  // 后台路由完全脱离博客主题外壳：不渲染 LayoutBase / SEO / 第三方插件 / 桌宠。
  // 判断只依赖 pathname 前缀，默认分支保持原样，避免影响公开页面。
  const isAdminRoute =
    route.pathname === '/admin' || route.pathname.startsWith('/admin/')
  // 私密会话页：不套博客外壳（不加载第三方插件、桌宠、统计），只渲染页面本身
  const isMessagesRoute =
    route.pathname === '/message' || route.pathname.startsWith('/message/')
  const content = (
    <AppErrorBoundary>
      <GlobalContextProvider {...pageProps}>
        {isAdminRoute ? (
          <Component {...pageProps} />
        ) : isMessagesRoute ? (
          <Component {...pageProps} />
        ) : (
          <>
            {/* SEO 必须在动态布局外：布局 chunk 冷加载时 children 不参与 SSR，
                放在 GLayout 里会让首屏/爬虫拿到的 head 没有 title/description/
                canonical/hreflang（英文首页曾间歇缺失就是这个原因）。 */}
            <SEO {...pageProps} />
            <GLayout {...pageProps}>
              <Component {...pageProps} />
            </GLayout>
            <ExternalPlugins {...pageProps} />
            <BlogPet />
            <Tracker />
            <MessageWidget />
          </>
        )}
      </GlobalContextProvider>
    </AppErrorBoundary>
  )
  return (
    <>
      {enableClerk ? (
        <ClerkProvider localization={zhCN}>{content}</ClerkProvider>
      ) : (
        content
      )}
    </>
  )
}

export default MyApp
