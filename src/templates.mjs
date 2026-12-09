import { resolveSiteUrl, seoHead, pageBreadcrumbs } from './seo.mjs';

export const groups = {
  word: { name: 'Word 文档', short: '文档', color: 'blue', logo: '/w.png', package: 'office-word', description: '面向 Vue 3 的 Word 编辑器。处理合同、报告的排版、分页、表格与 DOCX 文件。', features: ['页眉页脚与分节', '批注与修订', 'DOCX / PDF 导出'] },
  excel: { name: 'Excel 表格', short: '表格', color: 'green', logo: '/x.png', package: 'office-excel', description: '在线 Excel 编辑器，用于台账、预算与数据表。支持单元格编辑、公式计算、筛选和分析。', features: ['公式与数据验证', '图表与透视结果', 'XLSX 导入导出'] },
  ppt: { name: 'PPT 演示文稿', short: '演示文稿', color: 'orange', logo: '/p.png', package: 'office-ppt', description: '汇报、课程与演示。编排幻灯片、编辑对象，放映并交付 PPTX。', features: ['文字、图形与媒体', '动画与演讲者视图', 'PPTX / PDF 导出'] },
  rich: { name: '富文本编辑器', short: '富文本', color: 'purple', logo: '/t.png', package: 'rich-text', description: '知识库、笔记与业务说明。用内容块组织图文、表格和附件。', features: ['内容块与文件附件', '目录、提及与评论', 'JSON / Nordox 存档'] },
  platform: { name: '集成平台', short: '集成平台', color: 'neutral', logo: '/logo.png' },
  guide: { name: '公共说明', short: '公共说明', color: 'neutral', logo: '/logo.png' },
};
const editorIds = ['word', 'excel', 'ppt', 'rich'];
const documentationIds = [...editorIds, 'platform'];
export const editorDemos = {
  word: { label: 'Word 演示', url: 'https://demo.norio.top/#/word' },
  excel: { label: 'Excel 演示', url: 'https://demo.norio.top/#/excel' },
  ppt: { label: 'PPT 演示', url: 'https://demo.norio.top/#/ppt' },
  rich: { label: '富文本演示', url: 'https://demo.norio.top/#/rich-text' },
};
const editorCovers = {
  word: { name: 'Word', kind: '分页文档', formats: 'DOCX · PDF', caption: '文字排版 / 审阅修订' },
  excel: { name: 'Excel', kind: '电子表格', formats: 'XLSX', caption: '公式计算 / 数据分析' },
  ppt: { name: 'PPT', kind: '演示文稿', formats: 'PPTX · PDF', caption: '幻灯片编排 / 演示放映' },
  rich: { name: 'Rich Text', kind: '富文本', formats: 'JSON · Nordox', caption: '内容块 / 图文与附件' },
};
export const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function icon(name, size = 20) {
  const paths = {
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    external: '<path d="M14 4h6v6M20 4 10 14M10 4H4v16h16v-6"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.arrow}</svg>`;
}
function editorMark(id, small = false) {
  return `<img class="editor-mark${small ? ' small' : ''}" src="${groups[id].logo}" width="44" height="44" alt="" aria-hidden="true">`;
}
function demoLink(id, className) {
  const demo = editorDemos[id];
  return `<a class="${className}" href="${demo.url}" target="_blank" rel="noopener noreferrer" title="在新窗口打开${demo.label}">${demo.label} ${icon('external', 13)}</a>`;
}
function header(active) {
  return `<a href="#main" class="skip-link">跳到主要内容</a>
  <header class="site-header"><div class="header-inner">
    <a class="brand" href="/" aria-label="Norio Office 首页"><img src="/logo.png" width="36" height="36" alt=""><span>Norio <b>Office</b></span><span class="brand-divider"></span><span class="docs-label">开发文档</span></a>
    <nav class="desktop-nav" aria-label="主导航"><a href="/" ${active === 'home' ? 'aria-current="page"' : ''}>首页</a>${documentationIds.map(id => `<a href="/${id}/overview/"${id === 'platform' ? ' class="platform-nav"' : ''} ${active === id ? 'aria-current="page"' : ''}><span${id === 'platform' ? ' class="platform-nav-label"' : ''}>${groups[id].short}</span></a>`).join('')}<a href="https://demo.norio.top" target="_blank" rel="noopener noreferrer" title="在新窗口打开演示站点">演示站点</a></nav>
    <div class="header-actions"><button class="search-open" type="button" aria-label="搜索文档">${icon('search', 16)}<span>搜索文档</span><kbd>Ctrl K</kbd></button><button class="theme-toggle icon-button" type="button" aria-label="切换深浅色主题">${icon('sun')}</button><button class="mobile-menu icon-button" type="button" aria-label="展开导航" aria-expanded="false" aria-controls="mobile-navigation">${icon('menu')}</button></div>
  </div></header>
  <nav id="mobile-navigation" class="mobile-navigation" aria-label="移动端导航" hidden><a href="/">首页</a>${documentationIds.map(id => `<a href="/${id}/overview/"${id === 'platform' ? ' class="platform-nav"' : ''} ${active === id ? 'aria-current="page"' : ''}><span${id === 'platform' ? ' class="platform-nav-label"' : ''}>${groups[id].name}</span></a>`).join('')}<a href="https://demo.norio.top" target="_blank" rel="noopener noreferrer" title="在新窗口打开演示站点">演示站点</a></nav>`;
}
function search(active) {
  const selected = groups[active] ? active : 'all';
  return `<dialog class="search-dialog" aria-labelledby="search-title"><div class="search-top">${icon('search')}<label class="sr-only" id="search-title" for="search-input">搜索文档</label><input id="search-input" type="search" placeholder="搜索功能、示例或 API" autocomplete="off"><button class="search-close" type="button" aria-label="关闭搜索">Esc</button></div><div class="search-filter"><label for="search-scope">搜索范围</label><select id="search-scope"><option value="all" ${selected === 'all' ? 'selected' : ''}>全站文档</option>${Object.entries(groups).map(([id, group]) => `<option value="${id}" ${selected === id ? 'selected' : ''}>${group.name}</option>`).join('')}</select></div><div class="search-status" aria-live="polite">输入关键词开始搜索</div><div class="search-results"></div><div class="search-footer"><span>↑ ↓ 选择 · Enter 打开 · Esc 关闭</span><span>本地搜索</span></div></dialog>`;
}
function footer() {
  return `<footer class="site-footer"><div class="footer-main"><div class="footer-identity"><a class="footer-brand" href="/"><img src="/logo.png" width="34" height="34" alt=""><span>Norio <b>Office</b></span></a><p class="footer-description">文档、表格、演示文稿与富文本编辑器。</p><div class="footer-contact"><span>联系作者</span><a href="mailto:norio-office@foxmail.com">norio-office@foxmail.com</a></div></div><div class="footer-docs"><h2>开发文档</h2><nav aria-label="页脚文档导航">${editorIds.map(id => `<a href="/${id}/overview/">${groups[id].name}</a>`).join('')}<a class="footer-platform" href="/platform/overview/">集成平台文档 ${icon('arrow', 13)}</a></nav></div><div class="footer-products"><h2>产品展示</h2><a class="footer-product" href="https://work.norio.top/" target="_blank" rel="noopener noreferrer" title="在新窗口打开 NorioWork 官网"><span class="footer-product-title">NorioWork <span>官网 ${icon('external', 14)}</span></span><span class="footer-product-description">基于 Norio Office 的 Agent 产品</span><span class="footer-product-domain">work.norio.top</span></a></div></div><div class="footer-bottom"><span>Norio Office <span class="footer-bottom-divider">/</span> 开发文档</span><a href="/guide/deployment/">文档站部署说明 ${icon('arrow', 12)}</a></div></footer>`;
}
export function layout({ title, seoTitle, description, active = 'home', body, url = '/', siteUrl = resolveSiteUrl(), noindex = false, markdownUrl, updatedAt, reviewedAt }) {
  const meta = seoHead({ title, seoTitle, description, active, url, siteUrl, noindex, markdownUrl, updatedAt, reviewedAt }, groups);
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark">${meta}<link rel="icon" href="${groups[active]?.logo || '/logo.png'}" type="image/png"><script src="/theme.js"></script><link rel="stylesheet" href="/styles.css"><script src="/app.js" defer></script></head><body data-group="${active}">${header(active)}${body}${footer()}${search(active)}<div class="toast" role="status" aria-live="polite"></div></body></html>`;
}
export function home() {
  return `<main id="main">
    <section class="home-intro"><div class="wrap"><div class="home-hero"><div class="hero-copy"><h1><span class="hero-line">四款编辑器，</span><span class="hero-line"><em>从这里</em>开始接入。</span></h1><p class="intro-description">Norio Office 提供文档、表格、演示文稿和富文本四类在线 Office 编辑器。<br>从 Vue 3 组件接入到 Office 私有化部署，查看安装示例、功能说明和 API。</p><div class="hero-actions"><a class="button primary" href="#editors">快速开始 ${icon('arrow', 17)}</a><a class="button" href="/guide/comparison/">功能对照 ${icon('arrow', 17)}</a></div></div><div class="hero-art"><img src="/indexBG.png" width="1536" height="1024" alt="Word、Excel、PPT 与富文本四款编辑器插画" fetchpriority="high" decoding="async"></div></div>
      <div class="product-grid" id="editors">${editorIds.map(id => {
        const g = groups[id];
        const cover = editorCovers[id];
        return `<article class="product-card editor-card ${g.color}"><a class="card-cover" href="/${id}/overview/" aria-label="查看${g.name}功能"><div class="card-cover-meta"><span>${cover.kind}</span><span>${cover.formats}</span></div><div class="card-cover-brand">${editorMark(id)}<span>${cover.name}</span></div><span class="card-cover-caption">${cover.caption}</span></a><div class="card-content"><div class="card-title"><h2><a href="/${id}/overview/">${g.name}</a></h2></div><p class="card-description">${g.description}</p><ul class="card-features">${g.features.map(feature => `<li>${feature}</li>`).join('')}</ul><div class="code-block card-install"><div class="card-install-heading"><span>npm 安装</span><button class="copy-code" type="button" aria-label="复制${g.name}安装命令">复制</button></div><pre><code><span class="install-prefix">npm i </span><span>@norio-office/${g.package}</span></code></pre></div><div class="card-actions"><a class="editor-start" href="/${id}/quickstart/">快速开始 ${icon('arrow', 16)}</a>${demoLink(id, 'editor-demo')}</div><nav class="card-reference" aria-label="${g.name}参考文档"><a href="/${id}/installation/">安装指南</a><a href="/${id}/api/">API 参考 ${icon('arrow', 13)}</a></nav></div></article>`;
      }).join('')}</div><div class="intro-foot"><span>Vue 3.5+ <i>·</i> TypeScript <i>·</i> 按需接入</span><a href="/guide/comparison/">编辑器功能对照 ${icon('arrow', 14)}</a></div>
    </div></section>
  </main>`;
}
const navigationSections = [
  { title: '开始使用', slugs: ['overview', 'installation', 'quickstart', 'demo', 'recipes'] },
  { title: '功能与接入', slugs: ['data', 'files', 'persistence', 'presenting', 'blocks', 'comments', 'extensions', 'collaboration'] },
  { title: 'AI 接入', slugs: ['ai', 'ai-reference'] },
  { title: 'API 参考', slugs: ['api', 'methods'] },
];
const platformNavigationSections = [
  { title: '开始使用', slugs: ['overview', 'quickstart'] },
  { title: '配置与接入', slugs: ['configuration', 'integration', 'provider'] },
  { title: '部署维护', slugs: ['operations'] },
];
function sidebar(pages, current) {
  const ownPages = pages.filter(page => page.group === current.group);
  const link = page => `<a href="${page.url}" ${page.url === current.url ? 'aria-current="page"' : ''}>${escape(page.url.endsWith('/overview/') ? current.group === 'platform' ? '平台介绍' : '功能概览' : page.title)}</a>`;
  const content = current.group === 'guide'
    ? `<div class="sidebar-section"><h2>公共说明</h2>${ownPages.map(link).join('')}</div>`
    : (current.group === 'platform' ? platformNavigationSections : navigationSections).map(section => {
      const items = section.slugs.flatMap(slug => slug === 'demo' ? [demoLink(current.group, 'sidebar-demo')] : ownPages.filter(page => page.url === `/${current.group}/${slug}/`).map(link));
      return items.length ? `<div class="sidebar-section"><h2>${section.title}</h2>${items.join('')}</div>` : '';
    }).join('');
  return `<aside class="doc-sidebar" id="editor-navigation"><a class="sidebar-home" href="${current.group === 'platform' ? '/' : '/#editors'}">${current.group === 'platform' ? '← 文档首页' : '← 全部编辑器'}</a><div class="sidebar-product">${editorMark(current.group, true)}<strong>${groups[current.group].name}</strong></div><nav aria-label="${groups[current.group].name}文档目录">${content}</nav></aside>`;
}
export function documentPage(page, pages) {
  const ownPages = pages.filter(p => p.group === page.group);
  const index = ownPages.findIndex(p => p.url === page.url);
  const adjacent = [ownPages[index - 1], ownPages[index + 1]];
  const guide = page.group === 'guide';
  const quick = guide ? '/guide/start/' : `/${page.group}/quickstart/`;
  return `<main id="main" class="doc-layout">${sidebar(pages, page)}<div class="doc-mobile-tools"><button class="sidebar-toggle" aria-expanded="false" aria-controls="editor-navigation">${icon('menu', 16)} ${groups[page.group].name}目录</button></div><article class="doc-article"><nav class="breadcrumbs" aria-label="面包屑导航">${pageBreadcrumbs(page, groups).map((item, i, items) => `${i ? '<span aria-hidden="true">/</span>' : ''}${i === items.length - 1 ? `<span aria-current="page">${escape(item.name)}</span>` : `<a href="${item.url}">${escape(item.name)}</a>`}`).join('')}</nav><div class="article-heading"><h1>${escape(page.title)}</h1><p>${escape(page.description)}</p></div><details class="mobile-toc"><summary>本页内容</summary><nav aria-label="移动端本页目录">${page.toc.filter(h => h.level === 2).map(h => `<a href="#${h.id}">${escape(h.title)}</a>`).join('')}</nav></details><div class="prose">${page.html}</div><div class="article-end"><span>内容依据${escape(page.sourceLabel || '组件公开文档')} · ${escape(page.reviewedAt || '2026-10-25')}</span></div><nav class="page-pagination" aria-label="前后文档">${adjacent.map((p, i) => p ? `<a href="${p.url}" class="${i ? 'next' : 'previous'}"><span>${i ? '下一篇' : '上一篇'}</span><strong>${escape(p.title)} ${i ? icon('arrow', 16) : ''}</strong></a>` : '<span></span>').join('')}</nav></article><aside class="doc-toc" id="page-toc"><strong>本页内容</strong><nav aria-label="本页目录">${page.toc.map(h => `<a href="#${h.id}" class="toc-level-${h.level}">${escape(h.title)}</a>`).join('')}</nav><div class="toc-help"><a href="${quick}">${guide ? '查看接入指南' : page.group === 'platform' ? '查看快速部署' : '查看快速开始'} ${icon('arrow', 14)}</a></div><a class="back-top" href="#main">↑ 回到顶部</a><a class="back-top" href="${page.markdownUrl}" type="text/markdown">阅读 Markdown ${icon('arrow', 13)}</a></aside></main>`;
}
