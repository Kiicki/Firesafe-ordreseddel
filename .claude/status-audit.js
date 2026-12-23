// Statusrevisjon: hver statusendring (i skjemaet og fra lista) for alle skjematyper → lista, søk i hver fane,
// lokal cache, Firebase (server) og etter at lytterne har svart. Melder FEIL ved avvik.
const { chromium } = require(require('child_process').execSync('ls -d ~/.npm/_npx/*/node_modules/playwright | head -1', {shell:'/bin/bash'}).toString().trim());
let fails = 0;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell' });
  const ctx = await b.newContext({ viewport: { width: 354, height: 752 } });
  await ctx.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', nativePromise: () => Promise.reject(new Error('stub')), Plugins: {} }; });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  p.on('console', m => { if (m.type() === 'error' && !/stub|Filer|favicon|status bar|statusBar/i.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.goto('http://localhost:8080/index.html'); await p.waitForTimeout(9000);
  const W = ms => p.waitForTimeout(ms);
  const okModal = async () => { await W(300); await p.evaluate(() => { const m = document.querySelector('#confirm-modal.active'); if (m) document.getElementById('confirm-btn-ok').click(); }); await W(300); };
  const CFG = {
    own: { list: 'saved-list', search: 'saved-search', keys: ['firesafe_ordresedler', 'firesafe_arkiv'], cols: ['forms', 'archive'], term: f => f.ordreseddelNr },
    kappe: { list: 'kappe-list', search: 'kappe-search', cols: ['kappeforms', 'kappeArchive'], term: f => f.prosjektnr },
    service: { cols: ['serviceforms', 'serviceArchive'] },
    kvittering: { list: 'kvittering-list', search: 'kvittering-search', cols: ['kvitteringer', 'kvitteringArchive'], term: f => f.prosjektnr || f.butikk },
  };
  const check = async (kind, id, exp, label, searchTerm) => {
    const c = CFG[kind];
    const r = await p.evaluate(async ({ kind, id, c, searchTerm }) => {
      const out = {};
      const keys = kind === 'own' ? [STORAGE_KEY, ARCHIVE_KEY] : kind === 'kappe' ? [KAPPE_STORAGE_KEY, KAPPE_ARCHIVE_KEY] : kind === 'service' ? [SERVICE_STORAGE_KEY, SERVICE_ARCHIVE_KEY] : [KVITTERING_STORAGE_KEY, KVITTERING_ARCHIVE_KEY];
      const inK = keys.map(k => (safeParseJSON(k, []).find(f => f && f.id === id) || null));
      out.cache = inK[0] && inK[1] ? 'BEGGE' : inK[1] ? 'sendt' : inK[0] ? (inK[0].status === 'ferdig' ? 'ferdig' : 'lagret') : 'mangler';
      const ref = db.collection('users').doc(currentUser.uid);
      const ds = await Promise.all(c.cols.map(col => ref.collection(col).doc(id).get({ source: 'server' }).catch(e => null)));
      const ex = ds.map(d => d && d.exists);
      out.fb = ex[0] && ex[1] ? 'BEGGE' : ex[1] ? 'sendt' : ex[0] ? ((ds[0].data().status === 'ferdig') ? 'ferdig' : 'lagret') : 'mangler';
      const home = kind === 'own' ? 'own' : kind === 'kappe' ? 'kappe' : kind === 'service' ? 'servicebil' : null;
      if (home) {   // Hjem-telleren = Lagret + Ferdig på serveren (Lukket telles aldri)
        const dr = (await ref.collection(c.cols[0]).get({ source: 'server' })).docs, fe = dr.filter(d => d.data().status === 'ferdig').length;
        const el = document.getElementById('home-count-' + home), la = dr.length - fe;
        out.hjemVent = [la ? la + ' lagret' : '', fe ? fe + ' ferdig' : ''].filter(Boolean).join(' · ') || t(el.getAttribute('data-desc-key'));
        _homeRenderCounts(); if (dr.length >= 50) await new Promise(r => setTimeout(r, 4000));
        out.hjem = el.textContent;
      }
      if (kind === 'service') {
        const cards = [...document.querySelectorAll('#bil-history-list .bil-card-uttak[data-form-idx]')].filter(el => { const f = (window.loadedServiceForms || [])[+el.getAttribute('data-form-idx')]; return f && f.id === id; });
        out.rader = cards.length;
        out.liste = cards.map(el => { const d = el.querySelector('.status-dot'); return d ? (d.classList.contains('s-sent') ? 'sendt' : d.classList.contains('s-ferdig') ? 'ferdig' : 'lagret') : '?'; }).join(',');
        return out;
      }
      const l = document.getElementById(c.list);
      const rows = [...l.querySelectorAll('.saved-item')].filter(e => e._formData && e._formData.id === id);
      out.rader = rows.length;
      out.liste = rows.map(e => (e.closest('.list-group') || {}).getAttribute ? e.closest('.list-group').getAttribute('data-group') : '?').join(',');
      // søk i hver fane: hvor er skjemaet synlig?
      const box = document.getElementById(c.search);
      const tabs = [...l.querySelectorAll(':scope > .list-status-seg .tb-seg-btn')];
      const tabKey = b => (b.getAttribute('onclick').match(/'(\w+)'\)/) || [])[1];
      const orig = tabs.find(b => b.classList.contains('active'));
      box.value = searchTerm; filterList(c.list, c.search);
      await new Promise(r => setTimeout(r, 1800));
      const seen = [];
      for (const b of [...l.querySelectorAll(':scope > .list-status-seg .tb-seg-btn')]) {
        b.click();
        const vis = [...l.querySelectorAll('.saved-item')].filter(e => e._formData && e._formData.id === id && e.offsetParent);
        if (vis.length) seen.push(tabKey(b) + (vis.length > 1 ? 'x' + vis.length : ''));
      }
      out.sok = seen.join(',');
      box.value = ''; filterList(c.list, c.search);
      await new Promise(r => setTimeout(r, 400));
      const t0 = [...l.querySelectorAll(':scope > .list-status-seg .tb-seg-btn')].find(b => orig && tabKey(b) === tabKey(orig)); if (t0) t0.click();
      return out;
    }, { kind, id, c: { list: c.list, search: c.search, cols: c.cols }, searchTerm: searchTerm || "" });
    const want = { cache: exp, fb: exp, liste: exp, rader: 1 };
    if (r.hjemVent) want.hjem = r.hjemVent;
    if (kind !== 'service') want.sok = exp === 'lagret' ? 'alle,lagret' : exp === 'ferdig' ? 'alle,ferdig' : 'alle,sendt';
    if (kind === 'kvittering' && exp === 'lagret') want.sok = 'alle,lagret';
    const bad = Object.keys(want).filter(k => String(r[k]) !== String(want[k]));
    if (bad.length) fails++;
    console.log((bad.length ? '  FEIL ' : '  ok   ') + label.padEnd(44) + ' forventet ' + exp.padEnd(6) + JSON.stringify(r) + (bad.length ? '  ← ' + bad.join(',') : ''));
  };
  const both = async (kind, id, exp, label, term) => {
    const tab = kind === 'own' ? 'own' : kind === 'service' ? 'servicebil' : kind;
    await p.evaluate(tab => showSavedForms(tab), tab); await W(1500);
    await check(kind, id, exp, label + ' (straks)', term);
    await W(5000);
    await check(kind, id, exp, label + ' (etter synk)', term);
  };
  const find = (kind, id) => p.evaluate(({ kind, id }) => {
    const keys = kind === 'own' ? [STORAGE_KEY, ARCHIVE_KEY] : kind === 'kappe' ? [KAPPE_STORAGE_KEY, KAPPE_ARCHIVE_KEY] : kind === 'service' ? [SERVICE_STORAGE_KEY, SERVICE_ARCHIVE_KEY] : [KVITTERING_STORAGE_KEY, KVITTERING_ARCHIVE_KEY];
    const a = safeParseJSON(keys[0], []).find(f => f.id === id); if (a) return Object.assign({}, a, { _isSent: false });
    const s = safeParseJSON(keys[1], []).find(f => f.id === id); return s ? Object.assign({}, s, { _isSent: true }) : null;
  }, { kind, id });
  const listSet = async (kind, id, target) => {
    const tab = kind === 'service' ? 'service' : kind;
    await p.evaluate(({ kind, tab, id, target }) => {
      const keys = kind === 'own' ? [STORAGE_KEY, ARCHIVE_KEY] : kind === 'kappe' ? [KAPPE_STORAGE_KEY, KAPPE_ARCHIVE_KEY] : kind === 'service' ? [SERVICE_STORAGE_KEY, SERVICE_ARCHIVE_KEY] : [KVITTERING_STORAGE_KEY, KVITTERING_ARCHIVE_KEY];
      let f = safeParseJSON(keys[0], []).find(f => f.id === id); if (f) f._isSent = false; else { f = safeParseJSON(keys[1], []).find(f => f.id === id); f._isSent = true; }
      _fsListSetStatus([f], tab, target);
    }, { kind, tab, id, target });
    await okModal(); await W(800);
  };
  const doForm = async (kind, id, action) => {
    const f = await find(kind, id);
    await p.evaluate(({ kind, f }) => { (kind === 'own' ? loadFormDirect : kind === 'kappe' ? loadKappeFormDirect : loadServiceFormDirect)(f); }, { kind, f });
    await W(1500);
    const res = await p.evaluate(({ kind, action }) => {
      const k = kind;
      if (action === 'ferdig') _fsFerdig(k);
      else if (action === 'lukk') (k === 'own' ? markCurrentFormAsSent : k === 'kappe' ? markKappeAsSent : markServiceAsSent)();
      else if (action === 'gjenapne') _fsReopenClosed(k);
      else if (action === 'rediger') _fsReopen(k);
      return _fsCurStatus(k);
    }, { kind, action });
    await okModal(); await W(1500);
    return p.evaluate(k => _fsCurStatus(k), kind);
  };
  const pick = (kind, pred) => p.evaluate(({ kind, pred }) => {
    const keys = kind === 'own' ? [STORAGE_KEY, ARCHIVE_KEY] : kind === 'kappe' ? [KAPPE_STORAGE_KEY, KAPPE_ARCHIVE_KEY] : kind === 'service' ? [SERVICE_STORAGE_KEY, SERVICE_ARCHIVE_KEY] : [KVITTERING_STORAGE_KEY, KVITTERING_ARCHIVE_KEY];
    const tab = kind === 'service' ? 'service' : kind;
    const a = safeParseJSON(keys[0], []).map(f => Object.assign({}, f, { _isSent: false })), s = safeParseJSON(keys[1], []).map(f => Object.assign({}, f, { _isSent: true }));
    const all = a.concat(s).filter(f => f.id);
    const okF = all.filter(f => !_fsMissingInData || !(_fsMissingInData(f, tab) || []).length);
    const want = pred === 'lagret' ? f => !f._isSent && f.status !== 'ferdig' : pred === 'sendt' ? f => f._isSent : f => true;
    const f = okF.find(want) || all.find(want);
    return f ? { id: f.id, nr: f.ordreseddelNr, pnr: f.prosjektnr, butikk: f.butikk, st: _formStatusOf(f), mangler: (_fsMissingInData(f, tab) || []).length } : null;
  }, { kind, pred });

  for (const kind of ['own', 'kappe', 'service', 'kvittering']) {
    const tab = kind === 'own' ? 'own' : kind === 'service' ? 'servicebil' : kind;
    await p.evaluate(tab => showSavedForms(tab), tab); await W(3000);
    let f = (await pick(kind, 'lagret')) || (await pick(kind, 'sendt'));
    if (!f) { console.log('== ' + kind + ': ingen skjemaer i testdatabasen'); continue; }
    const term = kind === 'own' ? f.nr : kind === 'kvittering' ? (f.pnr || f.butikk || '') : f.pnr;
    console.log('== ' + kind + ' skjema ' + f.id + ' (' + (f.nr || f.pnr || f.butikk) + '), start ' + f.st + ', mangler felt: ' + f.mangler);
    // Søk FØR endringene (som brukeren gjorde) — søkekopien skal aldri vise gammel status.
    if (CFG[kind].search) { await p.fill('#' + CFG[kind].search, term); await W(1500); }
    if (f.st === 'sendt') { await listSet(kind, f.id, 'lagret'); await both(kind, f.id, 'lagret', 'lista: Lukket → Lagret', term); }
    if (kind === 'kvittering') {
      await listSet(kind, f.id, 'sendt'); await both(kind, f.id, 'sendt', 'lista: Lagret → Lukket', term);
      await listSet(kind, f.id, 'lagret'); await both(kind, f.id, 'lagret', 'lista: Lukket → Lagret', term);
      continue;
    }
    // I SKJEMAET
    let st = await doForm(kind, f.id, 'ferdig'); await both(kind, f.id, st === 'ferdig' ? 'ferdig' : 'lagret', 'skjema: Ferdig (status i skjema: ' + st + ')', term);
    if (st !== 'ferdig') { await listSet(kind, f.id, 'ferdig'); await both(kind, f.id, 'ferdig', 'lista: Lagret → Ferdig (reserve)', term); }
    st = await doForm(kind, f.id, 'rediger'); await both(kind, f.id, 'lagret', 'skjema: Rediger (Ferdig → Lagret)', term);
    await listSet(kind, f.id, 'ferdig'); await both(kind, f.id, 'ferdig', 'lista: Lagret → Ferdig', term);
    st = await doForm(kind, f.id, 'lukk'); await both(kind, f.id, 'sendt', 'skjema: Merk lukket', term);
    st = await doForm(kind, f.id, 'gjenapne'); await both(kind, f.id, 'lagret', 'skjema: Gjenåpne (Lukket → Lagret)', term);
    await listSet(kind, f.id, 'ferdig'); await both(kind, f.id, 'ferdig', 'lista: Lagret → Ferdig', term);
    await listSet(kind, f.id, 'sendt'); await both(kind, f.id, 'sendt', 'lista: Ferdig → Lukket', term);
    await listSet(kind, f.id, 'lagret'); await both(kind, f.id, 'lagret', 'lista: Lukket → Lagret', term);
    await listSet(kind, f.id, 'sendt').catch(() => {}); // sendt krever ferdig → skal IKKE endre
    await both(kind, f.id, 'lagret', 'lista: Lagret → Lukket (skal stoppes)', term);
  }
  console.log(fails ? 'FEIL: ' + fails : 'ALT RIKTIG');
  console.log('sidefeil:', errs.length ? errs : 'ingen');
  await b.close();
})();
