import fs from 'node:fs/promises';
import path from 'node:path';
import { editorDemos } from '../src/templates.mjs';
import { resolveSiteUrl } from '../src/seo.mjs';
const root=path.resolve('dist');
const siteUrl=resolveSiteUrl();
async function files(dir){return(await Promise.all((await fs.readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?files(path.join(dir,e.name)):path.join(dir,e.name)))).flat();}
const htmlFiles=(await files(root)).filter(f=>f.endsWith('.html'));
const cache=new Map();
for(const file of htmlFiles)cache.set(file,await fs.readFile(file,'utf8'));
const errors=[];
const titles=new Set();
const canonicalUrls=new Set();
let checked=0;
async function verify(href,from){
  if(/^(https?:|mailto:|data:)/.test(href))return;
  const origin='https://docs.invalid';
  const base=path.relative(root,from).replaceAll('\\','/').replace(/index.html$/,'');
  const url=new URL(href,`${origin}/${base}`);
  const decoded=decodeURIComponent(url.pathname);
  let file=path.join(root,decoded);
  if(decoded.endsWith('/'))file=path.join(file,'index.html');
  const stat=await fs.stat(file).catch(()=>null);
  if(!stat?.isFile()){errors.push(`${base}: missing ${href}`);return;}
  if(url.hash&&file.endsWith('.html')){
    const html=cache.get(file)||await fs.readFile(file,'utf8');
    const id=decodeURIComponent(url.hash.slice(1));
    if(!html.includes(`id="${id}"`))errors.push(`${base}: missing anchor ${href}`);
  }
  checked++;
}
for(const [file,html] of cache){
  if(!/<html lang="zh-CN">/.test(html))errors.push(`${file}: missing language`);
  if((html.match(/<h1[ >]/g)||[]).length!==1)errors.push(`${file}: expected one h1`);
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  if(new Set(ids).size!==ids.length)errors.push(`${file}: duplicate IDs`);
  const structured=[];
  for(const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
    if(/\bsrc=/.test(script[1]))continue;
    if(!/\btype="application\/ld\+json"/.test(script[1])){if(script[2].trim())errors.push(`${file}: executable inline script violates CSP`);continue;}
    try{const data=JSON.parse(script[2]);if(data['@context']!=='https://schema.org'||!Array.isArray(data['@graph']))throw new Error('Invalid graph');structured.push(...data['@graph']);}catch{errors.push(`${file}: invalid JSON-LD`);}
  }
  const title=html.match(/<title>(.*?)<\/title>/)?.[1];
  if(!title||titles.has(title))errors.push(`${file}: missing or duplicate SEO title`);
  titles.add(title);
  const relative=path.relative(root,file).replaceAll('\\','/');
  const canonical=html.match(/<link rel="canonical" href="([^"]+)"/g)||[];
  if(relative==='404.html'){
    if(!html.includes('content="noindex,follow"')||canonical.length||structured.length)errors.push(`${file}: 404 must be noindex without canonical or article markup`);
  }else{
    const expected=siteUrl+'/'+relative.replace(/index.html$/,'');
    if(canonical.length!==1||!canonical[0].includes(`href="${expected}"`))errors.push(`${file}: canonical must be ${expected}`);
    canonicalUrls.add(expected);
    if(!html.includes('content="index,follow,max-image-preview:large"'))errors.push(`${file}: missing indexable robots policy`);
    if(!structured.some(node=>node['@type']==='WebSite'))errors.push(`${file}: missing WebSite markup`);
    if(relative==='contact/index.html'){
      if(!structured.some(node=>node['@type']==='ContactPage'&&node.url===expected)||structured.some(node=>node['@type']==='TechArticle'))errors.push(`${file}: contact page must use ContactPage markup`);
      if(!html.includes('id="contact-form"')||!html.includes('src="/contact.js"'))errors.push(`${file}: missing contact form`);
    }else if(relative!=='index.html'){
      const article=structured.find(node=>node['@type']==='TechArticle');
      const breadcrumb=structured.find(node=>node['@type']==='BreadcrumbList');
      if(article?.url!==expected||article?.mainEntityOfPage?.['@id']!==`${expected}#webpage`)errors.push(`${file}: invalid technical article identity`);
      const crumbs=breadcrumb?.itemListElement;
      if(!crumbs||crumbs.at(-1)?.item!==expected||crumbs.some((item,i)=>item.position!==i+1))errors.push(`${file}: invalid breadcrumbs`);
      const mdUrl='/'+relative.replace(/index.html$/,'index.md');
      if(!html.includes(`rel="alternate" type="text/markdown" href="${mdUrl}"`))errors.push(`${file}: missing Markdown alternate`);
      const markdown=await fs.readFile(path.join(root,mdUrl),'utf8').catch(()=>null);
      if(!markdown?.startsWith('# ')||!markdown.includes(`文档地址：${expected}`))errors.push(`${file}: invalid Markdown export`);
    }
  }
  for(const name of ['description','twitter:card','twitter:title','twitter:description','twitter:image'])if(!html.includes(`<meta name="${name}" content="`))errors.push(`${file}: missing ${name}`);
  for(const name of ['og:title','og:description','og:locale','og:site_name','og:url','og:image'])if(!html.includes(`<meta property="${name}" content="`))errors.push(`${file}: missing ${name}`);
  if(!html.includes(`property="og:image" content="${siteUrl}/indexBG.png"`))errors.push(`${file}: social image must use the site origin`);
  const group=html.match(/<body data-group="(word|excel|ppt|rich|platform)"/)?.[1];
  if(group){
    const sidebar=html.match(/<aside class="doc-sidebar"[\s\S]*?<nav[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    if(!sidebar)errors.push(`${file}: missing editor navigation`);
    for(const link of (sidebar||'').matchAll(/href="([^"]+)"/g))if(!link[1].startsWith(`/${group}/`)&&link[1]!==editorDemos[group]?.url)errors.push(`${file}: cross-section sidebar link ${link[1]}`);
    if(!html.includes(`<option value="${group}" selected>`))errors.push(`${file}: wrong default search scope`);
  }
  for(const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g))await verify(match[1].replaceAll('&amp;','&'),file);
}
const index=JSON.parse(await fs.readFile(path.join(root,'search-index.json'),'utf8'));
for(const record of index){if(!record.title||!record.text||!record.group||!record.groupId||!record.url.startsWith(`/${record.groupId}/`))errors.push(`Invalid search record: ${record.url}`);await verify(record.url,path.join(root,'index.html'));}
for(const group of ['word','excel','ppt','rich']){
  for(const page of ['overview','installation','quickstart','api','ai'])if(!cache.has(path.join(root,group,page,'index.html')))errors.push(`Missing ${group}/${page}`);
}
for(const page of ['overview','quickstart','configuration','integration','provider','operations'])if(!cache.has(path.join(root,'platform',page,'index.html')))errors.push(`Missing platform/${page}`);
for(const keyword of ['Docker','fontUrls','getAiBridge','createRichTextAiBridge','createExcelAiBridge'])if(!index.some(record=>record.text.includes(keyword)))errors.push(`Not searchable: ${keyword}`);
const sitemap=await fs.readFile(path.join(root,'sitemap.xml'),'utf8');
const locations=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match=>match[1]);
if(locations.length!==canonicalUrls.size||new Set(locations).size!==locations.length||locations.some(url=>!canonicalUrls.has(url)))errors.push('Sitemap must contain every canonical HTML page exactly once, excluding 404');
const robots=await fs.readFile(path.join(root,'robots.txt'),'utf8');
const functionRoutes=JSON.parse(await fs.readFile(path.join(root,'_routes.json'),'utf8'));
if(functionRoutes.version!==1||JSON.stringify(functionRoutes.include)!=='["/api/contact"]'||functionRoutes.exclude?.length!==0)errors.push('Only /api/contact should invoke a Pages Function');
if(!robots.includes(`Sitemap: ${siteUrl}/sitemap.xml`))errors.push('robots.txt must advertise the sitemap');
const llms=await fs.readFile(path.join(root,'llms.txt'),'utf8');
const full=await fs.readFile(path.join(root,'llms-full.txt'),'utf8');
const headers=await fs.readFile(path.join(root,'_headers'),'utf8');
for(const url of canonicalUrls){
  if(url===siteUrl+'/'||url===siteUrl+'/contact/')continue;
  if(!llms.includes(`${url}index.md`)||!full.includes(`文档地址：${url}`))errors.push(`Missing machine-readable document: ${url}`);
}
if(!headers.includes(`/*/index.md\n  Content-Type: text/markdown; charset=utf-8\n  Link: <${siteUrl}/:splat/>; rel="canonical"`))errors.push('Missing Markdown MIME/canonical header rule');
if(headers.split('\n').filter(line=>line&&!line.startsWith(' ')&&!line.startsWith('#')).length>100)errors.push('Cloudflare Pages permits at most 100 header rules');
for(const match of llms.matchAll(/\]\((https?:\/\/[^\s)]+)\)/g)){const url=new URL(match[1]);if(url.origin===siteUrl)await verify(url.pathname,path.join(root,'index.html'));}
if(errors.length){console.error(errors.join('\n'));process.exitCode=1;}else console.log(`Passed: ${htmlFiles.length} HTML pages, ${checked} internal links/assets/anchors, ${index.length} search sections. No editor runtime dependencies.`);
