// Skjermstrøm fra WebView (bildene som faktisk tegnes) under en handling.
// Bruk: node cast.js <navn> <steg...>  steg: tap:<uttrykk> | key:<kode> | sleep:<ms> | ev:<uttrykk>
const { execFileSync } = require('child_process'); const fs = require('fs');
const ADB = process.env.HOME + '/opt/android-sdk/platform-tools/adb', DEV = process.env.DEV || '192.168.50.191:37363', SY = +(process.env.SY || 139);
(async () => {
  const list = await (await fetch('http://localhost:9222/json')).json();
  const ws = new WebSocket(list[0].webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pend = {}; const frames = [];
  ws.onmessage = m => { const d = JSON.parse(m.data);
    if (d.method === 'Page.screencastFrame') { frames.push({ t: d.params.metadata.timestamp, data: d.params.data, m: d.params.metadata });
      ws.send(JSON.stringify({ id: ++id, method: 'Page.screencastFrameAck', params: { sessionId: d.params.sessionId } })); return; }
    if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  const call = (method, params) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async expr => { const d = await call('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return d.result && d.result.result && d.result.result.value; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const name = process.argv[2], steps = process.argv.slice(3);
  await call('Page.enable');
  for (const s of steps.filter(s => s.startsWith('prep:'))) { await ev(s.slice(5)); await sleep(500); }
  await call('Page.startScreencast', { format: 'jpeg', quality: 40, maxWidth: 177, maxHeight: 376, everyNthFrame: 1 });
  await sleep(500); const tAct = Date.now() / 1000;
  for (const s of steps.filter(s => !s.startsWith('prep:'))) {
    const [k, ...v] = s.split(':'); const a = v.join(':');
    if (k === 'tap') { const p = await ev(`(function(){var e=${a}; var r=e.getBoundingClientRect(); return [Math.round((r.left+r.width/2)*devicePixelRatio), Math.round(${SY}+(r.top+r.height/2-visualViewport.offsetTop)*devicePixelRatio)];})()`); execFileSync(ADB, ['-s', DEV, 'shell', 'input', 'tap', String(p[0]), String(p[1])]); }
    else if (k === 'key') execFileSync(ADB, ['-s', DEV, 'shell', 'input', 'keyevent', a]);
    else if (k === 'sleep') await sleep(+a); else if (k === 'ev') await ev(a);
  }
  await sleep(+(process.env.T || 1200));
  await call('Page.stopScreencast');
  fs.mkdirSync(require('os').tmpdir() + '/cast-' + name, { recursive: true });
  frames.forEach((f, i) => fs.writeFileSync(require('os').tmpdir() + '/cast-' + name + '/' + String(i).padStart(3, '0') + '.jpg', Buffer.from(f.data, 'base64')));
  fs.writeFileSync(require('os').tmpdir() + '/cast-' + name + '/times.json', JSON.stringify(frames.map(f => Math.round((f.t - tAct) * 1000)))); fs.writeFileSync(require('os').tmpdir() + '/cast-' + name + '/meta.json', JSON.stringify(frames.map(f => f.m)));
  console.log(name + ': ' + frames.length + ' bilder, tider (ms etter handling): ' + frames.map(f => Math.round((f.t - tAct) * 1000)).join(' '));
  process.exit(0);
})();
