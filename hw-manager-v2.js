(() => {
  if (window.__arhw) { try { window.__arhw.stop(); } catch (e) {} }
  const S = { t: null, busy: false, scanning: false, fails: 0, hist: [], every: 3000, sel: new Set(), prev: null };
  const VER = '2.0';
  const BANDS = [1, 3, 5, 7, 8, 18, 19, 20, 28, 32, 34, 38, 39, 40, 41, 42, 43];
  const OPS = { '42001': 'STC', '42003': 'Mobily', '42004': 'Zain' };

  const x = (t, k) => { const m = t && t.match(new RegExp('<' + k + '>([^<]*)</' + k + '>')); return m ? m[1] : null; };
  const get = u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const esc = v => String(v == null ? '-' : v).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
  const clean = v => v ? String(v).replace(/dBm|dB/g, '') : '-';
  const firstNum = v => { const m = v && String(v).match(/\d+/); return m ? m[0] : null; };
  const store = { get(k, d) { try { const v = localStorage.getItem('arhw_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('arhw_' + k, JSON.stringify(v)); } catch (e) {} } };

  async function token() {
    try {
      const h = await get('/html/home.html');
      const all = h.match(/name="csrf_token" content="([^"]+)"/g);
      if (all) return all.pop().match(/content="([^"]+)"/)[1];
    } catch (e) {}
    return x(await get('/api/webserver/SesTokInfo'), 'TokInfo');
  }
  async function post(url, inner) {
    const r = await fetch(url, {
      method: 'POST', credentials: 'same-origin',
      headers: { '__RequestVerificationToken': await token(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: '<?xml version="1.0" encoding="UTF-8"?><request>' + inner + '</request>'
    }).then(r => r.text());
    if (!/<response>\s*OK\s*<\/response>/i.test(r)) throw new Error(x(r, 'code') || r.slice(0, 120));
  }

  const toMask = list => list.reduce((m, b) => m | (1n << BigInt(b - 1)), 0n).toString(16).toUpperCase();
  const maskList = hex => { const out = []; let m; try { m = BigInt('0x' + hex); } catch (e) { return out; } for (let i = 0n; i < 64n; i++) if (m & (1n << i)) out.push(Number(i + 1n)); return out; };
  const isAuto = hex => { try { return BigInt('0x' + hex) >= 0x7FFFFFFFFFFFFFFFn || maskList(hex).length >= 10; } catch (e) { return false; } };

  const T = { rsrp: [-90, -100, -110], sinr: [20, 13, 5], rsrq: [-10, -13, -16], rssi: [-65, -75, -85] };
  const col = (k, v) => { const n = num(v); if (n === null) return 'var(--mut)'; const t = T[k]; return n >= t[0] ? 'var(--ok)' : n >= t[1] ? 'var(--mid)' : n >= t[2] ? 'var(--low)' : 'var(--bad)'; };
  const mbps = b => { const n = num(b); return n === null ? '-' : (n * 8 / 1e6).toFixed(n * 8 / 1e6 < 10 ? 2 : 1); };
  const gb = b => { const n = num(b); if (n === null) return '-'; return n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : (n / 1e6).toFixed(1) + ' MB'; };
  const dur = s => { s = num(s); if (s === null) return '-'; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = Math.floor(s % 60); return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); };

  const el = document.createElement('div');
  el.id = 'arhw';
  el.dir = 'rtl';
  el.innerHTML = `
<style>
#arhw{--bg:#0b1118;--card:#141c26;--card2:#1b2532;--line:#263243;--txt:#e6edf3;--mut:#8b98a5;--ok:#3fb950;--mid:#d29922;--low:#f0883e;--bad:#f85149;--acc:#2f81f7;--nr:#a5a0ff;
position:fixed;top:0;left:0;right:0;z-index:2147483647;background:var(--bg);color:var(--txt);font:14px/1.45 -apple-system,system-ui,sans-serif;padding:10px 12px 12px;box-shadow:0 6px 24px #000a;max-height:88vh;overflow:auto;border-bottom:1px solid var(--line)}
#arhw *{box-sizing:border-box}
#arhw.min{max-height:none;overflow:visible;padding:6px 12px}
#arhw.min .body{display:none}
#arhw .hd{display:flex;align-items:center;gap:8px}
#arhw .ttl{font-weight:800;font-size:15px;flex:1;display:flex;align-items:center;gap:6px;white-space:nowrap;min-width:0;overflow:hidden}
#arhw .pill{flex:none;font-size:11px;font-weight:700;padding:2px 8px;border-radius:20px;background:var(--card2);color:var(--mut);direction:ltr}
#arhw .pill.pg{background:#12261a;color:var(--ok)}#arhw .pill.pp{background:#211d3d;color:var(--nr)}
#arhw .ib{background:var(--card2);border:0;color:var(--txt);width:32px;height:32px;border-radius:10px;font-size:16px;line-height:1}
#arhw .spd{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin:8px 0}
#arhw .sp{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px 8px;text-align:center}
#arhw .sp b{display:block;font-size:17px;direction:ltr}
#arhw .sp small{color:var(--mut);font-size:11px}
#arhw .tabs{display:flex;gap:4px;background:var(--card);border-radius:12px;padding:4px;margin:8px 0}
#arhw .tab{flex:1;border:0;background:none;color:var(--mut);padding:8px 4px;border-radius:9px;font-weight:700;font-size:13px}
#arhw .tab.on{background:var(--acc);color:#fff}
#arhw .pane{display:none}#arhw .pane.on{display:block}
#arhw .tw{overflow-x:auto;margin:0 -4px}
#arhw table{border-collapse:separate;border-spacing:0 6px;width:100%;direction:rtl;text-align:center}
#arhw th{font-size:10px;color:#c9d1d9;font-weight:700;padding:2px 1px}
#arhw th span{display:block;border:1px solid var(--line);border-radius:6px;padding:3px 1px;margin-bottom:2px}
#arhw th small{display:block;color:var(--mut);font-weight:400;font-size:10px;white-space:nowrap}
#arhw td{background:var(--card);color:var(--txt);padding:10px 1px;font-size:13px;font-weight:600;white-space:nowrap;direction:ltr;unicode-bidi:isolate;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
#arhw td:first-child{border-right:1px solid var(--line);border-radius:0 10px 10px 0}
#arhw td:last-child{border-left:1px solid var(--line);border-radius:10px 0 0 10px}
#arhw tr.pri td{border-color:var(--ok);border-width:2px}
#arhw .t4{color:var(--ok)}#arhw .t5{color:var(--nr)}#arhw .bw{color:#58a6ff}
#arhw .lg{background:#12261a;color:var(--ok);border-radius:10px;padding:5px;text-align:center;font-size:12px;font-weight:700}
#arhw .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin:8px 0}
#arhw .c{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px;min-width:0}
#arhw .l{color:var(--mut);font-size:12px}
#arhw .v{font-weight:700;direction:ltr;unicode-bidi:plaintext;overflow-wrap:break-word}
#arhw .chart{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px;margin-top:8px}
#arhw .chart .lgd{display:flex;gap:12px;font-size:11px;color:var(--mut)}
#arhw .chart i{display:inline-block;width:10px;height:3px;border-radius:2px;vertical-align:middle;margin-left:4px}
#arhw canvas{width:100%;height:90px;display:block}
#arhw .chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px;margin:8px 0}
#arhw .chip{border:1px solid var(--line);background:var(--card);color:var(--txt);border-radius:10px;padding:9px 0;font-weight:700;font-size:13px}
#arhw .chip.on{background:#12261a;border-color:var(--ok);color:var(--ok)}
#arhw .chip.main{background:var(--ok);color:#04130a;border-color:var(--ok)}
#arhw .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
#arhw .b{background:var(--acc);color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:700;font-size:14px}
#arhw .b2{background:var(--card2)}#arhw .b3{background:#3d1d1d;color:#ffb4ab}#arhw .b4{background:#211d3d;color:var(--nr)}
#arhw .b:disabled{opacity:.5}
#arhw .hint{color:var(--mut);font-size:12px;margin-top:4px}
#arhw .sec{font-weight:800;margin:12px 0 4px;font-size:13px}
#arhw .pre{display:flex;gap:6px;flex-wrap:wrap}
#arhw .pre button{background:var(--card2);color:var(--txt);border:1px solid var(--line);border-radius:20px;padding:6px 12px;font-size:12px;font-weight:700}
#arhw .res td{font-size:12px;padding:7px 2px}
#arhw .res tr.best td{border-color:var(--ok);border-width:2px}
#arhw select{background:var(--card2);color:var(--txt);border:1px solid var(--line);border-radius:8px;padding:6px}
#arhw #st{font-size:12px;color:var(--mut);margin-top:8px;min-height:1em}
</style>
<div class="hd">
  <div class="ttl">📶 HW Manager <span class="pill" id="op">-</span><span class="pill" id="nt">-</span></div>
  <button class="ib" id="mn" title="تصغير">—</button>
  <button class="ib" id="cl" title="إغلاق">×</button>
</div>
<div class="spd">
  <div class="sp"><small>⬇︎ تنزيل Mbps</small><b id="dl">-</b></div>
  <div class="sp"><small>⬆︎ رفع Mbps</small><b id="ul">-</b></div>
  <div class="sp"><small>مدة الاتصال</small><b id="ct">-</b></div>
</div>
<div class="body">
<div class="tabs">
  <button class="tab on" data-p="sig">الإشارة</button>
  <button class="tab" data-p="bnd">الباندات</button>
  <button class="tab" data-p="tls">أدوات</button>
</div>

<div class="pane on" id="p-sig">
  <div class="tw"><table>
  <thead><tr><th><span>Type</span><small>النوع</small></th><th><span>Band</span><small>التردد</small></th><th><span>ARFCN</span><small>القناة</small></th><th><span>BW</span><small>عرض</small></th><th><span>PCI</span><small>الخلية</small></th><th><span>RSRP</span><small>قوة الإشارة</small></th><th><span>SINR</span><small>التشويش</small></th><th><span>RSRQ</span><small>الجودة</small></th><th><span>RSSI</span><small>الاستقبال</small></th></tr></thead>
  <tbody id="tb"><tr><td colspan="9">...</td></tr></tbody></table></div>
  <div class="lg">▢ التردد الأساسي محدد بالإطار الأخضر</div>
  <div class="chart">
    <div class="lgd"><span><i style="background:#58a6ff"></i>RSRP</span><span><i style="background:#3fb950"></i>SINR</span><span><i style="background:#a5a0ff"></i>5G SINR</span><span style="margin-right:auto">آخر 3 دقايق</span></div>
    <canvas id="cv"></canvas>
  </div>
  <div class="g">
    <div class="c"><div class="l">الباند الحالي (DL/UL)</div><div class="v" id="band">-</div></div>
    <div class="c"><div class="l">الباندات المسموحة</div><div class="v" id="allowed">-</div></div>
    <div class="c"><div class="l">eNB / Cell / PCI</div><div class="v" id="cell">-</div></div>
    <div class="c"><div class="l">الشبكة / الهوائي</div><div class="v" id="net">-</div></div>
  </div>
</div>

<div class="pane" id="p-bnd">
  <div class="hint">اضغط على الباند لتفعيله، واضغط مرة ثانية عشان تخليه <b style="color:var(--ok)">رئيسي</b>، وضغطة ثالثة تلغيه.</div>
  <div class="chips" id="chips"></div>
  <div class="row">
    <button class="b" id="apply">تطبيق</button>
    <button class="b b2" id="auto">AUTO</button>
    <label><input type="checkbox" id="f4g"> 4G فقط</label>
  </div>
  <div class="sec">⭐ الإعدادات المحفوظة</div>
  <div class="pre" id="pre"></div>
  <div class="row"><button class="b b2" id="save">حفظ الاختيار الحالي</button></div>
  <div class="sec">🔬 اختبار أفضل باند</div>
  <div class="hint">يجرب كل باند مختار لحاله، وينتظر عليه <select id="dw"><option value="20">20</option><option value="30" selected>30</option><option value="45">45</option></select> ثانية، ويقيس الإشارة. النت بينقطع ثواني مع كل تبديل.</div>
  <div class="row"><button class="b b4" id="scan">ابدأ الاختبار</button></div>
  <div class="tw" id="resw" style="display:none"><table class="res"><thead><tr><th><span>Band</span></th><th><span>RSRP</span></th><th><span>SINR</span></th><th><span>RSRQ</span></th><th><span>5G</span></th></tr></thead><tbody id="res"></tbody></table></div>
  <div class="row" id="resb" style="display:none"><button class="b" id="best">تطبيق الأفضل</button><button class="b b2" id="restore">رجّع الإعداد السابق</button></div>
</div>

<div class="pane" id="p-tls">
  <div class="g">
    <div class="c"><div class="l">الجهاز</div><div class="v" id="dev">-</div></div>
    <div class="c"><div class="l">الـFirmware</div><div class="v" id="fw">-</div></div>
    <div class="c"><div class="l">الأجهزة المتصلة بالواي فاي</div><div class="v" id="wu">-</div></div>
    <div class="c"><div class="l">استهلاك الجلسة (⬇︎ / ⬆︎)</div><div class="v" id="use">-</div></div>
  </div>
  <div class="row">
    <span>سرعة التحديث:</span>
    <select id="ev"><option value="1000">1 ثانية</option><option value="3000">3 ثواني</option><option value="5000">5 ثواني</option></select>
  </div>
  <div class="row">
    <button class="b b2" id="cp">📋 نسخ تقرير الإشارة</button>
    <button class="b b3" id="rb">🔄 إعادة تشغيل الراوتر</button>
  </div>
  <div class="hint">الإصدار ${VER}</div>
</div>
<div id="st"></div>
</div>`;
  document.body.appendChild(el);
  const $ = id => el.querySelector('#' + id);
  const st = (m, c, keep) => { $('st').textContent = m; $('st').style.color = c || 'var(--mut)'; S.keep = keep ? Date.now() + 8000 : 0; };

  el.querySelectorAll('.tab').forEach(b => b.onclick = () => {
    el.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === b));
    el.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.p));
    if (b.dataset.p === 'sig') draw();
  });
  $('mn').onclick = () => { el.classList.toggle('min'); $('mn').textContent = el.classList.contains('min') ? '▢' : '—'; };

  /* ---------- band chips ---------- */
  let mainBand = null;
  function renderChips() {
    $('chips').innerHTML = BANDS.map(b => '<button class="chip' + (mainBand === b ? ' main' : S.sel.has(b) ? ' on' : '') + '" data-b="' + b + '">B' + b + '</button>').join('');
    $('chips').querySelectorAll('.chip').forEach(c => c.onclick = () => {
      const b = +c.dataset.b;
      if (!S.sel.has(b)) S.sel.add(b);
      else if (mainBand !== b) mainBand = b;
      else { S.sel.delete(b); mainBand = null; }
      renderChips();
    });
  }
  function setSel(list, main) { S.sel = new Set(list); mainBand = main && S.sel.has(main) ? main : null; renderChips(); }

  /* ---------- presets ---------- */
  function renderPre() {
    const p = store.get('presets', [{ n: 'B3 فقط', b: [3] }, { n: 'B1+B3', b: [1, 3], m: 3 }]);
    $('pre').innerHTML = p.map((x, i) => '<button data-i="' + i + '">' + esc(x.n) + '</button>').join('') || '<span class="hint">ما فيه إعدادات محفوظة</span>';
    $('pre').querySelectorAll('button').forEach(btn => {
      const it = p[+btn.dataset.i];
      btn.onclick = () => { setSel(it.b, it.m); st('تم اختيار "' + it.n + '" — اضغط تطبيق'); };
      let tm; btn.ontouchstart = btn.onmousedown = () => { tm = setTimeout(() => { if (confirm('تحذف "' + it.n + '"؟')) { p.splice(+btn.dataset.i, 1); store.set('presets', p); renderPre(); } }, 700); };
      btn.ontouchend = btn.onmouseup = btn.onmouseleave = () => clearTimeout(tm);
    });
  }
  $('save').onclick = () => {
    if (!S.sel.size) return st('اختر باندات أول', 'var(--bad)', 1);
    const list = [...S.sel].sort((a, b) => a - b);
    const n = prompt('اسم الإعداد:', list.map(b => 'B' + b).join('+'));
    if (!n) return;
    const p = store.get('presets', [{ n: 'B3 فقط', b: [3] }, { n: 'B1+B3', b: [1, 3], m: 3 }]);
    p.push({ n, b: list, m: mainBand }); store.set('presets', p); renderPre();
    st('✅ انحفظ "' + n + '" (اضغط مطوّل على أي إعداد عشان تحذفه)', 'var(--ok)', 1);
  };

  /* ---------- lock ---------- */
  async function lock(list, force4g) {
    const cur = await get('/api/net/net-mode');
    let mode = x(cur, 'NetworkMode') || '00';
    if (force4g) mode = '03'; else if (mode === '03') mode = '00';
    const nb = x(cur, 'NetworkBand') || '3FFFFFFF';
    const mask = list === 'AUTO' ? '7FFFFFFFFFFFFFFF' : (typeof list === 'string' ? list : toMask(list));
    await post('/api/net/net-mode', '<NetworkMode>' + mode + '</NetworkMode><NetworkBand>' + nb + '</NetworkBand><LTEBand>' + mask + '</LTEBand>');
  }
  const ERR = { '100002': 'هالنسخة من الـfirmware ما تدعم هالأمر', '100003': 'ما عندك صلاحية — سجّل دخول', '125002': 'الجلسة انتهت — سجّل دخول', '125003': 'مشكلة توكن — حدّث الصفحة وجرّب' };
  const errMsg = e => '❌ ' + (ERR[e.message] || ('خطأ: ' + e.message));

  async function apply(list, main) {
    const f4 = $('f4g').checked;
    S.busy = true;
    try {
      if (main && Array.isArray(list) && list.length > 1) {
        st('⏳ القفل على الباند الرئيسي B' + main + ' أول...', null, 1);
        await lock([main], f4); await wait(4000);
      }
      st('⏳ جاري التطبيق...', null, 1);
      await lock(list, f4);
      st('✅ تم: ' + (list === 'AUTO' ? 'AUTO' : Array.isArray(list) ? list.map(b => 'B' + b).join('+') : 'الإعداد السابق') + (f4 ? ' · 4G فقط' : ''), 'var(--ok)', 1);
      await wait(1500); await slowInfo();
    } catch (e) { st(errMsg(e), 'var(--bad)', 1); }
    finally { S.busy = false; }
  }
  $('apply').onclick = () => { if (!S.sel.size) return st('اختر باند واحد على الأقل', 'var(--bad)', 1); apply([...S.sel].sort((a, b) => a - b), mainBand); };
  $('auto').onclick = () => apply('AUTO');

  /* ---------- band scan ---------- */
  async function sample() {
    const s = await get('/api/device/signal');
    return { rsrp: num(x(s, 'rsrp')), sinr: num(x(s, 'sinr')), rsrq: num(x(s, 'rsrq')), nr: num(x(s, 'nrsinr')), band: x(s, 'band') };
  }
  let results = [];
  $('scan').onclick = async () => {
    const list = [...S.sel].sort((a, b) => a - b);
    if (list.length < 2) return st('اختر باندين أو أكثر في الأعلى عشان أقارن بينهم', 'var(--bad)', 1);
    const dw = +$('dw').value;
    if (!confirm('بجرب ' + list.length + ' باندات، كل واحد ' + dw + ' ثانية (تقريباً ' + Math.ceil(list.length * (dw + 5) / 60) + ' دقيقة). النت بينقطع ثواني مع كل تبديل. نبدأ؟')) return;
    S.busy = S.scanning = true; results = [];
    $('scan').disabled = $('apply').disabled = $('auto').disabled = true;
    $('resw').style.display = ''; $('resb').style.display = 'none'; $('res').innerHTML = '';
    try {
      S.prev = x(await get('/api/net/net-mode'), 'LTEBand');
      for (let i = 0; i < list.length && S.scanning; i++) {
        const b = list[i];
        st('🔬 (' + (i + 1) + '/' + list.length + ') تجربة B' + b + '...', 'var(--nr)', 1);
        await lock([b], false);
        await wait(Math.min(12000, dw * 400));
        const ss = [];
        const end = Date.now() + dw * 1000 - Math.min(12000, dw * 400);
        while (Date.now() < end && S.scanning) { try { const v = await sample(); if (v.band == b && v.rsrp !== null) ss.push(v); } catch (e) {} await wait(2000); }
        const avg = k => { const a = ss.map(v => v[k]).filter(v => v !== null); return a.length ? +(a.reduce((p, c) => p + c, 0) / a.length).toFixed(1) : null; };
        results.push({ b, rsrp: avg('rsrp'), sinr: avg('sinr'), rsrq: avg('rsrq'), nr: avg('nr'), n: ss.length });
        renderRes();
      }
      st(S.scanning ? '✅ خلص الاختبار — الأفضل بإطار أخضر' : 'توقف الاختبار', 'var(--ok)', 1);
    } catch (e) { st(errMsg(e), 'var(--bad)', 1); }
    S.busy = S.scanning = false;
    $('scan').disabled = $('apply').disabled = $('auto').disabled = false;
    $('resb').style.display = '';
  };
  const score = r => r.sinr === null ? -999 : r.sinr * 2 + (r.rsrq || -20) + (r.rsrp || -140) / 10 + (r.nr !== null ? 5 : 0);
  function renderRes() {
    const best = results.filter(r => r.n).sort((a, b) => score(b) - score(a))[0];
    $('res').innerHTML = results.map(r => '<tr class="' + (best && r.b === best.b ? 'best' : '') + '"><td class="t4">B' + r.b + '</td>' +
      (r.n ? '<td style="color:' + col('rsrp', r.rsrp) + '">' + r.rsrp + '</td><td style="color:' + col('sinr', r.sinr) + '">' + r.sinr + '</td><td style="color:' + col('rsrq', r.rsrq) + '">' + r.rsrq + '</td><td class="t5">' + (r.nr === null ? '—' : r.nr) + '</td>'
        : '<td colspan="4" style="color:var(--bad)">ما فيه إشارة</td>') + '</tr>').join('');
    S.best = best;
  }
  $('best').onclick = () => { if (!S.best) return st('ما فيه نتيجة صالحة', 'var(--bad)', 1); setSel([S.best.b], null); apply([S.best.b]); };
  $('restore').onclick = () => { if (!S.prev) return; apply(isAuto(S.prev) ? 'AUTO' : maskList(S.prev).length ? S.prev : 'AUTO'); };

  /* ---------- tools ---------- */
  $('ev').value = String(store.get('every', 3000)); S.every = +$('ev').value;
  $('ev').onchange = () => { S.every = +$('ev').value; store.set('every', S.every); };
  $('rb').onclick = async () => {
    if (!confirm('متأكد تبي تعيد تشغيل الراوتر؟ النت بينقطع تقريباً دقيقتين.')) return;
    try { await post('/api/device/control', '<Control>1</Control>'); st('🔄 الراوتر يعيد التشغيل... حدّث الصفحة بعد دقيقتين', 'var(--mid)', 1); }
    catch (e) { st(errMsg(e), 'var(--bad)', 1); }
  };
  let last = {};
  $('cp').onclick = async () => {
    const L = last; const t = [
      'HW Manager — ' + (OPS[L.plmn] || L.plmn || ''),
      '4G: B' + (L.band || '-') + ' | RSRP ' + clean(L.rsrp) + ' | SINR ' + clean(L.sinr) + ' | RSRQ ' + clean(L.rsrq) + ' | PCI ' + (L.pci || '-'),
      L.nrrsrp ? '5G: N78 | RSRP ' + clean(L.nrrsrp) + ' | SINR ' + clean(L.nrsinr) + ' | RSRQ ' + clean(L.nrrsrq) : '5G: غير متصل',
      'eNB/Cell: ' + $('cell').textContent + ' | المسموحة: ' + $('allowed').textContent,
      'السرعة: ⬇︎' + $('dl').textContent + ' ⬆︎' + $('ul').textContent + ' Mbps'
    ].join('\n');
    try { await navigator.clipboard.writeText(t); st('📋 انسخ التقرير', 'var(--ok)', 1); } catch (e) { prompt('انسخ التقرير:', t); }
  };

  /* ---------- chart ---------- */
  function draw() {
    const cv = $('cv'); if (!cv.offsetWidth) return;
    const dpr = window.devicePixelRatio || 1, W = cv.offsetWidth, H = 90;
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
    g.strokeStyle = '#263243'; g.lineWidth = 1;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(0, H * i / 3); g.lineTo(W, H * i / 3); g.stroke(); }
    const n = 60, h = S.hist.slice(-n);
    const line = (k, lo, hi, c) => {
      g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); let on = false;
      h.forEach((p, i) => { const v = p[k]; if (v === null) { on = false; return; } const X = W - (h.length - 1 - i) * (W / (n - 1)); const Y = H - 4 - Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * (H - 8); on ? g.lineTo(X, Y) : g.moveTo(X, Y); on = true; });
      g.stroke();
    };
    line('rsrp', -130, -70, '#58a6ff'); line('sinr', -5, 30, '#3fb950'); line('nr', -5, 30, '#a5a0ff');
  }

  /* ---------- table ---------- */
  function row(r) {
    const cell = k => '<td style="color:' + col(k, r[k]) + '">' + esc(clean(r[k])) + '</td>';
    const tc = r.type === '5G' ? 't5' : 't4';
    return '<tr class="' + (r.pri ? 'pri' : '') + '"><td class="' + tc + '">' + r.type + '</td><td class="' + tc + '">' + esc(r.band) + '</td><td>' + esc(r.arfcn || '-') + '</td><td class="bw">' + esc(String(r.bw || '-').replace('MHz', '')) + '</td><td>' + esc(r.pci || '-') + '</td>' + cell('rsrp') + cell('sinr') + cell('rsrq') + cell('rssi') + '</tr>';
  }

  /* ---------- polling ---------- */
  let plmn = null, antTxt = '', synced = false;
  async function slowInfo() {
    try {
      const nm = await get('/api/net/net-mode');
      const hex = x(nm, 'LTEBand');
      $('allowed').textContent = !hex ? '-' : isAuto(hex) ? 'AUTO (' + maskList(hex).length + ' باند)' : maskList(hex).map(b => 'B' + b).join('+​');
      $('f4g').checked = x(nm, 'NetworkMode') === '03';
      if (!synced && hex) { synced = true; if (!isAuto(hex)) setSel(maskList(hex)); }
    } catch (e) {}
    try { plmn = x(await get('/api/net/current-plmn'), 'Numeric'); $('op').textContent = OPS[plmn] || plmn || '-'; } catch (e) {}
    try { const a = await get('/api/device/antenna_type'); const t = k => x(a, k) === null ? '?' : (x(a, k) === '1' ? 'EXT' : 'INT'); antTxt = t('antenna1type') + '/' + t('antenna2type'); } catch (e) {}
    try { const d = await get('/api/device/information'); $('dev').textContent = x(d, 'DeviceName') || '-'; $('fw').textContent = x(d, 'SoftwareVersion') || '-'; } catch (e) {}
  }
  async function tick() {
    if (!S.alive) return;
    try {
      const s = await get('/api/device/signal');
      if (x(s, 'code')) throw new Error('session');
      const hasNR = !!x(s, 'nrrsrp');
      last = { plmn, band: x(s, 'band'), rsrp: x(s, 'rsrp'), sinr: x(s, 'sinr'), rsrq: x(s, 'rsrq'), pci: x(s, 'pci'), nrrsrp: x(s, 'nrrsrp'), nrsinr: x(s, 'nrsinr'), nrrsrq: x(s, 'nrrsrq') };
      const lte = { pri: true, type: '4G', band: 'B' + (x(s, 'band') || '-'), arfcn: firstNum(x(s, 'earfcn')), bw: x(s, 'dlbandwidth'), pci: x(s, 'pci'), rsrp: x(s, 'rsrp'), sinr: x(s, 'sinr'), rsrq: x(s, 'rsrq'), rssi: x(s, 'rssi') };
      const nr = hasNR ? { type: '5G', band: 'N78', arfcn: firstNum(x(s, 'nrearfcn') || x(s, 'nrdlfreq') || x(s, 'nrarfcn')), bw: x(s, 'nrdlbandwidth') || x(s, 'nrbandwidth'), pci: x(s, 'nrpci'), rsrp: x(s, 'nrrsrp'), sinr: x(s, 'nrsinr'), rsrq: x(s, 'nrrsrq'), rssi: x(s, 'nrrssi') } : null;
      $('tb').innerHTML = row(lte) + (nr ? row(nr) : '');
      const band = x(s, 'band');
      $('band').textContent = (band ? 'B' + band : '-') + ' (' + (x(s, 'dlbandwidth') || '-') + '/' + (x(s, 'ulbandwidth') || '-') + ')' + (hasNR ? ' + N78' : '');
      const cid = parseInt(x(s, 'cell_id'));
      $('cell').textContent = isNaN(cid) ? '-' : Math.floor(cid / 256) + ' / ' + (cid % 256) + ' / ' + (x(s, 'pci') || '-');
      $('net').textContent = (OPS[plmn] || plmn || '-') + ' · ' + (antTxt || '-');
      $('nt').textContent = hasNR ? '5G NSA' : band ? '4G' : '-';
      $('nt').className = 'pill ' + (hasNR ? 'pp' : 'pg');
      const now = Date.now();
      if (!S.lastH || now - S.lastH >= 3000) { S.hist.push({ rsrp: num(x(s, 'rsrp')), sinr: num(x(s, 'sinr')), nr: num(x(s, 'nrsinr')) }); if (S.hist.length > 60) S.hist.shift(); S.lastH = now; draw(); }
      try {
        const tr = await get('/api/monitoring/traffic-statistics');
        $('dl').textContent = mbps(x(tr, 'CurrentDownloadRate')); $('ul').textContent = mbps(x(tr, 'CurrentUploadRate'));
        $('ct').textContent = dur(x(tr, 'CurrentConnectTime'));
        $('use').textContent = gb(x(tr, 'CurrentDownload')) + ' / ' + gb(x(tr, 'CurrentUpload'));
      } catch (e) {}
      if (!S.slowT || now - S.slowT > 15000) {
        S.slowT = now;
        try { const ms = await get('/api/monitoring/status'); $('wu').textContent = x(ms, 'CurrentWifiUser') || '-'; } catch (e) {}
      }
      S.fails = 0;
      if (!S.keep || Date.now() > S.keep) st('🟢 تحديث تلقائي كل ' + S.every / 1000 + ' ث');
    } catch (e) {
      S.fails++;
      if (S.fails >= 3 && !S.scanning) st('⚠️ انقطع الاتصال أو انتهت الجلسة — سجّل دخول من جديد وشغّل الأداة مرة ثانية', 'var(--bad)');
    }
    S.t = setTimeout(tick, S.every);
  }

  S.alive = true;
  S.stop = () => { S.alive = false; S.scanning = false; clearTimeout(S.t); el.remove(); delete window.__arhw; };
  $('cl').onclick = () => S.stop();
  window.__arhw = S;
  renderChips(); renderPre();
  slowInfo().then(tick);
})();
