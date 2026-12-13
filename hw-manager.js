(() => {
  if (window.__arhw) { clearTimeout(window.__arhw.t); window.__arhw.el.remove(); }
  const S = { t: null, el: null, busy: false, fails: 0 };
  window.__arhw = S;

  const x = (t, k) => { const m = t && t.match(new RegExp('<' + k + '>([^<]*)</' + k + '>')); return m ? m[1] : null; };
  const get = u => fetch(u, { cache: 'no-store', credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); });

  async function token() {
    try {
      const h = await get('/html/home.html');
      const all = h.match(/name="csrf_token" content="([^"]+)"/g);
      if (all) return all.pop().match(/content="([^"]+)"/)[1];
    } catch (e) {}
    return x(await get('/api/webserver/SesTokInfo'), 'TokInfo');
  }

  const toMask = list => list.reduce((m, b) => m | (1n << BigInt(b - 1)), 0n).toString(16).toUpperCase();
  const fromMask = hex => {
    if (!hex) return '-';
    let m; try { m = BigInt('0x' + hex); } catch (e) { return hex; }
    if (m >= 0x7FFFFFFFFFFFFFFFn) return 'AUTO';
    const out = [];
    for (let i = 0n; i < 64n; i++) if (m & (1n << i)) out.push('B' + (i + 1n));
    if (out.length >= 10) return 'AUTO (' + out.length + ' باند)';
    return out.join('+\u200b') || '-';
  };

  const el = document.createElement('div');
  S.el = el;
  el.dir = 'rtl';
  el.innerHTML = `
<style>
#arhw{position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#0f1720;color:#e6edf3;font:14px/1.5 -apple-system,system-ui,sans-serif;padding:10px 12px calc(10px + env(safe-area-inset-bottom));box-shadow:0 4px 20px #0008;max-height:85vh;overflow:auto}
#arhw h3{margin:0 0 6px;font-size:15px;display:flex;justify-content:space-between;align-items:center}
#arhw .x{background:none;border:0;color:#aaa;font-size:22px;line-height:1;padding:0 4px}
#arhw .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin:6px 0}
#arhw .c{background:#1b2633;border-radius:10px;padding:8px}
#arhw .l{color:#8b98a5;font-size:12px}
#arhw .v{font-weight:700;direction:ltr;unicode-bidi:plaintext;overflow-wrap:break-word}
#arhw .c{min-width:0;overflow:hidden}
#arhw .bar{height:8px;background:#2a3644;border-radius:4px;overflow:hidden;margin-top:4px}
#arhw .bar i{display:block;height:100%;width:0;transition:width .4s}
#arhw .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}
#arhw button.b{background:#2f6feb;color:#fff;border:0;border-radius:10px;padding:10px 14px;font-weight:700;font-size:14px}
#arhw button.b2{background:#30363d}
#arhw .tw{overflow-x:auto;margin-left:-4px;margin-right:-4px;margin:6px 0;-webkit-overflow-scrolling:touch}
#arhw table{border-collapse:separate;border-spacing:0 6px;width:100%;direction:rtl;text-align:center}
#arhw th{font-size:10px;color:#c9d1d9;font-weight:700;padding:2px 4px}
#arhw th span{display:block;border:1px solid #3a4655;border-radius:6px;padding:3px 1px;margin-bottom:2px}
#arhw th{padding:2px 1px!important}
#arhw th small{display:block;color:#8b98a5;font-weight:400;font-size:10px;white-space:nowrap}
#arhw td{background:#151c26;color:#e6edf3;padding:10px 1px;font-size:13px;font-weight:600;white-space:nowrap;direction:ltr;unicode-bidi:isolate;border-top:1px solid #2a3644;border-bottom:1px solid #2a3644}
#arhw td:first-child{border-right:1px solid #2a3644;border-radius:0 10px 10px 0}
#arhw td:last-child{border-left:1px solid #2a3644;border-radius:10px 0 0 10px}
#arhw tr.pri td{border-color:#2ea043;border-width:2px}
#arhw .t4{color:#3fb950}#arhw .t5{color:#a5a0ff}#arhw .bw{color:#58a6ff}
#arhw .lg{background:#12261a;color:#3fb950;border-radius:10px;padding:6px;text-align:center;font-size:12px;font-weight:700}
#arhw #st{font-size:12px;color:#8b98a5;margin-top:6px;min-height:1em}
</style>
<div id="arhw">
  <h3><span>📶 HW Manager — H112</span><button class="x" id="cl">×</button></h3>
  <div class="tw"><table>
<thead><tr>
<th><span>Type</span><small>النوع</small></th><th><span>Band</span><small>التردد</small></th><th><span>ARFCN</span><small>القناة</small></th><th><span>BW</span><small>عرض</small></th><th><span>PCI</span><small>الخلية</small></th><th><span>RSRP</span><small>قوة الإشارة</small></th><th><span>SINR</span><small>التشويش</small></th><th><span>RSRQ</span><small>الجودة</small></th><th><span>RSSI</span><small>الاستقبال</small></th>
</tr></thead><tbody id="tb"><tr><td colspan="9">...</td></tr></tbody></table></div>
<div class="lg">▢ التردد الأساسي محدد بالإطار الأخضر</div>
  <div class="g">
    <div class="c"><div class="l">الباند الحالي (DL/UL)</div><div class="v" id="band">-</div></div>
    <div class="c"><div class="l">الباندات المسموحة</div><div class="v" id="allowed">-</div></div>
    <div class="c"><div class="l">eNB / Cell / PCI</div><div class="v" id="cell">-</div></div>
    <div class="c"><div class="l">الشبكة / الهوائي</div><div class="v" id="net">-</div></div>
  </div>
  <div class="row">
    <button class="b" id="chg">تغيير الباند</button>
    <button class="b b2" id="auto">AUTO</button>
    <label><input type="checkbox" id="f4g"> 4G فقط</label>
  </div>
  <div id="st"></div>
</div>`;
  document.body.appendChild(el);
  const $ = id => el.querySelector('#' + id);
  const st = (m, c) => { $('st').textContent = m; $('st').style.color = c || '#8b98a5'; };

  const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
const col = (k, v) => {
  const n = num(v); if (n === null) return '#8b98a5';
  const T = { rsrp: [-90, -100, -110], sinr: [20, 13, 5], rsrq: [-10, -13, -16], rssi: [-65, -75, -85] }[k];
  return n >= T[0] ? '#3fb950' : n >= T[1] ? '#d29922' : n >= T[2] ? '#f0883e' : '#f85149';
};
const clean = v => v ? String(v).replace(/dBm|dB/g, '') : '-';
const esc = v => String(v == null ? '-' : v).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
const firstNum = v => { const m = v && String(v).match(/\d+/); return m ? m[0] : null; };
function row(r) {
  const cell = (k) => '<td style="color:' + col(k, r[k]) + '">' + esc(clean(r[k])) + '</td>';
  return '<tr class="' + (r.pri ? 'pri' : '') + '"><td class="' + (r.type === '5G' ? 't5' : 't4') + '">' + r.type + '</td><td class="' + (r.type === '5G' ? 't5' : 't4') + '">' + esc(r.band) + '</td><td>' + esc(r.arfcn || '-') + '</td><td class="bw">' + esc((r.bw || '-').replace('MHz', '')) + '</td><td>' + esc(r.pci || '-') + '</td>' + cell('rsrp') + cell('sinr') + cell('rsrq') + cell('rssi') + '</tr>';
}
let plmn = null, antTxt = '';
  async function slowInfo() {
    try {
      const nm = await get('/api/net/net-mode');
      S.cur = x(nm, 'LTEBand');
      $('allowed').textContent = fromMask(S.cur);
      $('f4g').checked = x(nm, 'NetworkMode') === '03';
    } catch (e) {}
    try { plmn = x(await get('/api/net/current-plmn'), 'Numeric'); } catch (e) {}
    try {
      const a = await get('/api/device/antenna_type');
      const t = k => x(a, k) === null ? '?' : (x(a, k) === '1' ? 'EXT' : 'INT');
      antTxt = t('antenna1type') + '/' + t('antenna2type');
    } catch (e) {}
  }

  async function tick() {
    if (!S.busy) {
      try {
        const s = await get('/api/device/signal');
        if (x(s, 'code')) throw new Error('session');
        const hasNR = !!x(s, 'nrrsrp');
const lte = { pri: true, type: '4G', band: 'B' + (x(s, 'band') || '-'), arfcn: firstNum(x(s, 'earfcn')), bw: x(s, 'dlbandwidth'), pci: x(s, 'pci'), rsrp: x(s, 'rsrp'), sinr: x(s, 'sinr'), rsrq: x(s, 'rsrq'), rssi: x(s, 'rssi') };
const nr = hasNR ? { type: '5G', band: 'N78', arfcn: firstNum(x(s, 'nrearfcn') || x(s, 'nrdlfreq') || x(s, 'nrarfcn')), bw: x(s, 'nrdlbandwidth') || x(s, 'nrbandwidth'), pci: x(s, 'nrpci'), rsrp: x(s, 'nrrsrp'), sinr: x(s, 'nrsinr'), rsrq: x(s, 'nrrsrq'), rssi: x(s, 'nrrssi') } : null;
$('tb').innerHTML = row(lte) + (nr ? row(nr) : '');
const band = x(s, 'band');
        $('band').textContent = (band ? 'B' + band : '-') + ' (' + (x(s, 'dlbandwidth') || '-') + '/' + (x(s, 'ulbandwidth') || '-') + ')' + (hasNR ? ' + n78' : '');
        const cid = parseInt(x(s, 'cell_id'));
        $('cell').textContent = isNaN(cid) ? '-' : Math.floor(cid / 256) + ' / ' + (cid % 256) + ' / ' + (x(s, 'pci') || '-');
        $('net').textContent = (plmn || '-') + ' · ' + (antTxt || '-');
        S.fails = 0;
        if (!$('st').dataset.keep) st('تحديث تلقائي كل 3 ثواني');
      } catch (e) {
        S.fails++;
        if (S.fails >= 3) st('⚠️ انقطع الاتصال أو انتهت الجلسة — سجّل دخول من جديد وشغّل الأداة مرة ثانية', '#da3633');
      }
    }
    S.t = setTimeout(tick, 3000);
  }

  async function lock(list, force4g) {
    const cur = await get('/api/net/net-mode');
    let mode = x(cur, 'NetworkMode') || '00';
    if (force4g) mode = '03'; else if (mode === '03') mode = '00';
    const nb = x(cur, 'NetworkBand') || '3FFFFFFF';
    const mask = list === 'AUTO' ? '7FFFFFFFFFFFFFFF' : toMask(list);
    const body = '<?xml version="1.0" encoding="UTF-8"?><request><NetworkMode>' + mode + '</NetworkMode><NetworkBand>' + nb + '</NetworkBand><LTEBand>' + mask + '</LTEBand></request>';
    const r = await fetch('/api/net/net-mode', {
      method: 'POST', credentials: 'same-origin',
      headers: { '__RequestVerificationToken': await token(), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body
    }).then(r => r.text());
    if (!/<response>\s*OK\s*<\/response>/i.test(r)) throw new Error(x(r, 'code') || r.slice(0, 120));
  }

  const wait = ms => new Promise(r => setTimeout(r, ms));
  const ERR = { '100002': 'هالنسخة من الـfirmware ما تدعم هالأمر', '100003': 'ما عندك صلاحية — سجّل دخول', '125002': 'الجلسة انتهت — سجّل دخول', '125003': 'مشكلة توكن — حدّث الصفحة وجرّب' };

  async function apply(input) {
    input = (input || '').trim().toLowerCase();
    if (!input) return;
    let list, main = null;
    if (input === 'auto') list = 'AUTO';
    else {
      const parts = input.split('+').map(p => p.trim()).filter(Boolean);
      list = [];
      for (const p of parts) {
        const n = parseInt(p.replace('m', ''));
        if (isNaN(n) || n < 1 || n > 64) { st('❌ رقم باند غير صحيح: ' + p, '#da3633'); return; }
        if (p.includes('m')) main = n;
        list.push(n);
      }
    }
    S.busy = true; $('st').dataset.keep = 1;
    const f4 = $('f4g').checked;
    try {
      if (main && list.length > 1) {
        st('⏳ القفل على الباند الرئيسي B' + main + ' أول...');
        await lock([main], f4);
        await wait(4000);
      }
      st('⏳ جاري التطبيق...');
      await lock(list, f4);
      st('✅ تم: ' + (list === 'AUTO' ? 'AUTO' : list.map(b => 'B' + b).join('+')) + (f4 ? ' · 4G فقط' : ''), '#2ea043');
      await wait(1500);
      await slowInfo();
    } catch (e) {
      st('❌ ' + (ERR[e.message] || ('خطأ: ' + e.message)), '#da3633');
    } finally {
      S.busy = false;
      setTimeout(() => { delete $('st').dataset.keep; }, 6000);
    }
  }

  const curText = () => { const f = fromMask(S.cur); return f.startsWith('AUTO') ? 'AUTO' : f.replace(/B|\u200b/g, ''); };
  $('chg').onclick = () => apply(prompt('الإعداد الحالي: ' + curText() + '\n\nاكتب الباندات مفصولة بـ +\nمثال: 3 أو 3+1+40\nحط m بعد الباند الرئيسي: 3m+1\nأو AUTO للكل', curText()));
  $('auto').onclick = () => apply('auto');
  $('f4g').onchange = () => st('ℹ️ خيار "4G فقط" ينطبق مع الضغطة الجاية على تغيير الباند أو AUTO');
  $('cl').onclick = () => { clearTimeout(S.t); el.remove(); delete window.__arhw; };

  slowInfo().then(tick);
})();
