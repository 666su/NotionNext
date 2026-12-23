import SmartLink from '@/components/SmartLink'
import { useState } from 'react'

/**
 * 支持下拉二级的菜单
 * @param {*} param0
 * @returns
 */
export const MenuItemDrop = ({ link }) => {
  const [show, changeShow] = useState(false)
  const hasSubMenu = link?.subMenus?.length > 0

  return (
    <li
      className='cursor-pointer relative shrink-0'
      onMouseOver={() => changeShow(true)}
      onMouseOut={() => changeShow(false)}>
      {!hasSubMenu && (
        <div className='rounded px-2 md:pl-0 md:mr-1 xl:mr-2 my-4 md:pr-1.5 xl:pr-2 whitespace-nowrap text-gray-700 dark:text-gray-200 no-underline md:border-r border-gray-light'>
          <SmartLink href={link?.href} target={link?.target}>
            {link?.icon && <i className={link?.icon} />} {link?.name}
          </SmartLink>
        </div>
      )}

      {hasSubMenu && (
        <div className='rounded px-2 md:pl-0 md:mr-1 xl:mr-2 my-4 md:pr-1.5 xl:pr-2 whitespace-nowrap text-gray-700 dark:text-gray-200 no-underline md:border-r border-gray-light'>
          {link?.icon && <i className={link?.icon} />} {link?.name}
          <i
            className={`ml-1 fas fa-chevron-down text-[0.7em] duration-500 transition-all ${show ? ' rotate-180' : ''}`}></i>
        </div>
      )}

      {/* 子菜单 */}
      {hasSubMenu && (
        <ul
          className={`${show ? 'visible opacity-100  top-12' : 'invisible opacity-0 top-10'} border-gray-100  bg-white  dark:bg-black dark:border-gray-800 transition-all duration-300 z-20 absolute left-0 block w-[16rem] max-w-[min(90vw,24rem)] drop-shadow-lg `}>
          {link.subMenus.map((sLink, index) => {
            return (
              <li
                key={index}
                className='not:last-child:border-b-0 border-b text-gray-700 dark:text-gray-200  hover:bg-gray-50 dark:hover:bg-gray-900 transition-all duration-200 dark:border-gray-800 py-3 pr-5 pl-3'>
                <SmartLink
                  href={sLink.href}
                  target={link?.target}
                  className='flex items-center gap-2.5'>
                  {sLink?.icon && (
                    <i
                      className={`${sLink.icon} shrink-0 w-5 text-center leading-none`}
                      aria-hidden='true'
                    />
                  )}
                  <span className='min-w-0 text-[15px] leading-snug font-normal break-words'>
                    {sLink.title || sLink.name}
                  </span>
                </SmartLink>
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}
