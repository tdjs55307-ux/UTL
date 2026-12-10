const fs = require('fs');
const lines = fs.readFileSync('admin-panel/index.html', 'utf8').split(/\r?\n/);
// showPanel function
const sp = lines.findIndex(l => l.includes('function showPanel'));
for (let i = sp; i < sp + 25; i++) console.log((i+1) + ': ' + lines[i]);
console.log('---');
// how chat tab is wired
lines.forEach((l, i) => {
  if (l.includes("data-tab=\"chat\"") || l.includes("data-go=\"chat\"") || l.includes("'chat'"))
    console.log((i+1) + ': ' + l.trim().slice(0, 120));
});
