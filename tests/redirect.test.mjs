import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { startServer, launchBrowser, openPage, unreadable, overflow, smallTargets, ROOT, PHONE, SMALL } from './helpers.mjs';

// Calculatorul românesc s-a retras: adresa lui duce la cel englezesc, cu leul deja ales.
const TARGET = 'https://artbyrox.github.io/freelancer-price-calculator/?currency=RON';

let server, browser;

before(async () => { server = await startServer(); browser = await launchBrowser(); });
after(async () => { await browser?.close(); await server?.close(); });

test('pagina spune browserului și motoarelor de căutare unde s-a mutat calculatorul', async () => {
  const html = await fs.readFile(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, new RegExp(`<meta http-equiv="refresh" content="0; url=${TARGET.replace(/[?.]/g, '\\$&')}">`));
  assert.match(html, /<link rel="canonical" href="https:\/\/artbyrox\.github\.io\/freelancer-price-calculator\/">/);
  assert.doesNotMatch(html, /id="tarif"|calculeaza\(/);
});

test('cine deschide adresa veche ajunge la calculatorul englezesc', async () => {
  const { context, page } = await openPage(browser, 'about:blank');
  await context.route('https://artbyrox.github.io/**', (route) => route.fulfill({ contentType: 'text/html', body: '<title>ajuns</title>' }));
  await page.goto(server.url);
  await page.waitForURL(TARGET, { timeout: 5000 });
  assert.equal(await page.title(), 'ajuns');
  await context.close();
});

for (const [name, device] of [['320 px', SMALL], ['telefon', PHONE]]) {
  test(`${name}: fără redirecționare rămâne o pagină lizibilă, cu legătura de apăsat`, async () => {
    const { context, page } = await openPage(browser, 'about:blank', device);
    await context.route('https://artbyrox.github.io/**', (route) => route.fulfill({ status: 204 })); // 204: browserul rămâne pe pagină
    await page.goto(server.url);
    await page.waitForTimeout(400);
    assert.equal(await page.getAttribute('a.btn', 'href'), TARGET);
    assert.match(await page.textContent('main'), /Calculatorul de preț s-a mutat/);
    assert.deepEqual(await unreadable(page), []);
    assert.equal(await overflow(page), 0);
    const link = await page.$eval('a.btn', (el) => el.getBoundingClientRect().height);
    assert.ok(link >= 44, `legătura are ${link}px`);
    await context.close();
  });
}
