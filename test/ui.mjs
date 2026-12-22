// The built file in Edge. Usage: node test/ui.mjs <folder for pictures>
import fs from 'fs'; const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');
const url = new URL('../release/SpuelStau.html', import.meta.url).href, out = process.argv[2] ?? 'test'; fs.mkdirSync(out, { recursive: true });
let ok = 0, bad = 0; const t = (n, c, x = '') => { c ? ok++ : (bad++, console.log('FAIL', n, x)); };
const br = await chromium.launch({ channel: 'msedge', headless: true });
for (const lang of ['de', 'en']) for (const w of [360, 1100]) {
  const id = lang + w, ctx = await br.newContext({ viewport: { width: w, height: 800 }, locale: lang === 'de' ? 'de-DE' : 'en-GB' }), p = await ctx.newPage(), errs = [], reqs = []; p.setDefaultTimeout(9000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => { if (r.url() !== url) reqs.push(r.url()); });
  const over = async n => { const x = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); t(id + ' overflow ' + n, x[0] <= x[1], x); }, cls = () => p.getAttribute('#verdict', 'class');
  const fill = async o => { for (const k in o) await p.fill('#' + k, o[k]); await p.click('#go'); };
  try {
    await p.goto(url); t(id + ' language', (await p.getAttribute('html', 'lang')) === lang); await over('start');
    await p.click('#go'); t(id + ' empty', await p.locator('.err:visible li').count() === 5, await p.locator('.err li').allTextContents()); await over('errors');
    await p.click('#sample'); t(id + ' sample short', (await cls()).includes('high'), await cls()); await over('sample');
    await p.locator('#chart').scrollIntoViewIfNeeded(); const b = await p.locator('#chart').boundingBox(); await p.mouse.move(b.x + b.width * .6, b.y + b.height / 2); t(id + ' tooltip adds up', (await p.innerText('#tip')).split('\n').slice(1).reduce((a, x) => a + +x.split(':')[1].replace(/\D/g, ''), 0) === 1100, await p.innerText('#tip')); await over('tooltip');
    await p.screenshot({ path: `${out}/${id}.png`, fullPage: true }); if (w === 1100) await p.pdf({ path: `${out}/${lang}.pdf`, preferCSSPageSize: true });
    const safe = Math.max(...(await p.locator('#risks td').allTextContents()).map(x => +x.replace(/\D/g, '')));
    await fill({ stock: String(safe) }); t(id + ' safe stock is green', (await cls()).includes('good')); await fill({ stock: String(safe - 1) }); t(id + ' one less is not', (await cls()).includes('warn'));
    await fill({ stock: '' }); t(id + ' no stock', (await cls()).includes('info')); await over('no stock');
    await fill({ plan: '18:00;600\n23:00;ende', back: '45', turn: '15', share: '100', wash: '600' }); t(id + ' worked example', /600/.test(await p.innerText('#verdict')), await p.innerText('#verdict'));
    await fill({ wash: '0' }); t(id + ' no washing', /3[.,]000/.test(await p.innerText('#verdict')) && await p.locator('#ladder').count() === 0 && await p.locator('#cost').count() === 0);
    await fill({ plan: '10:00;300\n23:00;0\n10:00;500\n23:00;Ende', wash: '400' }); t(id + ' two days', await p.locator('#verdict').count() === 1); await over('two days');
    await fill({ plan: '18:00;60\n20:00;Ende', back: '1', turn: '1', wash: '60', share: '100', rent: '1,00', fee: '1.200' }); t(id + ' R3 1.200 euros', /1[.,]20\d[.,]00/.test(await p.innerText('#cost')), await p.innerText('#cost')); await fill({ plan: '18:00;600;0\n19:00;Ende', wash: '600' }); t(id + ' R7 schedule wins', !/600 (Becher pro Stunde|cups per hour)/.test(await p.innerText('.res')));
    await fill({ plan: '<img src=x>;5\n19;Ende' }); t(id + ' escaped', await p.locator('.err img').count() === 0 && await p.locator('.err:visible li').count() === 1);
    await fill({ plan: '18;5\n19;Ende', share: '101', rent: 'x' }); t(id + ' two field errors', await p.locator('.err:visible li').count() === 2);
    await p.click(`[data-lang=${lang === 'de' ? 'en' : 'de'}]`); t(id + ' switch', (await p.getAttribute('html', 'lang')) !== lang); await p.click('#clear'); t(id + ' cleared', (await p.inputValue('#back')) === '');
  } catch (e) { t(id + ' run', false, e.message.slice(0, 300)); }
  t(id + ' errors', !errs.length, errs.join('|')); t(id + ' requests', !reqs.length, reqs.join()); await ctx.close();
}
await br.close(); console.log(ok, 'ok', bad, 'failed');
