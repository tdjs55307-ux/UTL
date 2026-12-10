const fs = require('fs');
const c = fs.readFileSync('chat.html', 'utf8');
const lines = c.split(/\r?\n/);

// كل script src
console.log('=== chat.html scripts ===');
[...c.matchAll(/script src=["']([^"']+)["']/g)].forEach(m => {
  const f = m[1];
  const exists = fs.existsSync(f);
  console.log((exists ? '✓' : '✗') + '  ' + f);
});

// هل admin-panel يحتاج تعديلاً لـ chatBack؟
console.log('\n=== chatBack href ===');
lines.forEach((l, i) => {
  if (l.includes('chatBack.href') || l.includes("chatBack.href")) console.log((i+1) + ': ' + l.trim());
});

// هل يوجد أي خطأ محتمل عند التضمين في iframe؟
console.log('\n=== potential iframe issues ===');
lines.forEach((l, i) => {
  if (l.includes('window.parent') || l.includes('window.top') || l.includes('opener'))
    console.log((i+1) + ': ' + l.trim().slice(0, 120));
});
