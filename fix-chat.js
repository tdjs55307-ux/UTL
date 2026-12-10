const fs = require('fs');
let c = fs.readFileSync('chat.html', 'utf8');

// 1. صلح رابط العودة ليعمل من كلا الموقعين
const oldBack = "chatBack.href = 'admin.html';";
const newBack = "chatBack.href = (window.location.pathname && window.location.pathname.indexOf('/admin-panel') !== -1) ? '../admin-panel/' : 'admin.html';";
if (c.includes(oldBack)) {
  c = c.replace(oldBack, newBack);
  console.log('fixed chatBack.href');
} else {
  console.log('chatBack.href pattern not found — skipping');
}

fs.writeFileSync('chat.html', c, 'utf8');
console.log('chat.html updated');
