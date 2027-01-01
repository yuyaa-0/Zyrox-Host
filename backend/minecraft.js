// Dito ginagawa ang totoong Minecraft server: download ng jar, pag-start/stop, at console.
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');

const DATA = process.env.ZYROX_DATA || path.join(__dirname, 'data');
const ROOT = path.join(DATA, 'servers');
const DB = path.join(DATA, 'servers.json');

const SOFTWARE = ['Paper', 'Vanilla', 'Purpur', 'Fabric'];
// Kapareho ng order ng PL sa js/plans.js
const PLAN_RAM = [4, 2, 4, 6, 8, 12, 16, 24];
const PLAN_PLAYERS = [8, 10, 16, 24, 32, 48, 64, 96];

const MOJANG = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const PAPER = 'https://fill.papermc.io/v3/projects/paper';
const PURPUR = 'https://api.purpurmc.org/v2/purpur';
const FABRIC = 'https://meta.fabricmc.net/v2/versions';

let config = { contact: '', maxRamGB: null, java: {} };
const runtime = new Map(); // id -> { proc, status, error, lines, seq, players, startedAt }
let servers = [];

class UserError extends Error {}

function init(cfg) {
  config = { ...config, ...cfg };
  fs.mkdirSync(ROOT, { recursive: true });
  try {
    servers = JSON.parse(fs.readFileSync(DB, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error(`Sira ang ${DB}: ${e.message}`);
  }
}

function saveDb() {
  fs.writeFileSync(DB + '.tmp', JSON.stringify(servers, null, 2));
  fs.renameSync(DB + '.tmp', DB);
}

const maxRam = () => Number(config.maxRamGB) || Math.max(1, Math.floor(os.totalmem() / 2 ** 30 / 2));
const folder = (s) => path.join(ROOT, s.id);

function rt(id) {
  if (!runtime.has(id)) {
    runtime.set(id, { proc: null, status: 'stopped', error: '', lines: [], seq: 0, players: new Set(), startedAt: 0 });
  }
  return runtime.get(id);
}

function log(id, text) {
  const r = rt(id);
  r.lines.push({ n: ++r.seq, text });
  if (r.lines.length > 500) r.lines.shift();
}

function find(id) {
  const s = servers.find((x) => x.id === id);
  if (!s) throw new UserError('Walang ganyang server.');
  return s;
}

function view(s) {
  const r = rt(s.id);
  return {
    ...s,
    status: r.status,
    error: r.error,
    players: [...r.players],
    seen: s.seen || {},
    owner: s.owner,
    startedAt: r.startedAt,
    folder: folder(s),
  };
}

// ---------- Downloads ----------

const agent = () => `zyrox-host/1.0 (${config.contact || 'local-test'})`;

async function get(url) {
  let res;
  try {
    res = await fetch(url, { headers: { 'User-Agent': agent() }, signal: AbortSignal.timeout(300000) });
  } catch (e) {
    throw new UserError(`Hindi maabot ang ${new URL(url).host}. Check ang internet. (${e.cause?.code || e.message})`);
  }
  if (!res.ok) throw new UserError(`${new URL(url).host} sumagot ng ${res.status}.`);
  return res;
}
const getJson = async (url) => (await get(url)).json();

let manifestCache = { at: 0, data: null };
async function manifest() {
  if (!manifestCache.data || Date.now() - manifestCache.at > 600000) {
    manifestCache = { at: Date.now(), data: await getJson(MOJANG) };
  }
  return manifestCache.data;
}

async function listVersions() {
  const releases = (await manifest()).versions.filter((v) => v.type === 'release').map((v) => v.id);
  const end = releases.indexOf('1.8.9');
  return end < 0 ? releases : releases.slice(0, end + 1);
}

const isRelease = (v) => /^\d+(\.\d+){1,2}$/.test(v);
const newestFirst = (a, b) => b.localeCompare(a, undefined, { numeric: true });

async function paperBuild(version) {
  const builds = await getJson(`${PAPER}/versions/${version}/builds`);
  return builds.filter((b) => b.channel === 'STABLE').sort((a, b) => b.id - a.id)[0];
}

// Hanapin ang tamang jar para sa software + version
async function resolve(software, wanted) {
  const latest = wanted === 'Latest';
  let version = wanted;

  if (software === 'Vanilla') {
    const m = await manifest();
    if (latest) version = m.latest.release;
    const entry = m.versions.find((v) => v.id === version);
    if (!entry) throw new UserError(`Walang Minecraft ${version}.`);
    const { downloads } = await getJson(entry.url);
    if (!downloads.server) throw new UserError(`Walang server jar para sa ${version}.`);
    return { version, url: downloads.server.url, hash: ['sha1', downloads.server.sha1] };
  }

  if (software === 'Paper') {
    let build;
    if (latest) {
      const project = await getJson(PAPER);
      const all = Object.values(project.versions).flat().filter(isRelease).sort(newestFirst);
      for (const v of all.slice(0, 5)) {
        build = await paperBuild(v);
        if (build) { version = v; break; }
      }
    } else {
      build = await paperBuild(version);
    }
    if (!build) throw new UserError(`Wala pang stable na Paper para sa ${version}. Pumili ng ibang version.`);
    const d = build.downloads['server:default'];
    return { version, url: d.url, hash: d.checksums?.sha256 ? ['sha256', d.checksums.sha256] : null };
  }

  if (software === 'Purpur') {
    if (latest) {
      version = (await getJson(PURPUR)).versions.filter(isRelease).sort(newestFirst)[0];
    }
    return { version, url: `${PURPUR}/${version}/latest/download`, hash: null };
  }

  if (software === 'Fabric') {
    const stable = (list) => list.find((x) => x.stable).version;
    const [games, loaders, installers] = await Promise.all(
      ['game', 'loader', 'installer'].map((k) => getJson(`${FABRIC}/${k}`)),
    );
    if (latest) version = stable(games);
    return { version, url: `${FABRIC}/loader/${version}/${stable(loaders)}/${stable(installers)}/server/jar`, hash: null };
  }

  throw new UserError('Hindi pa supported ang software na yan.');
}

async function download(url, dest, hash) {
  const data = Buffer.from(await (await get(url)).arrayBuffer());
  if (hash && crypto.createHash(hash[0]).update(data).digest('hex') !== hash[1]) {
    throw new UserError('Sira ang na-download na jar (mali ang checksum). Subukan ulit.');
  }
  fs.writeFileSync(dest + '.part', data);
  fs.renameSync(dest + '.part', dest);
}

// Anong Java ang kailangan ng version na ito (galing kay Mojang mismo)
async function javaNeeded(version) {
  const entry = (await manifest()).versions.find((v) => v.id === version);
  return entry ? (await getJson(entry.url)).javaVersion?.majorVersion ?? 8 : null;
}

async function install(s) {
  const r = rt(s.id);
  r.status = 'installing';
  r.error = '';
  log(s.id, `[zyrox] Dina-download ang ${s.software} ${s.requested}...`);
  const jar = await resolve(s.software, s.requested);
  s.java = await javaNeeded(jar.version);
  await download(jar.url, path.join(folder(s), 'server.jar'), jar.hash);
  s.version = jar.version;
  s.installed = true;
  saveDb();
  log(s.id, `[zyrox] Tapos na ang download (${jar.version}, Java ${s.java ?? '?'}).`);
  r.status = 'stopped';
}

// ---------- Java ----------

function javaMajor(cmd) {
  return new Promise((done) => {
    execFile(cmd, ['-version'], (err, out, errOut) => {
      const m = !err && /version "(\d+)(?:\.(\d+))?/.exec(errOut + out);
      done(m ? Number(m[1] === '1' ? m[2] : m[1]) : null);
    });
  });
}

async function pickJava(need) {
  const found = [];
  for (const cmd of [...Object.values(config.java || {}), 'java']) {
    const major = await javaMajor(cmd);
    if (major) found.push({ cmd, major });
  }
  if (!found.length) {
    throw new UserError(`Walang Java. I-install ang Temurin ${need || 25} mula sa adoptium.net, tapos i-restart ang backend.`);
  }
  // Ang lumang Minecraft (1.16.5 pababa) ay hindi gumagana sa bagong Java
  const fits = found
    .filter((j) => !need || (need <= 8 ? j.major >= 8 && j.major <= 16 : j.major >= need))
    .sort((a, b) => a.major - b.major);
  if (!fits.length) {
    throw new UserError(
      `Kailangan ng Java ${need} para sa version na ito. Naka-install: Java ${found.map((j) => j.major).join(', ')}. Kunin sa adoptium.net.`,
    );
  }
  return fits[0].cmd;
}

// ---------- Create / start / stop ----------

function portFree(port) {
  return new Promise((done) => {
    const test = net.createServer();
    test.once('error', () => done(false));
    test.listen(port, () => test.close(() => done(true)));
  });
}

let nextPortLock = Promise.resolve();
async function freePort() {
  for (let port = 25565; port < 25665; port++) {
    if (!servers.some((s) => s.port === port) && (await portFree(port))) return port;
  }
  throw new UserError('Walang bakanteng port.');
}

function setProperties(file, values) {
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split(/\r?\n/); } catch {}
  lines = lines.filter((l) => l && !Object.keys(values).some((k) => l.startsWith(k + '=')));
  for (const [k, v] of Object.entries(values)) lines.push(`${k}=${v}`);
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

async function create(input) {
  const name = String(input.name || '').replace(/[\r\n\\]/g, ' ').trim().slice(0, 50);
  const desc = String(input.desc || '').replace(/[\r\n\\]/g, ' ').trim().slice(0, 200);
  const software = String(input.software);
  const requested = String(input.version || 'Latest');
  const plan = Number(input.plan) || 0;

  if (!name) throw new UserError('Lagyan ng pangalan ang server.');
  if (!SOFTWARE.includes(software)) throw new UserError('Hindi pa supported ang software na yan.');
  if (requested !== 'Latest' && !isRelease(requested)) throw new UserError('Maling version.');
  if (!PLAN_RAM[plan]) throw new UserError('Maling plan.');
  if (input.eula !== true) throw new UserError('Kailangan mong sumang-ayon sa Minecraft EULA.');

  // Sunod-sunod ang pagkuha ng port para walang dalawang server na magkapareho
  const task = nextPortLock.then(async () => {
    const s = {
      id: crypto.randomBytes(6).toString('hex'),
      name, desc, software, requested, plan,
      version: requested,
      ramGB: Math.min(PLAN_RAM[plan], maxRam()),
      port: await freePort(),
      installed: false,
      java: null,
    };
    fs.mkdirSync(folder(s), { recursive: true });
    fs.writeFileSync(path.join(folder(s), 'eula.txt'), 'eula=true\n'); // tinanggap ng user sa form
    setProperties(path.join(folder(s), 'server.properties'), {
      motd: desc || name,
      'max-players': PLAN_PLAYERS[plan],
      'server-port': s.port,
    });
    servers.push(s);
    saveDb();
    return s;
  });
  nextPortLock = task.catch(() => {});
  const s = await task;

  rt(s.id).status = 'installing';
  start(s.id).catch(() => {}); // sa background; makikita ang error sa dashboard
  return view(s);
}

const busy = new Set();

async function start(id) {
  const s = find(id);
  const r = rt(id);
  if (r.proc || busy.has(id)) throw new UserError('Tumatakbo na o sinisimulan pa.');
  busy.add(id);
  try {
    if (!s.installed) await install(s);
    r.error = '';
    r.status = 'starting';

    const java = await pickJava(s.java);
    const used = servers.filter((x) => x !== s && rt(x.id).proc).reduce((t, x) => t + x.ramGB, 0);
    if (used + s.ramGB > maxRam()) {
      throw new UserError(`Kulang ang RAM: ${used} GB na ang gamit, ${s.ramGB} GB ang kailangan, ${maxRam()} GB ang limit. Mag-stop muna ng ibang server.`);
    }
    if (!(await portFree(s.port))) throw new UserError(`May gumagamit na ng port ${s.port}.`);
    setProperties(path.join(folder(s), 'server.properties'), { 'server-port': s.port });

    const proc = spawn(java, ['-Xms512M', `-Xmx${s.ramGB}G`, '-jar', 'server.jar', 'nogui'], { cwd: folder(s) });
    r.proc = proc;
    r.stopping = false;
    r.players.clear();

    const onData = () => {
      let rest = '';
      return (chunk) => {
        const parts = (rest + chunk).split(/\r?\n/);
        rest = parts.pop();
        for (const line of parts) {
          log(id, line);
          let m;
          if (/\]: Done \([\d.,]+s\)!/.test(line)) {
            if (!r.stopping) r.status = 'online';
            r.startedAt = Date.now();
          } else if ((m = /\]: (\w{1,16}) joined the game$/.exec(line))) {
            r.players.add(m[1]);
            const s = find(id); (s.seen ||= {})[m[1]] = Date.now(); saveDb();
          } else if ((m = /\]: (\w{1,16}) left the game$/.exec(line))) {
            r.players.delete(m[1]);
            const s = find(id); (s.seen ||= {})[m[1]] = Date.now(); saveDb();
          }
        }
      };
    };
    proc.stdout.setEncoding('utf8').on('data', onData());
    proc.stderr.setEncoding('utf8').on('data', onData());
    proc.stdin.on('error', () => {});

    const ended = (error) => {
      if (r.proc !== proc) return;
      clearTimeout(r.killTimer);
      Object.assign(r, { proc: null, status: error ? 'error' : 'stopped', error, startedAt: 0 });
      r.players.clear();
      log(id, '[zyrox] Huminto ang server.');
    };
    proc.on('error', (e) => ended(`Hindi mapatakbo ang Java: ${e.message}`));
    proc.on('close', (code) => ended(code && !r.stopping ? `Namatay ang server (code ${code}). Tingnan ang Console.` : ''));
  } catch (e) {
    r.status = 'error';
    r.error = e.message;
    log(id, `[zyrox] ${e.message}`);
    throw e;
  } finally {
    busy.delete(id);
  }
  return view(s);
}

function stop(id) {
  const s = find(id);
  const r = rt(id);
  if (!r.proc) throw new UserError('Hindi tumatakbo ang server.');
  r.stopping = true;
  r.status = 'stopping';
  r.proc.stdin.write('stop\n');
  clearTimeout(r.killTimer);
  r.killTimer = setTimeout(() => r.proc?.kill('SIGKILL'), 90000);
  return view(s);
}

function command(id, text) {
  find(id);
  const r = rt(id);
  if (!r.proc) throw new UserError('Hindi tumatakbo ang server.');
  const cmd = String(text || '').replace(/[\r\n]/g, ' ').trim().replace(/^\//, '').slice(0, 250);
  if (!cmd) return;
  log(id, '> ' + cmd);
  if (cmd === 'stop') stop(id);
  else r.proc.stdin.write(cmd + '\n');
}

function remove(id) {
  const s = find(id);
  if (rt(id).proc || busy.has(id)) throw new UserError('I-stop muna ang server bago burahin.');
  fs.rmSync(folder(s), { recursive: true, force: true });
  servers = servers.filter((x) => x !== s);
  runtime.delete(id);
  saveDb();
}

const consoleLines = (id, since) => (find(id), rt(id).lines.filter((l) => l.n > since));

const readProperties = (id) => fs.readFileSync(path.join(folder(find(id)), 'server.properties'), 'utf8');

function writeProperties(id, text) {
  if (typeof text !== 'string' || text.length > 20000) throw new UserError('Masyadong mahaba ang file.');
  fs.writeFileSync(path.join(folder(find(id)), 'server.properties'), text);
}

async function stopAll() {
  for (const [id, r] of runtime) if (r.proc) stop(id);
  while ([...runtime.values()].some((r) => r.proc)) await new Promise((d) => setTimeout(d, 200));
}

module.exports = {
  init, SOFTWARE, UserError, maxRam, listVersions, create, start, stop, command, remove,
  consoleLines, readProperties, writeProperties, stopAll,
  list: () => servers.map(view),
};

module.exports.setOwner = (id, owner) => { find(id).owner = owner; saveDb(); };
module.exports.restart = (id) => {
  module.exports.stop(id);
  const wait = setInterval(() => {
    if (rt(id).status === 'stopping') return;
    clearInterval(wait);
    start(id).catch((e) => console.warn(e.message));
  }, 1000);
};
