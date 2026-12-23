import { useState } from 'react'
import { useGlobal } from '@/lib/global'

/**
 * 友链页（/links 与 /en/links 共用）
 *
 * 数据维护：把真实友链填进 FRIEND_GROUPS 即可，一组一个对象，
 * 每条含 name / url / desc / avatar（avatar 可省略，显示首字母占位）。
 * 中英文文案在下方 TEXT 里，英文站自动切换。
 * 注意：不要填示例/编造站点；名单由站长确认后添加。
 */
const FRIEND_GROUPS = [
  {
    title: '本站项目',
    titleEn: 'My Projects',
    links: [
      {
        name: 'TechCircuit Tools 工具导航',
        nameEn: 'TechCircuit Tools',
        url: 'https://nav.techcircuit.site/',
        desc: '我收藏整理的工具导航站',
        descEn: 'My curated tools navigation site',
        avatar: 'https://blog.20240606.xyz/images.jpg'
      },
      {
        name: 'GitHub · 666su',
        url: 'https://github.com/666su',
        desc: '我的开源项目与折腾记录',
        descEn: 'My open-source projects and tinkering notes',
        avatar: 'https://github.com/666su.png'
      }
    ]
  }
  // {
  //   title: '朋友们',
  //   titleEn: 'Friends',
  //   links: [
  //     { name: '示例站名', url: 'https://example.com', desc: '一句话介绍', descEn: 'One-line intro', avatar: 'https://example.com/avatar.png' }
  //   ]
  // }
]

// 本站项目下方的工具箱入口：两句五链，中英文锚文本镜像
const TOOLBOX_LINES = {
  zh: [
    [
      { text: '写论文时可以试试工具箱里的' },
      { text: '论文排版', url: 'https://nav.techcircuit.site/typeset' },
      { text: '、' },
      { text: '论文降重润色', url: 'https://nav.techcircuit.site/rewrite' },
      { text: '和' },
      { text: 'AI论文大纲', url: 'https://nav.techcircuit.site/ai-paper' },
      { text: '。' }
    ],
    [
      { text: '开发时还有' },
      { text: '代码混淆', url: 'https://nav.techcircuit.site/javascript' },
      { text: '和' },
      { text: '域名邮箱', url: 'https://nav.techcircuit.site/mail' },
      { text: '。' }
    ]
  ],
  en: [
    [
      { text: 'For papers, try ' },
      { text: 'Paper Formatting', url: 'https://nav.techcircuit.site/typeset' },
      { text: ', ' },
      { text: 'Paper Rewriting & Polishing', url: 'https://nav.techcircuit.site/rewrite' },
      { text: ' and ' },
      { text: 'AI Paper Outline', url: 'https://nav.techcircuit.site/ai-paper' },
      { text: ' in the toolbox.' }
    ],
    [
      { text: 'For development, there are also ' },
      { text: 'JavaScript Obfuscator', url: 'https://nav.techcircuit.site/javascript' },
      { text: ' and ' },
      { text: 'Domain Email', url: 'https://nav.techcircuit.site/mail' },
      { text: '.' }
    ]
  ]
}


// 推广位：站长确认的推广链接，二维码原图内嵌（PNG 二进制无法经连接器推送）
const PROMO = {
  name: 'TrueProxies',
  url: 'https://trueproxies.com?ref=L9PNGDV9',
  desc: '住宅/静态 ISP 代理，50M+ IP、150+ 国家，支持 HTTP/SOCKS5，按量/不限量套餐，静态 $2.69/月起（推广链接）',
  descEn: 'Residential & static ISP proxies, 50M+ IPs in 150+ countries, HTTP/SOCKS5, pay-as-you-go & unlimited plans, static from $2.69/mo (sponsored link)',
  qr: 'data:image/png;base64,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'
}

const SITE_INFO = {
  name: "Jason's Blog",
  url: 'https://blog.20240606.xyz',
  desc: 'AI Agent、开源工具与网络折腾实测记录',
  descEn: 'Hands-on notes on AI agents, open-source tools and network labs',
  avatar: 'https://blog.20240606.xyz/images.jpg'
}

const TEXT = {
  zh: {
    title: '友链',
    intro: '这里是和我互换链接的朋友们。想交换友链的话，按下面的格式在评论区留言，我看到会加上。',
    empty: '友链名单整理中，马上就来。想第一个上墙？按下面格式在评论区留言吧。',
    applyTitle: '申请格式',
    applyLines: ['名称：你的站点名', '链接：https://你的域名', '介绍：一句话介绍你的博客', '头像：头像图片链接（可选）'],
    myTitle: '本站信息',
    promoTitle: '推广',
    labels: { name: '名称', url: '链接', desc: '介绍', avatar: '头像' }
  },
  en: {
    title: 'Blogroll',
    intro: 'Blogs I exchange links with. Want to swap links? Leave a comment in the format below and I will add you.',
    empty: 'The list is being put together. Want to be the first? Leave a comment in the format below.',
    applyTitle: 'How to apply',
    applyLines: ['Name: your site name', 'URL: https://your-domain', 'Intro: one line about your blog', 'Avatar: avatar image URL (optional)'],
    myTitle: 'About this site',
    promoTitle: 'Sponsored',
    labels: { name: 'Name', url: 'URL', desc: 'Intro', avatar: 'Avatar' }
  }
}


const LinkAvatar = ({ link, isEn }) => {
  const displayName = isEn ? link.nameEn || link.name : link.name
  const [failed, setFailed] = useState(false)
  if (!link.avatar || failed) {
    return (
      <span className='w-12 h-12 rounded-full shrink-0 flex items-center justify-center bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 font-bold'>
        {String(displayName || '?').slice(0, 1)}
      </span>
    )
  }
  return (
    <img src={link.avatar} alt={displayName} className='w-12 h-12 rounded-full object-cover shrink-0' loading='lazy' onError={() => setFailed(true)} />
  )
}

export const FriendLinks = () => {
  const { lang } = useGlobal()
  const isEn = String(lang || '').toLowerCase().startsWith('en')
  const t = isEn ? TEXT.en : TEXT.zh
  const groups = FRIEND_GROUPS.filter(g => g.links && g.links.length > 0)

  return (
    <div className='friend-links max-w-3xl mx-auto px-2 py-6'>
      <h1 className='text-2xl md:text-3xl font-bold text-gray-800 dark:text-gray-100 mb-3'>
        <i className='fas fa-link mr-2 text-blue-500' />
        {t.title}
      </h1>
      <p className='text-sm md:text-base text-gray-500 dark:text-gray-400 leading-relaxed mb-8'>
        {t.intro}
      </p>

      {groups.length === 0 ? (
        <div className='rounded-lg border border-dashed border-gray-300 dark:border-gray-700 p-8 text-center text-sm text-gray-400 dark:text-gray-500 mb-10'>
          {t.empty}
        </div>
      ) : (
        groups.map(group => (
          <section key={group.title} className='mb-10'>
            <h2 className='text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4'>
              {isEn ? group.titleEn || group.title : group.title}
            </h2>
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              {group.links.map(link => (
                <a
                  key={link.url}
                  href={link.url}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='flex items-center gap-3 rounded-lg border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm hover:shadow-md transition-shadow p-4 no-underline'>
                  <LinkAvatar link={link} isEn={isEn} />
                  <span className='min-w-0'>
                    <span className='block font-semibold text-gray-800 dark:text-gray-100 truncate'>
                      {isEn ? link.nameEn || link.name : link.name}
                    </span>
                    <span className='block text-sm text-gray-500 dark:text-gray-400 truncate'>
                      {isEn ? link.descEn || link.desc : link.desc}
                    </span>
                  </span>
                </a>
              ))}
            </div>
            {group.title === '本站项目' && (
              <div className='mt-4 text-sm md:text-base text-gray-500 dark:text-gray-400 leading-relaxed space-y-1'>
                {(isEn ? TOOLBOX_LINES.en : TOOLBOX_LINES.zh).map((line, i) => (
                  <p key={i}>
                    {line.map((part, j) =>
                      part.url ? (
                        <a
                          key={j}
                          href={part.url}
                          target='_blank'
                          rel='noopener noreferrer'
                          className='text-blue-500 hover:text-blue-600 hover:underline'>
                          {part.text}
                        </a>
                      ) : (
                        <span key={j}>{part.text}</span>
                      )
                    )}
                  </p>
                ))}
              </div>
            )}
          </section>
        ))
      )}


      <section className='mb-10'>
        <h2 className='text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4'>
          {t.promoTitle}
        </h2>
        <a
          href={PROMO.url}
          target='_blank'
          rel='noopener noreferrer sponsored nofollow'
          className='flex items-center gap-4 rounded-lg border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm hover:shadow-md transition-shadow p-4 no-underline max-w-xl'>
          <img src={PROMO.qr} alt='TrueProxies' className='w-24 h-24 shrink-0 bg-white p-1 rounded' loading='lazy' />
          <span className='min-w-0'>
            <span className='block font-semibold text-gray-800 dark:text-gray-100'>
              {PROMO.name}
            </span>
            <span className='block text-sm text-gray-500 dark:text-gray-400 mt-1'>
              {isEn ? PROMO.descEn : PROMO.desc}
            </span>
            <span className='block text-sm text-blue-500 mt-1 break-all'>
              trueproxies.com
            </span>
          </span>
        </a>
      </section>

      <section className='mb-8'>
        <h2 className='text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3'>
          {t.applyTitle}
        </h2>
        <pre className='rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 p-4 text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap'>
          {t.applyLines.join('\n')}
        </pre>
      </section>

      <section>
        <h2 className='text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3'>
          {t.myTitle}
        </h2>
        <div className='rounded-lg border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 text-sm text-gray-600 dark:text-gray-300 space-y-1 break-all'>
          <div>{t.labels.name}：{SITE_INFO.name}</div>
          <div>{t.labels.url}：{SITE_INFO.url}</div>
          <div>{t.labels.desc}：{isEn ? SITE_INFO.descEn : SITE_INFO.desc}</div>
          <div>{t.labels.avatar}：{SITE_INFO.avatar}</div>
        </div>
      </section>
    </div>
  )
}

export default FriendLinks
