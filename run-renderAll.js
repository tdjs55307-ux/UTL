const fs = require('fs');
const vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');

let html = fs.readFileSync('admin.html', 'utf8');
// inject scripts
for (const f of ['aws-config.js','aws-api.js','site-content.js','video-editor.js','language.js']) {
  const code = fs.readFileSync(f, 'utf8');
  html = html.replace(`<script src="${f}"></script>`, `<script>${code}</script>`);
}

const errors = [];
const logs = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => {
  const d = e.detail;
  if (d && d.message && !d.message.includes('scrollTo') && !d.message.includes('Not implemented'))
    errors.push('UNCAUGHT: ' + d.message + (d.stack ? '\n  at ' + d.stack.split('\n')[1] : ''));
});

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  virtualConsole: vc,
  url: 'https://utliq-51217.web.app/admin.html',
  pretendToBeVisual: true,
  beforeParse(window) {
    window.console.error = function (...a) { logs.push('ERR: ' + a.map(x => x && x.message ? x.message : String(x)).join(' ')); };
    window.console.warn = function (...a) { /* ignore */ };
  }
});

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
(async () => {
  await sleep(2500);
  const doc = dom.window.document;
  if (errors.length) { console.log('=== UNCAUGHT ERRORS ==='); errors.forEach(e => console.log(e)); }
  else console.log('No uncaught errors');
  if (logs.length) { console.log('\n=== CONSOLE ERRORS ==='); logs.slice(0,10).forEach(l => console.log(l)); }
  else console.log('No console errors');

  const active = doc.querySelector('.panel.is-active');
  console.log('\ninitial active panel:', active ? active.id : 'none');

  // انقر تبويب chat
  const chatTab = doc.querySelector('[data-tab="chat"]');
  if (chatTab) {
    chatTab.click();
    await sleep(300);
    const afterChat = doc.querySelector('.panel.is-active');
    console.log('after chat tab click:', afterChat ? afterChat.id : 'none');
    console.log('body has chat-open:', doc.body.classList.contains('chat-open'));
    const frame = doc.getElementById('chat-frame');
    console.log('iframe src:', frame ? frame.getAttribute('src') : 'NOT FOUND');
  }
  process.exit(0);
})();
