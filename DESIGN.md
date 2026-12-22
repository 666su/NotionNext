# Jason's Blog Design

简洁技术博客，不花哨。移动端优先验证，小猫桌宠与右侧写作热力图是标志功能，保留。

## Layout
- 页眉、主内容、页脚统一容器：max-width 100rem，水平居中，桌面左右 padding 1.5rem。
- 首页三栏：左阅读榜 14-16rem，中文章区 flex-1，右系列时间线+写作日历 14-16rem。
- 文章详情正文保持较窄阅读宽度，不随首页放宽。
- 移动端单栏，无横向溢出；左侧抽屉仅移动端。

## Tokens
- Accent: oklch(0.55 0.18 255)（--blog-accent），链接 hover / 焦点环。
- Radius: 0.5rem 卡片圆角。Spacing: 卡片 gap 1.5rem，卡内 padding 1rem。
- Type: 标题 text-wrap balance，摘要 pretty；摘要完整显示不半词截断。
- 卡片底部：日期/标签/分类不拆词换行，空间不足整项换行。

## Components
- 导航单行，搜索框先收缩、Ctrl K 徽标宽屏才显示，下拉有内容。
- 焦点可见（:focus-visible），尊重 prefers-reduced-motion。
- Container Queries 用于卡片网格自适应；不引入重型框架或生成式设计工具。

## Bilingual
- 中英文界面全面对应，英文 lang=en、canonical 自指、hreflang 双向。
