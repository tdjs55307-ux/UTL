const fs = require('fs');
// admin.html الجذر — أين يفتح chat
const lines = fs.readFileSync('admin.html', 'utf8').split(/\r?\n/);
const sp = lines.findIndex(l => l.includes('function showPanel'));
for (let i = sp; i < sp + 25; i++) console.log('admin.html ' + (i+1) + ': ' + lines[i]);
