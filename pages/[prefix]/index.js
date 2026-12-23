import BLOG from '@/blog.config'
import useNotification from '@/components/Notification'
import TechGrow from '@/components/TechGrow'
import { siteConfig } from '@/lib/config'
import { resolvePostProps } from '@/lib/db/SiteDataApi'
import { useGlobal } from '@/lib/global'
import { getPageTableOfContents } from '@/lib/db/notion/getPageTableOfContents'
import {
  getPasswordQuery,
  getPasswordStoragePath,
  sha256Digest
} from '@/lib/utils/password'
import { checkSlugHasNoSlash } from '@/lib/utils/post'
import { DynamicLayout } from '@/themes/theme'
import md5 from 'js-md5'
import { useRouter } from 'next/router'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'
import { getStaticPathsBase } from '@/lib/build/staticPaths'
import { isExport } from '@/lib/utils/buildMode'

const isStaticExport = process.env.EXPORT === 'true'

/**
 * 根据notion的slug访问页面
 * 只解析一级目录例如 /about
 * @param {*} props
 * @returns
 */
const Slug = props => {
  const { post } = props
  const router = useRouter()
  const { locale } = useGlobal()

  // 文章锁🔐
  const [lock, setLock] = useState(post?.password && post?.password !== '')
  const { showNotification, Notification } = useNotification()

  /**
   * 验证文章密码
   * @param {*} passInput
   */
  const validPassword = passInput => {
    if (!post) {
      return false
    }
    const legacy = md5(String(post?.slug ?? '') + passInput)
    const nextHash = sha256Digest(passInput)
    if (nextHash === post?.password || legacy === post?.password) {
      setLock(false)
      // 输入密码存入 localStorage；键仅含 pathname，避免 query/hash 导致读写不一致（PR #3389）
      localStorage.setItem(
        'password_' + getPasswordStoragePath(router.asPath),
        passInput
      )
      showNotification(locale.COMMON.ARTICLE_UNLOCK_TIPS) // 设置解锁成功提示显示
      return true
    }
    return false
  }

  // 文章加载
  useEffect(() => {
    // 文章加密
    if (post?.password && post?.password !== '') {
      setLock(true)
    } else {
      setLock(false)
    }

    // 读取上次记录 自动提交密码
    const passInputs = getPasswordQuery(router.asPath)
    if (passInputs.length > 0) {
      for (const passInput of passInputs) {
        if (validPassword(passInput)) {
          break // 密码验证成功，停止尝试
        }
      }
    }
    // validPassword 内部依赖 post / router 同时也已在依赖里
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post, router.asPath])

  // 文章加载
  useEffect(() => {
    if (lock) {
      return
    }
    // 文章解锁后生成目录与内容
    if (post?.blockMap?.block) {
      post.content = Object.keys(post.blockMap.block).filter(
        key => post.blockMap.block[key]?.value?.parent_id === post.id
      )
      post.toc = getPageTableOfContents(post, post.blockMap)
    }
  }, [router, lock, post])

  props = { ...props, lock, validPassword }
  const theme = siteConfig('THEME', BLOG.THEME, props.NOTION_CONFIG)
  return (
    <>
      {/* 文章布局 */}
      <DynamicLayout theme={theme} layoutName='LayoutSlug' {...props} />
      {/* SSR 内链：上下篇/相关文章必须在服务端 HTML 里（布局 chunk 冷加载时
          正文区不参与 SSR，爬虫此前在文章页几乎抓不到站内链接） */}
      {post?.type === 'Post' && (
        <nav
          aria-label={router.locale === 'en' ? 'More posts' : '更多文章'}
          style={{ maxWidth: '56rem', margin: '0 auto', padding: '1rem' }}>
          <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem 1.5rem', listStyle: 'none', padding: 0 }}>
            {[props.prev, props.next, ...(props.recommendPosts || [])]
              .filter(
                (item, idx, arr) =>
                  item?.slug &&
                  item.slug !== post.slug &&
                  !item.slug.endsWith('gonggao') &&
                  arr.findIndex(x => x?.slug === item.slug) === idx
              )
              .slice(0, 6)
              .map(item => (
                <li key={item.slug}>
                  <a
                    href={`${router.locale === 'en' ? '/en' : ''}/article/${item.slug.split('/').pop()}`}>
                    {item.title}
                  </a>
                </li>
              ))}
          </ul>
        </nav>
      )}
      {/* 解锁密码提示框 */}
      {post?.password && post?.password !== '' && !lock && <Notification />}
      {/* 导流工具 */}
      <TechGrow lock={lock} />
    </>
  )
}

Slug.propTypes = {
  post: PropTypes.shape({
    id: PropTypes.string,
    slug: PropTypes.string,
    password: PropTypes.string,
    content: PropTypes.array,
    toc: PropTypes.array,
    blockMap: PropTypes.shape({
      block: PropTypes.object
    })
  }),
  NOTION_CONFIG: PropTypes.object
}

export async function getStaticPaths() {
  return getStaticPathsBase({
    from: 'slug-paths',
    filterFn: row => checkSlugHasNoSlash(row),
    mapPageToParams: row => ({ params: { prefix: row.slug } })
  })
}

export async function getStaticProps({ params: { prefix }, locale }) {
  const props = await resolvePostProps({
    prefix,
    locale,
  })

  return {
    props,
    // 真 404 只缓存 10 秒，避免上游抖动造成的误判 404 长时间挂着
    revalidate: isStaticExport
      ? undefined
      : !props.post || props.seoAlternateCheckFailed
        ? (props.buildDegraded ? 60 : 300)
        : siteConfig(
        'NEXT_REVALIDATE_SECOND',
        BLOG.NEXT_REVALIDATE_SECOND,
        props.NOTION_CONFIG
      ),
    notFound: !props.post
  }
}

export default Slug
