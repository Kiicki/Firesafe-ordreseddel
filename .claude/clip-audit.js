// KUTT-AUDIT (04-12-2026, bruker: «jeg kan ikke scrolle her. jeg kan ikke se bunnen. vi kan ikke ha denne feilen noen steder!»).
// Feilklassen: en boks med overflow:hidden/clip (typisk et kort med runde hjørner, .set-card) står i en FLEX-KOLONNE
// og krympes av flex (flex-shrink:1, min-height:auto = 0 når overflow ≠ visible) i stedet for å la rulleområdet
// rundt rulle → det nederste innholdet blir kuttet og kan aldri nås (Admin › Materialer › Festemidler › Lengder).
// Testen: åpner ALLE vinduer, hovedsider og Meny-sider, legger 600 px innhold INNI hver slik boks og måler om
// det blir kuttet. Med få rader i testdataene var feilen usynlig — derfor prøves hver boks med mye innhold.
// Kjør som popup-audit.js:  W=354 H=790 node .claude/clip-audit.js   (også W=320 H=568)
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W || 354), H = +(process.env.H || 790);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);

  // Prøv hver overflow:hidden/clip-boks i en flex-kolonne under root: vokser den med innholdet, eller kuttes det?
  const probe = () => page.evaluate(async (label) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const roots = Array.from(document.querySelectorAll('.confirm-modal.active, .spec-popup-backdrop.active, .fakturaadresse-popup-backdrop.active, .picker-overlay.active, .view.active'));
    const found = [];
    for (const root of roots) {
      const cands = Array.from(root.querySelectorAll('*')).filter(el => {
        if (!vis(el) || el.closest('.__probe')) return false;
        const c = getComputedStyle(el); if (c.overflowY !== 'hidden' && c.overflowY !== 'clip') return false;
        const p = el.parentElement && getComputedStyle(el.parentElement);
        if (!(p && /flex/.test(p.display) && /column/.test(p.flexDirection) && parseFloat(c.flexShrink) > 0)) return false;
        // En RAMME rundt et eget rulleområde (modal-content med liste som ruller inni) er riktig: innholdet ruller der.
        return !Array.from(el.querySelectorAll('*')).some(x => { const o = getComputedStyle(x).overflowY; return (o === 'auto' || o === 'scroll') && vis(x); });
      });
      for (const el of cands) {
        const before = el.clientHeight;
        const d = document.createElement('div'); d.className = '__probe'; d.style.cssText = 'height:600px;flex-shrink:0;display:block';
        el.appendChild(d); await sleep(30);
        const cut = el.scrollHeight - el.clientHeight;
        d.remove();
        if (cut > 4) {
          const name = (el.id ? '#' + el.id : '.' + String(el.className).split(' ').filter(Boolean).join('.')) +
            ' i ' + (el.parentElement.id ? '#' + el.parentElement.id : '.' + String(el.parentElement.className).split(' ')[0]);
          found.push(label + ' [' + (root.id || root.className.split(' ')[0]) + ']: ' + name + ' — ' + cut + ' px kuttet (høyde ' + before + ')');
        }
      }
    }
    return found;
  }, label);
  let label = '';
  const all = [];
  const run = async (name, js, wait = 1200) => {
    label = name;
    try { await page.evaluate(js); } catch (e) { all.push(name + ': kunne ikke åpnes (' + e.message.slice(0, 80) + ')'); return; }
    await page.waitForTimeout(wait);
    (await probe()).forEach(f => all.push(f));
  };
  const closeAll = () => page.evaluate(() => { document.querySelectorAll('.confirm-modal.active, .spec-popup-backdrop.active, .fakturaadresse-popup-backdrop.active').forEach(b => b.classList.remove('active')); });

  // 1) Hovedsider
  const PAGES = [
    ['Hjem', 'showTemplateModal()'], ['Ordreseddel', 'closeTemplateModal()'], ['Lagrede', "openFormList('own')"],
    ['Kappeskjema', 'openNewKappeForm()'], ['Servicebil', 'openServicebilView()'], ['Sjekklister', 'sjOpenOverview()'],
    ['Verktøy', 'showCalculator()'], ['Dokumenter', 'showDocs()'], ['Timebok', 'showTimebok()'], ['Meny', 'showSettingsModal()'],
  ];
  for (const [n, js] of PAGES) await run(n, js);
  // 2) Meny-sider (alle settings-page-*), også alle faner på hver side
  const sets = await page.evaluate(() => Array.from(document.querySelectorAll('[id^="settings-page-"]')).map(e => e.id.replace('settings-page-', '')));
  for (const p of sets) {
    await run('Meny › ' + p, "showSettingsModal(); showSettingsPage('" + p + "')", 900);
    const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('.settings-page.active .set-tabs button, .settings-page.active .tb-seg-btn')).filter(b => b.offsetParent).length);
    for (let i = 0; i < tabs; i++) await run('Meny › ' + p + ' fane ' + (i + 1), "Array.from(document.querySelectorAll('.settings-page.active .set-tabs button, .settings-page.active .tb-seg-btn')).filter(b => b.offsetParent)[" + i + "].click()", 500);
  }
  // 3) Alle vinduer (aktiveres direkte, som popup-audit.js)
  await page.evaluate(() => showTemplateModal());
  const pops = await page.evaluate(() => Array.from(document.querySelectorAll('.confirm-modal, .spec-popup-backdrop, .fakturaadresse-popup-backdrop')).filter(b => b.id).map(b => b.id));
  for (const id of pops) { await run('Vindu ' + id, "document.getElementById('" + id + "').classList.add('active')", 300); await closeAll(); }
  // 4) Helskjermsvinduer
  for (const id of await page.evaluate(() => Array.from(document.querySelectorAll('.picker-overlay')).filter(b => b.id).map(b => b.id))) {
    await run('Helskjerm ' + id, "document.getElementById('" + id + "').classList.add('active')", 300);
    await page.evaluate((id) => document.getElementById(id).classList.remove('active'), id);
  }
  const uniq = [...new Set(all)];
  uniq.forEach(f => console.log('✗ ' + f));
  console.log('Sjekket ' + PAGES.length + ' sider, ' + sets.length + ' Meny-sider, ' + pops.length + ' vinduer ved ' + W + '×' + H + ' — ' + uniq.length + ' funn.');
  await browser.close();
})();
