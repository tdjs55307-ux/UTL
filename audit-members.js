const fs = require('fs');
const lines = fs.readFileSync('admin.html', 'utf8').split(/\r?\n/);

// renderMembers
const rm = lines.findIndex(l => l.includes('function renderMembers'));
console.log('=== renderMembers ===');
for (let i = rm; i < Math.min(rm + 80, lines.length); i++) console.log((i+1)+': '+lines[i]);

console.log('\n=== members-list references ===');
lines.forEach((l,i)=>{ if(l.includes('members-list')||l.includes('stat-members')) console.log((i+1)+': '+l.trim().slice(0,120)); });
