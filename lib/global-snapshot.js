// lib/global-snapshot.js
// 全局上下文快照的存放处：独立成无 hooks、无 'use client' 的小模块，
// 让 lib/config 能在服务端（app route handler / getServerSideProps）
// 直接调用 siteConfig，不再经 lib/global 把 React hooks 拖进服务端。
let globalSnapshot = {}

export const getGlobalSnapshot = () => globalSnapshot

export const setGlobalSnapshot = value => {
  globalSnapshot = value
}
