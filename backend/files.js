// File manager at Modrinth installer
const fs = require('fs');
const path = require('path');
const mc = require('./minecraft');
const fail = (m) => { throw new mc.UserError(m); };
const API = 'https://api.modrinth.com/v2';
const get = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'zyrox-host/1.0' } });
  if (!r.ok) fail('Download failed: ' + r.status);
  return r;
};
function inside(root, rel) {
  const full = path.resolve(root, '.' + path.sep + rel);
  if (full !== root && !full.startsWith(root + path.sep)) fail('Invalid path.');
  return full;
}
async function body(req) {
  const parts = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > 100e6) fail('File is over 100 MB.');
    parts.push(c);
  }
  return Buffer.concat(parts);
}
module.exports = async (req, url, server, action) => {
  const root = path.resolve(server.folder);
  if (action === 'files') {
    const rel = url.searchParams.get('path') || '';
    const full = inside(root, rel);
    if (req.method === 'GET') {
      const stat = fs.statSync(full);
      if (stat.isDirectory()) return { list: fs.readdirSync(full, { withFileTypes: true }).map((f) => ({ name: f.name, dir: f.isDirectory() })).sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name)) };
      if (stat.size > 500000) fail('File is too big to edit here.');
      return { text: fs.readFileSync(full, 'utf8') };
    }
    if (full === root) fail('Invalid path.');
    if (req.method === 'DELETE') fs.rmSync(full, { recursive: true });
    else if (req.method === 'PUT') fs.writeFileSync(full, await body(req));
    else fs.mkdirSync(full);
    return {};
  }
  const { kind, project } = JSON.parse(await body(req));
  if (!/^[\w-]+$/.test(project)) fail('Invalid project.');
  const fabric = server.software === 'Fabric';
  const loaders = kind === 'plugins' ? (fabric ? ['fabric'] : ['paper', 'spigot', 'bukkit']) : kind === 'data' ? ['datapack'] : ['minecraft'];
  if (kind === 'plugins' && server.software === 'Vanilla') fail('Vanilla cannot run plugins. Create a Paper server.');
  const q = new URLSearchParams({ loaders: JSON.stringify(loaders), game_versions: JSON.stringify([server.version]) });
  const versions = await (await get(`${API}/project/${project}/version?${q}`)).json();
  if (!versions.length) fail('No release for Minecraft ' + server.version);
  const file = versions[0].files.find((f) => f.primary) || versions[0].files[0];
  if (kind === 'res') {
    const prop = inside(root, 'server.properties');
    const lines = fs.readFileSync(prop, 'utf8').split(/\r?\n/).filter((l) => !/^resource-pack(-sha1)?=/.test(l));
    fs.writeFileSync(prop, [...lines, 'resource-pack=' + file.url, 'resource-pack-sha1=' + file.hashes.sha1].join('\n'));
  } else {
    const dir = inside(root, kind === 'data' ? 'world/datapacks' : fabric ? 'mods' : 'plugins');
    fs.mkdirSync(dir, { recursive: true });
    const data = Buffer.from(await (await get(file.url)).arrayBuffer());
    fs.writeFileSync(path.join(dir, path.basename(file.filename)), data);
  }
  return {};
};
