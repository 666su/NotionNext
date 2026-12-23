// app/sitemap-static/route.js
// sitemap 静态 ISR：构建时预生成，之后每小时后台再生，
// 爬虫永远拿到现成 XML，不再等中英文双库现拉（SSR MISS 曾达 60 秒，
// 疑似 GSC「无法抓取」根因）。/sitemap.xml 经 next.config beforeFiles
// rewrite 指到这里；pages/sitemap.xml.js 保留作兜底。
import {
  buildSitemapFields,
  serializeSitemapXml
} from '@/lib/seo/sitemapFields'

export const dynamic = 'force-static'
export const revalidate = 3600

export async function GET() {
  const fields = await buildSitemapFields()
  return new Response(serializeSitemapXml(fields), {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'Cache-Control':
        'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400'
    }
  })
}
