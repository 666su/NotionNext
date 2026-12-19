import { NextResponse } from 'next/server'

/**
 * 语言切换兜底：?lang=zh-CN / ?lang=en 时由服务端写 NEXT_LOCALE cookie
 * 并重定向到干净 URL，避免前端写 cookie 与 Next i18n localeDetection 竞态
 * 导致点「中文」又被送回 /en。手动偏好优先级最高。
 */
export function middleware(request) {
  const lang = request.nextUrl.searchParams.get('lang')
  if (lang === 'zh-CN' || lang === 'en') {
    const url = request.nextUrl.clone()
    url.searchParams.delete('lang')
    url.pathname = lang === 'en' ? '/en' : '/'
    const res = NextResponse.redirect(url)
    res.cookies.set('NEXT_LOCALE', lang, {
      path: '/',
      maxAge: 31536000,
      sameSite: 'lax'
    })
    return res
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)']
}
