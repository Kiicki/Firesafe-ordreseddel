// SIDE-TEST (28-11-2026): åpner hver hovedside, fokus i et felt med tastatur, og sjekker at sidens rulleområde
// SLUTTER OVER tastaturet (ellers kan de nederste radene aldri rulles fram). Kjør som popup-audit.js.
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W||354), H = +(process.env.H||790), KB = +(process.env.KB||330);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(([W,H,KB]) => { const et = new EventTarget(); const vv = { height: H, width: W, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0, addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et) };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); Object.defineProperty(navigator, 'virtualKeyboard', { value: undefined, configurable: true }); /* krympende visualViewport = iPhone-modus (og Android i vinduer); Android-sider testes i kbd-scroll-audit.js MODE=vk */ window.__kbd = (o) => { vv.height = o ? H - KB : H; vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); }; }, [W,H,KB]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,150)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);
  const PAGES = [
    ['Hjem', 'showTemplateModal()'], ['Ordreseddel (skjema)', 'closeTemplateModal()'], ['Lagrede ordresedler', "openFormList('own')"],
    ['Kappeskjema', "openNewKappeForm()"], ['Servicebil', "openServicebilView()"], ['Sjekklister', "sjOpenOverview()"],
    ['Verktøy', 'showCalculator()'], ['Dokumenter', 'showDocs()'], ['Timebok', 'showTimebok()'], ['Meny', 'showSettingsModal()'],
    ['Materialvelger', "closeTemplateModal(); setTimeout(function(){ var b=document.querySelector('.mobile-add-mat-btn'); if (b) b.click(); }, 700)"],
  ];
  for (const [name, js] of PAGES) {
    await page.evaluate(js); await page.waitForTimeout(1400);
    const res = await page.evaluate(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      // Siden som vises: øverste synlige helskjerms-overlay, ellers aktiv view
      const ov = Array.from(document.querySelectorAll('.picker-overlay.active')).pop();
      const root = ov || document.querySelector('.view.active');
      if (!root) return 'ingen aktiv side';
      // Største synlige interne rulleområde (ikke dokumentet)
      let host = null, area = 0;
      root.querySelectorAll('*').forEach(el => { const cs = getComputedStyle(el); if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.offsetParent !== null) { const r = el.getBoundingClientRect(); if (r.height > 120 && r.width * r.height > area) { area = r.width * r.height; host = el; } } });
      // Fokus i et felt (sidens eget søk/felt, ellers et midlertidig felt øverst)
      let inp = Array.from(root.querySelectorAll('input[type=search], input[type=text], input:not([type])')).filter(i => i.offsetParent !== null && !i.readOnly && !i.disabled)[0];
      let tmp = null;
      if (!inp) { tmp = document.createElement('input'); tmp.type = 'text'; (host || root).prepend(tmp); inp = tmp; }
      inp.focus(); window.__kbd(true); await sleep(700);
      const vb = window.visualViewport.offsetTop + window.visualViewport.height;
      let out;
      if (!host) out = 'ruller som dokument (kan panoreres) — OK';
      else { const hb = host.getBoundingClientRect().bottom; out = (hb <= vb + 2 ? 'OK' : '*** rulleområdet slutter ' + Math.round(hb - vb) + ' px BAK tastaturet') + ' (' + (host.id || host.className.split(' ')[0]) + ')'; }
      inp.blur(); if (tmp) tmp.remove(); window.__kbd(false); await sleep(400);
      return out;
    });
    console.log(name.padEnd(24) + res);
  }
  await browser.close();
})();
