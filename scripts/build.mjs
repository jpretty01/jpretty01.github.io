import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import { stageSite } from './publish-files.mjs';
import { academicFields } from './academia.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
/** @typedef {{source: string, title: string, description: string, active: string, outputs: string[]}} Page */
/** @type {Page[]} */
const pages = [
  { source:'home.html', title:'Jeremy Pretty | Leader, Builder & Educator', description:'Jeremy Pretty builds intelligent systems, leads technical organizations, teaches, and creates original games. Explore selected projects and experience.', active:'Work', outputs:['index.html', 'Home.html'] },
  { source:'about.html', title:'About | Jeremy Pretty', description:'Meet Jeremy Pretty, a technical leader and educator working across applied AI, enterprise software, game development, and higher education.', active:'About', outputs:['About.html'] },
  { source:'academia.html', title:'Academia | Jeremy Pretty', description:'Explore Jeremy Pretty’s university teaching, doctoral mentorship, curriculum development, and research publications.', active:'Academia', outputs:['Academia.html'] },
  { source:'resume.html', title:'Resume & CV | Jeremy Pretty', description:'Explore Jeremy Pretty’s leadership, AI, teaching, and research experience. View or download executive, faculty, gaming, and research resumes.', active:'Resume', outputs:['Resume.html'] },
  { source:'writing.html', title:'Writing | Jeremy Pretty', description:'Writing and commentary on applied AI, technical leadership, education, and the systems that help teams deliver.', active:'Writing', outputs:['Blog.html'] },
  { source:'code.html', title:'Code & Technical Work | Jeremy Pretty', description:'Explore Jeremy Pretty’s code, experiments, and engineering work across software systems, applied AI, and intelligent automation.', active:'Code', outputs:['Github.html'] },
  { source:'contact.html', title:'Contact | Jeremy Pretty', description:'Connect with Jeremy Pretty about collaboration, technical leadership, applied AI, teaching, and original projects.', active:'Contact', outputs:['Contact.html'] },
];
const navigation = [
  { label:'Work', href:'./#work' },
  { label:'About', href:'About.html' },
  { label:'Academia', href:'Academia.html' },
  { label:'Resume', href:'Resume.html' },
  { label:'Writing', href:'Blog.html' },
  { label:'Gaming', href:'https://gaming.tmfpretty.com/' },
  { label:'Contact', href:'Contact.html' },
];
/** Escape text and attribute values, never source HTML. @param {string} value */
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const layout = await readFile(resolve(root, 'src/layout.html'), 'utf8');
const assets = await Promise.all(['site.css', 'site.js'].map(path => readFile(resolve(root, path))));
const assetVersion = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 12);
const version = assetVersion(Buffer.concat(assets));

const generated = [];
/** @param {string} path @param {string} output */
async function emit(path, output) {
  generated.push(path);
  if (check) {
    const current = await readFile(resolve(root, path), 'utf8').catch(() => '');
    if (current !== output) throw new Error(`${path} is out of date. Run npm run build.`);
  } else {
    await writeFile(resolve(root, path), output);
  }
}
/** @param {Record<string, string>} values */
function render(values, template = layout) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(values, key)) throw new Error(`Unknown template key: ${key}`);
    return values[key];
  });
}
const origin = 'https://jpretty01.github.io/';
const canonical = page => new URL(page.outputs[0] === 'index.html' ? '' : page.outputs[0], origin).href;
const academic = await academicFields(root, escapeHtml);
const counts = render(academic, await readFile(resolve(root, 'src/counts.html'), 'utf8'));
const profile = {
  '@context': 'https://schema.org', '@type': 'ProfilePage', url: origin,
  mainEntity: {
    '@type': 'Person', '@id': origin + '#jeremy-pretty', name: 'Jeremy Pretty',
    url: origin, image: origin + 'images/headshot.png', jobTitle: 'Chief AI Officer',
    worksFor: { '@type': 'Organization', name: 'PMAT' },
    award: '2025 Distinguished Online Teaching Award, Southern New Hampshire University',
    sameAs: ['https://github.com/jpretty01/', 'https://www.linkedin.com/in/jeremy-pretty/',
      'https://jeremypretty10.medium.com/', 'https://scholar.google.com/citations?user=ruREHdsAAAAJ'],
  },
};
function menu(prefix, active) {
  return navigation.map(({ href, label }) => {
    const url = href.startsWith('https:') ? href : prefix + href;
    const current = label === active ? ' aria-current="page"' : '';
    const style = label === 'Contact' ? ' class="nav-contact"' : '';
    return `<a href="${url}"${current}${style}>${label}</a>`;
  }).join('\n        ');
}
for (const page of pages) {
  const source = await readFile(resolve(root, 'src/pages', page.source), 'utf8');
  let content = source;
  let extraHead = '';
  if (page.source === 'home.html') {
    content = render({ counts, asOf: academic.asOf }, source);
    extraHead = `  <script type="application/ld+json">${JSON.stringify(profile).replaceAll('<', '\\u003c')}</script>`;
  }
  if (page.source === 'academia.html') {
    const css = await readFile(resolve(root, 'academia.css'));
    extraHead = `  <link rel="stylesheet" href="academia.css?v=${assetVersion(css)}">`;
    content = render({ ...academic, counts }, source);
  }
  const output = render({
    source: page.source, title: escapeHtml(page.title), description: escapeHtml(page.description),
    canonical: canonical(page), prefix: '', version, extraHead, navigation: menu('', page.active), content,
  });
  for (const path of page.outputs) await emit(path, output);
}
// Keep old template URLs useful without presenting sample articles as real writing.
for (const path of ['blog/blog.html', 'blog/post.html', ...Array.from({ length:5 }, (_, i) => `blog/post-${i + 1}.html`)]) {
  const output = render({ source:'writing.html', title:'Writing | Jeremy Pretty', description:'Read Jeremy Pretty’s writing on Medium.', canonical:'https://jpretty01.github.io/Blog.html', prefix:'../', version, extraHead:'<meta name="robots" content="noindex">\n  <meta http-equiv="refresh" content="0; url=../Blog.html">', navigation:menu('../', 'Writing'), content:'<section class="container page-intro"><p class="eyebrow">Writing</p><h1>Find my writing here.</h1><p class="lead">The writing page has a new home.</p><a class="button primary" href="../Blog.html">Continue to writing <span aria-hidden="true">→</span></a></section>' });
  await emit(path, output);
}
await emit('404.html', render({
  source: 'missing.html', title: 'Page not found | Jeremy Pretty', description: 'Find Jeremy Pretty’s work, resumes and contact information.',
  canonical: origin + '404.html', prefix: '/', version, navigation: menu('/', ''),
  extraHead: '  <meta name="robots" content="noindex">',
  content: await readFile(resolve(root, 'src/pages/missing.html'), 'utf8'),
}));
await emit('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...pages.map(page => `  <url><loc>${escapeHtml(canonical(page))}</loc></url>`),
  '</urlset>', '',
].join('\n'));
await emit('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}sitemap.xml\n`);
if (!check) await stageSite(root, generated);
console.log(`${check ? 'Verified' : 'Built'} ${generated.length} generated files with asset version ${version}.`);
