# 更新日志

博客网站更新记录，中英文站同步。

## 2026-12-22

### SEO
- 接入 Google Search Console 验证，提交 sitemap
- 首页服务端补齐 title / description / canonical / OG，SEO 移出动态布局避免冷加载空壳
- 英文页 canonical 改自引用，html lang 按语言输出（中文 zh-CN / 英文 en）
- 加双向 hreflang + x-default，未配对文章不声明避免指向 404
- sitemap 移除 /search 与 /en/search，robots 同步 Disallow

### 双站内链
- 博客文章链导航站工具页：Cloudflare01（domain/dns/mail）、Cloudflare02（dns）、proxy03（linux/chmod/env/nginx）、gift01（api-test/json），中英文镜像
- 友链页「本站项目」扩工具箱入口：论文排版、论文降重润色、AI 论文大纲、代码混淆、域名邮箱

### 导航与布局
- 修导航下拉为空（字段名）、导航文字截断、英文导航缺项
- 页眉与主内容统一宽度居中，导航与文章区中心对齐（同一三栏网格）
- 文章卡片放宽，1/2/3 列随容器等分自适应，摘要完整显示不半词截断，日期/标签/分类不挤不丢
- 新增 DESIGN.md 设计规则，现代 CSS（OKLCH、Container Queries、焦点环、减少动态）

### 页脚
- Powered by NotionNext 换成自己的 GitHub（github.com/666su）和工具导航（nav.techcircuit.site），中英文居中
