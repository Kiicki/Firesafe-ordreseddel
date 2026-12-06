// TASTATUR-RUNDER (06-12-2026): etterligner tastaturet realistisk — MODE=vk = Android-PWA (VirtualKeyboard API,
// overlaysContent: siden krymper IKKE), MODE=vv = iPhone (visualViewport krymper). Pr. side: felt nederst → trykk →
// luft over tastaturet ≥ 8 og toppen under headeren; lukk med tilbake-sveip (fokus blir) / trykk utenfor → verktøylinja
// nederst, ingen klasser/luft igjen, innholdet glir; samme felt igjen etter tilbake-sveip; felt→felt; høyere tastatur.
// Kjør: MODE=vk node .claude/kbd-scroll-audit.js   (også MODE=vv, og W=320 H=568 KB=260; V=1 viser alle runder)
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
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: (process.env.MODE === 'vkdpr' ? 2.625 : 1), isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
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
  }, [W,H,KB,MODE]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);

  const PAGES = [
    ['Ordreseddel', 'closeTemplateModal()'],
    ['Kappeskjema', 'openNewKappeForm()'],
    ['Sjekkliste', 'sjNew()'],
    ['Kvittering', 'openNewKvitteringForm()'],
    ['Timebok dag', "showTimebok(); setTimeout(function(){ timebokOpenDay('2026-12-04') }, 400)"],
    ['Meny › Timebok', "showSettingsModal(); showSettingsPage('timebok')"],
    ['Meny › Materialer', "showSettingsModal(); showSettingsPage('materials')"],
    ['Dokumenter', 'showDocs()'],
    ['Materialvelger', "closeTemplateModal(); setTimeout(function(){ var b=document.querySelector('.mobile-add-mat-btn'); if (b) b.click(); }, 700)"],
  ];
  const CYC = +(process.env.CYC || 10);
  let totalBad = 0;
  console.log('MODE=' + MODE + ' ' + W + '×' + H + ' tastatur ' + KB + ' → topp ' + (H-KB) + ', ' + CYC + ' runder pr. side');
  for (const [name, js] of PAGES) {
    if (ONLY && !name.includes(ONLY)) continue;
    await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2200);
    try { await page.evaluate(js); } catch (e) { console.log(name + ': kunne ikke åpnes'); continue; }
    await page.waitForTimeout(1500);
    const n = await page.evaluate(() => {
      document.querySelectorAll('[data-kt]').forEach(e => e.removeAttribute('data-kt'));
      const ov = Array.from(document.querySelectorAll('.picker-overlay.active')).pop();
      const root = ov || document.querySelector('.view.active');
      const vis = el => { if (el.offsetParent === null) return false; const r = el.getBoundingClientRect(); if (r.width < 5 || r.height < 5) return false; for (let p = el.parentElement; p && p !== root; p = p.parentElement) { if (p.offsetHeight === 0) return false; } return true; };
      const all = Array.from(root.querySelectorAll('input, textarea')).filter(i => window.__isText(i) && vis(i) && !i.disabled && !i.closest('.confirm-modal, .spec-popup-backdrop, .fakturaadresse-popup-backdrop'));
      if (!all.length) return 0;
      const pickIdx = [all.length - 1, Math.floor(all.length * 0.75), Math.floor(all.length / 2), all.length - 2, 0].filter((v, i, a) => v >= 0 && a.indexOf(v) === i);
      pickIdx.forEach((ix, k) => all[ix].setAttribute('data-kt', k + 1));
      return pickIdx.length;
    });
    if (!n) { console.log('\n== ' + name + ': ingen felt'); continue; }
    const bad = [];
    const log = [];
    let fiPrev = 1, lastClose = '';
    for (let k = 0, j = 0; k < CYC; k++) {
      const fi = lastClose === 'tilbake-sveip' && k % 2 ? fiPrev : ((j++ % n) + 1);
      fiPrev = fi;
      // Hvordan feltet «trykkes»: 0 = nytt fokus, 1 = samme felt igjen etter tilbake-sveip (ingen fokus-hendelse)
      const res = await page.evaluate(async ([fi, k]) => {
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        const el = document.querySelector('[data-kt="' + fi + '"]');
        const out = { f: (el.id || el.placeholder || el.className.split(' ')[0] || el.tagName).slice(0, 22) };
        const sameAgain = document.activeElement === el && !window.__kbdOpen();
        // Legg feltet nederst på skjermen (der tastaturet kommer) — slik brukeren ofte trykker
        const tb = document.querySelector('.toolbar'); const tbH = tb && getComputedStyle(tb).position === 'fixed' ? tb.offsetHeight : 0;
        if (!window.__kbdOpen()) {
          const sc = _findScrollableAncestor(el); const isDoc = sc === document.scrollingElement || sc === document.documentElement;
          const d = el.getBoundingClientRect().bottom - (innerHeight - tbH - 14);
          if (isDoc) scrollBy(0, d); else sc.scrollTop += d;
          await sleep(120);
        }
        out.y0 = Math.round(el.getBoundingClientRect().top);
        if (sameAgain) { out.how = 'samme igjen'; window.__kbdSet(true); }
        else { out.how = window.__kbdOpen() ? 'felt→felt' : 'nytt trykk'; el.focus({ preventScroll: true }); }
        await sleep(900);
        const r = el.getBoundingClientRect(), kt = window.__kbTop();
        out.gap = Math.round(kt - r.bottom); out.top = Math.round(r.top);
        out.cls = document.body.className.split(' ').filter(c => /kbd|keyboard/.test(c)).join(',');
        // Lukk: annenhver gang tilbake-sveip (fokus blir) og trykk utenfor (blur). Felt→felt neste gang hver 3.
        out.close = (k % 3 === 2) ? 'beholdt' : (k % 2 ? 'trykk utenfor' : 'tilbake-sveip');
        if (out.close === 'beholdt') return out;
        const before = Math.round(el.getBoundingClientRect().top);
        const frames = []; let on = true; const f = () => { if (!on) return; setTimeout(() => frames.push(Math.round(el.getBoundingClientRect().top)), 0); requestAnimationFrame(f); }; requestAnimationFrame(f);
        if (out.close === 'tilbake-sveip') { window.__auto = false; window.__kbdSet(false); }
        else el.blur();
        await sleep(800); on = false; window.__auto = true;
        const after = Math.round(el.getBoundingClientRect().top);
        let maxStep = 0; for (let i = 1; i < frames.length; i++) maxStep = Math.max(maxStep, Math.abs(frames[i] - frames[i - 1]));
        out.move = after - before; out.maxStep = maxStep;
        const t2 = document.querySelector('.toolbar'); const tr = t2.getBoundingClientRect();
        out.tbOK = getComputedStyle(t2).position === 'fixed' && Math.abs(tr.bottom - innerHeight) < 2 && t2.getClientRects().length > 0 || !!document.querySelector('.picker-overlay.active');
        out.cls2 = document.body.className.split(' ').filter(c => /kbd|keyboard/.test(c)).join(',');
        const sp = []; document.querySelectorAll('*').forEach(x => { const st = x.getAttribute && x.getAttribute('style') || ''; if (/padding-bottom:\s*\d{3,}px\s*!important/.test(st)) sp.push(x.id || x.className.toString().split(' ')[0] || x.tagName); });
        out.spacer = sp.join(',');
        out.tr = Array.from(document.querySelectorAll('.view, .picker-overlay')).some(v => v.style.translate && v.style.translate !== '0px 0px' && v.style.translate !== 'none') ? 'translate igjen' : '';
        return out;
      }, [fi, k]);
      lastClose = res.close;
      const okOpen = (MODE === 'none' && res.how !== 'nytt trykk') || (res.gap >= 8 && res.top >= 56);
      let line = (okOpen ? '  ' : '✗ ') + (res.how + ':').padEnd(13) + res.f.padEnd(23) + 'luft ' + String(res.gap).padStart(4) + ' topp ' + String(res.top).padStart(4);
      if (res.close !== 'beholdt') {
        const okClose = MODE === 'none' || res.tbOK && !res.cls2 && !res.spacer && !res.tr && (Math.abs(res.move) < 3 || res.maxStep < Math.abs(res.move));
        line += ' | ' + res.close.padEnd(14) + ' flytt ' + String(res.move).padStart(4) + (Math.abs(res.move) >= 3 ? (res.maxStep < Math.abs(res.move) ? ' (glir)' : ' (HOPP)') : '') + (res.tbOK ? '' : ' VERKTØYLINJA IKKE NEDERST') + (res.cls2 ? ' KLASSER IGJEN ' + res.cls2 : '') + (res.spacer ? ' LUFT IGJEN ' + res.spacer : '') + (res.tr ? ' ' + res.tr : '');
        if (!okClose) line = '✗' + line.slice(1);
      }
      if (line.startsWith('✗')) bad.push(line);
      log.push(line);
    }
    // Brukerens test 06-12-2026: siden står ØVERST, trykk hvert felt som synes (også de nederst på skjermen).
    const top = await page.evaluate(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const ov = Array.from(document.querySelectorAll('.picker-overlay.active')).pop();
      const root = ov || document.querySelector('.view.active');
      const out = [];
      const vis = el => { if (el.offsetParent === null) return false; const r = el.getBoundingClientRect(); if (r.width < 5 || r.height < 5) return false; for (let p = el.parentElement; p && p !== root; p = p.parentElement) { if (p.offsetHeight === 0) return false; } return true; };
      const fields = Array.from(root.querySelectorAll('input, textarea')).filter(i => window.__isText(i) && vis(i) && !i.disabled && !i.closest('.confirm-modal, .spec-popup-backdrop, .fakturaadresse-popup-backdrop'));
      for (const el of fields) {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        window.__kbdSet(false); await sleep(450);
        const sc = _findScrollableAncestor(el); if (sc === document.scrollingElement || sc === document.documentElement) scrollTo(0, 0); else sc.scrollTop = 0;
        await sleep(100);
        const tb = document.querySelector('.toolbar'); const tbTop = tb && getComputedStyle(tb).position === 'fixed' ? tb.getBoundingClientRect().top : innerHeight;
        const r0 = el.getBoundingClientRect();
        if (r0.bottom > tbTop || r0.top < 56) continue;   // synes ikke på skjermen uten å rulle
        el.focus({ preventScroll: true }); await sleep(900);
        const r = el.getBoundingClientRect(), kt = window.__kbTop();
        out.push({ f: (el.id || el.placeholder || el.className.split(' ')[0]).slice(0, 26), y0: Math.round(r0.top), gap: Math.round(kt - r.bottom), top: Math.round(r.top) });
      }
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); await sleep(400);
      return out;
    });
    top.forEach(t => { const ok = t.gap >= 8 && t.top >= 56; const l = (ok ? '  ' : '✗ ') + 'fra toppen:  ' + t.f.padEnd(26) + 'y ' + String(t.y0).padStart(4) + ' → luft ' + String(t.gap).padStart(4) + ' topp ' + t.top; if (!ok) bad.push(l); log.push(l); });
    // Tastaturet blir høyere mens feltet er oppe (forslagslinje/emoji)
    const hi = await page.evaluate(async () => { const sleep = ms => new Promise(r => setTimeout(r, ms));
      const el = document.querySelector('[data-kt="1"]'); if (document.activeElement !== el) { el.focus({preventScroll:true}); await sleep(900); }
      window.__setKB(window.__kbTop ? (innerHeight - window.__kbTop()) + 80 : 400); await sleep(800);
      const g = Math.round(window.__kbTop() - el.getBoundingClientRect().bottom); window.__setKB(innerHeight - window.__kbTop() - 80); el.blur(); await sleep(600); return g; });
    const hl = (hi >= 8 || MODE === 'none' ? '  ' : '✗ ') + 'tastaturet ble 80 px høyere: luft ' + hi;
    if (hl.startsWith('✗')) bad.push(hl); log.push(hl);
    totalBad += bad.length;
    console.log('\n== ' + name + (bad.length ? '  — ' + bad.length + ' FUNN' : '  — OK'));
    (process.env.V ? log : bad).forEach(l => console.log(l));
  }
  console.log('\nTotalt ' + totalBad + ' funn.');
  await browser.close();
})();
