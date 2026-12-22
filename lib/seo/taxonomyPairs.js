// 中英文分类/标签/系列配对（两库名称不同，不能靠同 slug 推导）
export const CATEGORY_PAIRS = [['技术分享', 'Tech Sharing']]
export const TAG_PAIRS = [
  ['推荐', 'Recommendations'],
  ['工具', 'Tools'],
  ['开发', 'Development'],
  ['建站', 'Site Building'],
  ['福利', 'Giveaway'],
  ['搜索', 'Search'],
  // 同名标签：中英文库都叫 API，也必须显式配对，
  // 否则 pairedName 查不到，tag/API 页 hreflang 为 0
  ['API', 'API']
]
export const SERIES_PAIRS = [
  ['Cloudflare建站实践', 'Building with Cloudflare'],
  ['软路由折腾系列', 'Soft Router Tinkering'],
  ['软路由', 'Soft Router'],
  ['DeepSeek Harness', 'DeepSeek Harness'],
  ['开源工具推荐', 'Open-Source Tool Picks']
]
export function pairedName(pairs, name, locale) {
  const target = String(name || '').trim()
  for (const [zh, en] of pairs) {
    if (locale === 'en' && target === en) return zh
    if (locale !== 'en' && target === zh) return en
  }
  return null
}
export const encodePath = path =>
  String(path || '')
    .split('/')
    .map(seg => encodeURIComponent(seg))
    .join('/')
