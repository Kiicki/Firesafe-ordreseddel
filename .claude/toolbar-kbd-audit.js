// VERKTØYLINJE-AUDIT (04-12-2026, ny regel 27-12-2026 — bruker: «du fjerner jo egentlig ikke … du plasserer det bare
// langt ned slik at man ikke ser det, og det er amatørmessig … developer tools viser scrollbar på høyre side»).
// ÉN regel i hele appen: mens du skriver er verktøylinja BORTE, og når tastaturet går ned står den fast nederst igjen.
// Testen åpner ALLE hovedsider, Meny-sider og hver fane, setter fokus i et felt (sidens eget, ellers et midlertidig
// felt øverst), åpner tastaturet og sjekker:
//   1) verktøylinja synes ikke, og ligger ikke i noe som ruller (hvert bilde, også mens innholdet byttes ut / søk)
//   2) TOM RULLING: siden kan ikke rulles lenger enn til slutten av innholdet (+ 60 px luft over tastaturet)
//   3) tastaturet ned → verktøylinja synes, nederst på skjermen
// Kjør som popup-audit.js:  W=354 H=790 KB=330 node .claude/toolbar-kbd-audit.js   (også W=320 H=568 KB=260, liggende, nettbrett)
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
      if (!inp) { tmp = document.createElement('input'); tmp.type = 'text'; const host = Array.from(root.querySelectorAll('.settings-page:not([style*="none"]), .modal-body')).find(vis) || root; host.prepend(tmp); inp = tmp; }
      inp.focus(); window.__kbd(true); await sleep(900);
      const tb = document.querySelector('.toolbar'); const vb = window.visualViewport.offsetTop + window.visualViewport.height;
      const nm = label + ' (' + (inp.placeholder || inp.id || 'midlertidig') + '): ';
      const shown = () => tb.getClientRects().length > 0 && getComputedStyle(tb).visibility !== 'hidden';
      const bars = () => Array.from(document.querySelectorAll('.toolbar, .bulk-action-bar')).filter(b => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
      const seen = async (what, ms) => { const t0 = performance.now(); let n = 0, moved = false, bulk = 0;
        while (performance.now() - t0 < ms) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); if (shown()) n++; for (const b of document.querySelectorAll('.bulk-action-bar')) if (b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden') bulk++; if (tb.parentElement !== document.body) moved = true; }
        if (bulk) res.push(nm + 'merke-linja SYNLIG ' + what); if (n) res.push(nm + 'verktøylinja SYNLIG ' + what + ' (' + n + ' bilder)'); if (moved) res.push(nm + 'verktøylinja flyttet inn i siden ' + what); };
      // Tom rulling: hvor langt kan flaten rulles mot hvor innholdet faktisk slutter?
      const empty = (what) => {
        const leaves = Array.from(root.querySelectorAll('*')).filter(e => (!e.firstElementChild || /^(BUTTON|TEXTAREA|SVG)$/i.test(e.tagName)) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && (e.textContent.trim() || /^(INPUT|TEXTAREA|IMG|BUTTON|SVG|CANVAS)$/i.test(e.tagName)));
        const doc = document.scrollingElement;
        const scs = [doc, ...Array.from(root.querySelectorAll('*')), root].filter(e => e === doc || (e.clientHeight > 80 && /auto|scroll/.test(getComputedStyle(e).overflowY)));
        for (const sc of scs) {
          const range = sc.scrollHeight - sc.clientHeight; if (range < 2) continue;
          const isDoc = sc === doc, pos = isDoc ? scrollY : sc.scrollTop;
          const inner = leaves.filter(l => { if (!isDoc && !sc.contains(l)) return false; for (let p = l; p && p !== sc && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.position === 'fixed') return false; if (p !== l && /auto|scroll/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) return false; } return true; });
          const end = Math.max(0, ...inner.map(l => l.getBoundingClientRect().bottom)) + pos;
          const edge = Math.min(vb, isDoc ? vb : sc.getBoundingClientRect().bottom);
          const need = Math.max(0, end - edge + 60);
          if (range > need + 40) res.push(nm + 'TOM RULLING ' + what + ': ' + (isDoc ? 'dokumentet' : (sc.id || sc.className)) + ' kan rulles ' + Math.round(range) + ' px, innholdet trenger ' + Math.round(need));
        }
      };
      await seen('mens du skriver', 200); empty('mens du skriver');
      if (inp.type === 'search' || /search|søk/i.test(inp.id + inp.placeholder)) { const old = inp.value; inp.value = 'zzqqxx'; inp.dispatchEvent(new Event('input', { bubbles: true })); await seen('etter søk uten treff', 900); empty('etter søk uten treff'); inp.value = old; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500); }
      inp.blur(); if (tmp) tmp.remove(); window.__kbd(false); await sleep(450);
      if (!ov || document.body.classList.contains('servicebil-inntak-mode')) { const b = bars(); if (b.length !== 1 || Math.abs(b[0].getBoundingClientRect().bottom - innerHeight) > 1) res.push(nm + 'verktøylinja kom IKKE tilbake nederst'); }
      if (Array.from(document.querySelectorAll('.view.active')).some(v => /px/.test(v.style.height))) res.push(nm + 'siden er fortsatt krympet');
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
  // Undersider (27-12-2026: «fikset du det bare for ordreseddel eller hele appen?»)
  const L = "document.body.classList.contains('bulk-select-active') && toggleSelectMode(); ";
  PAGES.push(['Sjekkliste-skjema', 'sjNew()'], ['Kvittering-skjema', 'openNewKvitteringForm()'], ['Timebok dag', "showTimebok(); setTimeout(function(){ timebokOpenDay('2026-12-04') }, 300)"],
    ['Timebok eksport', "location.hash = '#timebok/eksport'"], ['Timebok kvitteringer', "location.hash = '#timebok/kvitteringer'"], ['Spør AI', 'openAiAssistant()'],
    ['Kappeskjema-liste', "openFormList('kappe')"], ['Servicebil-liste', "openFormList('service')"], ['Ordresedler, velg flere', "openFormList('own'); setTimeout(toggleSelectMode, 300)"],
    ['Dokumenter, velg flere', L + "showDocs(); setTimeout(docsToggleSelect, 300)"], ['Materialvelger', "closeTemplateModal(); setTimeout(function(){ var b=document.querySelector('.mobile-add-mat-btn'); if (b) b.click(); }, 500)"]);
  for (const c of ['multicollar', 'brannpakning', 'lysaapning', 'stopwatch', 'isostift', 'brannplate', 'gpg', 'fireprotect']) PAGES.push(['Verktøy › ' + c, "closeAllModals(); showCalculator(); showCalcPage('" + c + "')"]);
  for (const [n, js] of PAGES) { await run(n, js, 1300); if (process.env.V) console.log(n + ' → ' + await page.evaluate(() => location.hash + ' ' + ((document.querySelector('.view.active') || {}).id) + ' ' + Array.from(document.querySelectorAll('.picker-overlay.active')).map(e => e.id))); }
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
