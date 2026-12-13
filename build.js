// يبني ملفات الإشارة المرجعية الأوفلاين — التشغيل: node build.js
const fs = require('fs');
for (const [src, out] of [['hw-manager.js', 'bookmarklet-offline.txt'], ['hw-manager-table.js', 'bookmarklet-offline-table.txt'], ['hw-manager-v2.js', 'bookmarklet-offline-v2.txt'], ['hw-manager-pro.js', 'bookmarklet-pro.txt']]) {
  const c = fs.readFileSync(__dirname + '/' + src, 'utf8').replace(/\/\* -+ [^*]* -+ \*\//g, '').replace(/\n\s*/g, '\n');
  const bm = 'javascript:' + c.replace(/%/g, '%25').replace(/\n/g, '%0A').replace(/#/g, '%23');
  new Function(decodeURIComponent(bm.slice(11)));
  fs.writeFileSync(__dirname + '/' + out, bm);
  console.log(out, bm.length, 'chars');
}
