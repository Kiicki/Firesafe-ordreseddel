// Flyt-test (28-11-2026; ark-regelen 06-12-2026): vinduer åpnet FRA andre vinduer med tastatur — gap over tastaturet + knapper synlige. Kjør som popup-audit.js (W/H/KB, LD_LIBRARY_PATH).
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W||354), H = +(process.env.H||790), KB = +(process.env.KB||330);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(([W,H,KB]) => { const et = new EventTarget(); const vv = { height: H, width: W, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0, addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et) };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); Object.defineProperty(navigator, 'virtualKeyboard', { value: undefined, configurable: true }); /* krympende visualViewport = iPhone-modus (og Android i vinduer); Android-sider testes i kbd-scroll-audit.js MODE=vk */ window.__kbd = (o) => { vv.height = o ? H - KB : H; vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); };
    document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input,textarea')) setTimeout(() => window.__kbd(true), 30); });
    document.addEventListener('focusout', e => { setTimeout(() => { const a = document.activeElement; if (!a || !a.matches || !a.matches('input,textarea')) window.__kbd(false); }, 30); }); }, [W,H,KB]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,200)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);
  // Som en ekte telefon som har brukt tastaturet før: tastaturhøyden er lært (forhåndsløft virker).
  if (!process.env.FRESH) await page.evaluate((KB) => localStorage.setItem('firesafe_kbd_height', JSON.stringify({ p: KB })), KB);
  const gap = (bdSel, tag) => page.evaluate(([bdSel, tag]) => { const sh = document.querySelector(bdSel).querySelector('.spec-popup-sheet, .confirm-modal-content, .template-editor-content'); const r = sh.getBoundingClientRect();
    const btn = Array.from(sh.querySelectorAll('button')).filter(b => b.offsetParent).pop(); const br = btn.getBoundingClientRect(); const bot = visualViewport.height;
    const rest = sh._kbdRestTop, moved = rest == null ? 0 : Math.round(r.top - rest);
    const clipped = Array.from(sh.querySelectorAll('*')).filter(el => { const c = getComputedStyle(el); return el.offsetParent && (c.overflowY === 'hidden' || c.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 40 && !/tb-wheel|ellips/.test(el.className); }).map(el => el.id || el.className.split(' ')[0]);
    // ARK (telefon, 06-12-2026): bunnen skal stå RETT på tastaturet (gap 0) — å følge tastaturet opp er riktig.
    const sheet = document.documentElement.classList.contains('popup-sheets') && !['confirm-modal','unsaved-modal','input-modal'].includes(sh.parentElement.id);
    const g = Math.round(bot - r.bottom);
    return tag.padEnd(28) + ' gap ' + g + ' px, knapp ' + (br.bottom <= bot ? 'synlig' : 'SKJULT') + ', ' + (sheet ? (Math.abs(g) <= 1 ? 'ark på tastaturet' : 'ARK IKKE PÅ TASTATURET') : (Math.abs(moved) <= 2 ? 'stod i ro' : 'FLYTTET ' + moved + ' px')) + (clipped.length ? ', KUTTET: ' + clipped.join(',') : ''); }, [bdSel, tag]);
  await page.evaluate(async () => { closeTemplateModal(); await new Promise(r => setTimeout(r, 800)); const m = document.getElementById('montor'); if (m) m.value = 'Igor'; cachedPlanOptions = ['U2','U1','1','2','3','4','5','6']; });
  await page.evaluate(() => document.querySelector('.mobile-arbeidstid-btn').click()); await page.waitForTimeout(600);
  // klokke
  await page.locator('#dag-timer-modal .dag-timer-name-btn').first().click(); await page.waitForTimeout(600);   // ⏱ (29-11-2026: feltet åpner tastaturet)
  // Klokke (iPhone-stil, 29-11-2026): hjul øverst, Lunsj + Timer under — tastatur i Lunsj og Timer.
  await page.locator('#tb-clock-lunch').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#timebok-clock-popup', 'Klokke › Lunsj') + ', hjul ' + await page.evaluate(() => Math.round(document.getElementById('tb-wh-start-h').offsetHeight / 36)) + ' rader');
  await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(500);
  await page.evaluate(() => closeTimebokClock()); await page.waitForTimeout(500);   // Timer i klokka = resultat (ikke felt) 29-11-2026
  // timer skrevet rett i feltet i Arbeidstid
  await page.locator('#dag-timer-day-rows .dag-timer-modal-input').nth(3).focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#dag-timer-modal', 'Arbeidstid › Timer-felt'));
  await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(500);
  // montør
  await page.locator('#dag-timer-modal .dag-timer-person-add-link, #dag-timer-modal .dag-timer-person-add').first().click(); await page.waitForTimeout(600);
  await page.locator('#person-popup-new').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#person-popup', 'Legg til montør › Annen'));
  await page.keyboard.press('Escape'); await page.evaluate(() => { document.activeElement.blur(); closePersonPicker(); }); await page.waitForTimeout(600);
  // etasje
  await page.evaluate(() => closeDagTimerModal(false)); await page.waitForTimeout(500);
  // etasje — fra bestillingskortets Etasjer-felt (29-11-2026: ikke lenger i Arbeidstid-vinduet)
  await page.evaluate(() => document.querySelector('#mobile-orders .mobile-order-card .mobile-plan-btn').click()); await page.waitForTimeout(600);
  await page.locator('#plan-popup-new').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#plan-popup', 'Etasjer › Ny etasje'));   // feltet står alltid (LEGG TIL-RADEN, 09-12-2026)
  await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(500);
  await page.locator('#plan-popup-omrade').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#plan-popup', 'Etasje og område › Område'));
  // Område = flere linjer (29-11-2026): fire linjer med tastaturet oppe — vinduet ruller, OK synlig, ingenting kuttet.
  await page.keyboard.type('H01,, H20: H31..'); for (const l of ['rom 2.14 mot trapperom og korridor øst', '- h05', 'Kontrollområde KO-3 ved heis']) { await page.keyboard.press('Enter'); await page.keyboard.type(l); } await page.waitForTimeout(700);
  console.log(W + ' ' + await gap('#plan-popup', 'Område › 4 linjer') + ', felt ' + await page.evaluate(() => { const ta = document.getElementById('plan-popup-omrade'); const r = ta.getBoundingClientRect(); const ok = document.querySelector('#plan-popup .spec-popup-ok').getBoundingClientRect(); return Math.round(r.height) + ' px [' + Math.round(r.top) + '..' + Math.round(r.bottom) + ' / knapper ' + Math.round(ok.top) + ' / vv ' + visualViewport.height + '], ' + (r.bottom <= ok.top + 1 && r.top >= 0 ? 'synlig over knappene' : 'BAK KNAPPENE/UTENFOR') + ', ' + (ta.scrollHeight > ta.clientHeight + 2 ? 'KUTTET' : 'helt'); }));
  await page.evaluate(() => { document.activeElement.blur(); closePlanPicker(); }); await page.waitForTimeout(500);
  // produktvelger
  await page.evaluate(async () => { const dims = []; for (let i = 10; i <= 200; i += 5) dims.push(i + 'mm');
    openProductDimensionPicker({ title: 'Isolasjon', products: [{ name: 'Fireprotect' }], dimensions: dims, showPlate: true, requireDimension: true, multiDimension: true, singleDimensionPerProduct: true, initialPairs: [{ name: 'Fireprotect', dim: '20mm' }], onConfirmMulti: () => {} }); });
  await page.waitForTimeout(600); await page.locator('#kappe-picker-prod-q').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#kappe-product-picker-overlay', 'Isolasjon › Søk'));
  await page.evaluate(() => { document.activeElement.blur(); closeKappeProductPicker(); }); await page.waitForTimeout(500);
  // nytt materiale
  await page.evaluate(() => openPickerNewMaterial('')); await page.waitForTimeout(600);
  // (09-12-2026: «+ Nytt materiale» i velgeren = materialvinduet #mat-prod-popup)
  await page.locator('#mat-prod-name').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#mat-prod-popup', 'Nytt materiale › Navn'));
  // (09-12-2026) Variantvinduet › «+ Ny enhet eller størrelse» (felt inne i vinduet)
  await page.evaluate(() => { document.activeElement.blur(); closeMatProductEditor(); }); await page.waitForTimeout(400);
  await page.evaluate(() => { openVariantPopup('FSA', [{ label: 'Patron 300 ml' }, { label: 'Pølse 600 ml' }], function () {}, 'Patron 300 ml', 'FSA'); }); await page.waitForTimeout(500);
  await page.locator('#variant-add .va-size').focus(); await page.waitForTimeout(900); console.log(W + ' ' + await gap('#variant-popup', 'Variant › Ny størrelse'));
  await browser.close();
})();
