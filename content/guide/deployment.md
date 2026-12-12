---
{"title":"部署到 Cloudflare","description":"构建静态文档，在 Cloudflare Pages 部署；联系表单通过 Pages Function 发信。","order":4,"sourceLabel":"文档站构建与 Cloudflare 部署配置","reviewedAt":"2026-12-12","updatedAt":"2026-12-12"}
---

本仓库无需数据库、SSR 或编辑器运行时。构建后的 `dist/` 包含全部页面、样式、脚本和搜索数据，Cloudflare Pages 可以直接托管。

文档阅读保持静态托管。“联系我们”的邮件发送由仓库根目录下的 `functions/api/contact.js` 处理，只有 `/api/contact` 会调用函数。要启用发信，请通过 Git 集成或仓库根目录的 Wrangler 命令一并部署 Functions，并在 Pages 正式环境配置加密 Secret `QQ_SMTP_PASSWORD`。发件与收件地址位于 `wrangler.toml` 的服务端配置中，授权码不能写进源码或静态文件。只上传 `dist/` 静态文件时，文档仍可阅读，邮件发送不可用。

## 本地运行

安装 Node.js 22 或以上版本，在仓库根目录执行：

```bash
npm ci
npm run dev
```

默认预览地址为 `http://localhost:4173`。开发服务监听 Markdown、模板、样式和脚本变化并重建；修改后刷新浏览器查看。

## 构建与检查

```bash
npm run build
npm run check
npm run preview
```

`check` 验证生成页面、内部链接、锚点和搜索索引。`preview` 启动静态 HTTP 服务；不能用双击 HTML 的方式替代 HTTP 预览，因为全文搜索需要读取索引文件。

## 方式一：Cloudflare Pages 连接 Git

1. 把此仓库推送到你自己的 Git 仓库。
2. 在 Cloudflare 的 Workers & Pages 中创建 **Pages** 项目，连接该仓库。
3. 使用以下构建设置，选择实际使用的生产分支。
4. 部署成功后打开 Cloudflare 分配的域名，检查首页、文档深层地址和搜索。

| 设置项 | 值 |
| --- | --- |
| Framework preset | None |
| Root directory | 仓库根目录；若置于 monorepo，则填写本站所在目录 |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Node 版本 | 22（仓库附带 `.node-version`） |

以上对应 Cloudflare 官方的[静态 HTML 部署说明](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)与[构建配置](https://developers.cloudflare.com/pages/configuration/build-configuration/)。

## 方式二：上传构建产物

本地完成构建后，可在 Pages 的直接上传流程中上传 `dist` 内的静态文件，也可以在已配置 Cloudflare 登录的环境执行：

```bash
npx wrangler pages deploy dist --project-name=norio-office-docs
```

`norio-office-docs` 是本站配置中的项目名；如果你的 Pages 项目使用别的名称，请同步修改 `wrangler.toml` 和命令。命令会发布内容，请在自己的部署环境执行。

## 路由和 404

每个文档都生成真实目录，例如 `/word/quickstart/index.html`。直接访问或刷新 `/word/quickstart/` 无需服务端重写。构建输出包含顶层 `404.html`，不存在的页面显示返回入口，避免把未知地址伪装成首页。

本站默认部署到域名根路径，适合 `docs.example.com` 或 Pages 子域名。如果要部署到 `/docs/` 这样的子目录，需要统一调整链接和资源前缀；当前没有启用子路径模式。

## 域名与搜索引擎

本站正式域名默认为 `https://docs.norio.top`。普通构建会自动生成各页面的 canonical 链接、`sitemap.xml` 和 `robots.txt` 中的 Sitemap 地址。更换域名时，在构建环境设置 `SITE_URL=https://你的实际域名`，重新构建即可同步更新所有地址。这里只填写来源地址，不包含子目录、查询参数或片段。

部署后依次检查：

1. `/robots.txt` 和 `/sitemap.xml` 返回正确内容，页面 canonical 指向正式域名。
2. 文档深层地址返回 200，未知地址返回 404；错误页带有 `noindex`。
3. 在 Google Search Console 与 Bing Webmaster Tools 验证站点并提交 `/sitemap.xml`，查看后续的抓取与索引报告。
4. 检查 Cloudflare 的访问控制和机器人规则，确保目标搜索爬虫不需要登录或通过挑战才能读取公开文档。

使用自定义正式域名时，构建产物的 `_headers` 会将 Pages 默认域名和预览域名标记为 `noindex`，避免重复收录；正式域名不受这两条规则影响。规则依据 [Cloudflare Headers](https://developers.cloudflare.com/pages/configuration/headers/)生成。

站内搜索是本地静态全文搜索，不发送查询到第三方服务，也不需要搜索 API Key。

## AI 工具读取文档

构建同时生成 `/llms.txt` 分类目录、`/llms-full.txt` 完整文档，以及每篇文章的 Markdown 版本。例如，Word 快速开始对应 `/word/quickstart/index.md`，页面的“阅读 Markdown”入口也可直接访问。

这些内容与 HTML 正文从同一个 Markdown 源生成，包含安装命令、参数、方法与代码示例。Cloudflare 为 Markdown 文件设置 `text/markdown` 类型与指向 HTML 的 canonical 响应头；本地 `preview` 也会返回相同的类型与 canonical。

`llms.txt` 是辅助发现文档的[公开提案](https://llmstxt.org/)，不能保证 AI 搜索引用。按 [Google 的 AI 搜索指南](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)，继续维护准确、可抓取、便于理解的正文与清晰的内部链接。

## 日后怎样维护

- 在 `content/` 修改 Markdown，每篇文件开头的 JSON 元信息决定标题、摘要和侧栏顺序。
- `src/` 保存模板、样式和浏览器交互；`public/` 放原样复制的静态文件。
- `sources/provenance.json` 记录参考源码与哈希；普通构建不读取你的本地四个编辑器目录。
- 维护者可显式执行 `node scripts/import-reference.mjs` 更新按主题整理的参考页，之后审阅差异并同步调整概览、教程和 AI 状态。此命令会覆盖参考页，不能代替人工内容审核。

文档网站部署与 [Docker 协作服务](/guide/collaboration/)部署互相独立。
