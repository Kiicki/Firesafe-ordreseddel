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

module.exports = { connect, ev, adb, sleep, tap, key, typeText, REC };
