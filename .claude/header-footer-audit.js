// HEADER + BUNNLINJE-AUDIT (09-12-2026): åpner alle sider og måler header og bunnlinje. Alle linjer skal være like (unntak: Hjem = logo).
// Kjør: node .claude/header-footer-audit.js (mobil 354) og PC=1 node .claude/header-footer-audit.js
const { chromium } = require(require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
const PC = process.env.PC === '1';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = PC ? 1400 : 354, H = PC ? 900 : 790;
  const ctx = await browser.newContext(PC ? { viewport: { width: W, height: H } } : { viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);
  await page.evaluate(() => { isAdmin = true; });
  const measure = () => page.evaluate(([W, H]) => {
    const cs = e => getComputedStyle(e);
    const bgOf = e => { for (let a = e; a; a = a.parentElement) { const b = cs(a).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; } return '?'; };
    const short = c => c.replace('rgb(', '').replace(')', '').replace(/ /g, '');
    const bar = (y, minH, maxH) => {
      let el = document.elementFromPoint(W / 2, y);
      let best = null;
      for (let a = el; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
        const r = a.getBoundingClientRect();
        if (r.height >= minH && r.height <= maxH && (y < H / 2 ? r.top <= 1 : r.bottom >= H - 1) && r.width >= W * 0.45) { best = a; }
      }
      return best;
    };
    const out = {};
    const h = bar(20, 40, 90);
    if (h) {
      const r = h.getBoundingClientRect(), c = cs(h);
      const texts = Array.from(h.querySelectorAll('*')).filter(e => e.children.length === 0 && e.textContent.trim() && e.offsetParent && !e.closest('button'));
      const tEl = texts.sort((a, b) => parseFloat(cs(b).fontSize) - parseFloat(cs(a).fontSize))[0];
      const back = Array.from(h.querySelectorAll('button')).filter(b => b.offsetParent)[0];
      const br = back && back.getBoundingClientRect();
      const tr = tEl && tEl.getBoundingClientRect();
      out.header = 'h' + Math.round(r.height) + ' x' + Math.round(r.left) + '-' + Math.round(r.right) + ' bg ' + short(bgOf(h)) + ' bb ' + (c.borderBottomWidth !== '0px' ? c.borderBottomWidth + ' ' + short(c.borderBottomColor) : '-') + ' sh ' + (c.boxShadow === 'none' ? '-' : 'ja') +
        ' | tittel ' + (tEl ? cs(tEl).fontSize + '/' + cs(tEl).fontWeight + ' ' + short(cs(tEl).color) + ' x' + Math.round(tr.left) + ' y' + Math.round(tr.top + tr.height / 2) : '-') +
        ' | knapp1 ' + (back ? Math.round(br.width) + 'x' + Math.round(br.height) + ' x' + Math.round(br.left) + ' ' + short(cs(back).color) : '-');
      out.hdrEl = (h.id ? '#' + h.id : '') + '.' + String(h.className).split(' ').join('.');
      out.title = tEl ? tEl.textContent.trim().slice(0, 30) : '';
    }
    const f = bar(H - 3, 36, 120);
    if (f) {
      const r = f.getBoundingClientRect(), c = cs(f);
      const btns = Array.from(f.querySelectorAll('button')).filter(b => b.offsetParent);
      const b0 = btns[0], bc = b0 && cs(b0), svg = b0 && b0.querySelector('svg');
      out.footer = 'h' + Math.round(r.height) + ' x' + Math.round(r.left) + '-' + Math.round(r.right) + ' bg ' + short(bgOf(f)) + ' bt ' + (c.borderTopWidth !== '0px' ? c.borderTopWidth + ' ' + short(c.borderTopColor) : '-') + ' sh ' + (c.boxShadow === 'none' ? '-' : 'ja') +
        ' | knapp ' + (b0 ? bc.fontSize + '/' + bc.fontWeight + ' ' + short(bc.color) + ' bg ' + short(bc.backgroundColor) + ' ramme ' + bc.borderTopWidth + ' ikon ' + (svg ? Math.round(svg.getBoundingClientRect().width) : '-') + ' retn ' + bc.flexDirection : '-') + ' (' + btns.length + ')';
      out.ftrEl = (f.id ? '#' + f.id : '') + '.' + String(f.className).split(' ').slice(0, 2).join('.');
    }
    return out;
  }, [W, H]);
  const rows = [];
  const run = async (name, js, wait = 1100) => {
    try { await page.evaluate(js); } catch (e) { rows.push([name, { err: e.message.slice(0, 80) }]); return; }
    await page.waitForTimeout(wait);
    rows.push([name, await measure()]);
  };
  const close = "document.querySelectorAll('.preview-overlay.active').forEach(e => { try { closePreview(); } catch (x) {} })";
  const PAGES = [
    ['Hjem', 'showTemplateModal()'],
    ['Ordreseddel', 'closeTemplateModal()'],
    ['Ordreseddel › Vis', 'openPreview()', 2500], ['(lukk)', close, 500],
    ['Liste ordresedler', "openFormList('own')"],
    ['Liste ordresedler (velg)', "toggleSelectMode()"], ['(av)', "toggleSelectMode()", 400],
    ['Liste kappe', "openFormList('kappe')"], ['Liste servicebil', "openFormList('service')"],
    ['Kappeskjema', 'openNewKappeForm()'], ['Kappe › Vis', 'openKappePreview()', 2500], ['(lukk)', close, 500],
    ['Servicebil', 'openServicebilView()'], ['Servicebil › Vis', 'openServicePreview()', 2500], ['(lukk)', close, 500],
    ['Sjekklister', 'sjOpenOverview()'], ['Sjekkliste (ny)', 'openNewSjekkliste()'],
    ['Verktøy', 'showCalculator()'],
  ];
  for (const p of ['gpg','brannpakning','brannplate','fireprotect','isostift','lysaapning','multicollar','stopwatch']) PAGES.push(['Verktøy › ' + p, "showCalculator(); showCalcPage('" + p + "')"]);
  PAGES.push(['Dokumenter', 'showDocs()'], ['Timebok uke', 'showTimebok()'], ['Timebok dag', "location.hash = 'timebok/2026-12-09'", 1500], ['Timebok kvitteringer', "location.hash = 'timebok/kvitteringer'", 1500], ['Timebok eksport', "location.hash = 'timebok/eksport'", 1500], ['Meny', 'showSettingsModal()']);
  for (const [n, js, w] of PAGES) { if (n.startsWith('(')) { try { await page.evaluate(js); } catch (e) {} await page.waitForTimeout(w || 400); continue; } await run(n, js, w); }
  const sets = await page.evaluate(() => Array.from(document.querySelectorAll('[id^="settings-page-"]')).map(e => e.id.replace('settings-page-', '')));
  for (const p of sets) if (p !== 'menu') await run('Meny › ' + p, "showSettingsModal(); showSettingsPage('" + p + "')", 900);
  // Materialvelger (helskjerm)
  await run('Ordreseddel › materialvelger', "showTemplateModal(); closeTemplateModal(); setTimeout(() => openMaterialPicker(), 300)", 1500);
  for (const [n, m] of rows) {
    console.log('■ ' + n + (m.title ? '  «' + m.title + '»' : '') + (m.err ? '  FEIL ' + m.err : ''));
    console.log('   H ' + (m.header || '—') + (m.hdrEl ? '   [' + m.hdrEl.slice(0, 50) + ']' : ''));
    console.log('   F ' + (m.footer || '—') + (m.ftrEl ? '   [' + m.ftrEl.slice(0, 40) + ']' : ''));
  }
  await browser.close();
})();
