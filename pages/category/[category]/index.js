import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { attachSeriesPosts, fetchGlobalAllData, isFallbackSiteData } from '@/lib/db/SiteDataApi'
import { DynamicLayout } from '@/themes/theme'
import { CATEGORY_PAIRS, pairedName } from '@/lib/seo/taxonomyPairs'

/**
 * 分类页
 * @param {*} props
 * @returns
 */
export default function Category(props) {
  const theme = siteConfig('THEME', BLOG.THEME, props.NOTION_CONFIG)
  return <DynamicLayout theme={theme} layoutName='LayoutPostList' {...props} />
}

export async function getStaticProps({ params: { category }, locale }) {
  const from = 'category-props'
  let props = await fetchGlobalAllData({ from, locale })
  for (let i = 0; i < 3 && isFallbackSiteData(props); i++) {
    await new Promise(r => setTimeout(r, 800 * (i + 1)))
    props = await fetchGlobalAllData({ from, locale })
  }
  if (isFallbackSiteData(props)) throw new Error('Notion data unavailable')

  // 过滤状态
  props.posts = props.allPages?.filter(
    page => page.type === 'Post' && page.status === 'Published'
  )
  // 处理过滤
  props.posts = props.posts.filter(
    post => post && post.category && post.category.includes(category)
  )

  // 处理文章页数
  props.postCount = props.posts.length
  // 系列分组要用全量列表，先留存一份再按分页裁剪 props.posts
  const allCategoryPosts = props.posts
  // 处理分页
  const POST_LIST_STYLE = siteConfig(
    'POST_LIST_STYLE',
    'page',
    props?.NOTION_CONFIG
  )
  if (POST_LIST_STYLE === 'scroll') {
    // 滚动列表 给前端返回所有数据
  } else if (POST_LIST_STYLE === 'page') {
    props.posts = props.posts?.slice(
      0,
      siteConfig('POSTS_PER_PAGE', 12, props?.NOTION_CONFIG)
    )
  }

  if (!allCategoryPosts.length) return { notFound: true, revalidate: 60 }
  attachSeriesPosts(props, allCategoryPosts)

  delete props.allPages

  props = { ...props, category }

  return {
    props,
    revalidate: process.env.EXPORT
      ? undefined
      : siteConfig(
          'NEXT_REVALIDATE_SECOND',
          BLOG.NEXT_REVALIDATE_SECOND,
          props.NOTION_CONFIG
        )
  }
}

export async function getStaticPaths() {
  const from = 'category-paths'
  const { categoryOptions } = await fetchGlobalAllData({ from })
  const categories = Array.isArray(categoryOptions) ? categoryOptions : []
  const names = new Set()
  categories.forEach(c => c?.name && names.add(c.name))
  CATEGORY_PAIRS.flat().forEach(n => names.add(n))
  return {
    paths: [...names].flatMap(name => [
      { params: { category: name } },
      { params: { category: name }, locale: 'en' }
    ]),
    fallback: 'blocking'
  }
}
