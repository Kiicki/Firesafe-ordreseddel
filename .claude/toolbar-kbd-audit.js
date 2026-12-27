// VERKTØYLINJE-AUDIT (04-12-2026, bruker: «tastatur er åpent men toolbar er synlig. det er ikke slik vi har det,
// så hvorfor oppstår det her? hvorfor finnes det ikke en general regel?»).
// ÉN regel i hele appen: mens du skriver, står verktøylinja ALDRI synlig over tastaturet — den ligger på slutten av
// det som ruller (rull helt ned for å se den). Testen åpner ALLE hovedsider, Meny-sider og hver fane, setter fokus i
// et felt (sidens eget, ellers et midlertidig felt øverst), åpner tastaturet og måler verktøylinja.
// Kjør som popup-audit.js:  W=354 H=790 KB=330 node .claude/toolbar-kbd-audit.js   (også W=320 H=568 KB=260)
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W || 354), H = +(process.env.H || 790), KB = +(process.env.KB || 330);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(([W, H, KB]) => { const et = new EventTarget(); const vv = { height: H, width: W, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0, addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et) };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); Object.defineProperty(navigator, 'virtualKeyboard', { value: undefined, configurable: true }); /* krympende visualViewport = iPhone-modus (og Android i vinduer); Android-sider testes i kbd-scroll-audit.js MODE=vk */ window.__kbd = (o) => { vv.height = o ? H - KB : H; vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); }; }, [W, H, KB]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);

  const measure = (label) => page.evaluate(async (label) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const vis = el => { if (!el || el.offsetParent === null) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const ov = Array.from(document.querySelectorAll('.picker-overlay.active')).pop();
    const root = ov || document.querySelector('.view.active');
    if (!root) return null;
    const inputs = Array.from(root.querySelectorAll('input[type=text], input[type=search], input[type=number], input:not([type]), textarea')).filter(i => vis(i) && !i.readOnly && !i.disabled);
    const res = [];
    // Første og siste felt på siden (kort side: begge; lang side: toppen og bunnen) — ellers et midlertidig felt.
    const picks = inputs.length ? [...new Set([inputs[0], inputs[inputs.length - 1]])] : [null];
    for (const pick of picks) {
      let inp = pick, tmp = null;
      if (!inp) { tmp = document.createElement('input'); tmp.type = 'text'; const host = root.querySelector('.settings-page:not([style*="none"]), .modal-body') || root; host.prepend(tmp); inp = tmp; }
      inp.focus(); window.__kbd(true); await sleep(900);
      const tb = document.querySelector('.toolbar'); const vb = window.visualViewport.offsetTop + window.visualViewport.height;
      if (tb && vis(tb)) {
        const rr = tb.getBoundingClientRect(); const r = { top: rr.top, bottom: rr.bottom };
        // Bare det som faktisk SYNES: klipp mot hvert rulleområde/klipp-boks rundt verktøylinja.
        for (let a = tb.parentElement; a && a !== document.body; a = a.parentElement) {
          const oy = getComputedStyle(a).overflowY; if (oy === 'visible') continue;
          const ar = a.getBoundingClientRect(); r.top = Math.max(r.top, ar.top); r.bottom = Math.min(r.bottom, ar.bottom);
        }
        if (r.bottom - r.top > 1 && r.top < vb - 1) res.push(label + ' (felt: ' + (inp.placeholder || inp.id || 'midlertidig') + '): verktøylinja SYNLIG over tastaturet (' + Math.round(r.top) + '..' + Math.round(r.bottom) + ', tastaturet fra ' + Math.round(vb) + ')');
      }
      // Innholdet krymper MENS tastaturet er oppe (27-12-2026: søk med ett treff → verktøylinja midt på siden).
      // 1) ekte søk uten treff, 2) alt i rulleområdet byttes ut med ett lavt element. Måles hvert bilde.
      const seen = async (what, ms) => { const t0 = performance.now(); let worst = 0;
        while (performance.now() - t0 < ms) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
          const t = document.querySelector('.toolbar'); if (!t || !vis(t)) continue; const q = t.getBoundingClientRect(); let a = q.top, b = Math.min(q.bottom, vb);
          for (let p = t.parentElement; p && p !== document.body; p = p.parentElement) { if (getComputedStyle(p).overflowY === 'visible') continue; const pr = p.getBoundingClientRect(); a = Math.max(a, pr.top); b = Math.min(b, pr.bottom); }
          if (b - a > 1) worst++; }
        if (worst) res.push(label + ' (' + (inp.placeholder || inp.id || 'midlertidig') + '): verktøylinja SYNLIG etter ' + what + ' (' + worst + ' bilder)'); };
      if (inp.type === 'search' || /search|søk/i.test(inp.id + inp.placeholder)) { const old = inp.value; inp.value = 'zzqqxx'; inp.dispatchEvent(new Event('input', { bubbles: true })); await seen('søk uten treff', 900); inp.value = old; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500); }
      const host = tb && tb.parentElement;
      if (host && host !== document.body && !host.contains(inp)) { const kids = Array.from(host.childNodes).filter(n => n !== tb); kids.forEach(n => n.remove()); const d = document.createElement('div'); d.style.height = '40px'; host.insertBefore(d, host.firstChild);
        await seen('bytte av innhold', 500); d.remove(); kids.forEach(n => host.insertBefore(n, tb.parentElement === host ? tb : null)); await sleep(200); }
      inp.blur(); if (tmp) tmp.remove(); window.__kbd(false); await sleep(450);
    }
    return res;
  }, label);

  // Lange lister, så krympingen faktisk skjer.
  await page.evaluate(() => { const mk = (i, sent) => ({ id: String(1.79e12 - i * 1e6), ordreseddelNr: String(397000 + i), prosjektnr: '252451', prosjektnavn: 'Prosjekt ' + i, dato: '47', savedAt: new Date().toISOString(), orders: [{ description: 'x' }], _isSent: sent });
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...Array(8)].map((_, i) => mk(i)))); localStorage.setItem(ARCHIVE_KEY, JSON.stringify([...Array(40)].map((_, i) => mk(i + 100, true)))); });
  const all = [];
  let checked = 0;
  const run = async (name, js, wait = 1100) => {
    try { await page.evaluate(js); } catch (e) { all.push(name + ': kunne ikke åpnes (' + e.message.slice(0, 80) + ')'); return; }
    await page.waitForTimeout(wait);
    const r = await measure(name); if (r) { checked++; r.forEach(x => all.push(x)); }
  };
  const PAGES = [
    ['Hjem', 'showTemplateModal()'], ['Ordreseddel', 'closeTemplateModal()'], ['Lagrede', "openFormList('own')"],
    ['Kappeskjema', 'openNewKappeForm()'], ['Servicebil', 'openServicebilView()'], ['Sjekklister', 'sjOpenOverview()'],
    ['Verktøy', 'showCalculator()'], ['Dokumenter', 'showDocs()'], ['Timebok', 'showTimebok()'], ['Meny', 'showSettingsModal()'],
  ];
  for (const [n, js] of PAGES) await run(n, js);
  const sets = await page.evaluate(() => Array.from(document.querySelectorAll('[id^="settings-page-"]')).map(e => e.id.replace('settings-page-', '')));
  for (const p of sets) {
    await run('Meny › ' + p, "showSettingsModal(); showSettingsPage('" + p + "')", 900);
    const sel = '#settings-page-' + p + ' .set-tabs button, #settings-page-' + p + ' .tb-seg-btn';
    const tabs = await page.evaluate((sel) => Array.from(document.querySelectorAll(sel)).filter(b => b.offsetParent).length, sel);
    for (let i = 1; i < tabs; i++) await run('Meny › ' + p + ' fane ' + (i + 1), "Array.from(document.querySelectorAll('" + sel + "')).filter(b => b.offsetParent)[" + i + "].click()", 500);
  }
  const uniq = [...new Set(all)];
  uniq.forEach(f => console.log('✗ ' + f));
  console.log('Sjekket ' + checked + ' sider/faner ved ' + W + '×' + H + ' (tastatur ' + KB + ' px) — ' + uniq.length + ' funn.');
  await browser.close();
})();
