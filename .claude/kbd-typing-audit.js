// TASTATUR-SKRIVING (06-12-2026): som kbd-scroll-audit.js, men måler løft ved fokus (bilde for bilde) og luften under
// markøren mens 12 linjer skrives i tekstområder. MODE=vk / MODE=vv.
// Tastatur-test: realistisk tastatur-emulator.
//  MODE=vk  : Android Chrome/PWA. navigator.virtualKeyboard finnes. overlaysContent=true → tastaturet legger seg OVER
//             siden (visualViewport krymper IKKE, boundingRect + geometrychange). overlaysContent=false → vv krymper.
//  MODE=vkbroken: API finnes, men overlaysContent virker ikke (visualViewport krymper) — brukerens telefon 06-12-2026.
//  MODE=vkdpr: overlay virker, men høyden meldes i fysiske piksler.  MODE=none: telefonen melder ikke tastaturet.
//  MODE=vv  : iPhone / nettleser uten VirtualKeyboard API → vv krymper.
// Tastaturet åpner 60 ms etter fokus på tekstfelt, lukker 100 ms etter at fokus forsvinner (som en telefon).
const { chromium } = require(require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W||354), H = +(process.env.H||790), KB = +(process.env.KB||330), MODE = process.env.MODE || 'vk';
  const ONLY = process.env.ONLY || '';
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(([W,H,KB,MODE]) => {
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
  const hasVK = await page.evaluate(() => !!navigator.virtualKeyboard);

  // Velg felt på siden: siste 2, midterste, og opptil 2 tekstområder
  const pick = () => page.evaluate(() => {
    const ov = Array.from(document.querySelectorAll('.picker-overlay.active')).pop();
    const root = ov || document.querySelector('.view.active');
    if (!root) return [];
    const vis = el => el.offsetParent !== null && el.getBoundingClientRect().width > 0;
    const all = Array.from(root.querySelectorAll('input, textarea')).filter(i => window.__isText(i) && vis(i) && !i.disabled && !i.closest('.confirm-modal, .spec-popup-backdrop, .fakturaadresse-popup-backdrop'));
    const tas = all.filter(i => i.tagName === 'TEXTAREA');
    const set = new Set([all[all.length-1], all[all.length-2], all[Math.floor(all.length/2)], tas[0], tas[tas.length-1]].filter(Boolean));
    let n = 0; const ids = [];
    set.forEach(el => { el.setAttribute('data-kt', ++n); ids.push(n); });
    return ids.map(i => { const el = document.querySelector('[data-kt="'+i+'"]'); return { i, ta: el.tagName === 'TEXTAREA', name: (el.id || el.placeholder || el.name || el.className.split(' ')[0] || el.tagName).slice(0, 34) }; });
  });

  // Ett felt: legg det i faresonen (rett over verktøylinja), fokus, mål.
  const testField = (i) => page.evaluate(async ([i]) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const el = document.querySelector('[data-kt="'+i+'"]'); if (!el) return { err: 'borte' };
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    window.__kbdSet(false); await sleep(500);
    const tb = document.querySelector('.toolbar'); const tbH = tb && getComputedStyle(tb).position === 'fixed' ? tb.offsetHeight : 0;
    const sc = _findScrollableAncestor(el);
    const isDoc = sc === document.scrollingElement || sc === document.documentElement;
    const want = innerHeight - tbH - 14;
    const d = el.getBoundingClientRect().bottom - want;
    if (isDoc) window.scrollBy(0, d); else sc.scrollTop += d;
    await sleep(150);
    const r0 = el.getBoundingClientRect();
    const stop = window.__track(el);
    el.focus({ preventScroll: true });
    await sleep(1000);
    const frames = stop();
    const r1 = el.getBoundingClientRect();
    const kbTop = window.__kbTop();
    // Skjult bak noe? Sjekk punktet midt i feltet
    const cx = Math.min(innerWidth - 4, Math.max(4, r1.left + Math.min(40, r1.width / 2))), cy = Math.min(r1.bottom - 4, r1.top + 12);
    const hit = document.elementFromPoint(cx, cy);
    const covered = hit && hit !== el && !el.contains(hit) ? (hit.id || hit.className || hit.tagName).toString().slice(0, 30) : '';
    let rev = 0, maxJ = 0, moves = 0, dir = 0;
    for (let k = 1; k < frames.length; k++) { const dd = frames[k] - frames[k-1]; if (dd) { moves++; maxJ = Math.max(maxJ, Math.abs(dd)); const s = Math.sign(dd); if (dir && s !== dir) rev++; dir = s; } }
    const body = document.body.className.split(' ').filter(c => /kbd|keyboard/.test(c)).join(',');
    return { inZone: Math.round(r0.bottom) > kbTop, y0: Math.round(r0.top), y1: Math.round(r1.top), gap: Math.round(kbTop - r1.bottom), top: Math.round(r1.top), covered, moves, rev, maxJ, body, kb: window.__kbdOpen() };
  }, [i]);

  // Lukk tastaturet: A = tastaturet skjules, fokus blir (Android-pil/tilbake); B = trykk utenfor (blur).
  const testClose = (i, how) => page.evaluate(async ([i, how]) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const el = document.querySelector('[data-kt="'+i+'"]'); if (!el) return { err: 'borte' };
    if (document.activeElement !== el) { el.focus({ preventScroll: true }); await sleep(900); }
    const before = Math.round(el.getBoundingClientRect().top);
    const stop = window.__track(el);
    if (how === 'A') { window.__auto = false; window.__kbdSet(false); }
    else { el.blur(); }
    await sleep(1100);
    const frames = stop();
    const after = Math.round(el.getBoundingClientRect().top);
    let rev = 0, maxJ = 0, moves = 0, dir = 0, steps = [];
    for (let k = 1; k < frames.length; k++) { const dd = frames[k] - frames[k-1]; if (dd) { moves++; steps.push(dd); maxJ = Math.max(maxJ, Math.abs(dd)); const s = Math.sign(dd); if (dir && s !== dir) rev++; dir = s; } }
    const tb = document.querySelector('.toolbar');
    const left = [];
    if (tb && getComputedStyle(tb).position !== 'fixed' && !(how === 'A' && document.activeElement === el)) left.push('verktøylinja ikke fast');
    document.querySelectorAll('*').forEach(x => { if (x.style && x.style.paddingBottom && /important/.test(x.getAttribute('style') || '') && parseInt(x.style.paddingBottom) > 100) left.push('padding ' + (x.id || x.tagName) + ' ' + x.style.paddingBottom); });
    const body = document.body.className.split(' ').filter(c => /kbd|keyboard/.test(c)).join(',');
    if (how === 'A') { el.blur(); await sleep(300); window.__auto = true; }
    return { before, after, moves, rev, maxJ, steps: steps.slice(0, 8).join(' '), body, left: left.join('; ') };
  }, [i, how]);

  // Skriv mange linjer i et tekstområde og følg markøren.
  const testType = async (i) => {
    await page.evaluate(async ([i]) => { const el = document.querySelector('[data-kt="'+i+'"]'); document.activeElement && document.activeElement.blur(); await new Promise(r=>setTimeout(r,400)); el.value=''; el.dispatchEvent(new Event('input',{bubbles:true}));
      const sc = _findScrollableAncestor(el); const d = el.getBoundingClientRect().bottom - (innerHeight - 80); if (sc === document.scrollingElement || sc === document.documentElement) scrollBy(0,d); else sc.scrollTop += d;
      el.focus({preventScroll:true}); await new Promise(r=>setTimeout(r,900)); }, [i]);
    const out = [];
    for (let L = 1; L <= 12; L++) {
      await page.keyboard.type('Linje ' + L + ' tekst');
      if (L < 12) await page.keyboard.press('Enter');
      await page.waitForTimeout(L % 3 === 0 ? 400 : 60);
      if (L % 3 === 0) out.push(await page.evaluate(([i]) => {
        const el = document.querySelector('[data-kt="'+i+'"]'); const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || 20; const lines = el.value.substring(0, el.selectionStart).split('\n').length;
        const caret = r.top + parseFloat(cs.paddingTop) + lines * lh - el.scrollTop;
        return 'L' + lines + ':' + Math.round(window.__kbTop() - caret) + (el.scrollHeight > el.clientHeight + 2 ? '(ruller inni)' : '');
      }, [i]));
    }
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(400);
    return out.join('  ');
  };

  const PAGES = [
    ['Ordreseddel', 'closeTemplateModal()'],
    ['Kappeskjema', 'openNewKappeForm()'],
    ['Servicebil', 'openServicebilView()'],
    ['Sjekkliste', 'sjNew()'],
    ['Kvittering', 'openNewKvitteringForm()'],
    ['Timebok dag', "showTimebok(); setTimeout(function(){ timebokOpenDay('2026-12-04') }, 400)"],
    ['Dokumenter', 'showDocs()'],
    ['Verktøy › Lysåpning', "showCalculator(); showCalcPage('lysaapning')"],
    ['Meny › Profil', "showSettingsModal(); showSettingsPage('profile')"],
  ];
  console.log('MODE=' + MODE + ' (VirtualKeyboard API: ' + hasVK + ') ' + W + '×' + H + ' tastatur ' + KB + ' px, tastaturets topp = ' + (H-KB));
  for (const [name, js] of PAGES) {
    if (ONLY && !name.includes(ONLY)) continue;
    await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2200);
    try { await page.evaluate(js); } catch (e) { console.log(name + ': kunne ikke åpnes ' + e.message.slice(0,80)); continue; }
    await page.waitForTimeout(1500);
    const fields = await pick();
    const view = await page.evaluate(() => { const v = document.querySelector('.view.active'); return v ? v.id + ' pos=' + getComputedStyle(v).position + ' oy=' + getComputedStyle(v).overflowY : '-'; });
    console.log('\n== ' + name + '  [' + view + ']  ' + fields.length + ' felt');
    for (const f of fields) {
      const r = await testField(f.i);
      if (r.err) { console.log('  ' + f.name + ': ' + r.err); continue; }
      const ok = r.gap >= 0 && r.top >= 40 && !r.covered;
      console.log('  ' + (ok ? 'OK ' : '✗  ') + f.name.padEnd(34) + (r.inZone ? 'i faresonen ' : 'over sonen  ') + 'y ' + r.y0 + '→' + r.y1 + '  luft over tastatur ' + r.gap + (r.covered ? '  DEKKET av ' + r.covered : '') + '  bevegelser ' + r.moves + (r.rev ? ' FRAM-OG-TILBAKE ' + r.rev : '') + ' maks ' + r.maxJ + 'px  [' + r.body + ']');
      if (f.ta) console.log('     skriving: luft under markøren ' + await testType(f.i));
    }
    // Lukk-test på det nederste feltet
    if (fields[0]) {
      for (const how of ['A', 'B']) {
        const c = await testClose(fields[0].i, how);
        console.log('  lukk ' + (how === 'A' ? '(skjul tastatur, fokus blir)' : '(trykk utenfor)       ') + ' y ' + c.before + '→' + c.after + '  bevegelser ' + c.moves + (c.rev ? ' FRAM-OG-TILBAKE ' + c.rev : '') + ' maks ' + c.maxJ + 'px  steg[' + c.steps + ']  [' + c.body + ']' + (c.left ? '  RESTER: ' + c.left : ''));
      }
    }
  }
  console.log('\noverlaysContent-logg:', (await page.evaluate(() => window.__ocLog)).slice(0, 12).join(' '));
  await browser.close();
})();
