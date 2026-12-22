import { BeiAnGongAn } from '@/components/BeiAnGongAn'
import BeiAnSite from '@/components/BeiAnSite'
import CopyRightDate from '@/components/CopyRightDate'
import PoweredBy from '@/components/PoweredBy'

export const Footer = props => {
  return (
    <footer className='z-10 relative w-full bg-white px-6 space-y-1 border-t dark:border-hexo-black-gray dark:bg-hexo-black-gray '>
      <div className='mx-auto w-full max-w-[100rem] md:px-0 py-6 md:flex flex-wrap md:flex-no-wrap md:justify-between items-center text-sm'>
        <CopyRightDate />
        <div className='md:p-0 text-center md:text-right text-xs'>
          {/* 右侧链接 */}
          {/* <a href="#" className="text-black no-underline hover:underline">Privacy Policy</a> */}
          <div className='flex flex-wrap'>
            {' '}
            <BeiAnSite />
            <BeiAnGongAn />
          </div>
          <PoweredBy href='https://github.com/666su/NotionNext' />
        </div>
      </div>
    </footer>
  )
}
