export const site = Object.freeze({
  origin: 'https://docs.norio.top',
  name: 'Norio Office 开发文档',
  brand: 'Norio Office',
  language: 'zh-CN',
  email: 'norio-office@foxmail.com',
  image: '/indexBG.png',
  imageAlt: 'Norio Office Word、Excel、PPT 与富文本四款编辑器',
  // Public ownership markers must remain deployed after search-console verification.
  verification: Object.freeze({
    'google-site-verification': 'zlj_ZiQ-ma7nZD5vDdRuGH6FMxGaQbL5CT4n5w_V-sg',
    'msvalidate.01': '4E9212104DE1BDF2236F65D39823C141',
    'baidu-site-verification': 'codeva-n9YPML6RHk',
  }),
  description: 'Norio Office 在线 Office 编辑器开发文档，覆盖文档、表格、演示文稿和富文本。查看 Vue 3 组件的安装、使用与 API，或通过 Docker 集成平台完成私有化部署和协作接入。',
});

const html = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function resolveSiteUrl(value = process.env.SITE_URL ?? site.origin) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error('SITE_URL must be an HTTP(S) origin without a subpath, credentials, query or fragment');
  }
  return url.origin;
}

export function pageLabel(page, groups) {
  const section = groups[page.group || page.active];
  return section && !page.title.startsWith(section.name) ? `${section.name}：${page.title}` : page.title;
}

export function pageBreadcrumbs(page, groups) {
  const group = page.group || page.active;
  const sectionUrl = group === 'guide' ? '/guide/start/' : `/${group}/overview/`;
  const items = [{ name: '首页', url: '/' }];
  if (groups[group] && page.url !== sectionUrl) items.push({ name: groups[group].name, url: sectionUrl });
  items.push({ name: page.title, url: page.url });
  return items;
}

export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function jsonLd(value) {
  // A data block must never be able to terminate its script element.
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

export function seoHead(page, groups) {
  const origin = resolveSiteUrl(page.siteUrl);
  const canonical = origin + page.url;
  const home = page.active === 'home' && page.url === '/';
  const title = home ? 'Norio Office 文档 | 在线 Office 编辑器与私有化部署' : `${page.seoTitle || pageLabel(page, groups)} | ${site.brand}`;
  const section = groups[page.active];
  const description = !home && section && !page.description.includes(section.name)
    ? `${section.name}：${page.description}` : page.description;
  const image = origin + site.image;
  const robots = page.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large';
  const tags = [
    `<title>${html(title)}</title>`,
    `<meta name="description" content="${html(description)}">`,
    `<meta name="robots" content="${robots}">`,
    `<meta property="og:type" content="${home || page.active === 'contact' || page.noindex ? 'website' : 'article'}">`,
    `<meta property="og:site_name" content="${site.name}">`,
    `<meta property="og:locale" content="zh_CN">`,
    `<meta property="og:title" content="${html(title)}">`,
    `<meta property="og:description" content="${html(description)}">`,
    `<meta property="og:url" content="${html(canonical)}">`,
    `<meta property="og:image" content="${html(image)}">`,
    '<meta property="og:image:width" content="1536">',
    '<meta property="og:image:height" content="1024">',
    `<meta property="og:image:alt" content="${site.imageAlt}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${html(title)}">`,
    `<meta name="twitter:description" content="${html(description)}">`,
    `<meta name="twitter:image" content="${html(image)}">`,
    `<meta name="twitter:image:alt" content="${site.imageAlt}">`,
    '<link rel="describedby" type="text/plain" href="/llms.txt">',
  ];
  if (page.noindex) return tags.join('');
  if (home) for (const [name, value] of Object.entries(site.verification)) tags.push(`<meta name="${html(name)}" content="${html(value)}">`);
  tags.push(`<link rel="canonical" href="${html(canonical)}">`, '<link rel="sitemap" type="application/xml" href="/sitemap.xml">');
  if (page.markdownUrl) tags.push(`<link rel="alternate" type="text/markdown" href="${html(page.markdownUrl)}" title="${html(pageLabel(page, groups))}（Markdown）">`);
  const publisher = { '@type': 'Organization', '@id': `${origin}/#publisher`, name: site.brand, url: `${origin}/`, logo: { '@type': 'ImageObject', url: `${origin}/logo.png` }, email: site.email };
  const website = { '@type': 'WebSite', '@id': `${origin}/#website`, name: site.name, url: `${origin}/`, inLanguage: site.language, description: site.description, publisher: { '@id': publisher['@id'] } };
  const webpage = { '@type': home ? 'CollectionPage' : page.active === 'contact' ? 'ContactPage' : 'WebPage', '@id': `${canonical}#webpage`, url: canonical, name: title, description, inLanguage: site.language, isPartOf: { '@id': website['@id'] }, primaryImageOfPage: { '@type': 'ImageObject', url: image } };
  if (validDate(page.reviewedAt)) webpage.lastReviewed = page.reviewedAt;
  const graph = [publisher, website, webpage];
  if (home) {
    webpage.hasPart = Object.entries(groups).filter(([id]) => id !== 'guide').map(([id, group]) => ({ '@type': 'WebPage', name: group.name, url: `${origin}/${id}/overview/` }));
  } else {
    const breadcrumb = { '@type': 'BreadcrumbList', '@id': `${canonical}#breadcrumb`, itemListElement: pageBreadcrumbs(page, groups).map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: origin + item.url })) };
    webpage.breadcrumb = { '@id': breadcrumb['@id'] };
    graph.push(breadcrumb);
    if (section) {
      const article = { '@type': 'TechArticle', '@id': `${canonical}#article`, headline: pageLabel(page, groups), description, url: canonical, inLanguage: site.language, articleSection: section.name, mainEntityOfPage: { '@id': webpage['@id'] }, publisher: { '@id': publisher['@id'] }, image };
      if (validDate(page.updatedAt)) article.dateModified = page.updatedAt;
      graph.push(article);
    }
  }
  tags.push(`<script type="application/ld+json">${jsonLd({ '@context': 'https://schema.org', '@graph': graph })}</script>`);
  return tags.join('');
}
