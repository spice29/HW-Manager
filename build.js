// يبني bookmarklet-offline.txt من hw-manager.js — التشغيل: node build.js
const fs = require('fs');
const c = fs.readFileSync(__dirname + '/hw-manager.js', 'utf8').replace(/\/\* -+ [^*]* -+ \*\//g, '').replace(/\n\s*/g, '\n');
const bm = 'javascript:' + c.replace(/%/g, '%25').replace(/\n/g, '%0A').replace(/#/g, '%23');
new Function(decodeURIComponent(bm.slice(11)));
fs.writeFileSync(__dirname + '/bookmarklet-offline.txt', bm);
console.log('bookmarklet-offline.txt', bm.length, 'chars');
