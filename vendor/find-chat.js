const fs = require('fs');
const lines = fs.readFileSync('chat.html', 'utf8').split(/\r?\n/);
lines.forEach((l, i) => {
  if (l.includes('admin') || l.includes('chatBack') || l.includes('embed') || l.includes('admin=1'))
    console.log((i+1) + ': ' + l.trim().slice(0, 130));
});
