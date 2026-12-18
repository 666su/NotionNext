import Head from 'next/head'
import Link from 'next/link'

/**
 * English home page.
 *
 * The blog content lives in a Chinese Notion database. Until a full
 * English database is configured (NOTION_PAGE_ID=zh-id,en:en-id),
 * this page gives English readers a real entry point instead of a 404:
 * who Jason is, what the series are about, and English summaries of
 * representative posts linking to the Chinese originals.
 */

const SERIES = [
  {
    name: 'DeepSeek Harness',
    count: 10,
    description:
      'Building and living with a local AI agent: deployment, desktop and mobile clients, plugins, skills, and a free local search router.'
  },
  {
    name: 'Home Network & Proxy Lab',
    count: 4,
    description:
      'Soft-router and chained-proxy experiments, from buying nodes to running a $2.69/month static residential IP as the second hop.'
  },
  {
    name: 'Open-Source Tools',
    count: 3,
    description:
      'Tools I actually use every day, including a Windows file manager, a translation plugin, and a campus-network auto-reconnect utility I wrote.'
  },
  {
    name: 'Building This Blog',
    count: 2,
    description:
      'How this site was built with NotionNext, Vercel and Cloudflare, including domain planning and deployment notes.'
  }
]

const FEATURED = [
  {
    title: 'From AWS signup to a working node: a complete VPS deployment log',
    href: '/article/proxy04',
    summary:
      'Registering for AWS, launching an instance, configuring security groups and getting the node running — with screenshots, costs and every pitfall along the way.'
  },
  {
    title: 'The second hop of my chained proxy is now a $2.69/month static residential IP',
    href: '/article/proxy05',
    summary:
      'Why I replaced the second hop, what it costs, how it is configured, and how it performed in real use.'
  },
  {
    title: '16 skills, one slash command each: turning daily explanations into automation',
    href: '/article/dsh09',
    summary:
      'A tour of the agent skills I use daily, and how merging four search skills into one made research a single command.'
  },
  {
    title: 'Campus network drops at midnight, so I wrote a 10-second auto-reconnect tool',
    href: '/article/open-source03',
    summary:
      'Designing a small utility that detects disconnects and reconnects automatically, with option comparisons and test results.'
  }
]

export default function EnglishHome() {
  return (
    <>
      <Head>
        <title>Jason&apos;s Blog | AI agents, open-source tools and network labs</title>
        <meta
          name='description'
          content='Hands-on build logs from a graduate student developer: local AI agents, open-source tools, VPS and home-network experiments. Only things I have actually run, with costs and pitfalls included.'
        />
        <link rel='canonical' href='https://blog.20240606.xyz/en' />
        <link rel='alternate' hrefLang='zh-CN' href='https://blog.20240606.xyz/' />
        <link rel='alternate' hrefLang='en' href='https://blog.20240606.xyz/en' />
        <meta property='og:title' content="Jason's Blog" />
        <meta
          property='og:description'
          content='AI agents, open-source tools and network labs — hands-on build logs with costs and pitfalls.'
        />
        <meta property='og:type' content='website' />
        <meta property='og:url' content='https://blog.20240606.xyz/en' />
        <meta property='og:locale' content='en_US' />
      </Head>

      <main className='mx-auto max-w-3xl px-5 py-14 text-zinc-800 dark:text-zinc-100'>
        <header className='mb-12'>
          <p className='mb-3 text-sm font-medium uppercase tracking-widest text-blue-500'>
            Jason&apos;s Blog
          </p>
          <h1 className='mb-4 text-4xl font-bold leading-tight'>
            AI agents, open-source tools and network labs
          </h1>
          <p className='text-lg leading-relaxed text-zinc-600 dark:text-zinc-300'>
            I&apos;m Jason, a graduate student developer. This blog is my
            build log: I only write about things I have actually deployed
            or used, with real costs, configurations and the pitfalls I hit
            along the way. Full English translations are on the way; for
            now, the summaries below link to the Chinese originals.
          </p>
          <div className='mt-6 flex gap-3 text-sm'>
            <Link
              href='/'
              className='rounded-md border border-zinc-300 px-4 py-2 hover:border-blue-400 dark:border-zinc-600'
            >
              中文首页
            </Link>
            <Link
              href='/about'
              className='rounded-md border border-zinc-300 px-4 py-2 hover:border-blue-400 dark:border-zinc-600'
            >
              About me
            </Link>
            <a
              href='/rss/feed.xml'
              className='rounded-md border border-zinc-300 px-4 py-2 hover:border-blue-400 dark:border-zinc-600'
            >
              RSS
            </a>
          </div>
        </header>

        <section className='mb-12'>
          <h2 className='mb-5 text-2xl font-semibold'>Series</h2>
          <div className='grid gap-4 sm:grid-cols-2'>
            {SERIES.map(series => (
              <article
                key={series.name}
                className='rounded-xl border border-zinc-200 p-5 dark:border-zinc-700'
              >
                <h3 className='mb-1 font-semibold'>{series.name}</h3>
                <p className='mb-2 text-xs uppercase tracking-wide text-zinc-400'>
                  {series.count} posts
                </p>
                <p className='text-sm leading-relaxed text-zinc-600 dark:text-zinc-300'>
                  {series.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <h2 className='mb-5 text-2xl font-semibold'>Featured posts</h2>
          <div className='space-y-6'>
            {FEATURED.map(post => (
              <article key={post.href}>
                <h3 className='mb-1 text-lg font-semibold'>
                  <Link href={post.href} className='hover:text-blue-500'>
                    {post.title}
                  </Link>
                </h3>
                <p className='text-sm leading-relaxed text-zinc-600 dark:text-zinc-300'>
                  {post.summary}{' '}
                  <span className='text-zinc-400'>(Chinese original)</span>
                </p>
              </article>
            ))}
          </div>
        </section>

        <footer className='mt-14 border-t border-zinc-200 pt-6 text-sm text-zinc-400 dark:border-zinc-700'>
          © 2026 Jason&apos;s Blog · Built with NotionNext
        </footer>
      </main>
    </>
  )
}
