// KLOKKE PÅ SAMME PLASS (29-11-2026): klokke-vinduet åpnet fra Ordreseddel (Arbeidstid) og fra Timebok skal stå på SAMME topp og ikke flytte seg når Lunsj/Timer trykkes. Kjør med LEARN=1 (lært tastaturhøyde, som telefonen) og uten. Samme oppsett som popup-kbd-flows.js.
// Flyt-test (28-11-2026): vinduer åpnet FRA andre vinduer med tastatur — gap over tastaturet + knapper synlige. Kjør som popup-audit.js (W/H/KB, LD_LIBRARY_PATH).
const { chromium } = require(process.env.PW || require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const W = +(process.env.W||354), H = +(process.env.H||790), KB = +(process.env.KB||330);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' });
  await ctx.addInitScript(([W,H,KB]) => { const et = new EventTarget(); const vv = { height: H, width: W, offsetTop: 0, offsetLeft: 0, scale: 1, pageTop: 0, addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et) };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true }); Object.defineProperty(navigator, 'virtualKeyboard', { value: undefined, configurable: true }); /* krympende visualViewport = iPhone-modus (og Android i vinduer); Android-sider testes i kbd-scroll-audit.js MODE=vk */ window.__kbd = (o) => { vv.height = o ? H - KB : H; vv.dispatchEvent(new Event('resize')); window.dispatchEvent(new Event('resize')); };
    document.addEventListener('focusin', e => { if (e.target.matches && e.target.matches('input,textarea')) setTimeout(() => window.__kbd(true), 30); });
    document.addEventListener('focusout', e => { setTimeout(() => { const a = document.activeElement; if (!a || !a.matches || !a.matches('input,textarea')) window.__kbd(false); }, 30); }); }, [W,H,KB]);
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,200)));
  await page.goto('file:///mnt/c/Users/Igor/Desktop/Firesafe-ordreseddel/index.html'); await page.waitForTimeout(2500);
  if (process.env.LEARN) await page.evaluate((KB) => localStorage.setItem('firesafe_kbd_height', JSON.stringify({ p: KB })), KB);
  const top = () => page.evaluate(() => { const s = document.querySelector('#timebok-clock-popup .spec-popup-sheet'); const r = s.getBoundingClientRect(); return Math.round(r.top) + '(h' + Math.round(r.height) + ' b' + Math.round(r.bottom) + ' pl' + (s._preLift||0) + ' st' + (document.getElementById('timebok-clock-popup')._stackTop||0) + ')'; });
  const trace = async (sel) => { const tops = await page.evaluate(async (sel) => { const sh = document.querySelector('#timebok-clock-popup .spec-popup-sheet'); const out = []; document.querySelector(sel).focus(); for (let i = 0; i < 40; i++) { await new Promise(r => requestAnimationFrame(r)); out.push(Math.round(sh.getBoundingClientRect().top)); } return out; }, sel); return [...new Set(tops)].join('→'); };
  await page.evaluate(async () => { closeTemplateModal(); await new Promise(r => setTimeout(r, 800)); });
  // Ordreseddel
  await page.evaluate(() => document.querySelector('#mobile-orders .mobile-order-card .mobile-arbeidstid-btn').click()); await page.waitForTimeout(700);
  await page.evaluate(() => { document.querySelector('#dag-timer-day-rows .dag-timer-name-btn').click(); }); await page.waitForTimeout(1000);
  const oTop = await top(); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(700); const oTopNoKbd = await top();
  const oL = await trace('#tb-clock-lunch');
  console.log(W + ' Ordreseddel-klokke: topp med tastatur ' + oTop + ', uten ' + oTopNoKbd + ', trykk Lunsj: ' + oL);
  await page.evaluate(() => { document.activeElement.blur(); closeTimebokClock(); closeDagTimerModal(false); }); await page.waitForTimeout(600);
  // Timebok
  await page.evaluate(() => { location.hash = '#timebok/2026-11-29'; }); await page.waitForTimeout(1500);
  await page.evaluate(() => { const orig = _timebokTypeById; window._timebokTypeById = function (id, d) { if (id === 'testklokke') return { id: 'testklokke', input: 'clock', label: 'Ordinære timer' }; return orig(id, d); };
    const host = document.querySelector('#timebok-view .timebok-codes') || document.body; const c = createTimebokCodeCard({ typeId: 'testklokke' }); host.appendChild(c); c.scrollIntoView(); });
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.tb-card-clock .tb-clock-cell[data-part="start"]').click()); await page.waitForTimeout(1000);
  const tTop = await top();
  const tL = await trace('#tb-clock-lunch');
  const tT = '(Timer = resultat)';
  console.log(W + ' Timebok-klokke: topp ved åpning ' + tTop + ', trykk Lunsj: ' + tL + ', trykk Timer: ' + tT);
  await browser.close();
})();
