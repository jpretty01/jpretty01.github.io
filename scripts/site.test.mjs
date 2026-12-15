import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFile(resolve(root, path), 'utf8');
test('the homepage URLs render the same shared source', async () => {
  assert.equal(await read('index.html'), await read('Home.html'));
});
test('all four existing resume PDFs remain available to open and download', async () => {
  const html = await read('Resume.html');
  for (const file of [
    'Jeremy Pretty Chief AI Officer Executive Resume 2026-10-03.pdf',
    'Jeremy Pretty Academic CV 2026-11-05.pdf',
    'Jeremy Pretty Gaming Resume 2026-10-03.pdf',
    'Jeremy Pretty Research CV 2026-10.pdf',
  ]) {
    const url = `resume/${encodeURIComponent(file)}`;
    const links = [...html.matchAll(/<a\b[^>]*>/g)].filter(match => match[0].includes(`href="${url}"`));
    assert.equal(links.length, 2, file);
    assert.ok(links.some(match => /\bdownload\b/.test(match[0])), `${file}: download`);
    assert.ok(links.some(match => /target="_blank"/.test(match[0])), `${file}: open`);
    const pdf = await readFile(resolve(root, 'resume', file));
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  }
});
test('former template article URLs lead to the real writing page', async () => {
  for (const path of ['blog/blog.html', 'blog/post.html', ...Array.from({ length:5 }, (_, i) => `blog/post-${i + 1}.html`)]) {
    const html = await read(path);
    assert.match(html, /http-equiv="refresh" content="0; url=\.\.\/Blog.html"/);
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(html, /Post \d Headline|Sample small text|Lorem ipsum/i);
  }
});
test('both palettes meet AA text contrast for primary, secondary, and button text', async () => {
  const css = await read('site.css');
  const parse = block => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6})/g)].map(match => [match[1], match[2]]));
  const palettes = [parse(css.match(/:root\s*\{([^}]+)/)[1]), parse(css.match(/:root\[data-theme='light'\]\s*\{([^}]+)/)[1])];
  const luminance = hex => {
    const linear = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255).map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  };
  for (const palette of palettes) {
    for (const [foreground, background] of [['text', 'background'], ['muted', 'background'], ['muted', 'surface'], ['accent', 'background'], ['accent-ink', 'accent']]) {
      const levels = [luminance(palette[foreground]), luminance(palette[background])].sort((a, b) => b - a);
      const ratio = (levels[0] + .05) / (levels[1] + .05);
      assert.ok(ratio >= 4.5, `${foreground} on ${background}: ${ratio.toFixed(2)}`);
    }
  }
});

test('Academia is reachable from the homepage and uses the current academic and research CVs', async () => {
  const [home, page, resume] = await Promise.all(['index.html', 'Academia.html', 'Resume.html'].map(read));
  assert.match(home, /class="text-link" href="Academia.html"/);
  assert.match(page, /href="Academia.html" aria-current="page">Academia/);
  assert.doesNotMatch(page, /noindex|\{\{|localhost|file:\/\//);
  for (const name of ['Academic', 'Research']) {
    const path = resume.match(new RegExp(`href="(resume/[^"]*${name}%20CV[^"]+)"`))[1];
    assert.ok(page.includes(`href="${path}"`));
  }
});

test('published teaching totals count sections separately from doctoral service', async () => {
  const html = await read('Academia.html');
  const schools = [...html.matchAll(/<details>([\s\S]+?)<\/details>/g)];
  const totals = [...html.matchAll(/<dd>(\d+)<\/dd>/g)].map(match => Number(match[1]));
  const history = JSON.parse(await read('src/teaching.json'));
  let courses = 0;
  let sections = 0;
  for (const [, school] of schools) {
    const counts = [...school.matchAll(/<span>(\d+) sections?<\/span><\/li>/g)];
    const subtotal = counts.reduce((sum, match) => sum + Number(match[1]), 0);
    assert.ok(counts.length > 0);
    assert.equal(Number(school.match(/<summary>.*?<span>(\d+)/)[1]), subtotal);
    courses += counts.length;
    sections += subtotal;
  }
  assert.deepEqual(totals, [sections, courses, history.doctoralChairAssignments, history.schools.length]);
  assert.equal(schools.length, history.schools.length);
});

test('the homepage and Academia share the counts and award', async () => {
  const [home, page] = await Promise.all(['index.html', 'Academia.html'].map(read));
  const counts = page.match(/<dl[^>]+class="[^"]*counts[^"]*"[^>]*>[\s\S]+?<\/dl>/)[0];
  assert.ok(home.includes(counts));
  for (const html of [home, page]) assert.match(html, /2025 Distinguished Online Teaching Award/);
  assert.equal((page.match(/<article class="paper">[\s\S]*?<a class="text-link" href="https:/g) ?? []).length, 3);
});

test('profile data, canonical sitemap, error recovery and discovery', async () => {
  const home = await read('index.html');
  const profile = JSON.parse(home.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
  assert.equal(profile.mainEntity.name, 'Jeremy Pretty');
  const sitemap = await read('sitemap.xml');
  const pages = ['index', 'About', 'Academia', 'Resume', 'Blog', 'Github', 'Contact'];
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.equal(urls.length, pages.length);
  for (const name of pages) {
    const canonical = (await read(name + '.html')).match(/rel="canonical" href="([^"]+)"/)[1];
    assert.ok(urls.includes(canonical));
  }
  assert.ok((await read('robots.txt')).includes('Sitemap: ' + profile.url + 'sitemap.xml'));
  const missing = await read('404.html');
  assert.match(missing, /content="noindex"/);
  assert.doesNotMatch(missing, /(?:href|src)="(?!https:|\/|#)/);
});

test('curated writing and code examples link to individual works', async () => {
  const articles = await read('Blog.html');
  assert.equal(new Set([...articles.matchAll(/medium\.com\/([^"]+)"/g)].map(m => m[1])).size, 3);
  const code = await read('Github.html');
  assert.match(code, /Constrails#approval-flow/);
  assert.match(code, /ModelTripwire#run-tracking-and-comparison-workflow/);
});
