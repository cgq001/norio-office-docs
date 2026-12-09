import fs from 'node:fs/promises';
import path from 'node:path';
import { site, pageLabel } from '../src/seo.mjs';

// Convert root-relative Markdown destinations, preserving code samples verbatim.
function portableMarkdown(body, origin) {
  let fenced = false;
  let marker;
  let width = 0;
  return body.split('\n').map(line => {
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (fence && !fenced) { fenced = true; marker = fence[1][0]; width = fence[1].length; return line; }
    if (fenced) {
      if (new RegExp(`^ {0,3}${marker}{${width},}\\s*$`).test(line)) fenced = false;
      return line;
    }
    return line.replace(/\]\(\/(?!\/)([^\s)]*)/g, `](${origin}/$1`);
  }).join('\n');
}

export async function writeDiscovery({ out, origin, pages, groups }) {
  const markdown = [];
  for (const page of pages) {
    const text = `# ${pageLabel(page, groups)}\n\n> ${page.description}\n\n文档地址：${origin}${page.url}\n${page.reviewedAt ? `\n内容核对日期：${page.reviewedAt}\n` : ''}\n${portableMarkdown(page.markdown, origin).trim()}\n`;
    await fs.writeFile(path.join(out, page.markdownUrl), text);
    markdown.push(text);
  }
  const intro = `# ${site.name}\n\n> ${site.description}\n\n本站记录四类编辑器与集成平台的安装、使用、公开属性、事件、方法和接入示例。每篇 Markdown 与对应 HTML 从同一份文档源生成。\n\n组件 npm 接入使用 Vue 3；React 等业务页面可通过 Docker 集成平台与统一 SDK 接入。多人协作需要 Docker 版本及匹配服务；AI 局部修改需要宿主应用连接模型、权限与保存流程。具体参数与能力范围见各自文档。\n\n- [文档首页](${origin}/)\n- [站点地图](${origin}/sitemap.xml)\n- [完整 Markdown 文档](${origin}/llms-full.txt)\n\n`;
  const sections = Object.entries(groups).map(([id, group]) => `## ${group.name}\n\n${pages.filter(page => page.group === id).map(page => `- [${pageLabel(page, groups)}](${origin}${page.markdownUrl}): ${page.description}`).join('\n')}\n`).join('\n');
  await fs.writeFile(path.join(out, 'llms.txt'), intro + sections);
  await fs.writeFile(path.join(out, 'llms-full.txt'), `${intro}---\n\n${markdown.join('\n---\n\n')}`);
  // Canonical headers keep the text export associated with its HTML document.
  const baseHeaders = await fs.readFile('public/_headers', 'utf8');
  const markdownHeaders = `/*/index.md\n  Content-Type: text/markdown; charset=utf-8\n  Link: <${origin}/:splat/>; rel="canonical"\n`;
  const previewHeaders = new URL(origin).hostname.endsWith('.pages.dev') ? '' : '\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\n\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\n';
  await fs.writeFile(path.join(out, '_headers'), `${baseHeaders.trimEnd()}\n\n${markdownHeaders}\n/search-index.json\n  X-Robots-Tag: noindex\n\n/404.html\n  X-Robots-Tag: noindex\n${previewHeaders}`);
}
