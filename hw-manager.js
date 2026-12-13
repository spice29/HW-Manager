(() => {
  if (window.__hwc) { clearInterval(window.__hwc.iv); document.querySelectorAll('.hwc-root').forEach(n => n.remove()); }
  const S = { iv: null, busy: false, fails: 0, cur: null, mode: '00' };
  window.__hwc = S;

  const xml = (k, t) => { const m = t && t.match(new RegExp('<' + k + '>([^<]*)</' + k + '>')); return m ? m[1] : undefined; };
  const get = u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  const $ = id => document.getElementById(id);
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v == null ? '-' : v; };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  function msg(text, color) {
    const t = $('t');
    if (!text) { t.style.display = 'none'; return; }
    t.textContent = text; t.style.background = color || '#888'; t.style.display = 'block';
  }

  function ftb() {
    document.querySelectorAll('.color_background_blue').forEach(e => e.style.backgroundColor = '#456');
    document.querySelectorAll('.headcontainer').forEach(e => e.style.display = 'none');
    const box = document.createElement('div');
    box.className = 'hwc-root';
    box.innerHTML = '<p style="text-align: center;"><span style="color: #0000ff;"><strong>HW Manager</strong> <strong>v1.1</strong></span> Edited by <a href="https://twitter.com/remix_ksa">@REMiX_KSA</a></p>' +
      '<style>#rsrq,#nrrsrq,#rsrp,#nrrsrp,#rssi,#enbid,#sinr,#nrsinr,#cell_id,#band,#allowed,#a1,#a2,#pci{color:#b00;font-weight:bold}' +
      '.hwc-root .f{float:left;border:1px solid #bbb;border-radius:5px;padding:10px;line-height:2em;margin:5px}' +
      '.hwc-root .f ul{margin:0;padding:0}.hwc-root .f ul li{display:inline;margin-right:10px}' +
      '#mode{margin-right:0!important;font-weight:bold}#enbid{font-weight:bold;text-decoration:underline}' +
      '.hwc-root .p{border-bottom:1px solid #ccc;width:auto;height:20px}' +
      '.hwc-root .v{height:20px;border-right:1px solid #ccc;padding-left:20px;width:0;white-space:nowrap;overflow:visible;transition:width .6s,background-color .6s}' +
      '#t{color:white;background-color:#888;margin:10px;padding:25px;border-radius:10px;display:none;text-align:center;font-weight:bolder}</style>' +
      '<div class="p e5"><div class="v" id="nrrsrpb"></div></div>' +
      '<div class="p e5"><div class="v" id="nrrsrqb"></div></div>' +
      '<div class="p e5"><div class="v" id="nrsinrb"></div></div>' +
      '<div class="p"><div class="v" id="rsrpb"></div></div>' +
      '<div class="p"><div class="v" id="rsrqb"></div></div>' +
      '<div class="p"><div class="v" id="sinrb"></div></div>' +
      '<div style="display:block;overflow:auto;">' +
      '<div id="t"></div>' +
      '<div class="f"><ul>' +
      '<li><a id="chg" style="font-weight:bolder;background-color:#448;color:white;padding:10px;border-radius:10px;cursor:pointer">CHANGE BAND</a></li>' +
      '<li><a id="auto" style="font-weight:bolder;background-color:#686;color:white;padding:10px;border-radius:10px;cursor:pointer">AUTO</a></li>' +
      '<li><label>Force 4G</label><input id="force4g" type="checkbox"></li>' +
      '</ul></div>' +
      '<div class="f"><ul><li>4G RSRP:<span id="rsrp"></span></li><li>RSRQ:<span id="rsrq"></span></li><li>RSSI:<span id="rssi"></span></li><li>SINR:<span id="sinr"></span></li><li>Ant:<span id="a1"></span>/<span id="a2"></span></li></ul></div>' +
      '<div class="f e5"><ul><li>5G: RSRP:<span id="nrrsrp"></span></li><li>RSRQ:<span id="nrrsrq"></span></li><li>SINR:<span id="nrsinr"></span></li></ul></div>' +
      '<div class="f"><ul><li>ENB ID:<a id="lteitaly" target="_blank" href="#"><span id="enbid">#</span></a></li><li>CELL ID:<span id="cell_id">#</span></li><li>PCI:<span id="pci">-</span></li>' +
      '<li>MAIN: <span id="band"></span>(<span id="dlbandwidth"></span>/<span id="ulbandwidth"></span>) <span id="mode"></span></li><li>ALLOWED: <span id="allowed"></span></li></ul></div>' +
      '</div>';
    document.body.prepend(box);
  }

  function setgraph(id, raw, min, max) {
    const e = $(id + 'b'); if (!e) return;
    const r = parseFloat(String(raw || '').replace(/dBm|dB/g, ''));
    if (isNaN(r)) { e.style.width = '0'; e.textContent = ''; return; }
    const x = Math.max(0, Math.min(100, (r - min) / (max - min) * 100));
    e.style.width = x + '%';
    e.textContent = (id.startsWith('nr') ? '5G - ' + id.slice(2) : '4G - ' + id) + ' : ' + raw;
    if (x < 50) { e.style.backgroundColor = 'yellow'; e.style.color = 'black'; }
    else { e.style.backgroundColor = x > 85 ? 'orange' : 'green'; e.style.color = 'white'; }
  }

  function bandsText(hex) {
    if (!hex) return '-';
    let m; try { m = BigInt('0x' + hex); } catch (e) { return hex; }
    const out = [];
    for (let i = 0n; i < 64n; i++) if (m & (1n << i)) out.push('B' + (i + 1n));
    if (m >= 0x7FFFFFFFFFFFFFFFn || out.length >= 10) return 'AUTO (' + (m >= 0x7FFFFFFFFFFFFFFFn ? 'ALL' : out.length) + ')';
    return out.join('+');
  }

  async function currentBand() {
    if (S.busy) return;
    try {
      const n = await get('/api/device/signal');
      if (xml('code', n)) throw new Error('session');
      ['nrrsrq', 'nrrsrp', 'nrsinr', 'rssi', 'rsrp', 'rsrq', 'sinr', 'dlbandwidth', 'ulbandwidth', 'cell_id', 'pci'].forEach(k => set(k, xml(k, n)));
      const band = xml('band', n); set('band', band ? 'B' + band : '-');
      const nr = xml('nrrsrp', n) !== undefined && xml('nrrsrp', n) !== '';
      document.querySelectorAll('.hwc-root .e5').forEach(e => e.style.display = nr ? '' : 'none');
      if (nr) { setgraph('nrrsrp', xml('nrrsrp', n), -130, -70); setgraph('nrrsrq', xml('nrrsrq', n), -16, -3); setgraph('nrsinr', xml('nrsinr', n), -5, 30); }
      setgraph('rsrp', xml('rsrp', n), -130, -70); setgraph('rsrq', xml('rsrq', n), -16, -3); setgraph('sinr', xml('sinr', n), -5, 30);
      const cid = parseInt(xml('cell_id', n));
      if (!isNaN(cid)) {
        set('enbid', String(Math.floor(cid / 256)));
        const plmn = S.plmn || '';
        $('lteitaly').href = 'https://www.cellmapper.net/map?MCC=' + plmn.slice(0, 3) + '&MNC=' + plmn.slice(3) + '&type=LTE';
      }
      S.fails = 0;
      if (!S.msgKeep || Date.now() > S.msgKeep) msg('');
    } catch (e) {
      S.fails++;
      if (S.fails === 3) msg('⚠️ Communication Error — انقطع الاتصال أو انتهت الجلسة. سجّل دخول وشغّل الأداة مرة ثانية', '#a33');
    }
  }

  async function slowInfo() {
    try {
      const n = await get('/api/net/net-mode');
      S.cur = xml('LTEBand', n); S.mode = xml('NetworkMode', n) || '00';
      set('allowed', bandsText(S.cur));
      $('force4g').checked = S.mode === '03';
    } catch (e) {}
    try {
      const n = await get('/api/monitoring/status');
      const t = xml('CurrentNetworkTypeEx', n);
      const m = $('mode');
      if (t === '1011') { m.textContent = '4G+'; m.style.color = 'red'; } else { m.textContent = '-'; m.style.color = '#aaa'; }
    } catch (e) {}
    try {
      const n = await get('/api/device/antenna_type');
      set('a1', xml('antenna1type', n) === '1' ? 'EXT' : 'INT');
      set('a2', xml('antenna2type', n) === '1' ? 'EXT' : 'INT');
    } catch (e) {}
    try { S.plmn = xml('Numeric', await get('/api/net/current-plmn')); } catch (e) {}
  }

  async function token() {
    try {
      const h = await get('/html/home.html');
      const all = h.match(/name="csrf_token" content="([^"]+)"/g);
      if (all) return all.pop().match(/content="([^"]+)"/)[1];
    } catch (e) {}
    return xml('TokInfo', await get('/api/webserver/SesTokInfo'));
  }

  async function lock(mask) {
    const cur = await get('/api/net/net-mode');
    let mode = xml('NetworkMode', cur) || '00';
    if ($('force4g').checked) mode = '03'; else if (mode === '03') mode = '00';
    const nb = xml('NetworkBand', cur) || '3FFFFFFF';
    const r = await fetch('/api/net/net-mode', {
      method: 'POST', credentials: 'same-origin',
      headers: { '__RequestVerificationToken': await token(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: '<?xml version="1.0" encoding="UTF-8"?><request><NetworkMode>' + mode + '</NetworkMode><NetworkBand>' + nb + '</NetworkBand><LTEBand>' + mask + '</LTEBand></request>'
    }).then(r => r.text());
    if (!/<response>\s*OK\s*<\/response>/i.test(r)) throw new Error(xml('code', r) || r.slice(0, 100));
  }

  const ERR = { '100002': 'هالنسخة من الـfirmware ما تدعم هالأمر', '100003': 'ما عندك صلاحية — سجّل دخول', '125002': 'الجلسة انتهت — سجّل دخول', '125003': 'مشكلة توكن — حدّث الصفحة وجرّب' };

  async function ltebandselection(input) {
    if (input == null) {
      input = prompt('Please input LTE bands number, separated by + char (example 1+3+20).\nPut m after the main band (example 3m+1).\nIf you want to use every supported bands, write AUTO.\n\nالحالي: ' + bandsText(S.cur), 'AUTO');
    }
    if (input == null || !String(input).trim()) return;
    input = String(input).trim().toUpperCase();
    let mask, list = [], main = null;
    if (input === 'AUTO') mask = '7FFFFFFFFFFFFFFF';
    else {
      for (const p of input.split('+').map(s => s.trim()).filter(Boolean)) {
        const n = parseInt(p.replace('M', ''));
        if (isNaN(n) || n < 1 || n > 64) { msg('❌ رقم باند غير صحيح: ' + p, '#a33'); S.msgKeep = Date.now() + 5000; return; }
        if (p.includes('M')) main = n;
        list.push(n);
      }
      mask = list.reduce((m, b) => m | (1n << BigInt(b - 1)), 0n).toString(16).toUpperCase();
    }
    S.busy = true; S.msgKeep = Date.now() + 60000;
    try {
      if (main && list.length > 1) {
        msg('! PLEASE WAIT ! — B' + main + ' أول');
        await lock((1n << BigInt(main - 1)).toString(16).toUpperCase());
        await wait(2000);
      }
      msg('! PLEASE WAIT !');
      await lock(mask);
      set('band', 'OK'); $('band').style.color = 'green';
      msg('✅ OK: ' + (input === 'AUTO' ? 'AUTO' : list.map(b => 'B' + b).join('+')) + ($('force4g').checked ? ' · Force 4G' : ''), '#2a7a3a');
      S.msgKeep = Date.now() + 4000;
      await wait(1500); await slowInfo();
    } catch (e) {
      msg('❌ ' + (ERR[e.message] || ('Error: ' + e.message)), '#a33'); S.msgKeep = Date.now() + 8000;
    } finally { S.busy = false; $('band').style.color = ''; }
  }

  ftb();
  $('chg').onclick = () => ltebandselection();
  $('auto').onclick = () => ltebandselection('AUTO');
  console.log('Code by Miononno – Edited by @REMiX_KSA - v1.1 (fixed)');
  slowInfo().then(currentBand);
  let k = 0;
  S.iv = setInterval(() => { currentBand(); if (++k % 6 === 0 && !S.busy) slowInfo(); }, 2500);
})();
