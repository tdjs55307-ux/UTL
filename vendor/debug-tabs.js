const fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');

let html = fs.readFileSync('admin.html', 'utf8');
for (const f of ['aws-config.js','aws-api.js','site-content.js','video-editor.js','language.js']) {
  html = html.replace(`<script src="${f}"></script>`, `<script>${fs.readFileSync(f,'utf8')}</script>`);
}

// inject diagnostic BEFORE the event wiring lines
html = html.replace(
  'tabButtons.forEach(function (tab) {\n        tab.addEventListener',
  'console.log("WIRING tabs, count:", tabButtons ? tabButtons.length : "undefined");\n      tabButtons.forEach(function (tab) {\n        tab.addEventListener'
);
html = html.replace(
  "document.querySelectorAll('[data-go]').forEach(function (button) {",
  'console.log("WIRING data-go buttons");\n      document.querySelectorAll(\'[data-go]\').forEach(function (button) {'
);

const logs = [];
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => {
  const d = e.detail;
  if (d && d.message && !d.message.includes('scrollTo') && !d.message.includes('Not implemented'))
    errors.push('UNCAUGHT: ' + d.message.slice(0, 120) + (d.stack ? '\n  ' + d.stack.split('\n')[1] : ''));
});

const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  virtualConsole: vc,
  url: 'https://utliq-51217.web.app/admin.html',
  pretendToBeVisual: true,
  beforeParse(window) {
    const origLog = window.console.log;
    window.console.log = function (...a) {
      logs.push(a.map(x => String(x)).join(' '));
    };
    window.console.error = function (...a) {
      logs.push('ERR: ' + a.map(x => x && x.message ? x.message : String(x)).join(' '));
    };
  }
});

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
(async () => {
  await sleep(2500);
  if (errors.length) { console.log('=== UNCAUGHT ==='); errors.forEach(e => console.log(e)); }
  console.log('\n=== PAGE LOGS ===');
  logs.forEach(l => console.log(l));
  process.exit(0);
})();
