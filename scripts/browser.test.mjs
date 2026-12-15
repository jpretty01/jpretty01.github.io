import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const baseURL = process.env.SITE_URL || 'http://127.0.0.1:8947/';
let browser;
before(async () => { browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }); });
after(async () => { await browser?.close(); });

async function visit(t, path, width, height, javaScriptEnabled = true) {
  const page = await browser.newPage({ baseURL, viewport: { width, height }, javaScriptEnabled, reducedMotion: 'reduce' });
  t.after(() => page.close());
  page.setDefaultTimeout(8000);
  const response = await page.goto(path);
  assert.equal(response.status(), 200, path);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

test('a short landscape screen can scroll to Contact and follow it', async t => {
  const page = await visit(t, '/', 740, 360);
  const button = page.locator('.menu-toggle');
  await button.click();
  const nav = page.locator('#primary-nav');
  assert.ok(await nav.evaluate(el => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto'));
  await nav.hover();
  await page.mouse.wheel(0, 550);
  await page.waitForFunction(() => document.querySelector('.nav-contact').getBoundingClientRect().bottom <= innerHeight);
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.keyboard.press('Escape');
  assert.equal(await button.getAttribute('aria-expanded'), 'false');
  assert.ok(await button.evaluate(el => el === document.activeElement));
  await button.click();
  assert.equal(await nav.evaluate(el => el.scrollTop), 0);
  await nav.locator('.nav-contact').click();
  await page.waitForURL('**/Contact.html');
  assert.equal(await page.locator('main a[href^="mailto:"]').count(), 2);
});

test('without scripts the Work link leaves the first project visible', async t => {
  const page = await visit(t, '/', 390, 844, false);
  await page.locator('#primary-nav a').first().click();
  await page.waitForURL('**/#work');
  const header = await page.locator('header').boundingBox();
  const title = await page.locator('#work-heading').boundingBox();
  const project = await page.locator('.project-link').first().boundingBox();
  assert.ok(title.y >= Math.max(0, header.y + header.height));
  assert.ok(project.y + project.height < 844);
});

test('four PDFs and download controls fit on a small phone', async t => {
  const page = await visit(t, '/Resume.html', 320, 568);
  const links = page.locator('.resume-library a');
  assert.equal(await links.count(), 8);
  assert.ok(await links.evaluateAll(items => items.every(el => {
    const rect = el.getBoundingClientRect();
    return rect.bottom <= innerHeight && rect.top > 0 && rect.left >= 0 && rect.right <= innerWidth;
  })));
});

test('academia expands by keyboard and remembers appearance', async t => {
  const page = await visit(t, '/Academia.html', 390, 844);
  await page.locator('.theme-toggle').click();
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.locator('summary').first().focus();
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('details[open] li').count() > 0);
});
