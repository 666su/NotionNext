// pages/sitemap.xml.js
// 兜底版：/sitemap.xml 实际经 next.config beforeFiles rewrite 走
// app/sitemap-static 的静态 ISR；若 rewrite 被移除，这里仍可 SSR 生成。
import { buildSitemapFields } from '@/lib/seo/sitemapFields'
import { getServerSideSitemap } from 'next-sitemap'

export const getServerSideProps = async ctx => {
  const fields = await buildSitemapFields()
  ctx.res.setHeader(
    'Cache-Control',
    'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400'
  )
  return getServerSideSitemap(ctx, fields)
}

export default () => {}
