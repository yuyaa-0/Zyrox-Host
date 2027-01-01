// Isang command: i-upload sa GitHub, tapos kusang i-upload ulit tuwing may na-save.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = 'https://github.com/yuyaa-0/Zyrox-Host.git';
const ROOT = __dirname;

function git(args, show) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: show ? 'inherit' : 'pipe' });
  if (r.error) {
    console.log('Walang Git. I-install mula sa git-scm.com, tapos isara at buksan ulit ang VS Code.');
    process.exit(1);
  }
  return { ok: r.status === 0, out: ((r.stdout || '') + (r.stderr || '')).trim() };
}

function must(args) {
  const r = git(args);
  if (!r.ok) throw new Error(`git ${args.join(' ')}\n${r.out}`);
  return r.out;
}

function setup() {
  if (!fs.existsSync(path.join(ROOT, '.git'))) must(['init']);
  if (!git(['remote', 'get-url', 'origin']).ok) must(['remote', 'add', 'origin', REPO]);
  if (!git(['config', 'user.name']).ok) must(['config', 'user.name', 'yuyaa-0']);
  if (!git(['config', 'user.email']).ok) must(['config', 'user.email', 'yuyaa-0@users.noreply.github.com']);
  if (git(['rev-parse', '--verify', 'HEAD']).ok) return;

  // Unang beses: ituloy mula sa laman ng GitHub nang hindi pinapalitan ang mga file dito
  console.log('Kinukuha ang repo mo sa GitHub...');
  if (!git(['fetch', 'origin', 'main'], true).ok) throw new Error('Hindi makuha ang repo. Check ang internet.');
  must(['symbolic-ref', 'HEAD', 'refs/heads/main']);
  must(['reset', '--quiet', 'origin/main']);
  // Ibalik ang mga file na nasa GitHub pero wala rito, para hindi mabura
  const missing = must(['ls-files', '--deleted']).split('\n').filter(Boolean);
  if (missing.length) must(['checkout', '--', ...missing]);
}

function publish() {
  must(['add', '-A']);
  if (!git(['diff', '--cached', '--quiet']).ok) {
    const files = must(['diff', '--cached', '--name-only']).split('\n');
    must(['commit', '-m', `Update: ${files.slice(0, 3).join(', ')}${files.length > 3 ? ' at iba pa' : ''}`]);
  }
  const ahead = git(['rev-list', '--count', 'origin/main..HEAD']);
  if (ahead.ok && ahead.out === '0') return;

  // Kunin muna ang binago sa github.com para hindi magbanggaan
  if (!git(['pull', '--rebase', 'origin', 'main'], true).ok) {
    git(['rebase', '--abort']);
    throw new Error('Hindi makuha ang bago sa GitHub (internet, o pareho ninyong binago ang iisang linya).');
  }
  if (!git(['push', '-u', 'origin', 'HEAD:main'], true).ok) throw new Error('Hindi na-push. Check ang internet at GitHub sign in.');
  console.log(`[${new Date().toLocaleTimeString()}] Na-update na ang GitHub.`);
}

// Listahan ng nabagong file at oras ng pagbabago
const changes = () =>
  git(['ls-files', '-m', '-o', '-d', '--exclude-standard']).out.split('\n').filter(Boolean)
    .map((f) => {
      try { return f + fs.statSync(path.join(ROOT, f)).mtimeMs; } catch { return f; }
    })
    .join('|');

let retryAt = 0;
let failed = false;
function tryPublish() {
  try {
    publish();
    failed = false;
  } catch (e) {
    failed = true;
    retryAt = Date.now() + 30000;
    console.log(`${e.message}\nSusubok ulit pagkatapos ng 30 segundo.`);
  }
}

try {
  setup();
} catch (e) {
  console.log(e.message);
  process.exit(1);
}
tryPublish();
console.log('\nNagbabantay na. Mag-save (Ctrl+S) sa VS Code at kusang mag-a-upload. Ctrl+C para itigil.\n');

let previous = '';
setInterval(() => {
  const now = changes();
  const settled = now !== '' && now === previous; // tapos nang mag-save
  previous = now;
  if (Date.now() >= retryAt && (settled || failed)) tryPublish();
}, 4000);
