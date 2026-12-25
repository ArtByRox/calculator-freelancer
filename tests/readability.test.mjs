import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launchBrowser, openPage, unreadable, PHONE, DESKTOP } from './helpers.mjs';

let server, browser;

before(async () => { server = await startServer(); browser = await launchBrowser(); });
after(async () => { await browser?.close(); await server?.close(); });

for (const [name, device] of [['telefon', PHONE], ['calculator', DESKTOP]]) {
  test(`tot textul se poate citi (${name}): la deschidere și după calcul`, async () => {
    const { context, page } = await openPage(browser, server.url, device);
    assert.deepEqual(await unreadable(page), []);
    await page.fill('#tarif', '50');
    await page.fill('#ore', '20');
    await page.fill('#cheltuieli', '100');
    await page.click('#tva + .toggle-slider');
    await page.click('#profit + .toggle-slider');
    await page.click('button.btn');
    await page.waitForTimeout(600); // animația rezultatului
    assert.deepEqual(await unreadable(page), []);
    await context.close();
  });
}
