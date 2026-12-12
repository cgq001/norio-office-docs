# Norio Office 文档站

四类编辑器的中文静态文档：Word、Excel、PPT、富文本。首页提供四个编辑器的文档与演示入口；每个编辑器有独立的功能概览、安装、快速开始、组件属性、事件、方法及默认搜索范围。可在搜索弹窗中主动切换到全站或其他编辑器。

“集成平台”提供独立的 Docker 部署、环境配置、统一 SDK、Provider 业务接口及备份升级文档，入口位于“富文本”之后，使用鎏金渐变文字。平台与各编辑器拥有各自的目录和默认搜索范围。

不安装、不加载四个编辑器；首页卡片和各编辑器侧栏提供外部演示入口，统一在新窗口打开 `demo.norio.top` 对应页面。浏览器端运行搜索、目录、主题、复制代码与联系表单；发信仅在服务端执行。

## 开发

需要 Node.js 22 或以上版本。

```bash
npm ci
npm run dev
```

打开 `http://127.0.0.1:4173`。修改内容或样式后自动重建，刷新浏览器查看。通过环境变量 `PORT` 更改端口。

```bash
npm run build
npm run check
npm run preview
```

产物位于 `dist/`。检查脚本覆盖静态页面、内部链接、资源、锚点、搜索记录、四套编辑器及集成平台核心文档，以及侧栏和搜索默认范围的隔离。

页面使用的图片必须放在 `public/` 中并提交到 Git，例如首页插画 `public/indexBG.png`。构建时会复制为 `dist/indexBG.png`，页面通过 `/indexBG.png` 访问。只在本地 `dist/` 中保留图片不会进入 Cloudflare 的源码构建；构建会检查源资源是否存在，并按部署环境区分文件名大小写。

## Cloudflare Pages

### 联系我们表单

顶部“联系我们”进入 `/contact/`，包含联系方式、咨询内容与提交按钮。`src/contact.js` 在浏览器校验后向同源 `/api/contact` 提交 JSON `{ contact, message }`；仅当接口返回成功状态和 `{ "ok": true }` 时提示成功。请求失败时保留输入内容，页面提供直接联系邮箱作为备用入口。

发信接口已实现于 `functions/api/contact.js` 与 `server/contact.mjs`，通过 QQ SMTP（`smtp.qq.com:465`，TLS）发送纯文本邮件。发件人和收件人由服务端配置固定，访客只能填写联系方式与咨询内容；邮箱格式的联系方式会作为 Reply-To，手机号和微信号只进入正文。

本地开发：将 `.dev.vars.example` 复制为 `.dev.vars`，填写真实 QQ SMTP 授权码后运行 `npm run dev`。本地 Node 预览与 Pages Function 使用同一个处理器。修改本地密钥后需重启预览。`.dev.vars`、`.env` 和 `.wrangler/` 已被 Git 忽略；真实授权码不得写入 `src/`、`public/` 或 Git。

使用 Cloudflare 运行时验证：

```bash
npm run dev:cloudflare
# http://127.0.0.1:8788/contact/
npm test
npm run check:functions
```

正式环境：`wrangler.toml` 已配置发件地址 `QQ_SMTP_USER` 和收件地址 `CONTACT_TO`。在现有 Pages 项目的设置 → 变量和机密中，**新增加密 Secret `QQ_SMTP_PASSWORD`**，值为 QQ SMTP 授权码，然后部署。也可在自己的 Cloudflare 登录环境执行：

```bash
npx wrangler pages secret put QQ_SMTP_PASSWORD --project-name=norio-office-docs
```

Cloudflare Secret 不进入静态构建产物。本地 `.dev.vars` 不会自动上传；Preview 环境需要单独配置，未配置时接口返回 503，不会提示发送成功。建议通过 Git 集成或仓库根目录执行 `wrangler pages deploy dist` 部署；仅上传静态文件不能提供发信接口。

表单校验、24KiB 请求体上限、同源检查、蜜罐字段和服务端固定收件人均已接入。接口有同一运行实例内每 IP 每 15 分钟 3 次的基础限制；这不是跨实例的全局限流，正式发布时应在 Cloudflare 为 `/api/contact` 配置相应的限速规则。接口不存储咨询内容，不记录 SMTP 对话或授权码。SMTP 接受投递后才返回成功，最终收件仍由邮箱服务决定。

参考：[Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/)、[Nodemailer 运行环境支持](https://github.com/nodemailer/nodemailer#supported-runtimes)。

### 静态站部署

| 项目 | 配置 |
| --- | --- |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | 本仓库根目录 |
| Node | 22，仓库提供 `.node-version` |

可连接 Git 自动构建，或在本地构建后上传 `dist`。`wrangler.toml` 提供 Pages 静态目录配置；部署命令由维护者在自己的登录环境执行：

```bash
npx wrangler pages deploy dist --project-name=norio-office-docs
```

默认以正式域名 `https://docs.norio.top` 生成 canonical、结构化数据和 sitemap，无需额外设置环境变量。更换域名时，在构建环境设置 `SITE_URL=https://你的实际域名` 后重新构建，所有发现入口同步替换。只支持域名根路径，不支持直接放到 `/docs/` 子目录；`SITE_URL` 不允许包含账号、密码、查询参数或片段。每篇文档都生成独立 HTML，刷新深层链接无需 SPA 重写。

官方参考：[静态 HTML](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)、[构建配置](https://developers.cloudflare.com/pages/configuration/build-configuration/)。

## 项目结构

```text
content/                 中文 Markdown，JSON 格式的页首元信息
  guide/                 接入指南、功能对照、AI、Docker、Cloudflare
  word/ excel/ ppt/ rich/ 四套产品文档与接口参考
  platform/              集成平台部署、SDK 与业务接口文档
src/templates.mjs        首页与文档布局
src/seo.mjs              正式域名、页面元信息与结构化数据
src/styles.css           响应式布局与深浅色主题
src/app.js               搜索、复制、目录、主题交互
public/                  图标与 Cloudflare 响应头
scripts/                 构建、预览、检查和显式参考同步
functions/api/contact.js 联系表单的 Cloudflare Pages Function 入口
server/contact.mjs       QQ SMTP、请求校验与基础限流（不会输出到前端）
tests/contact.test.mjs   发信接口的校验与权限边界测试
scripts/discovery.mjs    同步生成 Markdown、llms 与 Cloudflare 发现配置
sources/provenance.json  参考源码文件及 SHA-256
sources/platform-provenance.json 平台参考文件及 SHA-256
```

新增一篇 `content/<分类>/<名称>.md` 即生成对应地址。编辑器侧栏按 `src/templates.mjs` 的 `navigationSections` 分组，平台侧栏按 `platformNavigationSections` 分组；添加新主题时应把文件名加入对应分组。公共说明目录和前后篇按 `order` 排序。文件格式：

```markdown
---
{"title":"页面标题","description":"一句话说明","order":20}
---

正文从这里开始。

## 小节标题

小节自动生成锚点和页内目录。
```

可选的 `seoTitle` 用于搜索与分享标题，不改变正文标题、侧栏名称或页面地址；标题应准确概括当前页面。正文发生实际修改时，可填写 `updatedAt: "YYYY-MM-DD"`，让站点地图同步记录。

参考页按来源章节整理。显式更新命令：

```bash
node scripts/import-reference.mjs
```

默认从 `D:/work/office` 下的四个项目读取；其他机器通过 `EDITOR_SOURCE_ROOT` 指定包含四个仓库的父目录。命令会覆盖参考页，需人工审阅 diff 并同步教程。**普通构建不依赖这些本地路径。** 来源时间与哈希记录于 `sources/provenance.json`。

## 内容边界

- 多人协作需要 Docker 版本及实际服务；静态站不提供协作后端。
- 集成平台依据 `goServer/deploy/docker/DOCKERHUB.md`、配套部署说明与 SDK 文档整理，示例镜像为 `805696667/norio-office:0.1.0`；数据库独立部署，正式业务需实现 Provider。普通站点构建无需访问这些来源仓库。
- AI 由宿主接模型、授权和保存服务；Skill 不等于运行时接入。
- PPT AI 尚未完整验收，当前 AI 与协作组合不支持。
- Word 必须配置本版本配套字体及 Worker/WASM。
- 不统一宣称开源或商业授权；以实际组件版本 LICENSE 为准。

## SEO 与 AI 文档入口

- 每个页面都有带编辑器名称的独立标题、摘要、绝对 canonical、Open Graph 与社交分享图片；404 标记 `noindex`。
- HTML 包含 `WebSite`、技术文章 `TechArticle`、面包屑 `BreadcrumbList` 等 JSON-LD。数据描述真实页面；不生成评分、报价、虚构作者或搜索结果展示承诺。JSON-LD 是不可执行的数据，仍保持 CSP 禁止可执行内联脚本。
- `/sitemap.xml` 覆盖全部正文 HTML，`/robots.txt` 提供 Sitemap 地址。仅在 Markdown 元信息填写真实 `updatedAt: "YYYY-MM-DD"` 时输出 `lastmod`，不会用构建时间伪造内容更新。
- `/llms.txt` 提供按编辑器分类的文档目录，`/llms-full.txt` 提供完整文本。每页另有同源的 `index.md`，例如 `/word/quickstart/index.md`；HTML 声明 Markdown alternate 与 llms describedby，页内目录下提供“阅读 Markdown”。代码示例原样保留，正文内部链接转换为绝对地址。
- Markdown 与 HTML 使用同一份源文件生成，Cloudflare 返回 `text/markdown` 和指向 HTML 的 canonical 响应头。当前使用一条通配规则覆盖全部 Markdown，不为每篇文档增加一条规则。
- 正式域名使用自定义域名时，`*.pages.dev` 与 `*.*.pages.dev` 添加 `X-Robots-Tag: noindex`，避免预览地址重复收录。如果把 `SITE_URL` 明确设为 Pages 域名，则不生成这两条规则。

`llms.txt` 是辅助工具发现文档的公开提案，不代表搜索引擎一定读取，也不保证 AI 引用或排名。SEO/GEO 仍依赖真实、可访问、持续维护的正文。参考 [Google 的 AI 搜索指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)、[llms.txt 提案](https://llmstxt.org/)与 [Cloudflare Headers](https://developers.cloudflare.com/pages/configuration/headers/)。

发布后，在 Google Search Console 和 Bing Webmaster Tools 验证域名并提交 `https://docs.norio.top/sitemap.xml`，检查抓取、索引和引用表现。Cloudflare 的访问控制、WAF 或机器人规则需允许目标搜索爬虫访问；仅有 `robots.txt` 的允许规则不能绕过网络层的拦截。

本仓库不包含账号或部署凭据，发布操作在维护者自己的 Cloudflare 登录环境执行。
