// Web server + API ng Zyrox Host. Patakbuhin: node backend/server.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const readline = require('readline');
const mc = require('./minecraft');
const auth = require('./auth');
const files = require('./files');

const SITE = path.join(__dirname, '..');
const CONFIG = path.join(__dirname, 'config.json');
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const DEFAULT_SITE = 'https://yuyaa-0.github.io'; // GitHub Pages mo
let site = '';

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return { contact: '', maxRamGB: null, java: {} };
    throw new Error(`Mali ang format ng backend/config.json: ${e.message}`);
  }
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((done) => rl.question(question, (answer) => { rl.close(); done(answer.trim()); }));
}

// Origin lang ang kailangan. Kapag repo link ang na-paste, gagawing Pages link.
function siteOrigin(text) {
  if (!text) return '';
  try {
    const url = new URL(text.includes('://') ? text : 'https://' + text);
    const user = url.pathname.split('/')[1];
    if (url.hostname === 'github.com') return user ? `https://${user.toLowerCase()}.github.io` : '';
    return url.protocol === 'https:' ? url.origin : '';
  } catch { return ''; }
}

async function setup(config) {
  if (!process.stdin.isTTY) return config;
  let changed = false;
  // Hinihingi ng PaperMC na may contact ang nagda-download
  if (!config.contact) {
    config.contact = await ask('Email mo (ipapadala lang bilang contact sa PaperMC/Mojang download): ');
    changed = true;
  }
  if (changed) fs.writeFileSync(CONFIG, JSON.stringify(config, null, 2));
  return config;
}

const lanAddresses = () =>
  Object.values(os.networkInterfaces()).flat()
    .filter((a) => a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 50000) throw new mc.UserError('Masyadong malaki ang request.');
  }
  try { return JSON.parse(text || '{}'); } catch { throw new mc.UserError('Maling JSON.'); }
}

async function api(req, res, url) {
  const { method } = req;
  if (url.pathname === '/api/info' && method === 'GET') {
    let versions = [];
    try { versions = await mc.listVersions(); } catch (e) { console.warn(e.message); }
    return send(res, 200, { real: true, software: mc.SOFTWARE, versions, maxRamGB: mc.maxRam(), lan: lanAddresses() });
  }
  if (/^\/api\/(signup|login)$/.test(url.pathname) && method === 'POST') {
    return send(res, 200, auth.enter(url.pathname.slice(5), await readBody(req)));
  }
  const me = auth.who(req.headers['x-token']);
  if (!me) return send(res, 401, { error: 'Please log in.' });
  if (url.pathname === '/api/me') return send(res, 200, me);
  if (url.pathname.startsWith('/api/admin')) {
    if (!me.admin) return send(res, 403, { error: 'Admin only.' });
    if (method === 'POST') auth.credit((await readBody(req)).name);
    return send(res, 200, auth.all().map((u) => ({ ...u, servers: mc.list().filter((x) => x.owner === u.name || (u.admin && !x.owner)) })));
  }
  const mine = (x) => x.owner === me.name || me.admin;
  if (url.pathname === '/api/servers') {
    if (method === 'GET') return send(res, 200, mc.list().filter(mine));
    if (method === 'POST') {
      const made = await mc.create(await readBody(req));
      mc.setOwner(made.id, me.name);
      return send(res, 201, made);
    }
  }

  const f = /^\/api\/servers\/([0-9a-f]{12})\/(files|install)$/.exec(url.pathname);
  if (f) {
    const server = mc.list().find((x) => x.id === f[1] && mine(x));
    if (!server) return send(res, 403, { error: 'Not your server.' });
    if (method !== 'GET' && !me.admin) return send(res, 403, { error: 'Only the admin can change files.' });
    return send(res, 200, await files(req, url, server, f[2]));
  }
  const m = /^\/api\/servers\/([0-9a-f]{12})(?:\/(start|stop|restart|command|console|properties))?$/.exec(url.pathname);
  if (m) {
    const [, id, action] = m;
    if (!mc.list().some((x) => x.id === id && mine(x))) return send(res, 403, { error: 'Not your server.' });
    if (action === 'restart' && method === 'POST') { mc.restart(id); return send(res, 202, {}); }
    if (!action && method === 'DELETE') { mc.remove(id); return send(res, 200, {}); }
    if (action === 'start' && method === 'POST') {
      mc.start(id).catch((e) => console.warn(e.message)); // ang error ay lalabas sa dashboard
      return send(res, 202, {});
    }
    if (action === 'stop' && method === 'POST') return send(res, 200, mc.stop(id));
    if (action === 'command' && method === 'POST') {
      mc.command(id, (await readBody(req)).command);
      return send(res, 200, {});
    }
    if (action === 'console' && method === 'GET') {
      return send(res, 200, mc.consoleLines(id, Number(url.searchParams.get('since')) || 0));
    }
    if (action === 'properties' && method === 'GET') return send(res, 200, { text: mc.readProperties(id) });
    if (action === 'properties' && method === 'PUT') {
      mc.writeProperties(id, (await readBody(req)).text);
      return send(res, 200, {});
    }
  }
  send(res, 404, { error: 'Wala nito.' });
}

async function handle(req, res) {
  // Proteksyon: itong computer lang, at ang sarili mong website lang ang puwedeng gumamit
  const hosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
  if (!hosts.includes(req.headers.host)) return send(res, 403, { error: 'Bawal.' });
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith('/api/')) {
    const { origin } = req.headers;
    const fromSite = Boolean(site) && origin === site;
    if (origin && origin !== url.origin && !fromSite) return send(res, 403, { error: 'Bawal.' });
    if (fromSite) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') { // tanong muna ng browser bago ang totoong request
        res.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
          'Access-Control-Allow-Headers': 'content-type, x-zyrox, x-token',
          'Access-Control-Allow-Private-Network': 'true',
        });
        return res.end();
      }
    }
    if (req.method !== 'GET' && req.headers['x-zyrox'] !== '1') return send(res, 403, { error: 'Bawal.' });
    return api(req, res, url);
  }

  // Website files lang ang puwedeng buksan (hindi ang backend folder)
  const file = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!/^\/(index\.html|admin\.html|css\/[\w-]+\.css|js\/[\w-]+\.js)$/.test(file)) return send(res, 404, { error: 'Wala.' });
  fs.readFile(path.join(SITE, file), (err, data) => {
    if (err) return send(res, 404, { error: 'Wala.' });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

async function main() {
  const config = await setup(loadConfig());
  site = siteOrigin(config.site || DEFAULT_SITE);
  mc.init(config);
  const server = http.createServer((req, res) => {
    handle(req, res).catch((e) => {
      if (!(e instanceof mc.UserError)) console.error(e);
      send(res, e instanceof mc.UserError ? 400 : 500, { error: e.message });
    });
  });
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `May gumagamit na ng port ${PORT}.` : e.message);
    process.exit(1);
  });
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`\nZyrox Host tumatakbo: http://localhost:${PORT}`);
    console.log(site ? `Puwede ring kumonekta: ${site}` : 'Walang GitHub link (ilagay ang "site" sa backend/config.json).');
    console.log(`RAM na puwedeng gamitin ng mga server: ${mc.maxRam()} GB`);
    console.log('Ctrl+C para isara (hihintayin munang ma-save ang mga server).\n');
  });

  let closing = false;
  const close = async () => {
    if (closing) return;
    closing = true;
    console.log('\nIni-stop ang mga server...');
    await mc.stopAll();
    process.exit(0);
  };
  process.on('SIGINT', close);
  process.on('SIGTERM', close);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
