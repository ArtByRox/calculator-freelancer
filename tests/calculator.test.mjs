import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launchBrowser, openPage } from './helpers.mjs';

let server, browser, context, page;

before(async () => { server = await startServer(); browser = await launchBrowser(); });
after(async () => { await browser?.close(); await server?.close(); });
beforeEach(async () => { ({ context, page } = await openPage(browser, server.url)); });
afterEach(async () => { await context.close(); });

// Tarif 50, 20 de ore, fără alte costuri: 1.000 înainte de TVA.
async function calculate({ vat = true, rate } = {}) {
  await page.fill('#tarif', '50');
  await page.fill('#ore', '20');
  if (vat) await page.click('#tva + .toggle-slider');
  if (rate !== undefined) await page.fill('#tva-rate', rate);
  await page.click('button.btn');
  const rows = await page.$$eval('#breakdown .breakdown-row', (list) => list.map((r) => [
    r.querySelector('.b-label').textContent, r.querySelector('.b-value').textContent]));
  return { vat: rows.find(([label]) => label.startsWith('TVA')), total: rows.at(-1) };
}

test('TVA pornește de la 21%', async () => {
  assert.equal(await page.inputValue('#tva-rate'), '21');
  const { vat, total } = await calculate();
  assert.deepEqual(vat, ['TVA (21%)', '210 RON']);
  assert.deepEqual(total, ['TOTAL DE FACTURAT', '1.210 RON']);
});

test('cota de TVA se poate schimba', async () => {
  const { vat, total } = await calculate({ rate: '9' });
  assert.deepEqual(vat, ['TVA (9%)', '90 RON']);
  assert.deepEqual(total, ['TOTAL DE FACTURAT', '1.090 RON']);
});

test('o cotă cu zecimale e folosită exact și arătată cum a fost scrisă', async () => {
  const { vat, total } = await calculate({ rate: '8.25' });
  assert.deepEqual(vat, ['TVA (8,25%)', '83 RON']); // 82,5 rotunjit la leu, ca restul sumelor
  assert.deepEqual(total, ['TOTAL DE FACTURAT', '1.083 RON']);
});

test('cota goală înseamnă cota de pornire', async () => {
  const { vat } = await calculate({ rate: '' });
  assert.deepEqual(vat, ['TVA (21%)', '210 RON']);
});

test('cota e ținută între 0 și 100', async () => {
  assert.deepEqual((await calculate({ rate: '-5' })).vat, ['TVA (0%)', '0 RON']);
  await page.fill('#tva-rate', '150');
  await page.click('button.btn');
  const rows = await page.$$eval('#breakdown .b-label', (list) => list.map((l) => l.textContent));
  assert.ok(rows.includes('TVA (100%)'), rows.join(' | '));
});

test('fără TVA nu apare niciun rând de TVA', async () => {
  const { vat, total } = await calculate({ vat: false });
  assert.equal(vat, undefined);
  assert.deepEqual(total, ['TOTAL DE FACTURAT', '1.000 RON']);
});

test('pagina nu are casetă de reclamă', async () => {
  assert.equal(await page.locator('.ad-slot').count(), 0);
  assert.doesNotMatch(await page.content(), /AdSense/i);
});
