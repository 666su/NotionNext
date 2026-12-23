// app/layout.js
// app 目录目前只有 sitemap-static route handler，不渲染页面；
// 保留最小 root layout 满足 Next 对 app 目录的要求。
import React from 'react'

export default function RootLayout({ children }) {
  return React.createElement(
    'html',
    { lang: 'zh-CN' },
    React.createElement('body', null, children)
  )
}
