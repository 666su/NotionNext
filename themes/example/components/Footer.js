import { BeiAnGongAn } from '@/components/BeiAnGongAn'
import BeiAnSite from '@/components/BeiAnSite'
import CopyRightDate from '@/components/CopyRightDate'
import { useGlobal } from '@/lib/global'

export const Footer = props => {
  const { lang } = useGlobal()
  const isEn = String(lang || '').toLowerCase().startsWith('en')
  return (
    <footer className='z-10 relative w-full bg-white px-6 border-t dark:border-hexo-black-gray dark:bg-hexo-black-gray'>
      <div className='mx-auto w-full max-w-[100rem] py-6 flex flex-col items-center justify-center gap-2 text-center text-sm'>
        <CopyRightDate />
        <div className='flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs'>
          <a
            href='https://github.com/666su'
            target='_blank'
            rel='noopener noreferrer'
            className='hover:underline'>
            <i className='fab fa-github mr-1'></i>
            GitHub
          </a>
          <span className='text-gray-300 dark:text-gray-600'>·</span>
          <a
            href='https://nav.techcircuit.site/'
            target='_blank'
            rel='noopener noreferrer'
            className='hover:underline'>
            {isEn ? 'Tools' : '工具导航'}
          </a>
          <BeiAnSite />
          <BeiAnGongAn />
        </div>
      </div>
    </footer>
  )
}
