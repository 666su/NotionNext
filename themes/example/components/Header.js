import { siteConfig } from '@/lib/config'
import { useGlobal } from '@/lib/global'
import SmartLink from '@/components/SmartLink'
import { useCallback, useEffect, useState } from 'react'
import { MenuList } from './MenuList'
import { MobileDrawer } from './MobileDrawer'
import { SearchOverlay } from './SearchOverlay'
import { SettingsDropdown } from './SettingsDropdown'
import MessageTrigger from '@/components/messages/MessageTrigger'
import Announcement from './Announcement'

/**
 * 页头导航栏
 * 桌面端：导航菜单 + 搜索框 + 设置按钮（字号/夜间模式/语言）
 * 移动端：汉堡菜单 + 搜索图标
 */
export const Header = props => {
  const { lang } = useGlobal()
  const isEn = String(lang || '').toLowerCase().startsWith('en')
  const rawTitle = siteConfig('TITLE') || ''
  const displayTitle = (isEn ? rawTitle.replace(/\s+EN$/i, '') : rawTitle).replace(/[\u2018\u2019]/g, "'").replace(/\s*'\s*/g, "'")
  const [searchOpen, setSearchOpen] = useState(false)

  // 点击搜索弹出悬浮面板，不跳转页面
  const openSearch = useCallback(() => setSearchOpen(true), [])
  const closeSearch = useCallback(() => setSearchOpen(false), [])

  // Ctrl/Cmd + K 快捷键打开搜索
  useEffect(() => {
    const onKeyDown = e => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openSearch])

  // 悬浮搜索用未分页的全量列表，避免只能搜到首页第一页
  const searchPosts =
    Array.isArray(props.seriesPosts) && props.seriesPosts.length > 0
      ? props.seriesPosts
      : props.posts

  // 系列全集抽屉用未分页的全量列表，避免超出每页条数的文章从抽屉里消失
  const seriesSource =
    Array.isArray(props.seriesPosts) && props.seriesPosts.length > 0
      ? props.seriesPosts
      : props.posts
  return (
    <>
      {/* 移动端抽屉侧边栏 */}
      <MobileDrawer
        posts={seriesSource}
        notice={props.notice}
        customMenu={props.customMenu}
        customNav={props.customNav}
      />

      {/* 悬浮搜索面板 */}
      <SearchOverlay
        open={searchOpen}
        onClose={closeSearch}
        posts={searchPosts}
      />

      <header className='sticky top-0 z-50 w-full border-b bg-gray-100/90 backdrop-blur dark:bg-zinc-900/90' style={{ '--menu-btn-top': '0.375rem' }}>
        {/* 与主区同一三栏网格：左栏=阅读榜宽，中栏=文章区，右栏=系列面板宽，导航对文章中心 */}
        <div className='mx-auto flex h-14 md:h-16 max-w-[100rem] items-center px-3 md:px-6 gap-2 md:gap-0 pl-12 md:pl-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)_14rem] xl:grid-cols-[18rem_minmax(0,1fr)_18rem]'>

          {/* 左侧：头像 + 名称 */}
          <div className='flex items-center gap-2 md:gap-3 shrink-0'>
            <img
              src='/images.jpg'
              className='w-7 h-7 md:w-9 md:h-9 rounded-full object-cover'
              alt='Jason'
            />

            <SmartLink
              href='/'
              className='text-base md:text-xl font-semibold whitespace-nowrap'
            >
              {displayTitle}
            </SmartLink>
          </div>

          {/* 导航 + 功能区（统一背景） */}
          <div
            className='
              ml-2 md:ml-4 lg:ml-0
              flex-1
              min-w-0
              flex lg:contents
              items-center
              justify-between
              gap-2
              rounded-xl
              bg-gray-100
              dark:bg-zinc-900
              px-3 md:px-3 lg:px-0
              py-1.5 md:py-2 lg:py-0
            '
          >

            {/* 导航：桌面端显示，移动端隐藏 */}
            <div className='hidden md:block flex-1 min-w-0 overflow-visible lg:px-2 xl:px-4 [&_nav>div>ul]:w-full [&_nav>div>ul]:justify-center'>
              <MenuList {...props} />
            </div>

            {/* 移动端占位 */}
            <div className='md:hidden flex-1'></div>

            {/* 功能区 */}
            <div className='flex items-center gap-2 md:gap-3 shrink-0 [&>a]:shrink-0 lg:justify-end lg:gap-2'>

              {/* 公告图标：点击跳转到公告文章页 */}
              <Announcement post={props.notice} />

              {/* 搜索：桌面端完整搜索框，聚焦首页内联搜索 */}
              <button
                type='button'
                onClick={openSearch}
                aria-label={isEn ? 'Search posts' : '搜索文章'}
                className='
                  hidden md:flex
                  items-center
                  justify-between
                  w-28 lg:w-28 xl:w-36 2xl:w-44 shrink-0
                  rounded-lg
                  border
                  border-gray-200
                  bg-white/70
                  dark:bg-zinc-800/80
                  dark:border-zinc-700
                  px-3
                  py-1.5
                  text-sm
                  text-gray-500
                  hover:border-gray-300
                  transition
                  flex-nowrap
                '
              >
                <div className='flex items-center gap-2 shrink-0'>
                  <i className='fas fa-search shrink-0' />
                  <span className='whitespace-nowrap'>{isEn ? 'Search' : '搜索'}</span>
                </div>
                <kbd
                  className='
                    hidden 2xl:inline-block
                    ml-2
                    shrink-0
                    whitespace-nowrap
                    rounded-md
                    bg-gray-50
                    dark:bg-zinc-700
                    px-2
                    py-0.5
                    text-xs
                    text-gray-400
                    border
                    border-gray-200
                    dark:border-zinc-600
                  '
                >
                  Ctrl K
                </kbd>
              </button>

              {/* 搜索：移动端仅图标，同样聚焦首页内联搜索 */}
              <button
                type='button'
                onClick={openSearch}
                className='md:hidden text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white transition'
                aria-label={isEn ? 'Search' : '搜索'}>
                <i className='fas fa-search'></i>
              </button>

              {/* 私信入口：与设置按钮同排，点击打开右下角抽屉 */}
              <MessageTrigger />

              {/* 设置按钮：桌面端与移动端均显示（字号+夜间模式+语言） */}
              <SettingsDropdown />

            </div>

          </div>

        </div>
      </header>
    </>
  )
}
