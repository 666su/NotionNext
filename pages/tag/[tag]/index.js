import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { attachSeriesPosts, fetchGlobalAllData, isFallbackSiteData } from '@/lib/db/SiteDataApi'
import { DynamicLayout } from '@/themes/theme'
import { TAG_PAIRS, pairedName } from '@/lib/seo/taxonomyPairs'

/**
 * 标签下的文章列表
 * @param {*} props
 * @returns
 */
const Tag = props => {
  const theme = siteConfig('THEME', BLOG.THEME, props.NOTION_CONFIG)
  return <DynamicLayout theme={theme} layoutName='LayoutPostList' {...props} />
}

export async function getStaticProps({ params: { tag }, locale }) {
  const from = 'tag-props'
  let props = await fetchGlobalAllData({ from, locale })
  for (let i = 0; i < 6 && isFallbackSiteData(props); i++) {
    await new Promise(r => setTimeout(r, 800 * (i + 1)))
    props = await fetchGlobalAllData({ from, locale })
  }
  if (isFallbackSiteData(props)) throw new Error('Notion data unavailable')

  // 过滤状态
  props.posts = props.allPages
    ?.filter(page => page.type === 'Post' && page.status === 'Published')
    .filter(post => post && post?.tags && post?.tags.includes(tag))

  // 处理文章页数
  props.postCount = props.posts.length

  // 系列分组要用全量列表，先留存一份再按分页裁剪 props.posts
  const allTagPosts = props.posts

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

  if (!allTagPosts?.length) return { notFound: true, revalidate: 60 }
  attachSeriesPosts(props, allTagPosts)

  props.tag = tag
  delete props.allPages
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

/**
 * 获取所有的标签
 * @returns
 * @param tags
 */
function getTagNames(tags) {
  if (!Array.isArray(tags)) {
    return []
  }
  const tagNames = []
  tags.forEach(tag => {
    tagNames.push(tag.name)
  })
  return tagNames
}

export async function getStaticPaths() {
  const from = 'tag-static-path'
  const { tagOptions } = await fetchGlobalAllData({ from })
  const tagNames = getTagNames(tagOptions)

  const names = new Set(tagNames)
  TAG_PAIRS.flat().forEach(n => names.add(n))
  return {
    paths: [...names].flatMap(tag => [
      { params: { tag } },
      { params: { tag }, locale: 'en' }
    ]),
    fallback: 'blocking'
  }
}

export default Tag
