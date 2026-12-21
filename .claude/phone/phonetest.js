// ARK + TASTATUR PÅ EKTE TELEFON (21-12-2026). Krever: test-appen «Ordreseddel TEST» åpen (se Firesafe-app/README.txt), trådløs adb,
// WebView-feilsøking videresendt: adb forward tcp:9222 localabstract:webview_devtools_remote_<PID>. DEV=ip:port, SY/SX = WebView-topp/-venstre i
// skjermpiksler (139 på brukerens OnePlus). Scenarier: fak proj plan arb nyproj plater iso matny tb. 0 funn før du sier ferdig.
// Skjermopptak (fasit når målingene er tvilsomme): node cast.js <navn> "tap:<uttrykk>" "sleep:1200" … ; node castpos.js <navn>.
// Liggende: SX=139 SY=138 (auto-rotering av, user_rotation 1). Andre skjermstørrelser: adb shell wm density 480 / 640 (SY=140); reset etterpå.
// Ekte telefon-test: adb-trykk (ekte tastatur) + opptak av arket bilde for bilde via WebView-feilsøking (localhost:9222).
// Bruk: node phonetest.js <scenario> [DEV=ip:port]
const { execFileSync } = require('child_process');
const ADB = process.env.HOME + '/opt/android-sdk/platform-tools/adb', DEV = process.env.DEV || '192.168.50.191:34237';
const SCREEN_Y = +(process.env.SY || 139);
let ws, id = 0; const pend = {};
async function connect() {
  const list = await (await fetch('http://localhost:9222/json')).json();
  ws = new WebSocket(list[0].webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
}
function ev(expr) {
  return new Promise((res, rej) => { const i = ++id; pend[i] = d => { const r = d.result || {}; if (r.exceptionDetails) rej(new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text || '').slice(0, 300))); else res(r.result && r.result.value); };
    ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } })); });
}
const adb = (...a) => execFileSync(ADB, ['-s', DEV, 'shell', ...a]).toString();
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Trykk midt på et element (uttrykk som gir elementet), i skjermpiksler — tar hensyn til forskyvningen (vv.offsetTop).
async function tap(sel, dx = 0.5, dy = 0.5) {
  // Som en bruker: kan midten ikke trykkes (ligger bak knapperaden / utenfor rulleområdet), rull til feltet først.
  await ev(`(function(){var e=${sel}; if(!e || !e.getBoundingClientRect) return 0; var r=e.getBoundingClientRect(); var h=document.elementFromPoint(r.left+r.width*${dx}, r.top+r.height*${dy}); if (h && (h===e || e.contains(h))) return 0; for (var sc=e.parentElement; sc && sc!==document.body; sc=sc.parentElement) { var oy=getComputedStyle(sc).overflowY; if ((oy==='auto'||oy==='scroll') && sc.scrollHeight>sc.clientHeight+1) { var cr=sc.getBoundingClientRect(); sc.scrollBy({top: (r.top+r.height/2) - (cr.top+cr.height/2), behavior: "instant"}); return 1; } } return 2;})()`);
  await sleep(150);
  const p = await ev(`(function(){var e=${sel}; if(!e) return null; var r=e.getBoundingClientRect(); return [Math.round(${+(process.env.SX||0)}+(r.left+r.width*${dx})*devicePixelRatio), Math.round(${SCREEN_Y}+(r.top+r.height*${dy}-visualViewport.offsetTop)*devicePixelRatio)];})()`);
  if (!p) throw new Error('fant ikke ' + sel);
  adb('input', 'tap', String(p[0]), String(p[1]));
}
const key = k => adb('input', 'keyevent', String(k));
const typeText = t => adb('input', 'text', t);

// Opptaker i siden: arket (innholdet i det øverste aktive vinduet) bilde for bilde, i koordinater for det SYNLIGE området.
const REC = `window.__rec = { on: false, f: [], start: function () { var R = this; R.f = []; R.on = true; var t0 = performance.now();
  (function fr() { if (!R.on) return; var bds = [].slice.call(document.querySelectorAll('.spec-popup-backdrop.active, .confirm-modal.active, .fakturaadresse-popup-backdrop.active')).filter(function (b) { return getComputedStyle(b).display !== 'none' && !/--hidden|popup-under/.test(b.className); });
    var bd = bds[bds.length - 1], sh = bd && bd.querySelector(':scope > :is(.spec-popup-sheet, .confirm-modal-content, .fakturaadresse-popup-sheet, .template-editor-content)');
    var vv = visualViewport, o = vv.offsetTop, a = document.activeElement, row = [Math.round(performance.now() - t0), Math.round(vv.height), Math.round(o)];
    if (sh) { var r = sh.getBoundingClientRect(); row.push(Math.round(r.top - o), Math.round(r.bottom - o), bd.id);
      var btn = sh.querySelector(':scope > :is(.spec-popup-buttons, .confirm-modal-buttons, .template-editor-buttons, .fakturaadresse-popup-buttons)');
      if (btn) { var b = btn.getBoundingClientRect(); row.push(Math.round(b.top - o), Math.round(b.bottom - o)); } else row.push(null, null);
    } else row.push(null, null, '', null, null);
    if (a && a !== document.body && a.getBoundingClientRect) { var fr2 = a.getBoundingClientRect(); row.push(a.id || a.className.split(' ')[0] || a.tagName, Math.round(fr2.top - o), Math.round(fr2.bottom - o)); } else row.push('', null, null);
    R.f.push(row); requestAnimationFrame(fr); })(); }, stop: function () { this.on = false; return this.f; } }; 'ok'`;
// rad: [t, vvH, vvTop, shTop, shBot, bdId, btnTop, btnBot, fokus, fTop, fBot]

const results = [];
async function act(name, fn, opt = {}) {
  await ev(`(function(){ if(!window._pcOn){ window._pcOn=1; window._pc=0; visualViewport.addEventListener('scroll', function(){ if (window._pcArm && visualViewport.offsetTop > 0.5) _pc++; }); } window._pc=0; window._pcArm=1; return 1; })()`);
  await ev('__rec.start()');
  await fn();
  await sleep(opt.wait || 1500);
  const f = await ev('__rec.stop()');
  const inner = await ev('innerHeight');
  const last = f[f.length - 1], issues = [];
  const pans = await ev('(_pcArm=0, _pc)'); if (pans > 0) issues.push('FORSKJØVET: telefonen forskjøv bildet (' + pans + ' rullehendelser)');
  const kbOpen = last[1] < inner - 100;
  const visBot = last[1];
  if (opt.expectClosed) { if (last[5]) issues.push('vinduet er fortsatt åpent'); }
  else if (!last[5]) issues.push('VINDUET LUKKET SEG');
  else {
    if (opt.expectKbd === true && !kbOpen) issues.push('tastaturet kom ikke');
    if (opt.expectKbd === false && kbOpen) issues.push('tastaturet er fortsatt oppe');
    if (Math.abs(last[4] - visBot) > 2) issues.push('arket står ikke ' + (kbOpen ? 'på tastaturet' : 'på bunnen') + ' (bunn ' + last[4] + ', skal ' + visBot + ')');
    if (last[3] < 0) issues.push('toppen utenfor skjermen (' + last[3] + ')');
    // «For trangt» (liggende telefon): knappene ruller med med vilje — feltet går foran (popup-kbd-tight).
    const tight = await ev(`!!document.querySelector('.popup-kbd-tight')`);
    if (!tight && last[7] != null && (last[7] > visBot + 1 || last[6] < 0)) issues.push('knappene utenfor det synlige (' + last[6] + '..' + last[7] + ')');
    if (kbOpen && last[8] && last[9] != null) { if (last[10] > Math.min(visBot, (!tight && last[6] != null) ? last[6] : visBot) + 1 || last[9] < Math.max(0, last[3])) issues.push('feltet ' + last[8] + ' er ikke synlig (' + last[9] + '..' + last[10] + ')'); }
    // Bare bildene der det ENDELIGE vinduet vises (et nytt vindu som glir inn er ikke et hopp i det gamle).
    const fin = f.filter(r => r[5] === last[5]);
    for (const [ix, nm] of (tight ? [[4, 'bunn'], [3, 'topp']] : [[4, 'bunn'], [3, 'topp'], [7, 'knapper']])) {
      // Knapper som ligger bak tastaturet / utenfor det synlige (ruller med, «for trangt») ses ikke — de teller ikke som hopp.
      const seen = r => r[ix] != null && (ix !== 7 || r[7] <= r[1] + 1);
      const fv = fin.filter(seen), s = fv.map(r => r[ix]); if (s.length < 2) continue;
      const a = s[0], b = s[s.length - 1], lo = Math.min(a, b), hi = Math.max(a, b);
      const over = Math.max(0, ...s.map(v => v < lo ? lo - v : v > hi ? v - hi : 0));
      if (over > 3) issues.push('HOPP: ' + nm + ' gikk ' + over + ' px forbi (' + s.filter((v, i, x) => i === 0 || v !== x[i - 1]).join('→') + ')');
      // Bare bilde mot NESTE bilde (begge synlige) — et hull der knappene lå bak tastaturet er ikke et hopp.
      if (!opt.allowJump || opt.edgeJumps) for (let i = 1; i < fin.length; i++) { const a0 = fin[i - 1], b0 = fin[i]; if (!seen(a0) || !seen(b0)) continue; if (Math.abs(b0[ix] - a0[ix]) > 120 * Math.max(1, (b0[0] - a0[0]) / 17)) { issues.push('BRÅHOPP: ' + nm + ' ' + a0[ix] + '→' + b0[ix] + ' på ett bilde'); break; } }
    }
  }
  const path = f.map(r => r[4]).filter((v, i, a) => v != null && (i === 0 || v !== a[i - 1]));
  const line = (issues.length ? '✗ ' : '✓ ') + name.padEnd(34) + ' tastatur ' + (kbOpen ? 'oppe ' + (inner - last[1]) : 'nede') + ', ark ' + last[3] + '..' + last[4] + (last[8] ? ', fokus ' + last[8] : '') + (path.length > 1 ? ', bunn ' + path[0] + '→' + path[path.length - 1] + ' (' + path.length + ' steg)' : '') + (issues.length ? '\n     ' + issues.join('\n     ') : '');
  console.log(line); results.push({ name, issues, frames: f });
  return { last, kbOpen };
}

const S = {};
// «Utenfor feltene» = vinduets tittel (første barn i arket)
const OUTSIDE = (bd) => `document.querySelector('#${bd}').querySelector(':scope > * > :first-child')`;
async function reset() { await ev(`(document.activeElement && document.activeElement.blur && document.activeElement.blur(), 1)`); await sleep(500);
  for (let i = 0; i < 4 && await ev(`!!document.querySelector('.spec-popup-backdrop.active, .confirm-modal.active, .fakturaadresse-popup-backdrop.active, .picker-overlay.active')`); i++) { key(4); await sleep(700); } }
// Fakturaadresse: to tekstfelt + ett tallfelt
S.fak = async () => {
  await ev(`(function(){ var e = document.querySelector('[onclick*="openFakturaadressePopup"]'); e.scrollIntoView({block:'center'}); return 'ok'; })()`); await sleep(600);
  await act('åpne (trykk på feltet i skjemaet)', () => tap(`document.querySelector('[onclick*="openFakturaadressePopup"]')`), { allowJump: true, wait: 1800 });
  const bd = await ev(`(document.querySelector('.fakturaadresse-popup-backdrop.active')||{}).id`);
  await act('trykk Postnr (tall)', () => tap(`document.getElementById('fak-popup-postnr')`), { expectKbd: true });
  await act('trykk Gateadresse (bokstaver)', () => tap(`document.getElementById('fak-popup-gate')`), { expectKbd: true });
  await act('trykk Postnr igjen', () => tap(`document.getElementById('fak-popup-postnr')`), { expectKbd: true });
  await act('trykk Poststed', () => tap(`document.getElementById('fak-popup-poststed')`), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE(bd)), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Postnr (tastatur nede)', () => tap(`document.getElementById('fak-popup-postnr')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('✓ på tastaturet', () => key(66), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Gateadresse (tastatur nede)', () => tap(`document.getElementById('fak-popup-gate')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('skriv tekst', () => typeText('Testveien%s12'), { expectKbd: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk SAMME felt igjen', () => tap(`document.activeElement`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Poststed (tastatur nede)', () => tap(`document.getElementById('fak-popup-poststed')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker vinduet)', () => key(4), { expectClosed: true, allowJump: true });
};
// Velg prosjekt: søk i liste
S.proj = async () => {
  await ev(`(function(){ var e = document.querySelector('#view-form .proj-field'); e.scrollIntoView({block:'center'}); return 'ok'; })()`); await sleep(600);
  await act('åpne Velg prosjekt', () => tap(`document.querySelector('#view-form .proj-field')`), { allowJump: true, wait: 1800 });
  await act('trykk Søk prosjekt', () => tap(`document.getElementById('template-picker-search')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  for (const q of ['G', 'e', 'i', 'l', 'o', 'o']) await act('skriv «' + q + '»', () => typeText(q), { expectKbd: true, wait: 700 });
  await act('slett alt', async () => { for (let i = 0; i < 6; i++) key(67); }, { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE('template-picker-overlay')), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Søk igjen', () => tap(`document.getElementById('template-picker-search')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker vinduet)', () => key(4), { expectClosed: true, allowJump: true });
};
// Etasje og område: høyt vindu, felt langt nede
S.plan = async () => {
  await ev(`(function(){ var e = document.querySelector('#mobile-orders .mobile-order-card .mobile-plan-btn'); e.scrollIntoView({block:'center'}); return 'ok'; })()`); await sleep(600);
  await act('åpne Etasje og område', () => tap(`document.querySelector('#mobile-orders .mobile-order-card .mobile-plan-btn')`), { allowJump: true, wait: 1800 });
  await act('trykk Ny etasje', () => tap(`document.getElementById('plan-popup-new')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk Område', () => tap(`document.getElementById('plan-popup-omrade')`), { expectKbd: true });
  await act('skriv i Område', () => typeText('Rom%s2.14'), { expectKbd: true });
  await act('trykk Ny etasje', () => tap(`document.getElementById('plan-popup-new')`), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE('plan-popup')), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Område (tastatur nede)', () => tap(`document.getElementById('plan-popup-omrade')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker vinduet)', () => key(4), { expectClosed: true, allowJump: true });
};

const byText = (sel, re) => `[...document.querySelectorAll('${sel}')].filter(function(e){ return e.offsetParent && ${re}.test(e.textContent.trim()); }).pop()`;
const nth = (sel, i) => `[...document.querySelectorAll('${sel}')].filter(function(e){ return e.offsetParent; })[${i}]`;
// Rull med fingeren i et område (fra midten, dy px opp)
async function swipeIn(sel, dy) {
  const p = await ev(`(function(){var e=${sel}; var r=e.getBoundingClientRect(); return [Math.round(${+(process.env.SX||0)}+(r.left+r.width/2)*devicePixelRatio), Math.round(${SCREEN_Y}+(r.top+r.height/2-visualViewport.offsetTop)*devicePixelRatio)];})()`);
  adb('input', 'swipe', String(p[0]), String(p[1]), String(p[0]), String(p[1] - Math.round(dy * 3.5)), '300');
}
// Arbeidstid: tallfelt i en rulleliste + klokka (undervindu)
S.arb = async () => {
  await ev(`(function(){ var e = document.querySelector('.mobile-arbeidstid-btn'); e.scrollIntoView({block:'center'}); return 'ok'; })()`); await sleep(600);
  await act('åpne Arbeidstid', () => tap(`document.querySelector('.mobile-arbeidstid-btn')`), { allowJump: true, wait: 1800 });
  await act('trykk Mandag timer', () => tap(nth('#dag-timer-day-rows .dag-timer-modal-input', 0)), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('skriv 7,5', () => typeText('7,5'), { expectKbd: true });
  await act('trykk Torsdag timer', () => tap(nth('#dag-timer-day-rows .dag-timer-modal-input', 3)), { expectKbd: true });
  await act('rull i dagene (tastatur oppe)', () => swipeIn(`document.querySelector('#dag-timer-modal .dag-timer-modal-list')`, 120), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE('dag-timer-modal')), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Mandag (tastatur nede)', () => tap(nth('#dag-timer-day-rows .dag-timer-modal-input', 0)), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('åpne klokka ⏱', () => tap(`document.querySelector('#dag-timer-modal .dag-timer-name-btn')`), { allowJump: true, wait: 1800 });
  await act('trykk Lunsj', () => tap(`document.getElementById('tb-clock-lunch')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker klokka)', () => key(4), { allowJump: true });
  await act('tilbake (lukker Arbeidstid)', () => key(4), { allowJump: true, expectClosed: true, wait: 2000 });
};

// Nytt prosjekt (høyt vindu, felt langt ned) + Fakturaadresse som vindu i vindu
S.nyproj = async () => {
  await ev(`(function(){ var e=document.getElementById('proj-field-ordre'); e.scrollIntoView({block:'center'}); return 1; })()`); await sleep(400);
  await act('åpne Velg prosjekt', () => tap(`document.getElementById('proj-field-ordre')`), { allowJump: true, wait: 1800 });
  await act('trykk + Nytt prosjekt', () => tap(`document.querySelector('#template-picker-overlay [onclick*="newTemplateFromPicker"]')`), { allowJump: true, wait: 1800 });
  await act('trykk Prosjektnavn', () => tap(`document.getElementById('tpl-edit-prosjektnavn')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk Prosjektnr', () => tap(`document.getElementById('tpl-edit-prosjektnr')`), { expectKbd: true });
  await act('trykk Kundens ref (nederst)', () => tap(`document.getElementById('tpl-edit-kundensRef')`), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE('template-editor-overlay')), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Kundens ref (tastatur nede)', () => tap(`document.getElementById('tpl-edit-kundensRef')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Fakturaadresse (vindu i vindu)', () => tap(`[...document.querySelectorAll('#template-editor-overlay .fakturaadresse-display')].filter(function(e){return e.offsetParent})[0]`), { allowJump: true, wait: 1800 });
  await act('trykk Postnr', () => tap(`document.getElementById('fak-popup-postnr')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker Fakturaadresse)', () => key(4), { allowJump: true, wait: 1800 });
  await act('tilbake (lukker Nytt prosjekt)', () => key(4), { allowJump: true, wait: 1800 });
  await act('tilbake (lukker Velg prosjekt)', () => key(4), { allowJump: true, expectClosed: true, wait: 1800 });
};

// Materialvelger → Plater: produktvelgeren (to «Annen»-felt + plate-raden nederst), så Plater-vinduet
S.plater = async () => {
  const PP = 'kappe-product-picker-overlay';
  if (!await ev(`!!document.querySelector('#${PP}.active')`)) {
    if (!await ev(`!!document.querySelector('#picker-overlay.active')`)) {
      await ev(`(function(){ var e=document.querySelector('#view-form .mobile-add-mat-btn'); e.scrollIntoView({block:'center'}); return 1; })()`); await sleep(400);
      await tap(`document.querySelector('#view-form .mobile-add-mat-btn')`); await sleep(1800);
    }
    await act('trykk Plater (produktvelger)', () => tap(`[...document.querySelectorAll('#picker-overlay-list .picker-mat-row')].find(function(e){return /^Plater/.test(e.textContent.trim())})`), { allowJump: true, wait: 1800 });
  }
  await act('trykk Annen (produkt)', () => tap(`document.getElementById('kappe-picker-prod-q')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk Annen (dimensjon)', () => tap(`document.getElementById('kappe-picker-dim-q')`), { expectKbd: true });
  await act('trykk Ny plate (nederst)', () => tap(`document.getElementById('kappe-picker-plate-new')`), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE(PP)), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Ny plate (tastatur nede)', () => tap(`document.getElementById('kappe-picker-plate-new')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('skriv 1000x600', () => typeText('1000x600'), { expectKbd: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Annen (dimensjon, tastatur nede)', () => tap(`document.getElementById('kappe-picker-dim-q')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk Ny plate (fra talltastatur)', () => tap(`document.getElementById('kappe-picker-plate-new')`), { expectKbd: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
};

// Plater-vinduet (iso-kort): gruppenavn (tekst), Bredde/Sider/LM/Antall (tall), + Rad, Svinn, + m²
S.iso = async () => {
  const IC = 'iso-card-popup', last = (sel) => `[...document.querySelectorAll('#${IC} ${sel}')].filter(function(e){return e.offsetParent}).pop()`;
  const first = (sel) => `[...document.querySelectorAll('#${IC} ${sel}')].filter(function(e){return e.offsetParent})[0]`;
  await ev(`(function(){ var e=document.querySelector('#view-form .mobile-add-mat-btn'); e.scrollIntoView({block:'center'}); return 1; })()`); await sleep(400);
  await tap(`document.querySelector('#view-form .mobile-add-mat-btn')`); await sleep(1800);
  await tap(`[...document.querySelectorAll('#picker-overlay-list .picker-mat-row')].find(function(e){return /^Plater/.test(e.textContent.trim())})`); await sleep(1800);
  await tap(`[...document.querySelectorAll('#kappe-product-picker-overlay .kappe-product-picker-row')].find(function(e){return e.offsetParent && /^Fireprotect/.test(e.textContent.trim())})`); await sleep(700);
  await tap(`[...document.querySelectorAll('#kappe-picker-inline .kappe-product-picker-row')].find(function(e){return e.offsetParent && /^25/.test(e.textContent.trim())})`); await sleep(700);
  await act('Velg (åpner Plater-vinduet)', () => tap(`document.querySelector('#kappe-product-picker-overlay .spec-popup-confirm')`), { allowJump: true, wait: 1800 });
  await act('trykk gruppenavn', () => tap(first('.iso-group-name-box')), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk Bredde (tall)', () => tap(first('.isc-bredde')), { expectKbd: true });
  await act('skriv 600', () => typeText('600'), { expectKbd: true });
  await act('trykk LM (desimal)', () => tap(first('.isc-len-lm')), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE(IC)), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Antall (tastatur nede)', () => tap(first('.isc-len-antall')), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk + Rad (tastatur oppe)', () => tap(first('.kappe-add-kapp-btn')), { allowJump: true });
  await act('trykk Svinn (nederst)', () => tap(first('.isc-svinn')), { expectKbd: true, allowJump: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk + m² (tastatur nede)', () => tap(`[...document.querySelectorAll('#${IC} .kappe-add-kapp-btn')].filter(function(e){return e.offsetParent && /m²/.test(e.textContent)})[0]`), { allowJump: true, edgeJumps: true });
  await act('trykk siste tallfelt', () => tap(last('input[inputmode]')), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
};

// Materialvelger → «+ Nytt materiale» (fokus i Navn ved åpning), Enhet | Størrelser, Type-lista
S.matny = async () => {
  const MP = 'mat-prod-popup';
  await ev(`(function(){ var e=document.querySelector('#view-form .mobile-add-mat-btn'); e.scrollIntoView({block:'center'}); return 1; })()`); await sleep(400);
  await tap(`document.querySelector('#view-form .mobile-add-mat-btn')`); await sleep(1800);
  await ev(`(function(){ var l=document.getElementById('picker-overlay-list'); l.scrollTop = l.scrollHeight; return 1; })()`); await sleep(500);
  await act('+ Nytt materiale (fokus i Navn)', () => tap(`document.querySelector('#picker-overlay .picker-newmat-btn')`), { expectKbd: true, allowJump: true, edgeJumps: true, wait: 1800 });
  const inputs = await ev(`JSON.stringify([...document.querySelectorAll('#${MP} input')].filter(function(e){return e.offsetParent}).map(function(e){return e.id||e.className.split(' ')[0]}))`);
  console.log('   felt i vinduet: ' + inputs);
  const nth = (i) => `[...document.querySelectorAll('#${MP} input')].filter(function(e){return e.offsetParent})[${i}]`;
  await act('skriv Testmat', () => typeText('Testmat'), { expectKbd: true });
  await act('trykk Enhet', () => tap(nth(1)), { expectKbd: true });
  await act('trykk Størrelser', () => tap(nth(2)), { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE(MP)), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Størrelser (tastatur nede)', () => tap(nth(2)), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('trykk Type (liste, tastatur oppe)', () => tap(`document.getElementById('mat-prod-type-btn')`), { allowJump: true, wait: 1800, expectClosed: true });
  console.log('   liste åpen: ' + await ev(`!!document.querySelector('.mat-type-backdrop:not([data-closing])') + ' / tastatur ' + Math.round(visualViewport.height)`));
  await act('tilbake (lukker lista)', () => key(4), { allowJump: true, wait: 1800 });
  await act('trykk Navn', () => tap(nth(0)), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
};

// Timebok-dag: prosjektvinduet (søk) + tekstfelt på siden
S.tb = async () => {
  if (!await ev(`/^#timebok\\/\\d/.test(location.hash)`)) { await ev(`(window.__testNav=1, location.hash='#timebok', 1)`); await sleep(1500); await ev(`(timebokOpenDay(new Date().toISOString().slice(0,10)), 1)`); await sleep(1500); }
  await act('åpne Velg prosjekt (Timebok)', () => tap(`document.querySelector('#timebok-view .timebok-project-select')`), { allowJump: true, wait: 1800 });
  await act('trykk Søk prosjekt', () => tap(`document.getElementById('timebok-project-search')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  for (const q of ['G', 'e', 'i', 'x']) await act('skriv «' + q + '»', () => typeText(q), { expectKbd: true, wait: 700 });
  await act('slett alt', async () => { for (let i = 0; i < 4; i++) key(67); }, { expectKbd: true });
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE('timebok-project-popup')), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Søk igjen', () => tap(`document.getElementById('timebok-project-search')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk et prosjekt (velger)', () => tap(`document.querySelector('#timebok-project-popup .timebok-proj-pick')`), { expectClosed: true, allowJump: true, wait: 1800 });
  await ev(`(function(){ var e=[...document.querySelectorAll('#timebok-view [onclick*="openTimebokClock"]')].filter(function(x){return x.offsetParent})[0]; e.scrollIntoView({block:'center'}); return 1; })()`); await sleep(600);
  await act('åpne klokka (Timebok)', () => tap(`[...document.querySelectorAll('#timebok-view [onclick*="openTimebokClock"]')].filter(function(x){return x.offsetParent})[0]`), { allowJump: true, wait: 1800 });
  const ids = await ev(`JSON.stringify([...document.querySelectorAll('.spec-popup-backdrop.active input, .confirm-modal.active input')].filter(function(e){return e.offsetParent}).map(function(e){return e.id+':'+(e.getAttribute('inputmode')||e.type)}))`);
  console.log('   felt: ' + ids);
  await act('trykk Lunsj', () => tap(`document.getElementById('tb-clock-lunch')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('skriv 30', () => typeText('30'), { expectKbd: true });
  const clk = await ev(`(document.getElementById('tb-clock-lunch').closest('.spec-popup-backdrop, .confirm-modal')||{}).id`);
  await act('trykk utenfor (tittelen)', () => tap(OUTSIDE(clk)), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('trykk Lunsj (tastatur nede)', () => tap(`document.getElementById('tb-clock-lunch')`), { expectKbd: true, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker tastaturet)', () => key(4), { expectKbd: false, allowJump: true, edgeJumps: true });
  await act('tilbake (lukker klokka)', () => key(4), { expectClosed: true, allowJump: true });
  console.log('   etter tilbake: ' + await ev('location.hash'));
};

(async () => {
  await connect();
  await ev(REC);
  const which = process.argv.slice(2);
  for (const w of which) { console.log('\n=== ' + w); try { await reset(); await S[w](); } catch (e) { console.log('FEIL i scenario: ' + e.message); } }
  const bad = results.filter(r => r.issues.length);
  console.log('\n' + results.length + ' handlinger, ' + bad.length + ' med funn');
  require('fs').writeFileSync(require('os').tmpdir() + '/phonetest-' + which.join('-') + '.json', JSON.stringify(results));
  ws.close();
})();
