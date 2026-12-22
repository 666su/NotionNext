import LazyImage from '@/components/LazyImage'
import NotionIcon from '@/components/NotionIcon'
import SmartLink from '@/components/SmartLink'
import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import { getSeriesTheme } from '@/lib/utils/seriesTheme'
import CONFIG from '../config'

/**
 * 新增文章系列展示功能
 * Example 主题系列分组组件
 * 每个系列自动分配独特的图标和配色
 */
export const SeriesGroup = ({ series, posts, columns = 2 }) => {
  const { lang } = useGlobal()
  const isEn = String(lang || '').toLowerCase().startsWith('en')
  if (!posts || posts.length === 0) return null

  // 获取该系列的视觉主题（图标 + 配色）
  const theme = getSeriesTheme(series)

  return (
    <div className='series-group mb-12'>
      {/* 系列名称标题：独特图标 + 配色 */}
      <div className='series-group-header mb-6 pb-3 border-b-2 border-gray-200 dark:border-gray-700'>
        <h2 className='text-xl md:text-2xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3'>
          <span className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${theme.bgColor} ${theme.textColor}`}>
            <i className={theme.icon}></i>
          </span>
          {series}
          <span className='text-sm font-normal text-gray-400 ml-2'>
            {posts.length} {isEn ? (posts.length === 1 ? 'post' : 'posts') : '篇'}
          </span>
        </h2>
      </div>

      {/* 文章卡片网格 */}
      <div
        className={`series-grid grid w-full min-w-0 ${columns === 3 ? 'gap-4 xl:gap-5' : 'gap-6'} ${
          columns === 1
            ? 'grid-cols-[minmax(0,1fr)]'
            : columns === 3
              ? 'grid-cols-[minmax(0,1fr)] sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]'
              : 'grid-cols-[minmax(0,1fr)] sm:grid-cols-[repeat(2,minmax(0,1fr))]'
        }`}>
        {posts.map(post => (
          <SeriesCard key={post.id} post={post} size={columns} theme={theme} />
        ))}
      </div>
    </div>
  )
}

/**
 * Example 主题系列内文章卡片
 * 编号徽章使用系列专属配色和图标
 */
const SeriesCard = ({ post, size, theme }) => {
  const { lang } = useGlobal()
  const isEn = String(lang || '').toLowerCase().startsWith('en')
  const visibleTags = (post.tags || []).filter(tag => {
    const name = typeof tag === 'string' ? tag : tag?.name || ''
    return name && !(isEn && /[\u4e00-\u9fff]/.test(name))
  })
  const showCover =
    size === 1 &&
    siteConfig('EXAMPLE_POST_LIST_COVER', null, CONFIG) &&
    post?.pageCoverThumbnail

  // 根据列数自适应摘要行数
  // 摘要完整显示：三列也不做半词截断，卡片随列宽等分自适应
  const summaryClamp = 'line-clamp-none break-words [overflow-wrap:anywhere]'
  const titleSize = size === 1 ? 'text-lg' : 'text-base'
  const cardPadding = size === 3 ? 'p-3' : 'p-4'

  const hasNumber = post.number != null && String(post.number).trim() !== ''

  return (
    <div className='series-card w-full min-w-0 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden h-full flex flex-col'>
      {/* 封面图（仅一列大卡片显示） */}
      {showCover && (
        <div className='overflow-hidden h-44'>
          <SmartLink href={post?.href} passHref legacyBehavior>
            <LazyImage
              src={post?.pageCoverThumbnail}
              className='w-full h-full object-cover hover:scale-105 transition-transform duration-300'
            />
          </SmartLink>
        </div>
      )}

      <div className={`${cardPadding} flex flex-col flex-1`}>
        {/* 序号徽章 + 标题 */}
        <h3 className='mb-2 leading-snug'>
          <SmartLink
            href={post?.href}
            className={`text-black dark:text-gray-100 ${titleSize} font-semibold no-underline hover:underline`}>
            {hasNumber && (
              <span className={`series-badge inline-flex items-center justify-center h-[1.4em] min-w-[1.4em] mr-2 rounded-md ${theme.colorClasses} text-[0.75em] font-bold px-1 leading-none`}>
                <i className={`${theme.icon} mr-0.5 leading-none`}></i>
                <span>{post.number}</span>
              </span>
            )}
            {siteConfig('POST_TITLE_ICON') && <NotionIcon icon={post.pageIcon} />}
            {post?.title}
          </SmartLink>
        </h3>

        {/* 摘要 */}
        {post.summary && (
          <p className={`text-sm leading-relaxed text-gray-500 dark:text-gray-400 ${summaryClamp} mb-3 flex-1`}>
            {post.summary}
          </p>
        )}

        {/* 底部信息：日期/分类一行，标签单独一行换行，避免三列窄卡挤压丢失 */}
        <div className='mt-auto pt-2 border-t border-gray-50 dark:border-gray-800 text-xs text-gray-400 dark:text-gray-500'>
          <div className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1'>
            {(post.date?.start_date || post.createdTime) && (
              <span className='shrink-0 whitespace-nowrap'>
                <i className='far fa-clock mr-1'></i>
                {post.date?.start_date || post.createdTime}
              </span>
            )}
            {post.category && (
              <SmartLink
                href={`/category/${post.category}`}
                className='ml-auto shrink-0 whitespace-nowrap hover:underline'>
                <i className='far fa-folder mr-1'></i>
                {post.category}
              </SmartLink>
            )}
          </div>
          {visibleTags.length > 0 && (
            <div className='mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1'>
              {visibleTags.slice(0, 3).map((tag, i) => {
                const tagName = typeof tag === 'string' ? tag : tag?.name || ''
                if (!tagName) return null
                return (
                  <SmartLink
                    key={i}
                    href={`/tag/${encodeURIComponent(tagName)}`}
                    className='whitespace-nowrap hover:underline'>
                    <i className='fas fa-hashtag mr-0.5 text-[10px]'></i>
                    {tagName}
                  </SmartLink>
                )
              })}
              {visibleTags.length > 3 && (
                <span className='text-gray-300 dark:text-gray-600'>+{visibleTags.length - 3}</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
