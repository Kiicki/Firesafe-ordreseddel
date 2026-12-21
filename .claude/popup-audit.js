// POPUP-AUDIT (27-11-2026) — sjekker ALLE vinduer i appen i en ekte nettleser (headless Chromium):
// lang liste (80 rader), hvert felt med tastatur oppe, tastatur lukket, og åpnet mens tastaturet
// var oppe. Feiler hvis toppen eller nederste knapp (Velg/OK/Lagre) havner utenfor det synlige.
// Tastaturet simuleres med en falsk visualViewport som krymper (som Android Chrome).
//
// Kjør (WSL):
//   1. Playwright finnes via npx-cachen: ~/.npm/_npx/*/node_modules/playwright (ellers: npx -y playwright@1.62 install chromium-headless-shell)
//   2. Mangler libasound.so.2: `apt-get download libasound2t64 && dpkg -x libasound2t64_*.deb x` i en mappe, og
//      LD_LIBRARY_PATH=<mappe>/x/usr/lib/x86_64-linux-gnu
//   3. W=354 H=790 KB=330 node .claude/popup-audit.js   (også 320×568 KB=260 og 412×915 KB=340)
//   «ingen scroll-område» = vinduet ruller som helhet (små meldingsvinduer) — bare info.
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W || 354), H = +(process.env.H || 790), KB = +(process.env.KB || 330);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; ONEPLUS) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(([W,H,KB,PAN,PANSTUCK]) => {
    const et = new EventTarget();
    const vv = { height: H, width: W, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0,
      addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et) };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); Object.defineProperty(navigator, 'virtualKeyboard', { value: undefined, configurable: true }); /* krympende visualViewport = iPhone-modus (og Android i vinduer); Android-sider testes i kbd-scroll-audit.js MODE=vk */
    // PAN=1 (09-12-2026): som telefonen — når tastaturet åpnes, FORSKYVES det synlige området (vv.offsetTop) så feltet
    // med fokus kommer midt i bildet (maks KB − 60). Før rettingen gjorde det at tastaturet ble regnet som nede og arket
    // ble liggende bak tastaturet (FSW-vinduet: Avbryt/Velg skjult). Kjør med og uten PAN=1.
    window.__kbd = (open) => { vv.height = open ? H - KB : H;
      if (!open) vv.offsetTop = 0;
      else if (PAN) { const a = document.activeElement; if (a && a.getBoundingClientRect && a !== document.body) vv.offsetTop = Math.min(KB - 60, Math.max(0, Math.round(a.getBoundingClientRect().top + 18 - vv.height / 2))); }
      vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); };
    // Som Chrome (målt på telefonen 21-12-2026): scrollIntoView på et FAST element (vinduets mørke flate) tar
    // forskyvningen av det synlige området tilbake, uten å rulle siden (_sheetUnpan). PANSTUCK=1 = en nettleser som ikke gjør det
    // (reserven: arket følger forskyvningen).
    if (PAN && !PANSTUCK) { const siv = Element.prototype.scrollIntoView; Element.prototype.scrollIntoView = function (o) {
      if (getComputedStyle(this).position === 'fixed' && vv.offsetTop > 0) { vv.offsetTop = 0; vv.dispatchEvent(new Event('scroll')); return; }
      return siv.call(this, o); }; }
  }, [W,H,KB,!!process.env.PAN,!!process.env.PANSTUCK]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html');
  await page.waitForTimeout(2500);
  const res = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const BD = '.confirm-modal, .spec-popup-backdrop, .fakturaadresse-popup-backdrop';
    const CT = '.confirm-modal-content, .spec-popup-sheet, .fakturaadresse-popup-sheet, .template-editor-content';
    const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const lowBtn = sheet => { let best = null; sheet.querySelectorAll('button').forEach(b => { if (!vis(b)) return; const r = b.getBoundingClientRect(); if (!best || r.bottom > best.bottom) best = r; }); return best; };
    // VINDUER: DIALOG + ARK (06-12-2026): på telefon (html.popup-sheets) står alle vinduer unntatt dialogene
    // på bunnen (eller rett på tastaturet), full bredde (maks 640); dialogene står midt på.
    const DIALOGS = ['confirm-modal', 'unsaved-modal', 'input-modal'];
    const isSheet = sheet => document.documentElement.classList.contains('popup-sheets') && !DIALOGS.includes(sheet.parentElement.id);
    const check = (sheet, tag, issues) => {
      const vv = window.visualViewport; const top = vv.offsetTop, bot = vv.offsetTop + vv.height;
      const s = sheet.getBoundingClientRect(); const b = lowBtn(sheet);
      if (!s.width) { issues.push('(info) ikke synlig her — ligger inne i en skjult side, testes i flyten'); return; }
      if (isSheet(sheet)) {
        const W = window.innerWidth, w = Math.min(W, 640);
        if (Math.abs(s.bottom - bot) > 1.5) issues.push(tag + ': ARKET står ikke på ' + (bot < window.innerHeight - 50 ? 'tastaturet' : 'bunnen') + ' (bunn ' + Math.round(s.bottom) + ', skal være ' + Math.round(bot) + ')');
        if (Math.abs(s.width - w) > 1.5 || Math.abs(s.left - (W - w) / 2) > 1.5) issues.push(tag + ': ARKET har feil bredde/plass (' + Math.round(s.left) + '+' + Math.round(s.width) + ')');
        if (s.top < top + 7) issues.push(tag + ': ARKET går helt til toppen (' + Math.round(s.top) + ')');
      } else if (document.documentElement.classList.contains('popup-sheets') && bot >= window.innerHeight - 1) {
        const mid = (s.top + s.bottom) / 2; if (Math.abs(mid - window.innerHeight / 2) > 3) issues.push(tag + ': DIALOGEN står ikke midt på (midt ' + Math.round(mid) + ')');
      }
      if (s.top < top - 1) issues.push(tag + ': toppen utenfor (' + Math.round(s.top) + ')');
      if (b && (b.bottom > bot + 1 || b.top < top - 1)) {
        let el = null; sheet.querySelectorAll('button').forEach(x => { if (vis(x) && x.getBoundingClientRect().bottom === b.bottom) el = x; });
        let ok = false;
        if (el) { el.scrollIntoView({ block: 'nearest' }); const r2 = el.getBoundingClientRect(); ok = r2.bottom <= bot + 1 && r2.top >= top - 1; }
        issues.push(tag + (ok ? ': (info) knappen nås ved å rulle i vinduet' : ': nederste knapp ' + Math.round(b.top) + '..' + Math.round(b.bottom) + ' > synlig ' + Math.round(bot)));
      }
      if (!b && s.bottom > bot + 1) issues.push(tag + ': arket går under kanten (' + Math.round(s.bottom) + ' > ' + Math.round(bot) + ')');
    };
    const scrollHost = sheet => { let host = null, area = 0;
      sheet.querySelectorAll('*').forEach(el => { const oy = getComputedStyle(el).overflowY; if ((oy === 'auto' || oy === 'scroll') && vis(el)) { const r = el.getBoundingClientRect(); if (r.width * r.height > area) { area = r.width * r.height; host = el; } } });
      return host; };
    const out = {};
    const bds = Array.from(document.querySelectorAll(BD)).filter(b => b.id);
    for (const bd of bds) {
      const sheet = bd.querySelector(CT); if (!sheet) continue;
      const issues = [];
      for (const pre of [false, true]) {
        let ext = null;
        if (pre) { ext = document.createElement('input'); ext.type = 'text'; document.body.appendChild(ext); ext.focus(); window.__kbd(true); await sleep(300); }
        bd.classList.add('active'); await sleep(50);
        if (pre && document.activeElement !== ext) { window.__kbd(false); }   // som telefonen: feltet mistet fokus → tastaturet lukkes
        await sleep(250);
        const host = scrollHost(sheet) || sheet.querySelector('.spec-popup-body, .confirm-modal-body, .template-editor-body') ;
        const filler = document.createElement('div'); filler.className = '__filler';
        for (let i = 0; i < 80; i++) { const d = document.createElement('div'); d.style.cssText = 'height:44px;border-bottom:1px solid #eee'; d.textContent = 'Rad ' + i; filler.appendChild(d); }
        (host || sheet).appendChild(filler);
        if (!host && !["auto","scroll"].includes(getComputedStyle(sheet).overflowY)) issues.push('ingen scroll-område funnet (fyll lagt rett i arket)');
        await sleep(300);
        if (pre) { check(sheet, 'åpnet med tastatur oppe', issues); ext.blur(); window.__kbd(false); await sleep(500); check(sheet, 'etter tastatur lukket (åpnet med tastatur)', issues); ext.remove(); }
        else {
          check(sheet, 'lang liste', issues);
          const inputs = Array.from(sheet.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea')).filter(vis).slice(0, 6);
          for (const inp of inputs) {
            const natural = sheet.getBoundingClientRect().height;
            const topBefore = sheet.getBoundingClientRect().top;
            inp.focus(); window.__kbd(true); await sleep(450);
            check(sheet, 'tastatur i ' + (inp.id || inp.placeholder || inp.className || 'felt'), issues);
            // REGEL (29-11-2026): vinduet STÅR I RO når tastaturet åpnes, så lenge det får plass der det står
            // (bruker: «posisjon for popup skal ikke endre seg»). Bunnen aldri nærmere tastaturet enn 6 px.
            { const vvb = window.visualViewport.offsetTop + window.visualViewport.height; const r = sheet.getBoundingClientRect();
              const g = Math.round(vvb - r.bottom); if (g < 6 && !isSheet(sheet)) issues.push('tastatur i ' + (inp.id || 'felt') + ': bare ' + g + ' px mellom vinduet og tastaturet');
              const moved = Math.round(r.top - topBefore), fitted = topBefore >= 8 && topBefore + r.height <= vvb - 6;
              if (Math.abs(moved) > 2 && fitted && !isSheet(sheet)) issues.push('tastatur i ' + (inp.id || 'felt') + ': vinduet flyttet seg ' + moved + ' px selv om det fikk plass'); }
            // KLEMT INNHOLD (29-11-2026): en boks med overflow:hidden som er presset mindre enn innholdet sitt
            // (Arbeidstid: Fredag–Annet ble kuttet bort og kunne ikke nås med tastaturet oppe).
            sheet.querySelectorAll('*').forEach(el => { if (!vis(el) || el.classList.contains('__filler') || el.closest('.__filler')) return; const c = getComputedStyle(el);
              if ((c.overflowY === 'hidden' || c.overflowY === 'clip') && el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 40 && !/tb-wheel|ellips/.test(el.className))
                issues.push('tastatur i ' + (inp.id || 'felt') + ': innhold KUTTET i ' + (el.id || el.className.split(' ')[0]) + ' (' + el.scrollHeight + ' > ' + el.clientHeight + ' px)'); });
            // ARK SOM PÅ ANDROID/iPHONE (20-12-2026): innholdet krymper mens tastaturet er oppe (fyllet fjernes).
            // Søkefelt (type=search / [data-kbd-top]) → arket i FULL høyde, toppen står. Andre felt → arket på tastaturet,
            // høyden følger innholdet (ingen tom flate over knappene).
            if (isSheet(sheet) && sheet.contains(document.activeElement)) {
              const ae = document.activeElement, search = ae.type === 'search' || !!ae.closest('[data-kbd-top]');
              const t0 = sheet.getBoundingClientRect().top; filler.remove(); await sleep(450);
              const r1 = sheet.getBoundingClientRect(), b1 = lowBtn(sheet), vvb1 = window.visualViewport.offsetTop + window.visualViewport.height;
              const nm = 'tastatur i ' + (inp.id || 'felt') + (search ? ' (søk)' : '');
              if (search && Math.abs(r1.top - t0) > 2) issues.push(nm + ': innholdet krympet → toppen FLYTTET seg ' + Math.round(r1.top - t0) + ' px');
              if (search && r1.top > window.visualViewport.offsetTop + 10) issues.push(nm + ': søk-arket er ikke i full høyde (topp ' + Math.round(r1.top) + ')');
              if (Math.abs(r1.bottom - vvb1) > 1.5) issues.push(nm + ': innholdet krympet → arket ikke på tastaturet');
              if (b1 && r1.bottom - b1.bottom > 40) issues.push(nm + ': innholdet krympet → knappene ikke nederst (' + Math.round(r1.bottom - b1.bottom) + ' px under)');
              if (!search && b1) { const kids = Array.from(sheet.children).filter(vis); const bi = kids.findIndex(k => k.contains(document.elementFromPoint(b1.left + 2, b1.top + 2)));
                const prev = bi > 0 ? kids[bi - 1].getBoundingClientRect() : null; if (prev && b1.top - prev.bottom > 40) issues.push(nm + ': TOM FLATE over knappene (' + Math.round(b1.top - prev.bottom) + ' px)'); }
              (host || sheet).appendChild(filler); await sleep(300);
            }
            inp.blur(); window.__kbd(false); await sleep(450);
            check(sheet, 'lukket etter ' + (inp.id || inp.placeholder || 'felt'), issues);
          }
        }
        filler.remove();
        bd.classList.remove('active'); if (typeof _clearPopupTopAnchor === 'function') _clearPopupTopAnchor(bd.id); await sleep(200);
      }
      out[bd.id] = issues;
    }
    return out;
  });
  let bad = 0;
  for (const [id, iss] of Object.entries(res)) { if (iss.length) { bad++; console.log('✗ ' + id); [...new Set(iss)].forEach(i => console.log('     ' + i)); } }
  console.log('Testet ' + Object.keys(res).length + ' vinduer, ' + bad + ' med funn. OK: ' + Object.entries(res).filter(e => !e[1].length).map(e => e[0]).join(', '));
  await browser.close();
})();
