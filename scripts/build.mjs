import fs from 'node:fs/promises';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import { escape } from '../src/templates.mjs';
import { site, resolveSiteUrl, validDate } from '../src/seo.mjs';
import { writeDiscovery } from './discovery.mjs';

const root = path.resolve(import.meta.dirname, '..');
process.chdir(root);
const out = path.join(root,'dist');
const md = new MarkdownIt({html:false,linkify:false,typographer:false});
md.renderer.rules.fence = (tokens,index) => {
  const token = tokens[index], lang = token.info.trim().split(/\s+/)[0] || 'text';
  const aliases={vue:'xml',ts:'typescript',sh:'bash'};
  const language=aliases[lang]||lang;
  const code=hljs.getLanguage(language)?hljs.highlight(token.content,{language,ignoreIllegals:true}).value:escape(token.content);
  return `<div class="code-block"><div class="code-toolbar"><span>${escape(lang)}</span><button class="copy-code" type="button" aria-label="复制代码">复制代码</button></div><pre><code class="language-${escape(lang)}">${code}</code></pre></div>`;
};
md.renderer.rules.table_open=()=>'<div class="table-wrap" tabindex="0" role="region" aria-label="可横向滚动的表格"><table>';
md.renderer.rules.table_close=()=>'</table></div>';
const originalLink=md.renderer.rules.link_open||((tokens,i,options,env,self)=>self.renderToken(tokens,i,options));
md.renderer.rules.link_open=(tokens,i,options,env,self)=>{
  const href=tokens[i].attrGet('href');
  if(/^https?:/.test(href)) tokens[i].attrSet('rel','noreferrer');
  return originalLink(tokens,i,options,env,self);
};
async function allFiles(dir) {
  const entries=await fs.readdir(dir,{withFileTypes:true});
  const found=await Promise.all(entries.map(e=>e.isDirectory()?allFiles(path.join(dir,e.name)):[path.join(dir,e.name)]));
  return found.flat();
}
const runtimeAssets=new Set(['styles.css','app.js','contact.js','theme.js','search-index.json']);
export function assertPublicAssets(html,url,publicAssets) {
  for(const match of html.matchAll(/\b(?:href|src)="\/([^"?#]+)(?:[?#][^"]*)?"/g)) {
    const asset=decodeURIComponent(match[1]);
    if(!path.posix.extname(asset)||asset.endsWith('/')||runtimeAssets.has(asset))continue;
    if(!publicAssets.has(asset))throw new Error(`Missing public asset /${asset} referenced by ${url}. Add public/${asset} to the source repository; an old dist/ copy is not sufficient. File names are case-sensitive on deployment.`);
  }
}
export async function build() {
  const templateVersion=(await fs.stat('src/templates.mjs')).mtimeMs;
  const {layout,home,contactPage,documentPage,groups}=await import(`../src/templates.mjs?v=${templateVersion}`);
  const publicAssets=new Set((await allFiles('public')).map(file=>file.replaceAll('\\','/').replace(/^public\//,'')));
  const pages=[];
  const search=[];
  for(const file of (await allFiles('content')).filter(f=>f.endsWith('.md'))) {
    const raw=await fs.readFile(file,'utf8');
    const match=raw.match(/^---\n([\s\S]+?)\n---\n([\s\S]*)$/);
    if(!match) throw new Error(`Missing metadata: ${file}`);
    const meta=JSON.parse(match[1]),body=match[2];
    for(const key of ['updatedAt','reviewedAt'])if(meta[key]!==undefined&&!validDate(meta[key]))throw new Error(`Invalid ${key} in ${file}; use YYYY-MM-DD`);
    const relative=file.replaceAll('\\','/').replace(/^content\//,'').replace(/\.md$/,'');
    const group=relative.split('/')[0],url=`/${relative}/`;
    if(!groups[group]) throw new Error(`Unknown group: ${group}`);
    const tokens=md.parse(body,{}),toc=[],used=new Map();
    let current={title:meta.title,url,text:meta.description},sections=[current];
    for(let i=0;i<tokens.length;i++) {
      const token=tokens[i];
      if(token.type==='heading_open') {
        const title=tokens[i+1].content;
        const base=title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,'').trim().replace(/\s+/g,'-')||'section';
        const count=used.get(base)||0;used.set(base,count+1);
        const id=base+(count?`-${count}`:'');
        token.attrSet('id',id);
        const level=Number(token.tag[1]);
        if(level<=3)toc.push({id,title,level});
        if(level===2){current={title,url:`${url}#${id}`,text:''};sections.push(current);}
      }
      if(token.type==='inline'||token.type==='fence')current.text+=' '+token.content;
    }
    const html=md.renderer.render(tokens,md.options,{});
    pages.push({...meta,group,url,html,toc,markdown:body,markdownUrl:`${url}index.md`,source:file,minutes:Math.max(2,Math.ceil(body.length/1400))});
    for(const section of sections) search.push({...section,groupId:group,group:groups[group].name,page:meta.title});
  }
  pages.sort((a,b)=>a.group.localeCompare(b.group)||a.order-b.order||a.title.localeCompare(b.title));
  const siteUrl=resolveSiteUrl();
  const availableAssets=new Set([...publicAssets,...pages.map(page=>page.markdownUrl.slice(1)),'llms.txt','llms-full.txt','sitemap.xml']);
  await fs.mkdir(out,{recursive:true});
  await fs.cp('public',out,{recursive:true});
  for(const file of ['styles.css','app.js','contact.js','theme.js'])await fs.copyFile(`src/${file}`,path.join(out,file));
  const write=(url,html)=>{assertPublicAssets(html,url,availableAssets);const destination=path.join(out,url,'index.html');return fs.mkdir(path.dirname(destination),{recursive:true}).then(()=>fs.writeFile(destination,html));};
  await write('/',layout({title:'编辑器文档',description:site.description,body:home(),siteUrl}));
  await write('/contact/',layout({title:'联系我们',description:'联系 Norio Office，咨询编辑器接入、功能使用与私有化部署。',active:'contact',url:'/contact/',body:contactPage(),siteUrl}));
  for(const page of pages)await write(page.url,layout({...page,active:page.group,body:documentPage(page,pages),siteUrl}));
  const notFound=layout({title:'页面未找到',description:'这个地址没有对应的文档。',url:'/404.html',noindex:true,body:'<main id="main" class="not-found wrap"><span class="eyebrow">404 / PAGE NOT FOUND</span><h1>这页文档暂时不在这里。</h1><p>地址可能有误，或内容已经移动。你可以返回首页，或通过顶部搜索查找。</p><a class="button primary" href="/">返回文档首页 →</a></main>',siteUrl});
  assertPublicAssets(notFound,'/404.html',availableAssets);
  await fs.writeFile(path.join(out,'404.html'),notFound);
  await fs.writeFile(path.join(out,'search-index.json'),JSON.stringify(search));
  await fs.writeFile(path.join(out,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  // Only the form API invokes a Function; documentation remains static CDN content.
  await fs.writeFile(path.join(out,'_routes.json'),JSON.stringify({version:1,include:['/api/contact'],exclude:[]}));
  await fs.writeFile(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[{url:'/'},{url:'/contact/'},...pages].map(page=>`  <url><loc>${escape(siteUrl+page.url)}</loc>${page.updatedAt?`<lastmod>${page.updatedAt}</lastmod>`:''}</url>`).join('\n')}\n</urlset>\n`);
  await writeDiscovery({out,origin:siteUrl,pages,groups});
  // Remove pages left behind after a Markdown source is renamed or deleted.
  const expected=new Set(['index.html','contact/index.html','404.html',...pages.map(p=>`${p.url.slice(1)}index.html`)]);
  const expectedMarkdown=new Set(pages.map(page=>page.markdownUrl.slice(1)));
  for(const file of await allFiles(out)){
    const relative=path.relative(out,file).replaceAll('\\','/');
    if((file.endsWith('.html')&&!expected.has(relative))||(relative.endsWith('/index.md')&&!expectedMarkdown.has(relative)))await fs.rm(file);
  }
  console.log(`Built ${pages.length+2} pages + 404. Search: ${search.length} sections. Output: dist/`);
  return pages;
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename))await build();
