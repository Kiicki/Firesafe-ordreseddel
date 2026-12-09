// ARK SOM ÅPNES MED FELT I FOKUS (06-12-2026, Fakturaadresse): arkets bunn bilde for bilde fra åpning → skal være
// ÉN bevegelse rett til plassen over tastaturet (før: opp til bunnen, pause, opp igjen). KDELAY = ms fra fokus til
// telefonen melder tastaturet (Chrome: etter animasjonen). Runde 1 = ukjent høyde (anslag), runde 2 = husket.
// TASTATUR-RUNDER (06-12-2026): etterligner tastaturet realistisk — MODE=vk = Android-PWA (VirtualKeyboard API,
// overlaysContent: siden krymper IKKE), MODE=vv = iPhone (visualViewport krymper). Pr. side: felt nederst → trykk →
// luft over tastaturet ≥ 8 og toppen under headeren; lukk med tilbake-sveip (fokus blir) / trykk utenfor → verktøylinja
// nederst, ingen klasser/luft igjen, innholdet glir; samme felt igjen etter tilbake-sveip; felt→felt; høyere tastatur.
// Enheter: DEV=phone|tablet|ipad|pc (se under); DEV=tablet MODE=none = nettbrett med fysisk tastatur (siden skal stå i ro). Kjør: MODE=vk node .claude/kbd-scroll-audit.js   (også MODE=vv, og W=320 H=568 KB=260; V=1 viser alle runder)
// Tastatur-test: realistisk tastatur-emulator.
//  MODE=vk  : Android Chrome/PWA. navigator.virtualKeyboard finnes. overlaysContent=true → tastaturet legger seg OVER
//             siden (visualViewport krymper IKKE, boundingRect + geometrychange). overlaysContent=false → vv krymper.
//  MODE=vkbroken: API finnes, men overlaysContent virker ikke (visualViewport krymper) — brukerens telefon 06-12-2026.
//  MODE=vkdpr: overlay virker, men høyden meldes i fysiske piksler.  MODE=none: telefonen melder ikke tastaturet (da sjekkes bare nye trykk — lukking kan ingen kode se).
//  MODE=vv  : iPhone / nettleser uten VirtualKeyboard API → vv krymper.
// Tastaturet åpner 60 ms etter fokus på tekstfelt, lukker 100 ms etter at fokus forsvinner (som en telefon).
const { chromium } = require(require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W||354), H = +(process.env.H||790), KB = +(process.env.KB||330), MODE = process.env.MODE || 'vk';
  const ONLY = process.env.ONLY || '';
  // DEV=phone (standard) | tablet (Android-nettbrett) | ipad | pc (ingen skjermtastatur — siden skal stå i ro)
  const DEV = process.env.DEV || 'phone';
  const UAS = { phone: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36',
    tablet: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/130.0 Safari/537.36',
    ipad: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
    pc: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36' };
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: (process.env.MODE === 'vkdpr' ? 2.625 : 1), isMobile: DEV !== 'pc', hasTouch: DEV !== 'pc',
    userAgent: UAS[DEV] });
  await ctx.addInitScript(([W,H,KB0,MODE]) => { let KB = KB0; window.__setKB = v => { KB = v; apply(); };
    const et = new EventTarget();
    const vv = { height: H, width: W, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0, addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et) };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    const KS = { open: false }; let overlays = false;
    const vk = new EventTarget();
    Object.defineProperty(vk, 'overlaysContent', { get() { return overlays; }, set(v) { v = !!v; if (v === overlays) return; overlays = v; window.__ocLog.push((v?'ON':'off') + '@' + Math.round(performance.now())); setTimeout(apply, 20); } });
    const ovEff = () => (MODE === 'vk' || MODE === 'vkdpr') && overlays;
    Object.defineProperty(vk, 'boundingRect', { get() { const f = MODE === 'vkdpr' ? 2.625 : 1; return (KS.open && ovEff()) ? new DOMRect(0, (H - KB) * f, W * f, KB * f) : new DOMRect(0, 0, 0, 0); } });
    vk.show = () => {}; vk.hide = () => {};
    window.__ocLog = [];
    Object.defineProperty(navigator, 'virtualKeyboard', { value: /^vk/.test(MODE) ? vk : undefined, configurable: true });
    function apply() {
      const shrink = KS.open && !ovEff() && MODE !== 'none';
      const nh = shrink ? H - KB : H;
      const ch = vv.height !== nh; vv.height = nh;
      if (ch) { vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); }
      if (/^vk/.test(MODE)) vk.dispatchEvent(new Event('geometrychange'));
    }
    window.__kbdSet = o => { if (KS.open === o) return; KS.open = o; apply(); };
    window.__kbdOpen = () => KS.open;
    window.__kbTop = () => H - KB;
    const isText = el => el && !el.readOnly && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && ['text','tel','email','number','search','url','password'].includes((el.type || 'text').toLowerCase())));
    window.__isText = isText;
    window.__auto = true;
    document.addEventListener('focusin', e => { if (window.__auto && isText(e.target)) setTimeout(() => window.__kbdSet(true), 60); }, true);
    document.addEventListener('focusout', () => { setTimeout(() => { if (window.__auto && !isText(document.activeElement)) window.__kbdSet(false); }, 100); }, true);
    // Bilde-for-bilde-sporing av et elements skjerm-posisjon
    window.__track = (el) => { const arr = []; let on = true; const f = () => { if (!on) return; arr.push(Math.round(el.getBoundingClientRect().top)); requestAnimationFrame(f); }; requestAnimationFrame(f); return () => { on = false; return arr; }; };
  }, [W,H,(DEV === 'pc' ? 0 : KB),(DEV === 'pc' ? 'none' : MODE)]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);
  await page.evaluate(() => closeTemplateModal()); await page.waitForTimeout(1200);
  const KDELAY = +(process.env.KDELAY || 280);   // NOKB=1: tastaturet kommer aldri (DevTools / PC)
  const NOKB = !!process.env.NOKB;
  await page.evaluate(() => { isAdmin = true; location.hash = 'settings'; }); await page.waitForTimeout(400);
  await page.evaluate(() => showSettingsPage('materials')); await page.waitForTimeout(400);
  const CASES = [
    ['Fakturaadresse', "openFakturaadressePopup('form')", '#fakturaadresse-popup .fakturaadresse-popup-sheet', "closeFakturaadressePopup ? closeFakturaadressePopup() : document.getElementById('fakturaadresse-popup').classList.remove('active')"],
    ['Nytt materiale', "openMatProductNew('new')", '#mat-prod-popup .template-editor-content', 'closeMatProductEditor()'],
    ['Nytt iso-produkt', "openKappeProductNew('isolasjon')", '#kappe-prod-popup .template-editor-content', 'closeKappeProductEditor()'],
    ['Nytt festemiddel', "openKappeProductNew('festemiddel')", '#kappe-prod-popup .template-editor-content', 'closeKappeProductEditor()'],
    ['Ny type', 'openKappeFastGroupNew()', '#kappe-prod-popup .template-editor-content', 'closeKappeProductEditor()'],
  ];
  for (const [label, open, sel, close] of CASES) {
  for (let round = 1; round <= 2; round++) {
  const res = await page.evaluate(async ([KDELAY, NOKB, open, sel, close]) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    window.__auto = false;
    const h = e => { if (!NOKB && window.__isText(e.target)) setTimeout(() => window.__kbdSet(true), KDELAY); };
    document.addEventListener('focusin', h, true);
    const sheet = document.querySelector(sel);
    const arr = []; let on = true; const t0 = performance.now();
    const f = () => { if (!on) return; const r = sheet.getBoundingClientRect(); arr.push([Math.round(performance.now() - t0), Math.round(r.top), Math.round(r.bottom)]); requestAnimationFrame(f); };
    requestAnimationFrame(f);
    (0, eval)(open);
    await sleep(1600); on = false;
    const focused = document.activeElement && document.activeElement.id;
    if (document.activeElement) document.activeElement.blur(); window.__kbdSet(false); await sleep(200);
    (0, eval)(close);
    await sleep(600);
    document.removeEventListener('focusin', h, true);
    return { arr, kt: window.__kbTop(), focused };
  }, [KDELAY, NOKB, open, sel, close]);
  let prev = null; const pts = [];
  res.arr.forEach(([t, top, bot]) => { if (bot > 0 && (prev === null || Math.abs(bot - prev) >= 3)) { pts.push(t + 'ms:' + bot); prev = bot; } });
  let moves = 0, prevB = null, wasMoving = false;
  res.arr.forEach(([t, top, bot]) => { if (bot <= 0) return; if (prevB === null) { prevB = bot; return; } const m = Math.abs(bot - prevB) >= 1; if (m && !wasMoving) moves++; wasMoving = m; prevB = bot; });
  console.log(label.padEnd(17) + ' runde ' + round + ' fokus=' + (res.focused || '-') + ' (tastaturtopp ' + res.kt + (NOKB ? ', INGEN tastatur' : '') + '): ' + moves + ' bevegelse(r). Bunn: ' + pts.slice(0, 40).join(' ') + (pts.length > 14 ? ' …' : ''));
  }
  }
  await browser.close();
})();
