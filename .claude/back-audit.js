// BACK-AUDIT (21-12-2026) — telefonens tilbake med vinduer, i en ekte nettleser (headless Chromium).
// Hvorfor: Chrome/WebView HOPPER OVER historikk-steg som ble lagt til uten at brukeren har trykket siden forrige
// historikk-bytte («history manipulation intervention»). I Android-skallet spør tilbake-knappen WebView om den kan gå
// tilbake (canGoBack) → «nei» → tilbake gjør INGENTING (funnet på brukerens telefon 21-12-2026: Arbeidstid → klokka
// → tilbake → tilbake var død). Headless Chromium hopper ikke selv over stegene, så testen sjekker REGELEN:
//   1. ingen history.pushState etter et tilbake (popstate) før neste trykk/tast («STEG UTEN TRYKK»);
//   2. hvert tilbake lukker NØYAKTIG det øverste vinduet (vinduet bak / siden står igjen);
//   3. antall vindus-steg i historikken = antall åpne vinduer;
//   4. tilbake fra siden (ingen vinduer) går til forrige side.
// Alt åpnes med ekte trykk (page.touchscreen.tap), tilbake = page.goBack() (som telefonens tilbake).
// Kjør: LD_LIBRARY_PATH=… node .claude/back-audit.js      (W/H som popup-audit; standard 354×790)
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W || 354), H = +(process.env.H || 790);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; ONEPLUS) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(() => {
    window.__bad = []; let gesture = true;
    ['pointerup', 'touchend', 'mousedown', 'keydown'].forEach(t => document.addEventListener(t, () => { gesture = true; }, true));
    window.addEventListener('popstate', () => { gesture = false; }, true);
    // Navigation-API: fanger ALLE nye steg (pushState OG location.hash = …).
    if (window.navigation) navigation.addEventListener('navigate', e => {
      if (e.navigationType === 'push' && !gesture && !window.__testNav) window.__bad.push('STEG UTEN TRYKK etter tilbake → ' + e.destination.url.split('#')[1] + ' ' + new Error().stack.split('\n').slice(2, 4).join(' | ').replace(/\s+/g, ' ').slice(0, 160));
    });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html');
  await page.waitForTimeout(2500);
  const sleep = ms => page.waitForTimeout(ms);
  const SEL = '.spec-popup-backdrop.active, .confirm-modal.active, .fakturaadresse-popup-backdrop.active, .picker-overlay.active, .mat-type-backdrop:not([data-closing])';
  const state = () => page.evaluate(SEL => ({
    open: [...document.querySelectorAll(SEL)].filter(e => { const c = getComputedStyle(e); return (c.display !== 'none' && e.getClientRects().length) || /--hidden\b|popup-under/.test(e.className); }).map(e => e.id || e.className.split(' ')[0]),
    depth: history.state && history.state._popupLayer ? (+history.state._popupLayer || 1) : 0,
    view: (document.querySelector('.view.active') || {}).id, hash: location.hash, bad: window.__bad.splice(0),
  }), SEL);
  const tap = async (expr) => {
    const r = await page.evaluate(e => { const el = eval(e); if (!el) return null; el.scrollIntoView({ block: 'center' }); const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + Math.min(b.height / 2, 20)]; }, expr);
    if (!r) throw new Error('fant ikke ' + expr);
    await page.touchscreen.tap(r[0], r[1]); await sleep(700);
  };
  let fails = 0;
  const report = (name, ok, msg, st) => { if (!ok) fails++; console.log((ok ? '✓ ' : '✗ ') + name.padEnd(42) + (msg ? msg + '  ' : '') + 'åpne=[' + st.open.join(',') + '] steg=' + st.depth + ' ' + st.view); };
  const opened = async (name, expr, expectTop) => {
    const before = await state(); await tap(expr); const st = await state();
    const ok = st.open.length === before.open.length + 1 && st.depth === st.open.length && (!expectTop || st.open.includes(expectTop)) && !st.bad.length;
    report('åpne ' + name, ok, st.bad.join('; '), st); return st;
  };
  const back = async (name) => {
    const before = await state(); await page.goBack({ timeout: 3000 }).catch(() => {}); await sleep(800);
    const st = await state();
    let ok, msg = st.bad.join('; ');
    if (before.open.length) {
      const closed = before.open.filter(x => !st.open.includes(x));
      ok = st.open.length === before.open.length - 1 && st.depth === st.open.length && st.view === before.view && !st.bad.length;
      if (!ok && !msg) msg = 'lukket [' + closed.join(',') + '] (skal være ett vindu)';
    } else { ok = st.view !== before.view || st.hash !== before.hash; if (!ok) msg = 'tilbake fra siden gjorde ingenting'; }
    report('tilbake: ' + name, ok, msg, st); return st;
  };
  const go = async (hash) => { await page.evaluate(h => { window.__testNav = 1; if (typeof closeAllModals === 'function') closeAllModals(); location.hash = h; setTimeout(() => { window.__testNav = 0; }, 900); }, hash); await sleep(1200); };
  const flows = {
    // Fakturaadresse (felt i fokus) → tilbake lukker tastatur-feltet og vinduet
    fak: async () => {
      await go('skjema');
      await opened('Fakturaadresse', `document.querySelector('#view-form [onclick*="openFakturaadressePopup"], #view-form .fakturaadresse-field, #view-form [onclick*="akturaadresse"]')`);
      await back('lukker Fakturaadresse');
    },
    // Arbeidstid → klokka (vindu i vindu) → tilbake × 2 → tilbake fra siden
    arb: async () => {
      await go('skjema');
      await opened('Arbeidstid', `document.querySelector('.mobile-arbeidstid-btn')`, 'dag-timer-modal');
      await opened('klokka', `document.querySelector('#dag-timer-modal .dag-timer-name-btn')`, 'timebok-clock-popup');
      await back('lukker klokka');
      await back('lukker Arbeidstid');
      // samme igjen: åpne begge, lukk med tilbake, så tilbake fra siden
      await opened('Arbeidstid igjen', `document.querySelector('.mobile-arbeidstid-btn')`);
      await opened('klokka igjen', `document.querySelector('#dag-timer-modal .dag-timer-name-btn')`);
      await back('lukker klokka');
      await back('lukker Arbeidstid');
      await back('fra siden (går videre)');
    },
    // Prosjekt → «+ Nytt prosjekt» (vindu i vindu)
    proj: async () => {
      await go('skjema');
      await opened('Velg prosjekt', `document.getElementById('proj-field-ordre')`, 'template-picker-overlay');
      await opened('Nytt prosjekt', `document.querySelector('#template-picker-overlay [onclick*="newTemplateFromPicker"]')`);
      await back('lukker Nytt prosjekt');
      await back('lukker Velg prosjekt');
    },
    // Materialvelger (side) → Nytt materiale (vindu) → Type (nedtrekksliste)
    mat: async () => {
      await go('skjema');
      await opened('Materialvelger', `document.querySelector('#view-form .mobile-add-mat-btn')`, 'picker-overlay');
      await opened('Nytt materiale', `document.querySelector('#picker-overlay .picker-newmat-btn')`, 'mat-prod-popup');
      await opened('Type (liste)', `document.getElementById('mat-prod-type-btn')`);
      await back('lukker Type-lista');
      await back('lukker Nytt materiale');
      await back('lukker Materialvelger');
    },
    // Sider: Hjem → Ordreseddel-lista → nytt skjema → Meny → tilbake hele veien (ingen vinduer)
    nav: async () => {
      await go('');
      await page.evaluate(() => { window.__testNav = 1; showView('template-modal'); setTimeout(() => { window.__testNav = 0; }, 900); }); await sleep(1200);
      const step = async (name, expr) => { await tap(expr); const st = await state(); report('trykk ' + name, !st.bad.length, st.bad.join('; '), st); };
      await step('Ordreseddel (lista)', `document.querySelector('.home-form-row[data-acc="ordreseddel"]')`);
      await step('Meny', `[...document.querySelectorAll('.toolbar button')].filter(e => e.offsetParent).pop()`);
      await back('Meny → lista (1)');
      await step('+ nytt skjema', `[...document.querySelectorAll('#saved-modal .header-add-btn')].filter(e => e.offsetParent)[0]`);
      await step('Meny', `[...document.querySelectorAll('.toolbar button')].filter(e => e.offsetParent).pop()`);
      await back('Meny → skjema');
      await back('skjema → lista');
      await back('lista → Hjem');
    },
  };
  const which = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(flows);
  for (const w of which) { console.log('\n=== ' + w); try { await flows[w](); } catch (e) { fails++; console.log('FEIL: ' + e.message.split('\n')[0]); } }
  console.log('\n' + (fails ? fails + ' FUNN' : '0 funn'));
  await browser.close();
})();
