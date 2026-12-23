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
    labels: { name: '名称', url: '链接', desc: '介绍', avatar: '头像' }
  },
  en: {
    title: 'Blogroll',
    intro: 'Blogs I exchange links with. Want to swap links? Leave a comment in the format below and I will add you.',
    empty: 'The list is being put together. Want to be the first? Leave a comment in the format below.',
    applyTitle: 'How to apply',
    applyLines: ['Name: your site name', 'URL: https://your-domain', 'Intro: one line about your blog', 'Avatar: avatar image URL (optional)'],
    myTitle: 'About this site',
    labels: { name: 'Name', url: 'URL', desc: 'Intro', avatar: 'Avatar' }
  }
}


const LinkAvatar = ({ link }) => {
  const [failed, setFailed] = useState(false)
  if (!link.avatar || failed) {
    return (
      <span className='w-12 h-12 rounded-full shrink-0 flex items-center justify-center bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 font-bold'>
        {String(link.name || '?').slice(0, 1)}
      </span>
    )
  }
  return (
    <img src={link.avatar} alt={link.name} className='w-12 h-12 rounded-full object-cover shrink-0' loading='lazy' onError={() => setFailed(true)} />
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
                  <LinkAvatar link={link} />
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
