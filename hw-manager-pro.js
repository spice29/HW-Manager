(() => {
  if (window.__hwp) { try { window.__hwp.stop(); } catch (e) {} }
  const S = { t: null, busy: false, fails: 0, every: 2000, tick: 0, alive: true, info: {}, net: {}, st: {}, tr: {}, plmn: {}, ant: '' };
  window.__hwp = S;
  const VER = '3.0';

  /* ---------- helpers ---------- */
  const tags = t => { const o = {}; if (!t) return o; t.replace(/<([A-Za-z0-9_]+)>([^<]*)<\/\1>/g, (m, k, v) => { o[k] = v; return m; }); return o; };
  const get = u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, '')); return isNaN(n) ? null : n; };
  const esc = v => String(v == null || v === '' ? '-' : v).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const $ = id => document.getElementById('hp-' + id);
  const html = (id, h) => { const e = $(id); if (e) e.innerHTML = h; };
  const clamp = x => Math.max(0, Math.min(100, Math.round(x)));
  const store = { get(k, d) { try { const v = localStorage.getItem('hwp_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('hwp_' + k, JSON.stringify(v)); } catch (e) {} } };

  const RANGE = { rssi: [-110, -60], rsrp: [-130, -50], rsrq: [-20, -2], sinr: [-5, 22] };
  const pct = (k, v) => { const n = num(v); if (n === null) return null; const r = RANGE[k]; return clamp((n - r[0]) / (r[1] - r[0]) * 100); };
  const grade = p => p === null ? ['-', 'na'] : p >= 85 ? ['Excellent', 'ex'] : p >= 70 ? ['V.Good', 'vg'] : p >= 57 ? ['Good', 'gd'] : p >= 40 ? ['Midlde', 'md'] : ['Bad', 'bd'];
  const pill = (txt, cls) => '<span class="hp-pill ' + cls + '">' + esc(txt) + '</span>';
  const metric = (k, v) => { const p = pct(k, v); const g = grade(p); return '<div class="hp-two">' + pill(v || '-', g[1]) + pill(p === null ? '-' : p + '% ' + g[0], g[1]) + '</div>'; };

  const bandsOf = hex => { const out = []; let m; try { m = BigInt('0x' + hex); } catch (e) { return out; } for (let i = 0n; i < 64n; i++) if (m & (1n << i)) out.push(Number(i + 1n)); return out; };
  const isAuto = hex => { try { return BigInt('0x' + hex) >= 0x7FFFFFFFFFFFFFFFn || bandsOf(hex).length >= 10; } catch (e) { return false; } };
  const toMask = list => list.reduce((m, b) => m | (1n << BigInt(b - 1)), 0n).toString(16).toUpperCase();
  const COUNTRY = { '420': 'Kingdom Saudi Arabia', '424': 'United Arab Emirates', '415': 'Lebanon', '416': 'Jordan', '419': 'Kuwait', '422': 'Oman', '426': 'Bahrain', '427': 'Qatar' };
  const OPN = { '42001': 'STC', '42003': 'Mobily', '42004': 'Zain', '42005': 'Virgin', '42006': 'Lebara' };

  /* ---------- UI ---------- */
  function build() {
    document.querySelectorAll('.headcontainer').forEach(e => e.style.display = 'none');
    document.querySelectorAll('.color_background_blue').forEach(e => e.style.backgroundColor = '#456');
    const root = document.createElement('div');
    root.id = 'hp-root';
    root.innerHTML = `<style>
#hp-root{font:600 14px/1.3 -apple-system,system-ui,Arial,sans-serif;color:#111;padding:6px;background:#fff;direction:ltr;text-align:center}
#hp-root *{box-sizing:border-box}
#hp-root .hp-box{border:3px solid #ddd;border-radius:10px;padding:6px;margin-bottom:8px;background:#f4f4f4;overflow-x:auto}
#hp-root .hp-in{min-width:720px}
#hp-head{background:linear-gradient(180deg,#0b0b18,#2b2c4a 60%,#0b0b18);color:#fff;display:grid;grid-template-columns:1fr 2fr 1fr;align-items:center;padding:8px 10px;border:2px solid #000}
#hp-head .op{color:#ffe84d;font-size:17px}#hp-head .op small{color:#5bd0ff;font-size:12px}
#hp-head .cn{color:#ffe84d;font-size:16px;margin:6px 0}
#hp-head .nm{color:#ff4d4d;font-size:12px}#hp-head .nm b{color:#ffe84d}
#hp-head .sig{display:flex;align-items:flex-end;gap:6px;justify-content:center}
#hp-head .bars{display:flex;align-items:flex-end;gap:4px;height:44px}
#hp-head .bars i{display:block;width:12px;border-radius:6px;background:#444}
#hp-head .lt{color:#ff4d4d;font-size:12px}#hp-head .lt b{color:#5bd0ff}
#hp-row{display:grid;grid-template-columns:3fr 2fr 1fr 1fr 1fr 1fr 1fr 1fr;border:2px solid #000;border-top:0}
#hp-row>div{border-left:1px solid #000;display:flex;flex-direction:column}
#hp-row .h{background:#4a7fc8;color:#111;padding:8px 2px;border-bottom:2px solid #000;font-weight:800}
#hp-row .c{background:#8c8c8c;flex:1;display:flex;align-items:center;justify-content:center;padding:8px 2px;font-weight:800}
#hp-ctl{background:linear-gradient(180deg,#0b0b18,#2b2c4a 60%,#0b0b18);display:grid!important;grid-template-columns:repeat(3,auto);gap:8px 6px;justify-content:space-evenly;align-content:center;align-items:center;padding:8px 4px;border-left:0!important}
#hp-opb{grid-column:1/-1;justify-self:center}
#hp-ctl button{border:2px solid #fff;border-radius:10px;padding:4px 7px;color:#fff;font-weight:800;font-size:12px;white-space:nowrap;background:#1d3b2c}
#hp-ctl button.sp{background:#3a8f4e}#hp-ctl button.op{background:#7a3a12}
#hp-ctl .tt{grid-column:1/-1;color:#ffe84d;font-weight:800;font-size:14px}
#hp-stat{background:#3a8126;color:#fff;padding:8px;border:2px solid #000;border-top:0;font-weight:800}
#hp-lock{background:#7e2318;color:#fff;padding:8px;border:2px solid #000;border-top:4px solid #3a8126;font-weight:800;font-size:16px}
#hp-root .g{display:grid;border:2px solid #000;border-top:0}
#hp-root .g:first-child{border-top:2px solid #000}
#hp-root .g .h{background:#4a7fc8;padding:8px 2px;border-left:1px solid #000;border-bottom:2px solid #000;font-weight:800}
#hp-root .g .c{background:#8c8c8c;padding:4px;border-left:1px solid #000;display:flex;align-items:center}
#hp-root .g .h:first-child,#hp-root .g .c:first-child{border-left:0}
#hp-root .hp-two{display:flex;gap:6px;width:100%}
#hp-root .hp-pill{flex:1;display:block;border-radius:8px;padding:7px 4px;box-shadow:inset 0 -2px 0 #0003;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hp-root .hp-two .hp-pill:first-child{flex:0 0 auto;min-width:30%;padding:7px 8px}
#hp-root .ex{background:#327d22;color:#111}#hp-root .vg{background:#5cbf44;color:#111}#hp-root .gd{background:#e39a3b;color:#111}#hp-root .md{background:#d8b03a;color:#111}#hp-root .bd{background:#a3241a;color:#111}#hp-root .na{background:#8c8c8c;color:#333;box-shadow:none}
#hp-root .lg{background:#79f57d;color:#111}#hp-root .dg{background:#327d22;color:#111}#hp-root .or{background:#ef7f34;color:#111}#hp-root .bk{background:#050505;color:#fff}
#hp-root .grad{color:#111}
#hp-opt{display:none;border:3px solid #7a3a12;border-radius:10px;background:#fff7ef;padding:10px;margin-bottom:8px;text-align:right;direction:rtl}
#hp-opt .r{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}
#hp-opt button{border:0;border-radius:9px;padding:8px 12px;font-weight:800;color:#fff;background:#4a7fc8}
#hp-opt button.g2{background:#3a8126}#hp-opt button.r2{background:#a3241a}#hp-opt button.n2{background:#555}
#hp-opt select{padding:5px;border-radius:6px}
#hp-opt .sp{font-size:20px;color:#1d3b2c;direction:ltr;display:inline-block;min-width:90px}
#hp-opt table{border-collapse:collapse;direction:ltr;margin-top:6px}#hp-opt td,#hp-opt th{border:1px solid #ccc;padding:4px 8px}
#hp-opt tr.best td{background:#c9f5c0}
#hp-raw{direction:ltr;text-align:left;font:12px/1.4 ui-monospace,Menlo,monospace;background:#111;color:#9f9;padding:8px;border-radius:8px;max-height:260px;overflow:auto;white-space:pre-wrap;display:none}
#hp-msg{display:none;color:#fff;margin:0 0 8px;padding:14px;border-radius:10px;font-weight:800;direction:rtl}
</style>
<div id="hp-msg"></div>
<div class="hp-box"><div class="hp-in">
  <div id="hp-head">
    <div class="sig"><div class="bars" id="hp-lbars"></div><div class="lt" id="hp-lt">-</div></div>
    <div><div class="op" id="hp-op">-</div><div class="cn" id="hp-cn">-</div><div class="nm" id="hp-nm">-</div></div>
    <div class="sig"><div class="lt">5G</div><div class="bars" id="hp-nbars"></div></div>
  </div>
  <div id="hp-row">
    <div id="hp-ctl"><button id="hp-sel">Select BAND</button><button id="hp-cmb">Combine BAND</button><button class="sp" id="hp-spd">Speed Test</button><button class="op" id="hp-opb">Options</button><div class="tt">HW Manager ${VER} — ABUREMAS</div></div>
    <div><div class="h">RSSI</div><div class="c" id="hp-rssi">-</div></div>
    <div><div class="h">PCI</div><div class="c" id="hp-pci">-</div></div>
    <div><div class="h">CELL ID</div><div class="c" id="hp-cid">-</div></div>
    <div><div class="h">eNBID/Cell</div><div class="c" id="hp-enb">-</div></div>
    <div><div class="h">Mode</div><div class="c" id="hp-mode">-</div></div>
    <div><div class="h">TAC</div><div class="c" id="hp-tac">-</div></div>
    <div><div class="h">Antenna</div><div class="c" id="hp-ant">-</div></div>
  </div>
  <div id="hp-stat">-</div>
  <div id="hp-lock">-</div>
</div></div>

<div id="hp-opt">
  <div class="r"><b>السرعة الحين:</b> ⬇︎ <span class="sp" id="hp-dl">-</span> ⬆︎ <span class="sp" id="hp-ul">-</span> Mbps &nbsp; <span id="hp-use"></span></div>
  <div class="r"><button class="g2" id="hp-auto">AUTO</button><label><input type="checkbox" id="hp-f4g"> Force 4G</label>
    <span>التحديث كل</span><select id="hp-ev"><option value="1000">1</option><option value="2000">2</option><option value="3000">3</option><option value="5000">5</option></select><span>ثانية</span></div>
  <div class="r"><b>⭐ محفوظة:</b> <span id="hp-pre"></span> <button class="n2" id="hp-save">حفظ الإعداد الحالي</button></div>
  <div class="r"><b>🔬 اختبار أفضل باند:</b> <button id="hp-scan">ابدأ</button> <span>كل باند</span><select id="hp-dw"><option>20</option><option selected>30</option><option>45</option></select><span>ثانية</span></div>
  <div id="hp-res"></div>
  <div class="r"><button class="n2" id="hp-cp">📋 نسخ تقرير</button><button class="n2" id="hp-rawb">🧾 البيانات الخام</button><button class="r2" id="hp-rb">🔄 إعادة تشغيل الراوتر</button><button class="n2" id="hp-x">✕ إغلاق الأداة</button></div>
  <div id="hp-raw"></div>
</div>

<div class="hp-box"><div class="hp-in">
  <div class="g" style="grid-template-columns:1fr 1fr 1fr 2fr 1fr">
    <div class="h">4G-RSRP</div><div class="h">4G-RSRQ</div><div class="h">4G-SINR</div><div class="h">4G-TXPower</div><div class="h">4G-Frequency</div>
    <div class="c" id="hp-rsrp"></div><div class="c" id="hp-rsrq"></div><div class="c" id="hp-sinr"></div><div class="c" id="hp-txp"></div><div class="c" id="hp-lfreq"></div>
  </div>
  <div class="g" style="grid-template-columns:3fr 3fr 2fr">
    <div class="h">4G-MCS</div><div class="h">4G-TBS</div><div class="h">QAM</div>
    <div class="c" id="hp-mcs"></div><div class="c" id="hp-tbs"></div><div class="c" id="hp-qam"></div>
  </div>
  <div class="g" style="grid-template-columns:1fr 1fr 1fr 1fr">
    <div class="h">Frequency</div><div class="h">4G-DL/UL BW</div><div class="h">4G-EARFCN</div><div class="h">CQI</div>
    <div class="c" id="hp-freq"></div><div class="c" id="hp-bw"></div><div class="c" id="hp-earfcn"></div><div class="c" id="hp-cqi"></div>
  </div>
  <div class="g" style="grid-template-columns:1fr 1fr 1fr">
    <div class="h">5G-RSRP</div><div class="h">5G-RSRQ</div><div class="h">5G-SINR</div>
    <div class="c" id="hp-nrsrp"></div><div class="c" id="hp-nrsrq"></div><div class="c" id="hp-nsinr"></div>
  </div>
</div></div>`;
    document.body.prepend(root);
    S.root = root;
  }

  function msg(t, color, ms) {
    const e = $('msg'); if (!e) return;
    if (!t) { e.style.display = 'none'; return; }
    e.textContent = t; e.style.background = color || '#555'; e.style.display = 'block';
    clearTimeout(S.msgT); if (ms) S.msgT = setTimeout(() => { e.style.display = 'none'; }, ms);
  }

  function bars(id, level, colors) {
    let h = '';
    for (let i = 0; i < 5; i++) h += '<i style="height:' + (16 + i * 7) + 'px;background:' + (i < level ? colors[i] : '#3a3a4a') + '"></i>';
    html(id, h);
  }
  const lvl = rsrp => { const n = num(rsrp); if (n === null) return 0; return n >= -85 ? 5 : n >= -95 ? 4 : n >= -105 ? 3 : n >= -115 ? 2 : 1; };

  const gradCell = (txt, val, max, good) => {
    const n = num(val); const p = n === null ? 0 : Math.max(0, Math.min(1, n / max));
    const c = n === null ? '#555' : p >= .66 ? '#5cbf44' : p >= .33 ? (good ? '#e39a3b' : '#ef7f34') : '#8a1a12';
    return '<span class="hp-pill grad" style="background:linear-gradient(90deg,' + c + ' 70%,#000)">' + esc(txt) + '</span>';
  };
  const qamDL = m => m === null ? '-' : m <= 9 ? 'QPSK' : m <= 16 ? '16QAM' : m <= 27 ? '64QAM' : '256QAM';
  const qamUL = m => m === null ? '-' : m <= 10 ? 'QPSK' : m <= 20 ? '16QAM' : '64QAM';
  const qamCls = q => q === 'QPSK' ? 'or' : q === '16QAM' ? 'md' : q === '-' ? 'na' : 'vg';

  function pickNums(s, re) {
    const out = [];
    Object.keys(s).filter(k => re.test(k)).forEach(k => {
      String(s[k]).trim().split(/\s+/).forEach(tok => {
        const m = tok.match(/^(.*?):?(-?\d+)$/);
        if (m && m[2] !== '') out.push({ k, part: m[1] || k, v: +m[2] });
      });
    });
    return out;
  }

  /* ---------- render ---------- */
  function render(s) {
    const st = S.st, net = S.net, info = S.info, tr = S.tr;
    const hasNR = num(s.nrrsrp) !== null;
    const band = s.band ? 'B' + s.band : '-';
    const typ = st.CurrentNetworkTypeEx;
    const lt = hasNR ? 'NR NSA (5G)' : typ === '1011' ? 'LTE CA (4G+)' : typ === '101' ? 'LTE (4G)' : 'LTE';
    html('lt', esc(lt) + ' <b>' + esc(band) + '</b>');
    bars('lbars', lvl(s.rsrp), ['#c0392b', '#d35400', '#d4d42a', '#8bc34a', '#4caf50']);
    bars('nbars', hasNR ? lvl(s.nrrsrp) : 0, ['#cfe8ff', '#cfe8ff', '#cfe8ff', '#cfe8ff', '#cfe8ff']);
    const pn = S.plmn.Numeric || s.plmn || '';
    html('op', esc(S.plmn.ShortName || S.plmn.FullName || OPN[pn] || '-') + ' <small>' + esc(pn) + '</small>');
    html('cn', esc(COUNTRY[String(pn).slice(0, 3)] || '-'));
    html('nm', 'NetMode : <b>' + esc(net.NetworkMode) + '</b>&nbsp; NetBand : <b>' + esc(net.NetworkBand) + '</b>&nbsp; LTEBand : <b>' + esc(net.LTEBand) + '</b>&nbsp; Mode : <b>' + esc(s.mode) + '</b>');

    const rp = pct('rssi', s.rssi), rg = grade(rp);
    html('rssi', '<div class="hp-two">' + pill(s.rssi || '-', rg[1]) + pill(rp === null ? '-' : rp + '% ' + rg[0], rg[1]) + '</div>');
    html('pci', esc(s.pci)); html('cid', esc(s.cell_id));
    const cid = parseInt(s.cell_id); html('enb', isNaN(cid) ? '-' : Math.floor(cid / 256) + '/' + (cid % 256));
    const modeTxt = hasNR ? '5G' : s.mode === '7' ? '4G' : s.mode === '2' ? '3G' : s.mode === '0' ? '2G' : (s.mode || '-');
    html('mode', esc(modeTxt)); $('mode').style.background = hasNR ? '#5a4fcf' : '#3a8126';
    html('tac', esc(s.tac || s.lac));
    html('ant', esc(S.ant || '-')); $('ant').style.background = S.ant === 'External' ? '#3a8126' : '#1414b8';

    const ct = num(tr.CurrentConnectTime);
    const dur = ct === null ? null : String(Math.floor(ct / 3600)).padStart(2, '0') + ':' + String(Math.floor(ct % 3600 / 60)).padStart(2, '0') + ':' + String(Math.floor(ct % 60)).padStart(2, '0');
    const conn = st.ConnectionStatus === '901' ? 'Connected' : st.ConnectionStatus === '902' ? 'Disconnected' : st.ConnectionStatus ? 'Status ' + st.ConnectionStatus : null;
    const parts = [info.DeviceName, info.SoftwareVersion, info.WebUIVersion ? 'WEBUI ' + info.WebUIVersion : null, conn, dur, st.WanIPAddress || info.WanIPAddress, st.PrimaryDns ? st.PrimaryDns + (st.SecondaryDns ? ' / ' + st.SecondaryDns : '') : null].filter(Boolean);
    html('stat', parts.map(p => '( ' + esc(p) + ' )').join(' '));
    $('stat').style.background = conn === 'Disconnected' ? '#7e2318' : '#3a8126';
    const lb = net.LTEBand;
    html('lock', !lb ? '-' : isAuto(lb) ? 'Auto' : bandsOf(lb).map(b => 'B' + b).join(' + ') + (net.NetworkMode === '03' ? ' · Force 4G' : ''));

    html('rsrp', metric('rsrp', s.rsrp)); html('rsrq', metric('rsrq', s.rsrq)); html('sinr', metric('sinr', s.sinr));
    html('txp', s.txpower ? pill(s.txpower.replace(/dBm/g, '').replace(/\s+/g, ', ').replace(/:/g, ': '), 'dg') : pill('-', 'na'));
    html('lfreq', s.ltedlfreq || s.lteulfreq ? pill('DL: ' + (s.ltedlfreq || '-') + ' UL: ' + (s.lteulfreq || '-'), 'lg') : pill('-', 'na'));

    const isUp = x => /up|ul/i.test(x.k + x.part);
    const mcs = pickNums(s, /mcs/i).filter(x => !/^nr/i.test(x.k)).sort((a, b) => isUp(a) - isUp(b));
    const tbs = pickNums(s, /tbs/i).filter(x => !/^nr/i.test(x.k)).sort((a, b) => isUp(a) - isUp(b));
    const lab = x => (/up|ul/i.test(x.k + x.part) ? '' : ((x.part.match(/Code(\d)/) || [0, ''])[1] + '')) + (/up|ul/i.test(x.k + x.part) ? '⇑' : '⇓') + ':' + x.v;
    html('mcs', mcs.length ? '<div class="hp-two">' + mcs.map(x => gradCell(lab(x), x.v, 28, true)).join('') + '</div>' : pill('-', 'na'));
    html('tbs', tbs.length ? '<div class="hp-two">' + tbs.map(x => gradCell(lab(x), x.v, 26, true)).join('') + '</div>' : pill('-', 'na'));
    const dlm = mcs.filter(x => !/up|ul/i.test(x.k + x.part)).map(x => x.v), ulm = mcs.filter(x => /up|ul/i.test(x.k + x.part)).map(x => x.v);
    const qd = qamDL(dlm.length ? Math.max(...dlm) : null), qu = qamUL(ulm.length ? Math.max(...ulm) : null);
    html('qam', '<div class="hp-two">' + pill(qd, qamCls(qd)) + pill(qu, qamCls(qu)) + '</div>');

    const dlf = num(s.dlfrequency), ulf = num(s.ulfrequency);
    const mhz = v => v === null ? '-' : (v > 100000 ? v / 1000 : v) + 'MHz';
    html('freq', dlf !== null || ulf !== null ? pill('DL: ' + mhz(dlf) + ' UL: ' + mhz(ulf), 'lg') : s.ltedlfreq ? pill('DL: ' + num(s.ltedlfreq) / 10 + 'MHz UL: ' + num(s.lteulfreq) / 10 + 'MHz', 'lg') : pill('-', 'na'));
    const bwd = num(s.dlbandwidth);
    html('bw', s.dlbandwidth ? pill((s.dlbandwidth || '-') + '/' + (s.ulbandwidth || '-') + (bwd ? ' (' + clamp(bwd / 20 * 100) + '%)' : ''), 'dg') : pill('-', 'na'));
    html('earfcn', s.earfcn ? pill(s.earfcn.replace(/:/g, ': ').replace(/\s+(?=UL)/, ' '), 'dg') : pill('-', 'na'));
    const cq = [s.cqi0, s.cqi1].map(v => num(v));
    html('cqi', '<div class="hp-two">' + cq.map(v => v === null ? pill('', 'bk') : pill(v, v >= 10 ? 'vg' : v >= 7 ? 'md' : 'bd')).join('') + '</div>');

    html('nrsrp', hasNR ? metric('rsrp', s.nrrsrp) : pill('5G غير متصل', 'na'));
    html('nrsrq', hasNR ? metric('rsrq', s.nrrsrq) : pill('-', 'na'));
    html('nsinr', hasNR ? metric('sinr', s.nrsinr) : pill('-', 'na'));

    if ($('raw').style.display === 'block') $('raw').textContent = Object.keys(s).map(k => k + ' = ' + s[k]).join('\n');
    S.last = s;
  }

  /* ---------- polling ---------- */
  async function slow() {
    try { S.net = tags(await get('/api/net/net-mode')); $('f4g').checked = S.net.NetworkMode === '03'; } catch (e) {}
    try { S.info = tags(await get('/api/device/information')); } catch (e) {}
    try { S.plmn = tags(await get('/api/net/current-plmn')); } catch (e) {}
    try { const a = tags(await get('/api/device/antenna_type')); S.ant = a.antenna1type === '1' || a.antenna2type === '1' ? 'External' : a.antenna1type == null ? '' : 'Internal'; } catch (e) {}
  }
  async function loop() {
    if (!S.alive) return;
    if (!S.busy) {
      try {
        const s = tags(await get('/api/device/signal'));
        if (s.code) throw new Error('session');
        if (S.tick % 5 === 0) { try { S.st = tags(await get('/api/monitoring/status')); } catch (e) {} }
        try {
          S.tr = tags(await get('/api/monitoring/traffic-statistics'));
          const mb = v => { const n = num(v); return n === null ? '-' : (n * 8 / 1e6).toFixed(2); };
          html('dl', mb(S.tr.CurrentDownloadRate)); html('ul', mb(S.tr.CurrentUploadRate));
          const gb = v => { const n = num(v); return n === null ? '-' : n >= 1e9 ? (n / 1e9).toFixed(2) + 'GB' : (n / 1e6).toFixed(1) + 'MB'; };
          html('use', 'الجلسة: ⬇︎ ' + gb(S.tr.CurrentDownload) + ' / ⬆︎ ' + gb(S.tr.CurrentUpload));
        } catch (e) {}
        if (S.tick % 15 === 0) await slow();
        render(s);
        S.fails = 0; S.tick++;
      } catch (e) {
        S.fails++;
        if (S.fails === 3) msg('⚠️ Communication Error — انقطع الاتصال أو انتهت الجلسة. سجّل دخول وشغّل الأداة مرة ثانية', '#a3241a');
      }
    }
    S.t = setTimeout(loop, S.every);
  }

  /* ---------- band lock ---------- */
  async function token() {
    try { const h = await get('/html/home.html'); const all = h.match(/name="csrf_token" content="([^"]+)"/g); if (all) return all.pop().match(/content="([^"]+)"/)[1]; } catch (e) {}
    return tags(await get('/api/webserver/SesTokInfo')).TokInfo;
  }
  async function post(url, inner) {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { '__RequestVerificationToken': await token(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: '<?xml version="1.0" encoding="UTF-8"?><request>' + inner + '</request>' }).then(r => r.text());
    if (!/<response>\s*OK\s*<\/response>/i.test(r)) throw new Error(tags(r).code || r.slice(0, 100));
  }
  async function lock(mask) {
    const cur = tags(await get('/api/net/net-mode'));
    let mode = cur.NetworkMode || '00';
    if ($('f4g').checked) mode = '03'; else if (mode === '03') mode = '00';
    await post('/api/net/net-mode', '<NetworkMode>' + mode + '</NetworkMode><NetworkBand>' + (cur.NetworkBand || '3FFFFFFF') + '</NetworkBand><LTEBand>' + mask + '</LTEBand>');
  }
  const ERR = { '100002': 'هالنسخة من الـfirmware ما تدعم هالأمر', '100003': 'ما عندك صلاحية — سجّل دخول', '125002': 'الجلسة انتهت — سجّل دخول', '125003': 'مشكلة توكن — حدّث الصفحة وجرّب' };
  const errMsg = e => '❌ ' + (ERR[e.message] || ('Error: ' + e.message));
  const curTxt = () => { const lb = S.net.LTEBand; return !lb || isAuto(lb) ? 'AUTO' : bandsOf(lb).join('+'); };

  async function apply(list, main) {
    S.busy = true;
    try {
      if (list !== 'AUTO' && main && list.length > 1) { msg('⏳ PLEASE WAIT — B' + main + ' أول', '#555'); await lock(toMask([main])); await wait(2500); }
      msg('⏳ PLEASE WAIT', '#555');
      await lock(list === 'AUTO' ? '7FFFFFFFFFFFFFFF' : toMask(list));
      msg('✅ OK: ' + (list === 'AUTO' ? 'Auto' : list.map(b => 'B' + b).join('+')) + ($('f4g').checked ? ' · Force 4G' : ''), '#3a8126', 4000);
      await wait(1500); await slow();
    } catch (e) { msg(errMsg(e), '#a3241a', 8000); }
    finally { S.busy = false; }
  }
  const parse = txt => {
    txt = String(txt || '').trim().toUpperCase(); if (!txt) return null;
    if (txt === 'AUTO') return { list: 'AUTO' };
    const list = [], bad = [];
    txt.split(/[+,\s]+/).filter(Boolean).forEach(p => { const n = parseInt(p); if (isNaN(n) || n < 1 || n > 64) bad.push(p); else list.push(n); });
    if (bad.length || !list.length) { msg('❌ رقم باند غير صحيح: ' + bad.join(' '), '#a3241a', 5000); return null; }
    return { list: [...new Set(list)] };
  };

  /* ---------- actions ---------- */
  function wire() {
    $('sel').onclick = () => { const p = parse(prompt('Select BAND\nاكتب باند واحد أو أكثر مفصولة بـ +  (مثال: 3 أو 1+3)\nأو AUTO\n\nالحالي: ' + curTxt(), curTxt())); if (p) apply(p.list); };
    $('cmb').onclick = () => {
      const m = parseInt(prompt('Combine BAND (1/2)\nالباند الرئيسي (PCC):', '3')); if (isNaN(m)) return;
      const p = parse(prompt('Combine BAND (2/2)\nالباندات الثانوية مع B' + m + ' مفصولة بـ +:', '1'));
      if (p && p.list !== 'AUTO') apply([m, ...p.list.filter(b => b !== m)], m);
    };
    $('spd').onclick = () => window.open('https://fast.com', '_blank');
    $('opb').onclick = () => { const o = $('opt'); o.style.display = o.style.display === 'block' ? 'none' : 'block'; };
    $('auto').onclick = () => apply('AUTO');
    $('f4g').onchange = () => msg('ℹ️ Force 4G ينطبق مع الضغطة الجاية على Select BAND أو AUTO', '#555', 4000);
    $('ev').value = String(store.get('every', 2000)); S.every = +$('ev').value;
    $('ev').onchange = () => { S.every = +$('ev').value; store.set('every', S.every); };
    $('x').onclick = () => S.stop();
    $('rawb').onclick = () => { const r = $('raw'); r.style.display = r.style.display === 'block' ? 'none' : 'block'; if (S.last) r.textContent = Object.keys(S.last).map(k => k + ' = ' + S.last[k]).join('\n'); };
    $('rb').onclick = async () => {
      if (!confirm('متأكد تبي تعيد تشغيل الراوتر؟ النت بينقطع تقريباً دقيقتين.')) return;
      try { await post('/api/device/control', '<Control>1</Control>'); msg('🔄 الراوتر يعيد التشغيل... حدّث الصفحة بعد دقيقتين', '#d8b03a'); } catch (e) { msg(errMsg(e), '#a3241a', 8000); }
    };
    $('cp').onclick = async () => {
      const s = S.last || {};
      const t = ['HW Manager ' + VER + ' — ' + (S.plmn.ShortName || OPN[S.plmn.Numeric] || '') + ' ' + (S.plmn.Numeric || ''),
        'B' + (s.band || '-') + ' | RSRP ' + (s.rsrp || '-') + ' | RSRQ ' + (s.rsrq || '-') + ' | SINR ' + (s.sinr || '-') + ' | RSSI ' + (s.rssi || '-'),
        'PCI ' + (s.pci || '-') + ' | CELL ' + (s.cell_id || '-') + ' | TAC ' + (s.tac || '-') + ' | EARFCN ' + (s.earfcn || '-'),
        num(s.nrrsrp) !== null ? '5G N78 | RSRP ' + s.nrrsrp + ' | RSRQ ' + s.nrrsrq + ' | SINR ' + s.nrsinr : '5G: غير متصل',
        'LTEBand: ' + curTxt() + ' | ⬇︎' + $('dl').textContent + ' ⬆︎' + $('ul').textContent + ' Mbps'].join('\n');
      try { await navigator.clipboard.writeText(t); msg('📋 انسخ التقرير', '#3a8126', 3000); } catch (e) { prompt('انسخ التقرير:', t); }
    };

    const defP = [{ n: 'B3', b: [3] }, { n: 'B3+B1', b: [3, 1], m: 3 }];
    const renderPre = () => {
      const p = store.get('presets', defP);
      html('pre', p.map((x, i) => '<button class="n2" data-i="' + i + '">' + esc(x.n) + '</button>').join(' '));
      $('pre').querySelectorAll('button').forEach(b => {
        const it = p[+b.dataset.i];
        b.onclick = () => { if (confirm('تطبيق "' + it.n + '"؟\n(اضغط مطوّل للحذف)')) apply(it.b, it.m); };
        let tm; b.ontouchstart = b.onmousedown = () => { tm = setTimeout(() => { if (confirm('تحذف "' + it.n + '"؟')) { p.splice(+b.dataset.i, 1); store.set('presets', p); renderPre(); } }, 700); };
        b.ontouchend = b.onmouseup = b.onmouseleave = () => clearTimeout(tm);
      });
    };
    renderPre();
    $('save').onclick = () => {
      const lb = S.net.LTEBand; if (!lb || isAuto(lb)) return msg('الإعداد الحالي Auto — اقفل باندات أول وبعدين احفظها', '#a3241a', 5000);
      const b = bandsOf(lb); const n = prompt('اسم الإعداد:', b.map(x => 'B' + x).join('+')); if (!n) return;
      const p = store.get('presets', defP); p.push({ n, b }); store.set('presets', p); renderPre(); msg('✅ انحفظ "' + n + '"', '#3a8126', 3000);
    };

    $('scan').onclick = async () => {
      const p = parse(prompt('اختبار أفضل باند\nاكتب الباندات اللي تبي تقارن بينها مفصولة بـ +', '1+3+8+40'));
      if (!p || p.list === 'AUTO' || p.list.length < 2) return;
      const dw = +$('dw').value;
      if (!confirm('بجرب ' + p.list.length + ' باندات، كل واحد ' + dw + ' ثانية. النت بينقطع ثواني مع كل تبديل. نبدأ؟')) return;
      S.busy = true; const prev = S.net.LTEBand; const res = [];
      const draw = () => {
        const sc = r => r.sinr === null ? -999 : r.sinr * 2 + (r.rsrq || -20) + (r.rsrp || -140) / 10 + (r.nr !== null ? 5 : 0);
        const best = res.filter(r => r.n).sort((a, b) => sc(b) - sc(a))[0]; S.best = best;
        html('res', '<table><tr><th>Band</th><th>RSRP</th><th>RSRQ</th><th>SINR</th><th>5G SINR</th></tr>' + res.map(r => '<tr class="' + (best && best.b === r.b ? 'best' : '') + '"><td>B' + r.b + '</td>' + (r.n ? '<td>' + r.rsrp + '</td><td>' + r.rsrq + '</td><td>' + r.sinr + '</td><td>' + (r.nr === null ? '—' : r.nr) + '</td>' : '<td colspan="4">ما فيه إشارة</td>') + '</tr>').join('') + '</table>' +
          (S.busy ? '' : '<div class="r"><button class="g2" id="hp-best">تطبيق الأفضل</button><button class="n2" id="hp-back">رجّع الإعداد السابق</button></div>'));
        if (!S.busy) { $('best').onclick = () => S.best && apply([S.best.b]); $('back').onclick = () => apply(!prev || isAuto(prev) ? 'AUTO' : bandsOf(prev)); }
      };
      try {
        for (let i = 0; i < p.list.length; i++) {
          const b = p.list[i];
          msg('🔬 (' + (i + 1) + '/' + p.list.length + ') تجربة B' + b + '...', '#5a4fcf');
          await lock(toMask([b])); await wait(Math.min(12000, dw * 400));
          const ss = []; const end = Date.now() + dw * 1000 - Math.min(12000, dw * 400);
          while (Date.now() < end) { try { const s = tags(await get('/api/device/signal')); if (s.band == b && num(s.rsrp) !== null) ss.push(s); render(s); } catch (e) {} await wait(2000); }
          const avg = k => { const a = ss.map(v => num(v[k])).filter(v => v !== null); return a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null; };
          res.push({ b, rsrp: avg('rsrp'), rsrq: avg('rsrq'), sinr: avg('sinr'), nr: avg('nrsinr'), n: ss.length }); draw();
        }
        msg('✅ خلص الاختبار — الأفضل بالأخضر', '#3a8126', 6000);
      } catch (e) { msg(errMsg(e), '#a3241a', 8000); }
      S.busy = false; draw(); await slow();
    };
  }

  S.stop = () => { S.alive = false; clearTimeout(S.t); if (S.root) S.root.remove(); delete window.__hwp; };
  build(); wire();
  slow().then(loop);
})();
