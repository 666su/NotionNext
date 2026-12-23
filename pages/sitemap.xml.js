// pages/sitemap.xml.js
// /sitemap.xml 由这里 SSR 生成：双库并行拉取（lib/seo/sitemapFields），
// CDN s-maxage=3600 + stale-while-revalidate=86400，爬虫拿到缓存版不等生成。
// 不要改 app 目录静态 route：exportPathMap 与 app 不兼容会构建失败。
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
